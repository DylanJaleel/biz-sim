import { describe, expect, it } from "vitest";
import { earlyRoundLabel, postMoney, roundTerms } from "../lib/game/captable";
import { applyAction, netWorth, newGame, startupOf, upgradeState } from "../lib/game/engine";
import { boardGuides, putMoneyToWork } from "../lib/game/growth-levers";
import { distributable } from "../lib/game/tax";
import { parseAction } from "../lib/game/validate";
import { ventureView } from "../lib/game/venture";
import { EARLY_DILUTION_MAX, EARLY_PUSH, SEED_POST } from "../lib/game/venture-config";
import type { GameState, Round } from "../lib/game/types";

const base = () => applyAction({ ...newGame(7), cash: 1_000_000 }, { type: "invest", startupId: "pendelwerk" }).state;
/** The board decided something in that month: only then does new money work fully. */
const decided = (state: GameState, month = state.month): GameState => ({
  ...state,
  items: [{ id: "v1", startupId: "pendelwerk", templateId: "x", month, status: "decided", asked: [], pretalks: [], cfo: false, decision: { judgment: "fair" } } as unknown as GameState["items"][number]],
});
const old = (_: GameState, label: string, month: number, amount = 1_400_000, preMoney = 1_100_000): Round => ({
  id: `r-${label}-${month}`, startupId: "pendelwerk", month, status: "closed", label, amount, preMoney, leadId: "isar", lead: "Isar Capital", down: false,
});

describe("early rounds are named after their size", () => {
  it("a small company never raises a Serie A, however many rounds it had", () => {
    const s = startupOf(base(), "pendelwerk");
    const t = roundTerms(s, ["Pre-Seed", "Pre-Seed-Verlängerung"], () => 0.1);
    expect(t.label).toBe("Pre-Seed-Verlängerung");
    expect(earlyRoundLabel(s, SEED_POST, ["Pre-Seed"])).toBe("Seed");
    expect(earlyRoundLabel(s, SEED_POST, ["Seed"])).toBe("Seed-Verlängerung");
  });

  it("investors take at most a third", () => {
    const s = startupOf(base(), "pendelwerk");
    const burning = { ...s, metrics: { ...s.metrics, opex: s.metrics.opex * 4 } };
    const t = roundTerms(burning, [], () => 0.1);
    if (!t.down) expect(t.amount / postMoney(t)).toBeLessThanOrEqual(EARLY_DILUTION_MAX + 0.01);
  });

  it("closing one puts the money to work: more growth and more costs for a year", () => {
    const state = decided(base());
    const s = startupOf(state, "pendelwerk");
    const round: Round = { ...old(state, "Pre-Seed", state.month, 600_000, 2_000_000), status: "open" };
    const next = applyAction({ ...state, rounds: [round] }, { type: "round", roundId: round.id, take: "none", vote: "go" }).state;
    const after = startupOf(next, "pendelwerk");
    if (next.rounds[0]!.status === "closed") {
      expect(after.push?.find((p) => p.id === "runde")).toMatchObject({ left: EARLY_PUSH.months, growth: EARLY_PUSH.growth });
      expect(after.metrics.opex).toBeGreaterThan(s.metrics.opex);
    } else expect(after.push).toBeUndefined();
  });

  it("without a board that decides, most of the money fizzles out", () => {
    const s = startupOf(base(), "pendelwerk");
    const led = putMoneyToWork(s, 600_000, 1, true);
    const alone = putMoneyToWork(s, 600_000, 1, false);
    expect(alone.push![0]!.growth).toBeCloseTo(led.push![0]!.growth * EARLY_PUSH.unguided);
    expect(boardGuides(base(), "pendelwerk")).toBe(false);
    expect(boardGuides(decided(base()), "pendelwerk")).toBe(true);
  });

  it("old saves get the right names once, and the path shows the real rounds", () => {
    const state = decided({ ...base(), month: 14 }, 11);
    const saved = { ...state, rounds: [old(state, "Seed", 2, 300_000, 900_000), old(state, "Serie A", 12)] };
    const up = upgradeState(saved);
    expect(up.rounds.map((r) => r.label)).toEqual(["Pre-Seed", "Seed"]);
    expect(startupOf(up, "pendelwerk").push?.[0]).toMatchObject({ id: "runde", left: EARLY_PUSH.months - 2 });
    expect(upgradeState(up)).toBe(up);
    const v = ventureView(up, startupOf(up, "pendelwerk"));
    expect(v.stage).toBe(0);
    expect(v.stages[0]!.post).toBe(2_500_000);
    expect(v.early.map((r) => r.label)).toEqual(["Pre-Seed", "Seed"]);
  });
});

describe("money between your own holdings", () => {
  const two = (): GameState => ({
    ...newGame(3),
    cash: 5_000,
    holdings: [
      { id: "op", name: "Operativ", since: 0, cash: 10_000_000, capital: 25_000, einlage: 0, profit: 10_000_000, companies: [] },
      { id: "lu", name: "Luxemburg", since: 0, cash: 12_000, capital: 12_000, einlage: 0, profit: 0, companies: [], lux: { substance: true } },
    ],
  });
  const send = (state: GameState, from: string, to: string, amount: number) => applyAction(state, { type: "holding", move: "transfer", holdingId: from, toId: to, amount }).state;

  it("arrives in full, without tax, without days and without touching you", () => {
    const state = two();
    const next = send(state, "op", "lu", 4_000_000);
    expect(next.holdings!.map((h) => h.cash)).toEqual([6_000_000, 4_012_000]);
    expect(next.cash).toBe(5_000);
    expect(next.daysUsed).toBe(state.daysUsed);
    expect(netWorth(next)).toBe(netWorth(state));
  });

  it("is a loan: not payable to you by the borrower, and paid back first", () => {
    let state = send(two(), "op", "lu", 4_000_000);
    expect(distributable(state.holdings![1]!)).toBe(0);
    expect(state.holdings![1]!.owes).toEqual({ op: 4_000_000 });
    state = send(state, "lu", "op", 4_000_000);
    expect(state.holdings![1]!.owes).toEqual({});
    expect(state.holdings![0]!.owes).toBeUndefined();
  });

  it("refuses too much, the same holding and unknown ones", () => {
    expect(() => send(two(), "lu", "op", 1_000_000)).toThrow(/Konto/);
    expect(() => send(two(), "op", "op", 1_000)).toThrow(/anderen/);
    expect(parseAction({ type: "holding", move: "transfer", holdingId: "op", amount: 5 })).toBeNull();
    expect(parseAction({ type: "holding", move: "transfer", holdingId: "op", toId: "lu", amount: 5 })).toHaveProperty("toId", "lu");
  });
});
