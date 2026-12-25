import { resaleValue, vehicleOf } from "@/lib/game/travel";
import { WERT } from "@/lib/game/wagen-regeln";
import { describe, expect, it } from "vitest";
import { applyAction, ctxOf, newGame, upgradeState } from "../lib/game/engine";
import { drawOffers, estateOf, estateRead } from "../lib/game/estate";
import { exitTaxBase } from "../lib/game/abroad";
import { auditChance, perksMonth } from "../lib/game/consumption";
import { structureView } from "../lib/game/holdco";
import { monthDays } from "../lib/game/office";
import { holdingsOf, taxOf, taxYearOf, TAX } from "../lib/game/tax";
import type { HoldingCo } from "../lib/game/tax-types";
import type { GameAction, GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;

function rich(): GameState {
  const s = newGame(5);
  s.cash = 5_000_000;
  s.reputation = 90;
  s.familyOffice = 1;
  s.office = 3;
  return s;
}

function holding(over: Partial<HoldingCo> = {}): HoldingCo {
  return { id: "zh", name: "Mittelstand Holding GmbH", since: 1, cash: 0, capital: 25_000, einlage: 0, profit: 0, companies: [], ...over };
}

const year = (s: GameState) => taxOf(s).years.find((y) => y.year === taxYearOf(s.month))!;
const line = (s: GameState, subject: string, kind: string) => year(s).lines.find((l) => l.subject === subject && l.kind === kind);

describe("Familienholding", () => {
  it("nimmt Ausschüttungen einer Zwischenholding zu 95 % steuerfrei auf", () => {
    let s = rich();
    s.holdings = [holding({ cash: 70_000_000, profit: 60_000_000, einlage: 10_000_000, zwischen: true })];
    s = act(s, { type: "holding", move: "found", variant: "family" });
    const family = holdingsOf(s).find((h) => h.family)!;
    expect(family.name).toBe("Familienholding GmbH");
    s = act(s, { type: "holding", move: "attach", holdingId: "zh" });
    expect(holdingsOf(s).find((h) => h.id === "zh")!.parent).toBe(family.id);
    const privateBefore = s.cash;
    s = act(s, { type: "holding", move: "distribute", holdingId: "zh", amount: 50_000_000 });
    const f = holdingsOf(s).find((h) => h.family)!;
    // The money stays in the family: nothing reaches your account, no withholding tax.
    expect(s.cash).toBe(privateBefore);
    expect(f.cash).toBe(25_000 + 50_000_000);
    const tax = line(s, f.id, "hdiv")!.tax;
    expect(tax).toBe(Math.round(50_000_000 * TAX.taxable8b * TAX.corp));
    expect(tax / 50_000_000).toBeLessThan(0.016);
    expect(f.profit).toBe(50_000_000 - tax);
    // Your contributions to the intermediate holding count towards the family holding (Anteilstausch at book value).
    expect(f.einlage).toBe(10_000_000 + 25_000);
    // Paid on to you, the withholding tax applies once.
    s = act(s, { type: "holding", move: "distribute", holdingId: f.id, amount: 1_000_000 });
    expect(s.cash).toBe(privateBefore + 1_000_000 - Math.round(1_000_000 * TAX.flat));
  });

  it("zeigt die Ebenen im Register-Graph und lehnt eine zweite Familienholding ab", () => {
    let s = rich();
    s.holdings = [holding({ zwischen: true })];
    s = act(s, { type: "holding", move: "found", variant: "family" });
    s = act(s, { type: "holding", move: "attach", holdingId: "zh" });
    const v = structureView(s, 0);
    const zh = v.holdings.find((h) => h.id === "zh")!;
    expect(zh.parent?.name).toBe("Familienholding GmbH");
    expect(v.family?.name).toBe("Familienholding GmbH");
    expect(v.familyBlocker).toMatch(/schon/);
    expect(() => act(s, { type: "holding", move: "found", variant: "family" })).toThrow(/schon/);
  });
});

describe("Immobilie über die Holding", () => {
  it("versteuert Miete in der Holding und den Verkauf auch nach zehn Jahren", () => {
    let s = rich();
    s.holdings = [holding({ id: "fh", name: "Familienholding GmbH", family: true, cash: 20_000_000, profit: 20_000_000 })];
    const e = estateOf(s);
    e.offers = drawOffers(s, s.month);
    e.offersMonth = s.month;
    const offer = e.offers.find((o) => o.kind === "mfh")!;
    const privateBefore = s.cash;
    s = act(s, { type: "estate", move: "buy", offerId: offer.id, ltv: 0, binding: 10, payer: "fh" });
    const p = estateRead(s).owned[0]!;
    expect(p.owner).toBe("fh");
    expect(s.cash).toBe(privateBefore);
    expect(holdingsOf(s)[0]!.cash).toBeLessThan(20_000_000 - offer.price);
    s = act(s, { type: "closeMonth" });
    // Only property and capital, no companies: extended cut, corporate tax without trade tax.
    const rent = line(s, "fh", "hrentk")!;
    expect(rent.gross).toBeGreaterThan(0);
    expect(rent.tax).toBe(Math.round(rent.gross * TAX.kst));
    expect(line(s, "p", "rent")).toBeUndefined();
    // Eleven years later: privately tax-free, in the holding still taxable.
    s.month += 132;
    s.daysUsed = 0;
    s = act(s, { type: "estate", move: "sell", propertyId: p.id });
    expect(line(s, "fh", "hestate")).toBeDefined();
  });

  it("zahlt Gewerbesteuer, wenn die Holding auch Firmen hält", () => {
    let s = rich();
    s.holdings = [holding({ cash: 20_000_000, companies: [s.startups[0]!.id] })];
    const e = estateOf(s);
    e.offers = drawOffers(s, s.month);
    e.offersMonth = s.month;
    const offer = e.offers.find((o) => o.kind === "mfh")!;
    s = act(s, { type: "estate", move: "buy", offerId: offer.id, ltv: 0, binding: 10, payer: "zh" });
    s = act(s, { type: "closeMonth" });
    const rent = line(s, "zh", "hrent")!;
    expect(rent.tax).toBe(Math.round(rent.gross * TAX.corp));
  });
});

describe("Konsum über die Holding", () => {
  it("Dienstwagen: Holding zahlt, du versteuerst monatlich 1 % des Listenpreises", () => {
    let s = rich();
    s.holdings = [holding({ cash: 1_000_000 })];
    const before = s.cash;
    const { price } = vehicleOf("cabrio")!;
    s = act(s, { type: "buyVehicle", vehicleId: "cabrio", payer: "zh" });
    expect(s.cash).toBe(before);
    expect(holdingsOf(s)[0]!.cash).toBe(1_000_000 - price);
    expect(s.garage).toContain("cabrio");
    s = act(s, { type: "closeMonth" });
    const perk = line(s, "p", "perk")!;
    expect(perk.gross).toBe(price * 0.01);
    expect(perk.tax).toBe(Math.round(price * 0.01 * TAX.top));
    // Sold again: the resale value goes back to the holding.
    const wert = resaleValue(s, vehicleOf("cabrio")!);
    expect(wert).toBeLessThan(price * WERT.sport.neu);
    s = act(s, { type: "sellVehicle", vehicleId: "cabrio" });
    expect(holdingsOf(s)[0]!.cash).toBe(1_000_000 - price + wert);
    expect(holdingsOf(s)[0]!.perks ?? []).toHaveLength(0);
  });

  it("Jet über die Holding: Privatanteil wird bei der Prüfung nachversteuert, mit Zinsen und Ruf-Delle", () => {
    const s = rich();
    s.holdings = [holding({ cash: 1_000_000 })];
    const next = act(s, { type: "buyVehicle", vehicleId: "jetkarte", payer: "zh" });
    const h = () => holdingsOf(next)[0]!;
    expect(h().perks?.[0]?.business).toBe(0.3);
    expect(auditChance(h())).toBeGreaterThan(0.2);
    const ctx = ctxOf(next);
    const rep = next.reputation;
    let audited = 0;
    for (let m = next.month; m < next.month + 240 && !audited; m++) {
      perksMonth(ctx, m, []);
      audited = taxOf(next).audits?.length ?? 0;
    }
    expect(audited).toBe(1);
    const debts = taxOf(next).debts.filter((d) => d.kind === "audit");
    expect(debts.map((d) => d.subject).sort()).toEqual(["p", "zh"]);
    // Tax on the hidden distribution plus interest: more than the plain rates.
    const total = debts.reduce((a, d) => a + d.amount, 0);
    expect(total).toBeGreaterThan(0);
    expect(next.reputation).toBeLessThan(rep);
    expect(next.mails.some((m) => m.subject.includes("verdeckte Gewinnausschüttung"))).toBe(true);
    expect(h().perks?.[0]?.vga).toBe(0);
  });
});

describe("Wegzug", () => {
  it("setzt Wegzugsteuer in sieben Raten fest und senkt danach die Steuer auf Ausschüttungen", () => {
    let s = rich();
    s.holdings = [holding({ cash: 40_000_000, profit: 30_000_000, einlage: 9_975_000 })];
    const base = exitTaxBase(s);
    expect(base.gain).toBe(40_000_000 - 25_000 - 9_975_000);
    expect(base.tax).toBe(Math.round(base.gain * TAX.partial * TAX.top));
    const days = monthDays(s);
    s = act(s, { type: "tax", move: "moveCH" });
    const t = taxOf(s);
    expect(t.abroad?.country).toBe("ch");
    const exit = t.debts.filter((d) => d.kind === "exit");
    expect(exit).toHaveLength(7);
    expect(exit.reduce((a, d) => a + d.amount, 0)).toBe(base.tax);
    expect(monthDays(s)).toBe(days - 2);
    const before = s.cash;
    s = act(s, { type: "holding", move: "distribute", holdingId: "zh", amount: 1_000_000 });
    expect(s.cash - before).toBe(1_000_000 - 150_000);
    expect(() => act(s, { type: "tax", move: "moveAE" })).toThrow(/schon/);
  });

  it("Luxemburg ohne Substanz: passive Erträge werden dir zugerechnet", () => {
    let s = rich();
    s = act(s, { type: "holding", move: "found", variant: "lu" });
    const lu = holdingsOf(s).find((h) => h.lux)!;
    expect(lu.lux?.substance).toBe(false);
    lu.cash = 2_000_000;
    s = act(s, { type: "holding", move: "trade", holdingId: lu.id, assetId: "anleihen", amount: 1_000_000 });
    for (let i = 0; i < 4; i++) s = act({ ...s, daysUsed: 0 }, { type: "closeMonth" });
    expect(year(s).lines.some((l) => l.subject === "p" && l.kind === "cfc")).toBe(true);
    s = act({ ...s, daysUsed: 0 }, { type: "holding", move: "substance", holdingId: lu.id });
    expect(holdingsOf(s).find((h) => h.lux)!.lux?.substance).toBe(true);
  });
});

describe("Alte Spielstände und Eingaben", () => {
  it("laden ohne die neuen Felder", () => {
    const old = newGame(2);
    old.holdco = { since: 1, name: "Mittelstand Holding GmbH" };
    const s = upgradeState(JSON.parse(JSON.stringify(old)) as GameState);
    expect(structureView(s, 0).holdings[0]?.family).toBe(false);
    expect(() => act(s, { type: "closeMonth" })).not.toThrow();
  });

  it("prüft die neuen Züge", () => {
    expect(parseAction({ type: "holding", move: "found", variant: "family" })).toEqual({ type: "holding", move: "found", variant: "family" });
    expect(parseAction({ type: "holding", move: "found", variant: "panama" })).toBeNull();
    expect(parseAction({ type: "holding", move: "attach", holdingId: "zh" })).toEqual({ type: "holding", move: "attach", holdingId: "zh" });
    expect(parseAction({ type: "buyVehicle", vehicleId: "coupe", payer: "zh" })).toEqual({ type: "buyVehicle", vehicleId: "coupe", payer: "zh" });
    expect(parseAction({ type: "tax", move: "moveAE" })).toEqual({ type: "tax", move: "moveAE" });
    expect(parseAction({ type: "estate", move: "buy", offerId: "im1-0", ltv: 0.5, binding: 10, payer: "h1" })).toMatchObject({ payer: "h1" });
  });
});
