import { describe, expect, it } from "vitest";
import { applyAction, ctxOf, netWorth, newGame, upgradeState } from "../lib/game/engine";
import {
  COVENANT_ICR,
  drawPremiumOffers,
  estateMonth,
  estateOf,
  estateRead,
  extendedCut,
  payingShare,
  PREMIUM_WORTH,
  propertyValue,
  RELET,
} from "../lib/game/estate";
import { altMonth, altOf, altRead, altValue, ALT, drawAltOffers, infraValue, recoveryOf } from "../lib/game/alternatives";
import { holdingValue } from "../lib/game/holdco";
import { holdingsOf, taxOf, taxYearOf, TAX } from "../lib/game/tax";
import type { HoldingCo } from "../lib/game/tax-types";
import type { GameAction, GameState, IncomeLines } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import type { Property } from "../lib/game/wealth-types";

const act = (state: GameState, action: GameAction) => applyAction({ ...state, daysUsed: 0 }, action).state;
const income = (): IncomeLines => ({ consulting: 0, boardFees: 0, payouts: 0, living: 0, interest: 0 });
const year = (s: GameState) => taxOf(s).years.find((y) => y.year === taxYearOf(s.month));
const line = (s: GameState, subject: string, kind: string) => year(s)?.lines.find((l) => l.subject === subject && l.kind === kind);

function rich(seed = 4): GameState {
  const s = newGame(seed);
  s.cash = 400_000_000;
  s.reputation = 80;
  s.familyOffice = 1;
  s.office = 3;
  return s;
}

function holding(over: Partial<HoldingCo> = {}): HoldingCo {
  return { id: "fh", name: "Familienholding GmbH", since: 1, cash: 300_000_000, capital: 25_000, einlage: 0, profit: 0, companies: [], family: true, ...over };
}

/** Buys the first large object (of a kind, if given) from this quarter's premium offers. */
function buyPremium(s: GameState, ltv = 0, kind?: string, payer?: string): { s: GameState; p: Property } {
  const e = estateOf(s);
  e.offers = drawPremiumOffers(s, s.month);
  for (let m = s.month + 3; kind && !e.offers.some((o) => o.kind === kind); m += 3) e.offers = drawPremiumOffers(s, m).map((o) => ({ ...o, expires: s.month + 2 }));
  e.offersMonth = s.month;
  const offer = e.offers.find((o) => !kind || o.kind === kind)!;
  const next = act(s, { type: "estate", move: "buy", offerId: offer.id, ltv, binding: 10, ...(payer ? { payer } : {}) });
  return { s: next, p: estateRead(next).owned.at(-1)! };
}

function runEstate(s: GameState, months: number): string[] {
  const ctx = ctxOf(s);
  const notes: string[] = [];
  for (let i = 0; i < months; i++) {
    estateMonth(ctx, s.month, income(), notes);
    s.month += 1;
  }
  return notes;
}

