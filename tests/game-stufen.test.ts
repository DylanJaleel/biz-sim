import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "../lib/game/engine";
import { roundPrepView } from "../lib/game/round-prep";
import { valuation } from "../lib/game/sim";
import { cockpitRow } from "../lib/game/cockpit";
import { growthLeverViews } from "../lib/game/growth-levers";
import { rundenStand, stufeVon, ventureChecks } from "../lib/game/venture";
import { VENTURE_STAGES } from "../lib/game/venture-config";
import type { GameAction, GameState, Startup } from "../lib/game/types";

// Eine Leiter für alle Startups: Stufe nach Größe, Ziele der echten nächsten Runde, und wer sie erfüllt, kann sofort los.

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
const find = (state: GameState, id: string) => state.startups.find((x) => x.id === id)!;

function firma(revenue: number, growth: number): { state: GameState; s: Startup } {
  const state: GameState = { ...newGame(3), reputation: 60, month: 30 };
  const s = state.startups.find((x) => x.id === "pendelwerk")!;
  Object.assign(s, { status: "active", stake: 30, joined: 29, flags: [], board: s.board });
  delete s.venture;
  s.metrics = { ...s.metrics, revenue, growth, topCustomer: 0.1, grossMargin: 0.8, opex: revenue, cash: 900_000, axes: { ...s.metrics.axes, product: 80, market: 75, management: 75, finance: 75 } };
  state.rounds = [];
  state.items = [{ ...(state.items[0] as object), id: "x", startupId: s.id, status: "done", month: 28, decision: { judgment: "strong" } } as never];
  return { state, s };
}

describe("Wachstumspfad", () => {
  it("die Firma aus der Meldung: 6 Mio. € wert, 6,6 % Wachstum, ohne Runde ist Seed und zielt auf die Serie A", () => {
    const { state, s } = firma(69_811, 0.066);
    expect(valuation(s.metrics)).toBeGreaterThan(2_500_000);
    expect(rundenStand(state, s)!.stufe).toBe("Seed");
    const v = roundPrepView(state, s, 20)!;
    expect(v.label).toBe("Serie A");
    // Kein erfülltes Ziel ohne Knopf: Was fehlt, ist sichtbar, und vorbereiten geht trotzdem.
    expect(v.checks.find((c) => c.id === "revenue")!.score).toBeLessThan(1);
    expect(v.blocker).toBeNull();
  });

  it("alle Ziele erfüllt: Die Runde startet sofort, auch bei einer frisch gekauften Firma, und das Angebot kommt zum Monatsende", () => {
    let da = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { state, s } = firma(130_000, 0.06);
      state.seed = seed;
      expect(rundenStand(state, s)!.bereit).toBe("Serie A");
      expect(cockpitRow(state, s).step?.label).toBe("Serie A anstoßen");
      const v = roundPrepView(state, s, 20)!;
      expect(v.ready).toBe(true);
      expect(v.chance.selbst).toBeGreaterThan(0.8);
      expect(v.months[0]!.value).toBe(1);
      const los = act(state, { type: "ventureRound", startupId: s.id, move: "prepare", months: 1, ambition: "market" });
      expect(find(los, s.id).venture!.prep!.due).toBe(31);
      const nach = act(los, { type: "closeMonth" });
      const runde = nach.rounds.find((r) => r.startupId === s.id && r.venture === 1);
      if (!runde) continue;
      da += 1;
      // Der Preis passt zu den Zahlen: höchstens das Dreifache.
      expect(runde.preMoney + runde.amount).toBeLessThanOrEqual(Math.max(11_000_000, valuation(find(nach, s.id).metrics) * 3.1));
    }
    expect(da).toBeGreaterThanOrEqual(9);
  });

  it("Pre-Seed: Seed-Runde selbst anstoßen, das Angebot liegt sofort da und macht sie zur Seed-Firma", () => {
    const { state, s } = firma(20_000, 0.05);
    s.metrics.axes = { ...s.metrics.axes, product: 55, market: 50 };
    for (let r = 20_000; valuation(s.metrics) < 1_600_000; r += 2_000) s.metrics.revenue = r;
    expect(valuation(s.metrics)).toBeLessThan(2_500_000);
    expect(stufeVon(state, s)).toBe(-1);
    expect(roundPrepView(state, s, 20)!.seed).toBe(true);
    const nach = act(state, { type: "ventureRound", startupId: s.id, move: "prepare" });
    const runde = nach.rounds.find((r) => r.startupId === s.id && r.status === "open")!;
    expect(runde.label).toBe("Seed");
    expect(runde.preMoney + runde.amount).toBeGreaterThanOrEqual(2_490_000);
    expect(runde.amount / (runde.preMoney + runde.amount)).toBeLessThan(0.26);
  });

  it("gleich große Firmen stehen auf derselben Stufe, egal wie sie dorthin kamen", () => {
    const a = firma(900_000, 0.03);
    const b = firma(900_000, 0.03);
    b.s.venture = { stage: 0, paper: 6_000_000, since: 10, next: 40, log: [] };
    expect(stufeVon(a.state, a.s)).toBe(stufeVon(b.state, b.s));
    expect(stufeVon(a.state, a.s)).toBeGreaterThanOrEqual(1);
    expect(ventureChecks(b.state, b.s).find((c) => c.id === "revenue")!.target).toBe(ventureChecks(a.state, a.s).find((c) => c.id === "revenue")!.target);
    expect(VENTURE_STAGES[stufeVon(a.state, a.s)]!.post).toBeLessThanOrEqual(valuation(a.s.metrics));
  });

  it("Hebel sagen, wobei sie helfen, und ein leerer Markt wird nicht als Problem verkauft", () => {
    const { state, s } = firma(69_811, 0.066);
    s.metrics.axes.product = 50;
    const v = growthLeverViews(state, s);
    expect(v.find((l) => l.id === "launch")!.hilft).toContain("Produkt");
    expect(v[0]!.hilft).not.toBeNull();
    expect(v.find((l) => l.id === "international")!.hilft).toBeNull();
    expect(v.find((l) => l.id === "international")!.unnoetig).toContain("%");
  });
});
