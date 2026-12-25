import { buyersOf } from "../lib/game/holdco";
import { describe, expect, it } from "vitest";
import { aktieView, kurstafel, thesen, wartet } from "../lib/boerse-view";
import { beurteile, buchVon, wertJeAktie } from "../lib/game/boerse";
import { depotBrutto, kreditRahmen, schutzWert } from "../lib/game/depotbank";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { LISTED, listedOf, listedPrice, marktIndex } from "../lib/game/market";
import type { ExitOffer, GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (s: GameState, a: GameAction) => applyAction(s, a).state;
const reich = (seed = 5, cash = 60_000_000): GameState => ({ ...newGame(seed), cash });
const monat = (s: GameState) => act(s, { type: "closeMonth" });

describe("Firmen an der Börse", () => {
  it("kennt 25 verschiedene Firmen mit Zahlen, die zum Kurs passen", () => {
    expect(LISTED).toHaveLength(25);
    expect(new Set(LISTED.map((l) => l.id)).size).toBe(25);
    const m = newGame(1).market;
    for (const d of LISTED) expect(wertJeAktie(m, d)).toBeCloseTo(d.price0, 4);
    expect(marktIndex(m)).toBeCloseTo(100, 6);
  });

  it("legt jede Firma einmal im Quartal Zahlen vor, und der Kurs reagiert auf die Überraschung", () => {
    let s = reich(3);
    for (let i = 0; i < 6; i++) s = monat(s);
    for (const d of LISTED) expect(buchVon(s.market, d).q).toHaveLength(2);
    for (const d of LISTED) for (const q of buchVon(s.market, d).q) expect(Math.sign(q.sprung)).toBe(Math.sign(q.ist - q.erwartet));
  });

  it("verrät den Browserseiten weder Trend noch Schmerzgrenze", () => {
    let s = reich(3);
    s = monat(s);
    s.market.gebot = { listedId: "linden", bieter: "Caldera Partners", preis: 30, limit: 33.33, month: s.month, vorher: 24 };
    const text = JSON.stringify([kurstafel(s), aktieView(s, "linden")]);
    expect(text).not.toContain("33.33");
    expect(text).not.toContain("trend");
    expect(text).not.toContain("limit");
  });

  it("lädt alte Spielstände ohne Bücher und schließt den Monat ab", () => {
    const s = reich(8);
    delete s.market.buecher;
    s.market.history = [{ month: 1, prices: s.market.prices, regime: "normal", listed: { brenner: 65 } }];
    const t = monat(s);
    expect(Object.keys(t.market.buecher!)).toHaveLength(25);
    expect(aktieView(t, "isarchip")!.verlauf).toHaveLength(2);
  });
});

describe("Thesen", () => {
  it("wird nach zwölf Monaten an den Zahlen gemessen, nicht am Gewinn", () => {
    let s = act(reich(4), { type: "stake", move: "buy", listedId: "medivia", amount: 1_000_000, these: "wachstum" });
    expect(thesen(s).offen).toHaveLength(1);
    expect(() => act(s, { type: "stake", move: "these", listedId: "medivia", these: "wende" })).toThrow(/läuft schon/);
    for (let i = 0; i < 13; i++) s = monat(s);
    const t = s.market.thesen![0]!;
    expect(t.urteil).toBeDefined();
    const q = buchVon(s.market, listedOf("medivia", s.market)!).q.filter((x) => x.month >= t.month && x.month <= t.urteil!.month);
    expect(t.urteil!.richtig).toBe(q.reduce((n, x) => n + x.ist - x.erwartet, 0) > 0);
    expect((s.market.bilanz?.richtig ?? 0) + (s.market.bilanz?.falsch ?? 0)).toBe(1);
  });

  it("bekommt ihr Urteil auch beim vollständigen Verkauf", () => {
    let s = act(reich(4), { type: "stake", move: "buy", listedId: "linden", amount: 500_000, these: "uebernahme" });
    s = act(s, { type: "stake", move: "block", listedId: "linden" });
    expect(s.market.thesen![0]!.urteil!.richtig).toBe(false);
    expect(s.market.stakes!.linden).toBeUndefined();
  });

  it("nennt Glück beim Namen", () => {
    const s = act(reich(4), { type: "stake", move: "buy", listedId: "linden", amount: 500_000, these: "uebernahme" });
    s.market.listed!.linden = s.market.thesen![0]!.preis * 1.3;
    expect(beurteile(s, s.market.thesen![0]!).text).toContain("Glück");
  });
});

describe("Schutz und Kredit", () => {
  const mitAktien = () => act(reich(6), { type: "stake", move: "buy", listedId: "kessler", amount: 20_000_000 });

  it("zahlt nur den Verlust des Marktes über 10 %", () => {
    let s = mitAktien();
    const vorher = s.cash;
    s = act(s, { type: "depot", move: "schutz", owner: "p", summe: 10_000_000 });
    expect(vorher - s.cash).toBe(130_000);
    expect(() => act(s, { type: "depot", move: "einloesen", owner: "p" })).toThrow(/erst, wenn/);
    s.market.listed = Object.fromEntries(LISTED.map((l) => [l.id, listedPrice(s.market, l.id) * 0.7]));
    expect(schutzWert(s.market, s.market.schutz!.p!)).toBeCloseTo(2_000_000, -4);
    const t = act(s, { type: "depot", move: "einloesen", owner: "p" });
    expect(t.cash).toBeGreaterThan(s.cash + 1_300_000);
    expect(t.market.schutz!.p).toBeUndefined();
  });

  it("verleiht nur bis zum Rahmen und ändert das Vermögen nicht", () => {
    const s = mitAktien();
    const rahmen = kreditRahmen(s, "p");
    expect(rahmen).toBeCloseTo(depotBrutto(s, "p") / 2, -1);
    expect(() => act(s, { type: "depot", move: "kredit", owner: "p", betrag: rahmen + 1 })).toThrow(/höchstens/);
    const t = act(s, { type: "depot", move: "kredit", owner: "p", betrag: rahmen });
    expect(t.cash - s.cash).toBe(rahmen);
    expect(netWorth(t)).toBeCloseTo(netWorth(s), 0);
  });

  it("ruft erst nach Geld und verkauft einen Monat später", () => {
    let s = mitAktien();
    s = act(s, { type: "depot", move: "kredit", owner: "p", betrag: kreditRahmen(s, "p") });
    s.cash = 0;
    s.market.listed = { ...s.market.listed, kessler: listedPrice(s.market, "kessler") * 0.6 };
    s.market.buecher = Object.fromEntries(LISTED.map((d) => [d.id, buchVon(s.market, d)]));
    const aktien = s.market.stakes!.kessler!.shares;
    s = monat(s);
    expect(s.market.kredit!.p!.ruf).toBeDefined();
    expect(s.market.stakes!.kessler!.shares).toBe(aktien);
    expect(wartet(s).some((w) => w.id === "ruf-p" && w.dringend)).toBe(true);
    s.cash = 0;
    s = monat(s);
    expect(s.market.stakes!.kessler!.shares).toBeLessThan(aktien);
    expect(s.market.kredit?.p?.balance ?? 0).toBeLessThanOrEqual(kreditRahmen(s, "p") * 1.15);
  });

  it("tilgt beim Verkauf, was das Depot nicht mehr deckt", () => {
    let s = mitAktien();
    s = act(s, { type: "depot", move: "kredit", owner: "p", betrag: kreditRahmen(s, "p") });
    s = act(s, { type: "stake", move: "block", listedId: "kessler" });
    expect(s.market.kredit?.p).toBeUndefined();
  });
});

describe("Übernahmen mit Gegenspielern", () => {
  const mitGebot = (seed = 9, anteil = 6) => {
    const s = reich(seed, 5_000_000);
    const d = listedOf("bergland", s.market)!;
    s.market.stakes = { bergland: { shares: Math.round((d.shares * anteil) / 100), cost: 40_000_000 * (anteil / 5), owner: "p", since: 1, reported: 5 } };
    s.market.listed = { ...s.market.listed, bergland: 47 };
    s.market.gebot = { listedId: "bergland", bieter: "Shenmao Group", preis: 48, limit: 60, month: s.month, vorher: 40 };
    return s;
  };

  it("kauft dir alles zum gebotenen Preis ab", () => {
    const s = mitGebot();
    const n = s.market.stakes!.bergland!.shares;
    const t = act(s, { type: "gebot", move: "annehmen" });
    expect(t.cash - s.cash).toBeCloseTo(n * 48 * 0.999, -3);
    expect(t.market.stakes!.bergland).toBeUndefined();
  });

  it("legt nach, zieht sich zurück oder setzt sich durch, wenn du mehr verlangst", () => {
    const enden = new Set<string>();
    for (let seed = 1; seed <= 14; seed++) {
      const t = monat(act(mitGebot(seed), { type: "gebot", move: "fordern" }));
      if (t.market.gebot) {
        expect(t.market.gebot.preis).toBeGreaterThan(48);
        expect(t.market.gebot.preis).toBeLessThanOrEqual(60);
        enden.add("mehr");
      } else enden.add(t.market.anker?.bergland ? "uebernommen" : "weg");
    }
    expect(enden.size).toBeGreaterThanOrEqual(2);
  });

  const gefecht = (cash: number) => {
    const s = reich(2, cash);
    const d = listedOf("spielhof", s.market)!;
    s.market.stakes = { spielhof: { shares: Math.round(d.shares * 0.25), cost: 200_000_000, owner: "p", since: 1, reported: 25 } };
    s.market.tender = { listedId: "spielhof", month: s.month, price: 55, minPrice: 52, premium: 0.05, owner: "p", gegen: { name: "Caldera Partners", preis: 58, limit: 58, runde: 1 } };
    return s;
  };

  it("lässt dich erhöhen, und der andere steigt an seiner Grenze aus", () => {
    const s = gefecht(900_000_000);
    expect(() => act(s, { type: "stake", move: "erhoehen", listedId: "spielhof", preis: 58.1 })).toThrow(/mindestens/);
    const t = monat(act(s, { type: "stake", move: "erhoehen", listedId: "spielhof", preis: 62 }));
    expect(t.market.tender).toBeUndefined();
    expect(t.market.stakes!.spielhof!.shares).toBeGreaterThan(s.market.stakes!.spielhof!.shares);
    expect(t.market.anker?.spielhof).toBeUndefined();
  });

  it("gibt die Firma ab, wenn du nicht reagierst, und zahlt dir den Preis, wenn du andienst", () => {
    const s = gefecht(10_000_000);
    const still = monat(s);
    expect(still.market.anker!.spielhof!.name).toBe("Caldera Partners");
    expect(still.market.stakes!.spielhof!.shares).toBe(s.market.stakes!.spielhof!.shares);
    const raus = act(s, { type: "stake", move: "andienen", listedId: "spielhof" });
    expect(raus.market.tender).toBeUndefined();
    expect(raus.cash).toBeGreaterThan(s.cash + 200_000_000);
  });
});

describe("Dein eigener Börsengang", () => {
  const gang = () => {
    let s = act(newGame(7), { type: "invest", startupId: "pendelwerk" });
    const offer: ExitOffer = { id: "x9", startupId: "pendelwerk", month: s.month, buyer: "Börsengang in Frankfurt", price: 120_000_000, status: "open", ipo: true };
    s = act({ ...s, exits: [offer] }, { type: "exit", exitId: "x9", choice: "accept" });
    return s;
  };

  it("bleibt als Aktie sichtbar, ist erst gesperrt und lässt sich danach verkaufen", () => {
    let s = gang();
    expect(s.lockups).toHaveLength(0);
    const st = s.market.stakes!["eigen-pendelwerk"]!;
    expect(st.lock).toBe(s.month + 12);
    expect(st.shares * listedPrice(s.market, "eigen-pendelwerk")).toBeCloseTo(st.cost, -3);
    expect(() => act(s, { type: "stake", move: "block", listedId: "eigen-pendelwerk" })).toThrow(/gesperrt/);
    expect(kreditRahmen(s, "p")).toBe(0);
    for (let i = 0; i < 12; i++) s = monat(s);
    expect(aktieView(s, "eigen-pendelwerk")!.quartale.length).toBeGreaterThanOrEqual(3);
    const t = act(s, { type: "stake", move: "block", listedId: "eigen-pendelwerk" });
    expect(t.cash).toBeGreaterThan(s.cash);
    expect(t.market.eigene).toHaveLength(1);
  });
});

describe("Eingaben", () => {
  it("nimmt nur gültige Züge an", () => {
    expect(parseAction({ type: "depot", move: "kredit", owner: "p", betrag: -5000 })).toEqual({ type: "depot", move: "kredit", owner: "p", betrag: -5000 });
    expect(parseAction({ type: "depot", move: "schutz", owner: "p", summe: -1 })).toBeNull();
    expect(parseAction({ type: "gebot", move: "alles" })).toBeNull();
    expect(parseAction({ type: "stake", move: "buy", listedId: "linden", amount: 5000, these: "quatsch" })).toBeNull();
    expect(parseAction({ type: "stake", move: "erhoehen", listedId: "linden", preis: 31.5 })).toEqual({ type: "stake", move: "erhoehen", listedId: "linden", preis: 31.5 });
  });
});

describe("Kauf mit Geld aus dem Depot", () => {
  it("wer Wertpapiere hat, sieht beim Kauf, was die Bank leiht, und das Geld ist danach wirklich da", () => {
    const s = { ...newGame(4), cash: 2_000_000 };
    expect(buyersOf(s).list[0]!.depot).toBeUndefined();
    const mit = applyAction(s, { type: "trade", assetId: "dividenden", amount: 1_800_000 }).state;
    const d = buyersOf(mit).list[0]!.depot!;
    expect(d.frei).toBeGreaterThan(700_000);
    const nach = applyAction(mit, { type: "depot", move: "kredit", owner: "p", betrag: d.frei }).state;
    expect(nach.cash).toBe(mit.cash + d.frei);
    // Bis zur Nachfrage der Bank bleibt Luft: mindestens ein Viertel Kursverlust.
    expect(1 - d.frei / d.grenze).toBeGreaterThan(0.25);
    expect(buyersOf(nach).list[0]!.depot).toBeUndefined();
  });
});