describe("Große Objekte mit Ankermieter", () => {
  it("erscheinen erst ab 20 Mio. € oder mit Family Office", () => {
    const poor = newGame(4);
    poor.cash = 5_000_000;
    const e = estateOf(poor);
    e.offers = drawPremiumOffers(poor, poor.month);
    expect(() => act(poor, { type: "estate", move: "buy", offerId: e.offers[0]!.id, ltv: 0, binding: 10 })).toThrow(/20 Mio/);
    const { p } = buyPremium(rich());
    expect(p.lease).toBeDefined();
    expect(p.anchorShare).toBeGreaterThan(0);
    expect(PREMIUM_WORTH).toBe(20_000_000);
  });

  it("Vertragsende: mal verlängert der Anker, mal zieht er aus und der Wert sinkt", () => {
    let renewed = 0;
    let left = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const { s, p } = buyPremium(rich(seed));
      const valueBefore = propertyValue(p, s.month);
      p.lease!.until = s.month;
      runEstate(s, 1);
      const after = estateRead(s).owned[0]!;
      if (after.lease) {
        renewed++;
        expect(after.lease.until).toBeGreaterThan(s.month + 48);
      } else {
        left++;
        expect(propertyValue(after, s.month)).toBeLessThan(valueBefore * 0.9);
        expect(payingShare(after, s.month)).toBeLessThan(1 - (after.anchorShare ?? 0) + 0.01);
        expect(s.mails.some((m) => m.subject.includes("zieht aus"))).toBe(true);
      }
    }
    expect(renewed).toBeGreaterThan(0);
    expect(left).toBeGreaterThan(0);
  });

  it("Mietausfall: Makler kostet Provision, findet nach Monaten einen Anker mit mietfreier Zeit", () => {
    let { s, p } = buyPremium(rich(), 0, "buero");
    const share = p.anchorShare!;
    delete estateOf(s).owned[0]!.lease;
    const cash = s.cash;
    s = act(s, { type: "estate", move: "relet", propertyId: p.id });
    p = estateRead(s).owned[0]!;
    expect(s.cash).toBeLessThan(cash);
    expect(p.letting).toBeDefined();
    expect(() => act(s, { type: "estate", move: "relet", propertyId: p.id })).toThrow(/sucht schon/);
    runEstate(s, 12);
    p = estateRead(s).owned[0]!;
    expect(p.lease).toBeDefined();
    expect(p.lease!.free).toBeDefined();
    // Rent-free months: the anchor occupies the floor but does not pay yet.
    expect(payingShare(p, p.lease!.free!)).toBeLessThan(payingShare(p, p.lease!.free! + 1));
    expect(payingShare(p, p.lease!.free! + 1)).toBeGreaterThan(share);
    expect(RELET.free).toBe(6);
  });

  it("Repositionierung beendet die Branchenkrise und bringt einen neuen Anker", () => {
    let { s, p } = buyPremium(rich(), 0, "center");
    const owned = estateOf(s).owned[0]!;
    delete owned.lease;
    owned.shock = { until: s.month + 24, label: "Krise im Einzelhandel" };
    owned.condition = 5;
    s = act(s, { type: "estate", move: "renovate", propertyId: p.id });
    runEstate(s, 8);
    p = estateRead(s).owned[0]!;
    expect(p.shock).toBeUndefined();
    expect(p.lease?.grade).toMatch(/A|B/);
  });

  it("Covenant: fällt die Zinsdeckung, verlangt die Bank eine Sondertilgung", () => {
    const { s, p } = buyPremium(rich(), 0.55, "buero");
    const loan = p.loan!.balance;
    delete estateOf(s).owned[0]!.lease;
    while (s.month % 3 !== 0) s.month += 1;
    runEstate(s, 1);
    const after = estateRead(s).owned[0]!;
    expect(after.loan!.balance).toBeLessThan(loan);
    // At most a quarter at once (plus the regular repayment of the month).
    expect(after.loan!.balance).toBeGreaterThanOrEqual(Math.round(loan * 0.75) - p.loan!.payment);
    expect(s.mails.some((m) => m.subject.startsWith("Covenant gebrochen"))).toBe(true);
    expect(COVENANT_ICR).toBeGreaterThan(1);
  });
});

describe("Infrastruktur", () => {
  function withAlt(s: GameState): GameState {
    const a = altOf(s);
    const o = drawAltOffers(s, s.month);
    a.infraOffers = o.infra;
    a.creditOffers = o.credit;
    a.offersMonth = s.month;
    return s;
  }

  it("schüttet monatlich aus, versteuert nach Abschreibung und zählt zum Vermögen", () => {
    let s = withAlt(rich());
    const offer = altRead(s).infraOffers.find((o) => o.kind === "wind")!;
    const before = netWorth(s);
    s = act(s, { type: "alt", move: "infra", offerId: offer.id });
    const stake = altRead(s).infra[0]!;
    expect(altValue(s)).toBe(infraValue(s, stake));
    // Only the purchase costs leave the net worth.
    expect(netWorth(s)).toBeCloseTo(before - stake.costs, -3);
    const cash = s.cash;
    const inc = income();
    altMonth(ctxOf(s), s.month, inc, []);
    const got = s.cash - cash;
    expect(got).toBeGreaterThan(((offer.price * offer.yield) / 12) * 0.2);
    expect(got).toBeLessThan(((offer.price * offer.yield) / 12) * 1.6);
    expect(inc.anlagen).toBe(Math.round(got));
    const l = line(s, "p", "infra")!;
    expect(l.gross).toBeCloseTo(got - (stake.price + stake.costs) / (ALT.afaYears * 12), -1);
    expect(l.tax).toBe(Math.round(l.gross * TAX.top));
  });

  it("in der Holding: Körperschaftsteuer, Wert der Holding, keine erweiterte Kürzung mehr", () => {
    let s = withAlt(rich());
    s.holdings = [holding()];
    expect(extendedCut(s, "fh")).toBe(true);
    const offer = altRead(s).infraOffers.find((o) => o.kind === "solar")!;
    const cash = s.cash;
    s = act(s, { type: "alt", move: "infra", offerId: offer.id, payer: "fh" });
    expect(s.cash).toBe(cash);
    expect(extendedCut(s, "fh")).toBe(false);
    const h = holdingsOf(s)[0]!;
    expect(holdingValue(s, h)).toBe(Math.round(h.cash + infraValue(s, altRead(s).infra[0]!)));
    altMonth(ctxOf(s), s.month, income(), []);
    const l = line(s, "fh", "hinfra")!;
    expect(l.tax).toBe(Math.round(l.gross * TAX.corp));
    expect(line(s, "p", "infra")).toBeUndefined();
  });
});

