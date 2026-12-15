import { describe, expect, it } from "vitest";
import { applyAction, ctxOf, newGame } from "../lib/game/engine";
import { holdingOf, holdingsOf, monthOf, deadlineOf, distribute, fileTaxes, saleTax, taxMonth, taxOf, taxYearOf, withhold, calIndex, taxLiability, TAX } from "../lib/game/tax";
import type { GameAction, GameState, IncomeLines } from "../lib/game/types";
import type { HoldingCo } from "../lib/game/tax-types";
import { parseAction } from "../lib/game/validate";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
const income = (): IncomeLines => ({ consulting: 0, boardFees: 0, payouts: 0, living: 0, interest: 0 }) as IncomeLines;

function game(cash = 3_000_000): GameState {
  return { ...newGame(7), cash };
}

function holding(over: Partial<HoldingCo> = {}): HoldingCo {
  return { id: "h1", name: "Test Holding GmbH", since: 1, cash: 0, capital: 25_000, einlage: 0, profit: 0, companies: [], ...over };
}

describe("tax calendar", () => {
  it("counts the calendar year: month 1 is October of year 1, January starts year 2", () => {
    expect(taxYearOf(1)).toBe(1);
    expect(taxYearOf(3)).toBe(1);
    expect(taxYearOf(4)).toBe(2);
    expect(calIndex(1)).toBe(9);
    expect(monthOf(2, 2)).toBe(6);
    // Declaration for year 1: end of July of year 2.
    expect(deadlineOf(1)).toBe(10);
    expect(calIndex(deadlineOf(1))).toBe(TAX.deadline);
  });
});

describe("withholding tax", () => {
  it("takes 26.375 % of depot gains and nets losses through the loss pot", () => {
    const s = game();
    expect(withhold(s, "depot", 10_000)).toBe(2638);
    expect(withhold(s, "depot", -4_000)).toBe(0);
    expect(taxOf(s).lossPot).toBe(4_000);
    expect(withhold(s, "depot", 10_000)).toBe(1583);
    expect(taxOf(s).lossPot).toBe(0);
  });
});

describe("sale tax", () => {
  it("taxes a private stake of 1 % or more with 60 % at the personal rate", () => {
    const s = game();
    const c = { ...s.startups[0]!, stake: 10, playerCost: 100_000 };
    const st = saleTax(s, c, 1_100_000);
    expect(st.subject).toBe("p");
    expect(st.kind).toBe("stake");
    expect(st.tax).toBe(Math.round(1_000_000 * TAX.partial * TAX.top));
  });

  it("taxes the same sale in a holding at about 1.5 % (§ 8b KStG)", () => {
    const s = game();
    const c = { ...s.startups[0]!, stake: 10, playerCost: 100_000 };
    s.holdings = [holding({ companies: [c.id] })];
    const st = saleTax(s, c, 1_100_000);
    expect(st.holding).toBe("Test Holding GmbH");
    expect(st.tax).toBeCloseTo(1_000_000 * TAX.taxable8b * TAX.corp, -1);
    expect(st.tax).toBeLessThan(st.privateTax / 10);
  });

  it("taxes the contribution gain privately when the holding sells within seven years", () => {
    const s = game();
    const c = { ...s.startups[0]!, stake: 10, playerCost: 100_000 };
    s.holdings = [holding({ companies: [c.id], contributed: { [c.id]: { month: s.month, value: 600_000, basis: 100_000 } } })];
    const now = saleTax(s, c, 1_100_000);
    expect(now.lockGain).toBe(500_000);
    expect(now.lockTax).toBe(Math.round(500_000 * TAX.partial * TAX.top));
    expect(now.gain).toBe(500_000);
    // Each full year one seventh less; after seven years nothing.
    expect(saleTax({ ...s, month: s.month + 36 }, c, 1_100_000).lockGain).toBe(Math.round((500_000 * 4) / 7));
    expect(saleTax({ ...s, month: s.month + TAX.lock }, c, 1_100_000).lockGain).toBe(0);
  });
});

describe("holding distribution", () => {
  it("pays out profits with withholding tax first, then contributions tax-free", () => {
    const s = game(0);
    s.holdings = [holding({ cash: 100_000, profit: 30_000, einlage: 50_000 })];
    const r = distribute(s, "h1", 60_000);
    expect(r.taxable).toBe(30_000);
    expect(r.tax).toBe(Math.round(30_000 * TAX.flat));
    expect(s.cash).toBe(60_000 - r.tax);
    expect(s.holdings[0]!.einlage).toBe(20_000);
    expect(s.holdings[0]!.profit).toBe(0);
  });
});

