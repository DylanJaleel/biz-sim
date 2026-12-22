import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame, upgradeState } from "../lib/game/engine";
import { clubRead, CONSORTIUM, consortiumValue, diluted, exitSplit, houseShare, leadFees, type ClubDeal } from "../lib/game/consortium";
import { listedOf, listedPrice, stakesValue } from "../lib/game/market";
import { acceptance, crossings, hvTally, impactPrices, minOfferPrice, sharesFor, STAKE, stakePct, thresholdOf } from "../lib/game/stakes";
import { calIndex, holdingsOf } from "../lib/game/tax";
import type { GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (s: GameState, a: GameAction) => applyAction(s, a).state;
const close = (s: GameState) => applyAction(s, { type: "closeMonth" }).state;

function rich(cash = 300_000_000): GameState {
  const s = newGame(11);
  s.cash = cash;
  s.reputation = 90;
  s.familyOffice = 1;
  s.office = 4;
  s.month = 30;
  return s;
}

/** Closes months until a consortium teaser is in the mail. */
function withTeaser(s: GameState): { s: GameState; d: ClubDeal } {
  for (let i = 0; i < 12; i++) {
    const d = clubRead(s).deals.find((x) => x.status === "teaser");
    if (d) return { s, d };
    s = close(s);
    s.reputation = 90;
  }
  throw new Error("kein Teaser");
}

describe("Konsortium: Regeln", () => {
  it("verteilt den Exit-Erlös nach Anteilen, nach Schulden und Kosten", () => {
    const x = exitSplit({ ev: 500_000_000, debt: 200_000_000, costShare: 0.02, share: 30, fundShare: 10 });
    expect(x.equity).toBe(290_000_000);
    expect(x.mine).toBe(87_000_000);
    expect(x.fund).toBe(29_000_000);
    expect(x.partners).toBe(174_000_000);
    expect(x.mine + x.fund + x.partners).toBe(x.equity);
    // Under water: nobody gets anything, nothing negative.
    expect(exitSplit({ ev: 100, debt: 1_000, costShare: 0, share: 50, fundShare: 0 }).mine).toBe(0);
  });

  it("rechnet die Gebühren des Leads: einmal beim Closing, dann monatlich", () => {
    const f = leadFees(400_000_000, 12);
    expect(f.closing).toBe(4_000_000);
    expect(f.monthly).toBe(Math.round((400_000_000 * CONSORTIUM.monitoring) / 12));
    expect(f.total).toBe(f.closing + 12 * f.monthly);
  });

  it("verwässert, wer bei einer Kapitalerhöhung nicht mitzahlt", () => {
    expect(diluted(20, 100_000_000, 25_000_000)).toBe(16);
    expect(houseShare({ share: 20, fundShare: 6 })).toBe(26);
  });
});

describe("Konsortium: Ablauf", () => {
  it("lädt ab hohem Ruf und Vermögen ein, führt durch Prüfung, Tisch, Signing, Haltephase und Exit", () => {
    let { s, d } = withTeaser(rich());
    expect(s.mails.some((m) => m.consortiumId === d.id)).toBe(true);
    expect(d.ask).toBeGreaterThanOrEqual(CONSORTIUM.ev[0]);
    expect(d.ask).toBeLessThanOrEqual(CONSORTIUM.ev[1]);
    s = act(s, { type: "consortium", dealId: d.id, move: "join", role: "lead", share: 30, fund: false });
    s = act(s, { type: "consortium", dealId: d.id, move: "dd", modules: ["financial", "legal", "tax", "commercial"] });
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    expect(d.status).toBe("table");
    expect(d.findings.every((f) => f.found)).toBe(true);
    // An offer at the asking price (after the found problems) is taken.
    const ask = Math.max(...[d.ask * d.findings.reduce((p, f) => p * (1 - f.priceCut), 1), d.rival?.max ?? 0, d.pain]);
    s = act(s, { type: "consortium", dealId: d.id, move: "offer", price: Math.round(ask * 1.1) });
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    expect(d.status).toBe("signing");
    const cash = s.cash;
    const worth = netWorth(s);
    s = act(s, { type: "consortium", dealId: d.id, move: "sign" });
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    expect(d.status).toBe("held");
    expect(d.seat).toBe(true);
    // You paid your 30 % of the equity and got the lead's closing fee back.
    expect(cash - s.cash).toBe((d.cost ?? 0) - leadFees(d.price!, 0).closing);
    expect(consortiumValue(s)).toBeGreaterThan(0);
    expect(Math.abs(netWorth(s) - worth)).toBeLessThan(worth * 0.2);
    expect(() => act(s, { type: "consortium", dealId: d.id, move: "exit", kind: "sale" })).toThrow(/36 Monaten/);
    for (let i = 0; i < CONSORTIUM.holdMin; i++) {
      const open = clubRead(s).deals.find((x) => x.id === d.id)!;
      if (open.status !== "held") break;
      if (open.decision) s = act(s, { type: "consortium", dealId: d.id, move: "decide", choice: open.decision.kind === "ceo" ? "extern" : open.decision.kind === "zukauf" ? "pay" : "no" });
      if (open.conflict) s = act(s, { type: "consortium", dealId: d.id, move: "conflict", choice: "block" });
      s = close(s);
    }
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    expect(d.fees).toBeGreaterThan(leadFees(d.price!, 0).closing);
    if (d.status === "held") {
      const before = s.cash;
      s = act(s, { type: "consortium", dealId: d.id, move: "exit", kind: "sale" });
      d = clubRead(s).deals.find((x) => x.id === d.id)!;
      expect(d.status).toBe("exited");
      expect(s.cash - before).toBe(d.exit!.mine);
      expect(d.exit!.mine).toBe(Math.round((d.exit!.equity * d.share!) / 100));
    }
  });

  it("lässt den Fonds mitgehen und schickt seinen Erlös durch den Wasserfall", () => {
    let { s, d } = withTeaser(rich());
    s.fund = { name: "Fonds I", size: 200_000_000, cash: 150_000_000, invested: 0, returned: 0, raised: s.month - 6 };
    s = act(s, { type: "consortium", dealId: d.id, move: "join", role: "co", share: 15, fund: true });
    s = act(s, { type: "consortium", dealId: d.id, move: "dd", modules: [] });
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    s = act(s, { type: "consortium", dealId: d.id, move: "offer", tone: "softer" });
    for (let i = 0; i < 3 && clubRead(s).deals.find((x) => x.id === d.id)!.status === "table"; i++) {
      const t = clubRead(s).deals.find((x) => x.id === d.id)!.table!;
      s = t.rounds.length >= 3 ? act(s, { type: "consortium", dealId: d.id, move: "accept" }) : act(s, { type: "consortium", dealId: d.id, move: "offer", tone: "softer" });
    }
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    // The seller answers on price only: a consortium pays no vendor loan or earn-out.
    for (const r of d.table!.rounds) expect(r.say).not.toMatch(/Verkäuferdarlehen|Earn-out/);
    if (d.status !== "signing") return; // the seller walked: nothing else to check here
    s = act(s, { type: "consortium", dealId: d.id, move: "sign" });
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    expect(d.fundShare).toBeGreaterThan(0);
    expect(s.fund!.invested).toBe(d.fundCost);
    expect(s.fund!.log?.at(-1)?.kind).toBe("club");
  });
});

describe("Konsortium über die Holding", () => {
  it("lässt fehlendes Geld steuerfrei aus Privat einlegen und den Zahler beim Signing wechseln", () => {
    let { s, d } = withTeaser(rich());
    s = act(s, { type: "holding", move: "found" });
    const h = holdingsOf(s)[0]!;
    // Pledged privately, paid by the holding after all.
    s = act(s, { type: "consortium", dealId: d.id, move: "join", role: "lead", share: 30, fund: false });
    s = act(s, { type: "consortium", dealId: d.id, move: "dd", modules: [] });
    d = clubRead(s).deals.find((x) => x.id === d.id)!;
    s = act(s, { type: "consortium", dealId: d.id, move: "offer", price: Math.round(Math.max(d.ask, d.rival?.max ?? 0, d.pain) * 1.1) });
    expect(clubRead(s).deals.find((x) => x.id === d.id)!.status).toBe("signing");
    const sign = { type: "consortium", dealId: d.id, move: "sign", payer: h.id } as const;
    expect(() => act(s, sign)).toThrow(/Bei der Holding liegen/);
    expect(() => act(s, { ...sign, payer: "fremd" })).toThrow(/gibt es nicht/);

    const [cash, worth, taxLines] = [s.cash, netWorth(s), JSON.stringify(s.tax?.years ?? [])];
    s = act(s, { type: "holding", move: "deposit", holdingId: h.id, amount: 200_000_000 });
    expect(cash - s.cash).toBe(200_000_000);
    expect(holdingsOf(s)[0]!.einlage).toBe(h.einlage + 200_000_000);
    expect(netWorth(s)).toBe(worth);
    expect(JSON.stringify(s.tax?.years ?? [])).toBe(taxLines);

    const held = holdingsOf(s)[0]!.cash;
    s = act(s, sign);
    const done = clubRead(s).deals.find((x) => x.id === d.id)!;
    expect(done.status).toBe("held");
    expect(done.payer).toBe(h.id);
    expect(held - holdingsOf(s)[0]!.cash).toBe(done.cost);
  });

  it("prüft den Zahler in der Anfrage", () => {
    expect(parseAction({ type: "consortium", dealId: "c1", move: "sign" })).toEqual({ type: "consortium", dealId: "c1", move: "sign" });
    expect(parseAction({ type: "consortium", dealId: "c1", move: "sign", payer: "h1" })).toMatchObject({ payer: "h1" });
    expect(parseAction({ type: "consortium", dealId: "c1", move: "sign", payer: 7 })).toBeNull();
  });
});

describe("Strategische Beteiligungen: Regeln", () => {
  it("kennt die Meldeschwellen und die Richtung", () => {
    expect(thresholdOf(2.9)).toBe(0);
    expect(thresholdOf(3)).toBe(3);
    expect(thresholdOf(24.9)).toBe(20);
    expect(crossings(2, 11).map((c) => c.t)).toEqual([3, 5, 10]);
    expect(crossings(11, 4)).toEqual([
      { t: 10, up: false },
      { t: 5, up: false },
    ]);
  });

  it("kauft mit Kursaufschlag: Durchschnittspreis in der Mitte", () => {
    const n = sharesFor(3_000_000, 30, 6_000_000);
    const { avg, after } = impactPrices(n, 30, 6_000_000);
    expect(n * avg).toBeCloseTo(3_000_000, -1);
    expect(after).toBeGreaterThan(avg);
    expect(avg).toBeGreaterThan(30);
  });

  it("zählt auf der Hauptversammlung nur die anwesenden Stimmen", () => {
    // 30 % gegen, die anderen zu 60 % da und zu 80 % dafür: 33,6 von 72 Stimmen.
    const t = hvTally(30, "no", 0.6, 0.8);
    expect(t.yes).toBeCloseTo(33.6 / 72, 5);
    expect(t.passed).toBe(false);
    expect(hvTally(30, null, 0.6, 0.8).passed).toBe(true);
    expect(hvTally(5, "no", 0.6, 0.8).passed).toBe(true);
  });

  it("nimmt mehr Aktien mit mehr Aufschlag an", () => {
    expect(acceptance(0.3, "normal")).toBeGreaterThan(acceptance(0.1, "normal"));
    expect(acceptance(0.4, "normal")).toBeLessThanOrEqual(0.95);
  });
});

describe("Strategische Beteiligungen: Spiel", () => {
  it("meldet das Überschreiten von 3 % mit Pressemeldung und Kursreaktion", () => {
    let s = rich();
    const d = listedOf("alpenblick")!;
    s = act(s, { type: "stake", move: "buy", listedId: d.id, amount: 4_000_000 });
    expect(s.market.stakes![d.id]!.reported).toBe(0);
    s = close(s);
    const p0 = listedPrice(s.market, d.id);
    s = act(s, { type: "stake", move: "buy", listedId: d.id, amount: 3_000_000 });
    const st = s.market.stakes![d.id]!;
    expect(stakePct(st, d)).toBeGreaterThan(3);
    expect(st.reported).toBe(3);
    expect(s.news[0]!.title).toMatch(/Alpenblick.*über 3 %/);
    expect(listedPrice(s.market, d.id)).toBeGreaterThan(p0 * 1.01);
    expect(s.lessons).toContain("meldeschwellen");
    expect(stakesValue(s.market, "p")).toBeGreaterThan(0);
  });

  it("begrenzt das Volumen je Monat", () => {
    const s = rich();
    expect(() => act(s, { type: "stake", move: "buy", listedId: "alpenblick", amount: 12_000_000 })).toThrow(/Paket aufzubauen braucht Zeit/);
  });

  it("verlangt ab 30 % ein Pflichtangebot und wickelt es zum Monatsende ab", () => {
    let s = rich();
    const d = listedOf("brenner")!;
    const price = listedPrice(s.market, d.id);
    s.market.stakes = { [d.id]: { shares: Math.round(d.shares * 0.295), cost: d.shares * 0.295 * price, owner: "p", since: 1, reported: 25 } };
    expect(() => act(s, { type: "stake", move: "buy", listedId: d.id, amount: 8_000_000 })).toThrow(/Pflichtangebot/);
    const min = minOfferPrice(s.market, d.id, s.month);
    s = act(s, { type: "stake", move: "tender", listedId: d.id, premium: 0.2 });
    expect(s.market.tender!.price).toBeCloseTo(min * 1.2, 1);
    expect(s.lessons).toContain("pflichtangebot");
    s = close(s);
    const st = s.market.stakes![d.id]!;
    expect(s.market.tender).toBeUndefined();
    expect(stakePct(st, d)).toBeGreaterThan(30);
    expect(s.mails.some((m) => m.subject.includes("Ergebnis des Übernahmeangebots"))).toBe(true);
    // Above 30 % further purchases need no new offer.
    expect(() => act(s, { type: "stake", move: "buy", listedId: d.id, amount: 1_000_000 })).not.toThrow(/Pflichtangebot/);
  });

  it("lädt zur Hauptversammlung ein, zählt deine Stimmen und zahlt die Dividende", () => {
    let s = rich();
    const d = listedOf("brenner")!;
    while (calIndex(s.month + 1) !== d.hvMonth) s.month += 1;
    s.market.stakes = { [d.id]: { shares: Math.round(d.shares * 0.26), cost: 0, owner: "p", since: 1, reported: 25 } };
    s = act(s, { type: "stake", move: "seat", listedId: d.id });
    expect(s.market.stakes![d.id]!.seat).toBe(true);
    s = close(s);
    const hv = s.market.hv![d.id]!;
    expect(hv.month).toBe(s.month);
    expect(hv.items.map((i) => i.id)).toEqual(["dividende", "strategie", "entlastung"]);
    expect(hv.items.find((i) => i.id === "strategie")!.hint).toBeTruthy();
    s = act(s, { type: "stake", move: "vote", listedId: d.id, itemId: "entlastung", vote: "no" });
    const cash = s.cash;
    s = close(s);
    expect(s.market.hv?.[d.id]).toBeUndefined();
    expect(s.news.some((n) => n.title === `Hauptversammlung der ${d.name}`)).toBe(true);
    // Dividend after withholding tax plus the board fee, minus living costs: the cash moved.
    expect(s.reports[0]!.income!.dividends).toBeGreaterThan(0);
    expect(s.cash).not.toBe(cash);
    expect(s.lessons).toContain("hauptversammlung");
  });

  it("kann ein Paket über die Holding halten; das zählt in deren Depot", () => {
    let s = rich();
    s = act(s, { type: "holding", move: "found" });
    const h = holdingsOf(s)[0]!;
    h.cash = 20_000_000;
    s = act(s, { type: "stake", move: "buy", listedId: "nordlicht", amount: 10_000_000, payer: h.id });
    expect(holdingsOf(s)[0]!.cash).toBeLessThan(10_100_000);
    expect(stakesValue(s.market, h.id)).toBeGreaterThan(9_000_000);
    expect(stakesValue(s.market, "p")).toBe(0);
    expect(() => act(s, { type: "stake", move: "buy", listedId: "nordlicht", amount: 1_000_000, payer: "p" })).toThrow(/Eigentümer/);
  });
});

describe("Alte Spielstände und Eingaben", () => {
  it("lädt einen Stand ohne Börsenfirmen und Konsortien und spielt weiter", () => {
    const s = rich();
    const old = JSON.parse(JSON.stringify(s)) as GameState;
    delete old.market.listed;
    delete old.consortium;
    for (const h of old.market.history) delete h.listed;
    const up = upgradeState(old);
    expect(listedPrice(up.market, "kessler")).toBe(listedOf("kessler")!.price0);
    expect(Number.isFinite(netWorth(up))).toBe(true);
    const next = close(up);
    expect(next.market.listed?.kessler).toBeGreaterThan(0);
    expect(next.market.history.at(-1)!.listed).toBeTruthy();
  });

  it("prüft die Eingaben der neuen Züge", () => {
    expect(parseAction({ type: "stake", move: "buy", listedId: "brenner", amount: 5000 })).toEqual({ type: "stake", move: "buy", listedId: "brenner", amount: 5000 });
    expect(parseAction({ type: "stake", move: "tender", listedId: "brenner", premium: 0.9 })).toBeNull();
    expect(parseAction({ type: "stake", move: "vote", listedId: "brenner", itemId: "dividende", vote: "vielleicht" })).toBeNull();
    expect(parseAction({ type: "consortium", dealId: "club1", move: "join", role: "lead", share: 30, fund: true })).toEqual({ type: "consortium", dealId: "club1", move: "join", role: "lead", share: 30, fund: true });
    expect(parseAction({ type: "consortium", dealId: "club1", move: "join", role: "boss", share: 30 })).toBeNull();
    expect(parseAction({ type: "consortium", dealId: "club1", move: "decide", choice: "pay" })).toBeTruthy();
    expect(parseAction({ type: "consortium", dealId: "club1", move: "exit", kind: "spac" })).toBeNull();
    expect(STAKE.controlPct).toBe(30);
  });
});