describe("Private Credit", () => {
  function withCredit(s: GameState): GameState {
    const a = altOf(s);
    a.creditOffers = drawAltOffers(s, s.month).credit;
    a.offersMonth = s.month;
    return s;
  }

  it("Zinsen: privat Abgeltungsteuer (veranlagt), in der Holding Körperschaftsteuer", () => {
    let s = withCredit(rich());
    s.holdings = [holding()];
    const [o1, o2] = altRead(s).creditOffers;
    s = act(s, { type: "alt", move: "credit", offerId: o1!.id });
    s = act(s, { type: "alt", move: "credit", offerId: o2!.id, payer: "fh" });
    const loans = altRead(s).credits;
    loans.forEach((c) => (c.grade = "A"));
    s.market.regime = "boom";
    altMonth(ctxOf(s), s.month, income(), []);
    const priv = line(s, "p", "loan");
    const corp = line(s, "fh", "hloan");
    // With grade A in a boom a default in the first month is very unlikely; if it happens, there is no interest.
    if (altRead(s).credits.find((c) => !c.owner)?.workout === undefined) {
      expect(priv!.gross).toBe(Math.round((o1!.amount * o1!.rate) / 12));
      expect(priv!.tax).toBe(Math.round(priv!.gross * TAX.flat));
    }
    if (altRead(s).credits.find((c) => c.owner)?.workout === undefined) expect(corp!.tax).toBe(Math.round(corp!.gross * TAX.corp));
  });

  it("Ausfall: Sicherheit wird verwertet, Verlust mindert die Steuer, Rückzahlung am Ende", () => {
    let s = withCredit(rich(7));
    const offer = altRead(s).creditOffers[0]!;
    s = act(s, { type: "alt", move: "credit", offerId: offer.id });
    const c = altOf(s).credits[0]!;
    c.grade = "D";
    c.until = s.month + 600;
    s.market.regime = "crash";
    const ctx = ctxOf(s);
    let m = s.month;
    while (altRead(s).credits[0]?.workout === undefined && m < s.month + 400) altMonth(ctx, m++, income(), []);
    const loan = altRead(s).credits[0]!;
    expect(loan.workout).toBe(m - 1 + ALT.workout);
    // In the workout the loan counts at the expected recovery.
    expect(altValue(s)).toBe(Math.round(loan.amount * recoveryOf(loan)));
    const cash = s.cash;
    for (let i = 0; i < ALT.workout + 1; i++) altMonth(ctx, m++, income(), []);
    expect(altRead(s).credits).toHaveLength(0);
    const back = s.cash - cash;
    expect(back).toBeGreaterThan(0);
    expect(back).toBeLessThanOrEqual(loan.amount);
    expect(altRead(s).record.losses).toBe(loan.amount - back);
    expect(s.mails.some((x) => x.subject.startsWith("Verwertung abgeschlossen"))).toBe(true);
  });

  it("zahlt am Ende der Laufzeit zurück", () => {
    let s = withCredit(rich());
    const offer = altRead(s).creditOffers[0]!;
    s = act(s, { type: "alt", move: "credit", offerId: offer.id });
    const c = altOf(s).credits[0]!;
    c.grade = "A";
    c.until = s.month;
    s.market.regime = "boom";
    const cash = s.cash;
    altMonth(ctxOf(s), s.month, income(), []);
    if (altRead(s).record.defaults === 0) {
      expect(altRead(s).credits).toHaveLength(0);
      expect(s.cash - cash).toBe(offer.amount + (offer.amount * offer.rate) / 12);
    }
  });
});

describe("Alte Spielstände und Eingaben", () => {
  it("laden ohne die neuen Felder und schließen Monate ab", () => {
    const old = newGame(2);
    old.cash = 30_000_000;
    const s = upgradeState(JSON.parse(JSON.stringify(old)) as GameState);
    expect(altValue(s)).toBe(0);
    let next = act(s, { type: "closeMonth" });
    next = act(next, { type: "closeMonth" });
    expect(altRead(next).infraOffers.length).toBe(3);
    expect(estateRead(next).offers.some((o) => o.lease)).toBe(true);
  });

  it("prüft die neuen Züge", () => {
    expect(parseAction({ type: "alt", move: "infra", offerId: "if1-0", payer: "fh" })).toEqual({ type: "alt", move: "infra", offerId: "if1-0", payer: "fh" });
    expect(parseAction({ type: "alt", move: "credit", offerId: "pc1-0" })).toEqual({ type: "alt", move: "credit", offerId: "pc1-0" });
    expect(parseAction({ type: "alt", move: "sellInfra", stakeId: "if3" })).toEqual({ type: "alt", move: "sellInfra", stakeId: "if3" });
    expect(parseAction({ type: "estate", move: "relet", propertyId: "im2" })).toEqual({ type: "estate", move: "relet", propertyId: "im2" });
    expect(parseAction({ type: "alt", move: "steal", offerId: "x" })).toBeNull();
  });
});