describe("surcharges and assessments", () => {
  it("debits a due debt when the money is there, otherwise 1 % surcharge per month begun", () => {
    const s = game(0);
    const t = taxOf(s);
    t.debts.push({ id: "d1", subject: "p", kind: "assessment", year: 1, amount: 10_049, open: 10_049, surcharge: 0, due: s.month });
    taxMonth(ctxOf(s), s.month, income(), []);
    expect(t.debts[0]!.surcharge).toBe(100);
    expect(s.mails.some((m) => m.subject.startsWith("Mahnung"))).toBe(true);
    taxMonth(ctxOf(s), s.month + 1, income(), []);
    expect(t.debts[0]!.surcharge).toBe(200);
    s.cash = 20_000;
    const lines = income();
    taxMonth(ctxOf(s), s.month + 2, lines, []);
    expect(t.debts[0]!.paid).toBe(s.month + 2);
    expect(s.cash).toBe(20_000 - 10_249);
    expect(lines.taxes).toBe(-10_249);
  });

  it("charges the delay surcharge after the July deadline, at least 25 € a month", () => {
    const s = game();
    const t = taxOf(s);
    t.years.push({ year: 1, lines: [{ subject: "p", kind: "stake", gross: 0, base: 0, tax: 100_000 }] });
    taxMonth(ctxOf(s), deadlineOf(1), income(), []);
    expect(t.years[0]!.late ?? 0).toBe(0);
    taxMonth(ctxOf(s), deadlineOf(1) + 1, income(), []);
    expect(t.years[0]!.late).toBe(250);
    t.years[0]!.lines[0]!.tax = 1_000;
    taxMonth(ctxOf(s), deadlineOf(1) + 2, income(), []);
    expect(t.years[0]!.late).toBe(275);
  });

  it("sets the tax with the assessment a month after filing and nets the prepayments", () => {
    const s = game();
    s.month = monthOf(2, 3); // April of year 2
    const t = taxOf(s);
    t.years.push({ year: 1, lines: [{ subject: "p", kind: "stake", gross: 100_000, base: 60_000, tax: 28_485 }] });
    t.debts.push({ id: "v1", subject: "p", kind: "prepay", year: 1, amount: 8_485, open: 0, surcharge: 0, due: 3, paid: 3 });
    fileTaxes(ctxOf(s), "self");
    expect(t.years[0]!.filed).toBe(s.month);
    taxMonth(ctxOf(s), s.month + 1, income(), []);
    expect(t.years[0]!.assessed).toBe(s.month + 1);
    const due = t.debts.find((d) => d.kind === "assessment")!;
    expect(due.amount).toBe(20_000);
    expect(due.due).toBe(s.month + 2);
    expect(t.prepay?.p).toBe(Math.round(28_485 / 4));
    expect(s.mails.some((m) => m.subject === "Steuerbescheid für Jahr 1")).toBe(true);
    expect(taxLiability(s)).toBe(20_000);
  });

  it("raises a prepayment for the 10th of March, June, September and December", () => {
    const s = game();
    const t = taxOf(s);
    t.prepay = { p: 5_000 };
    const feb = monthOf(2, 1);
    taxMonth(ctxOf(s), feb, income(), []);
    const d = t.debts.find((x) => x.kind === "prepay")!;
    expect(d.due).toBe(feb + 1);
    expect(calIndex(d.due)).toBe(2);
    expect(d.amount).toBe(5_000);
  });
});

describe("holdings", () => {
  it("parses the new moves", () => {
    expect(parseAction({ type: "tax", move: "file" })).toEqual({ type: "tax", move: "file" });
    expect(parseAction({ type: "tax", move: "steal" })).toBeNull();
    expect(parseAction({ type: "holding", move: "found" })).toEqual({ type: "holding", move: "found" });
    expect(parseAction({ type: "holding", move: "assign", holdingId: "h1", startupId: "pendelwerk" })).toEqual({ type: "holding", move: "assign", holdingId: "h1", startupId: "pendelwerk" });
  });

  it("buys new companies through the buying holding, which pays first", () => {
    let s = act(game(), { type: "holding", move: "found" });
    const h = holdingsOf(s)[0]!;
    expect(h.cash).toBe(25_000);
    expect(h.buyer).toBe(true);
    const before = s.cash;
    s = act(s, { type: "invest", startupId: "pendelwerk" });
    const after = holdingsOf(s)[0]!;
    expect(holdingOf(s, "pendelwerk")?.id).toBe(h.id);
    expect(after.cash).toBe(0);
    // Your part of the ticket counts as contribution and comes back tax-free.
    expect(after.einlage).toBe(before - s.cash);
  });

  it("hangs a private company into a holding at book value", () => {
    let s = act(game(), { type: "invest", startupId: "pendelwerk" });
    s = act(s, { type: "holding", move: "found" });
    const h = holdingsOf(s)[0]!;
    s = act(s, { type: "holding", move: "assign", holdingId: h.id, startupId: "pendelwerk" });
    const held = holdingsOf(s)[0]!;
    expect(held.companies).toContain("pendelwerk");
    expect(held.contributed?.pendelwerk?.month).toBe(s.month);
    expect(() => act(s, { type: "holding", move: "assign", holdingId: h.id, startupId: "pendelwerk" })).toThrow();
  });
});
