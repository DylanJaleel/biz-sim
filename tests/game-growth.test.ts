import { describe, expect, it } from "vitest";
import { modellVon, raumVon } from "../lib/game/modell";
import { applyAction, exitOfferChance, newGame } from "../lib/game/engine";
import { exitVote } from "../lib/game/captable";
import { activePushes, growthLeverBlocker, growthLeverViews } from "../lib/game/growth-levers";
import { goalsMet, prepBlocker } from "../lib/game/round-prep";
import { applyDelta, potentialGrowth, stepMonth, valuation } from "../lib/game/sim";
import { marktView, mitRaum } from "../lib/game/markt";
import { entryStage, ruleOf40, ventureChecks, ventureEligible, ventureEntryReady } from "../lib/game/venture";
import { GROWTH_LEVER_MAX, GROWTH_LEVERS, LATE_ROUND_REPUTATION, PREP_EXIT_FACTOR, ROUND_PREP_REPUTATION, UNICORN_STAGE } from "../lib/game/venture-config";
import { parseAction } from "../lib/game/validate";
import { lessonOf } from "../lib/game/lessons";
import type { GameAction, GameState, Startup } from "../lib/game/types";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
const find = (state: GameState, id: string) => state.startups.find((x) => x.id === id)!;

/** The player's example: big, profitable, 1,8 % growth a month, not yet on the path. */
function bigFirm(reputation = 50): { state: GameState; s: Startup } {
  const state: GameState = { ...newGame(3), reputation };
  state.month = 30;
  const s = state.startups.find((x) => x.id === "pendelwerk")!;
  s.status = "active";
  s.stake = 12;
  s.joined = 1;
  const revenue = 943_000;
  s.metrics = {
    ...s.metrics,
    revenue,
    growth: 0.018,
    grossMargin: 0.7,
    // EBITDA margin 20 %.
    opex: revenue * 0.5,
    cash: 5_000_000,
    debt: 0,
    topCustomer: 0.15,
    morale: 80,
    axes: { product: 85, market: 85, edge: 80, management: 80, finance: 70 },
  };
  delete s.venture;
  return { state, s };
}

describe("goals that fit the size", () => {
  it("lets the big profitable example firm in through the Rule of 40", () => {
    const { state, s } = bigFirm();
    expect(ruleOf40(s.metrics)).toBeGreaterThan(40);
    const growth = ventureChecks(state, s, 0).find((c) => c.id === "growth")!;
    expect(growth.label).toMatch(/Rule of 40/);
    expect(growth.score).toBe(1);
    expect(ventureEntryReady(state, s)).toBe(true);
    // Worth more than a Serie A: it enters at that level, not at Seed.
    expect(valuation(s.metrics)).toBeGreaterThan(22_000_000);
    expect(entryStage(valuation(s.metrics))).toBe(1);
    const next = act(state, { type: "closeMonth" });
    const path = find(next, s.id).venture!;
    expect(path.stage).toBe(1);
    expect(path.log[0]!.amount).toBe(0);
    expect(next.mails.some((m) => m.subject.includes("Radar"))).toBe(true);
  });

  it("small firms still need real growth early on, the Rule of 40 counts from Serie B", () => {
    const { state, s } = bigFirm();
    s.metrics = { ...s.metrics, revenue: 80_000, opex: 80_000 * 0.3 };
    expect(ruleOf40(s.metrics)).toBeGreaterThan(40);
    const early = ventureChecks(state, s, 1).find((c) => c.id === "growth")!;
    expect(early.label).toBe("Wachstum");
    expect(early.score).toBeLessThan(0.5);
    const late = ventureChecks(state, s, 2).find((c) => c.id === "growth")!;
    expect(late.score).toBe(1);
  });

  it("a loss-making firm does not pass the Rule of 40 with slow growth", () => {
    const { state, s } = bigFirm();
    s.metrics = { ...s.metrics, opex: s.metrics.revenue * 0.9 };
    expect(ruleOf40(s.metrics)).toBeLessThan(40);
    expect(ventureEntryReady(state, s)).toBe(false);
  });
});

describe("growth levers", () => {
  it("cost company cash and days, push growth for months, and fade afterwards", () => {
    const { state, s } = bigFirm();
    s.metrics.growth = 0.01;
    const before = s.metrics.cash;
    const next = act(state, { type: "growthLever", startupId: s.id, lever: "sales" });
    const after = find(next, s.id);
    expect(after.metrics.cash).toBeLessThan(before);
    expect(after.metrics.opex).toBeGreaterThan(s.metrics.opex);
    expect(activePushes(after)).toHaveLength(1);
    expect(next.calendar.length).toBeGreaterThan(state.calendar.length);
    // Same company with and without the push: growth pulls ahead and fades when it ends.
    let pushed: Startup = after;
    let plain: Startup = { ...after, push: [] };
    for (let i = 0; i < GROWTH_LEVERS.sales.months; i++) {
      pushed = stepMonth(pushed).startup;
      plain = stepMonth(plain).startup;
    }
    expect(pushed.metrics.growth).toBeGreaterThan(plain.metrics.growth);
    expect(activePushes(pushed)).toHaveLength(0);
    for (let i = 0; i < 12; i++) {
      pushed = stepMonth(pushed).startup;
      plain = stepMonth(plain).startup;
    }
    expect(Math.abs(pushed.metrics.growth - plain.metrics.growth)).toBeLessThan(0.001);
  });

  it("cannot be stacked without limit", () => {
    const { state, s } = bigFirm();
    let next = act(state, { type: "growthLever", startupId: s.id, lever: "sales" });
    expect(growthLeverBlocker(next, find(next, s.id), "sales")).toMatch(/Läuft noch/);
    next = act(next, { type: "growthLever", startupId: s.id, lever: "launch" });
    expect(activePushes(find(next, s.id))).toHaveLength(GROWTH_LEVER_MAX);
    expect(growthLeverBlocker(next, find(next, s.id), "hire")).toMatch(/Höchstens/);
    expect(() => applyAction(next, { type: "growthLever", startupId: s.id, lever: "hire" })).toThrow(/Höchstens/);
    // After it ran out, the same lever waits for its cooldown.
    const later = { ...next, month: next.month + GROWTH_LEVERS.sales.months };
    later.startups = later.startups.map((x) => (x.id === s.id ? { ...x, push: x.push!.map((p) => ({ ...p, left: 0 })) } : x));
    expect(growthLeverBlocker(later, find(later, s.id), "sales")).toMatch(/Wieder in/);
  });

  it("needs cash in the company and is only for young companies", () => {
    const { state, s } = bigFirm();
    s.metrics.cash = 10_000;
    expect(growthLeverBlocker(state, s, "international")).toMatch(/Kasse/);
    // Family businesses (succession, valued on EBITDA) have no venture ladder and no growth levers.
    expect(ventureEligible({ ...s, metrics: { ...s.metrics, valuedOn: "ebitda" } })).toBe(false);
    s.flags = [...s.flags, "mittelstand"];
    expect(ventureEligible(s)).toBe(false);
    expect(growthLeverViews(state, s)).toEqual([]);
    expect(parseAction({ type: "growthLever", startupId: "pendelwerk", lever: "sales" })).toEqual({ type: "growthLever", startupId: "pendelwerk", lever: "sales" });
    expect(parseAction({ type: "growthLever", startupId: "pendelwerk", lever: "magic" })).toBeNull();
    expect(lessonOf("rule_of_40").title).toBe("Rule of 40");
    expect(lessonOf("wachstumshebel").title.length).toBeGreaterThan(3);
  });
});

function onPathReady(reputation: number) {
  const { state, s } = bigFirm(reputation);
  s.metrics.axes.management = 90;
  s.metrics.morale = 90;
  s.venture = { stage: 2, paper: 70_000_000, since: 24, next: 40, log: [{ stage: 2, month: 24, lead: "Atlas Growth", amount: 12_600_000, post: 70_000_000 }] };
  // A board that decided well (investors look at it in every round).
  for (let i = 0; i < 4; i++) state.items.push({ id: `b${i}`, startupId: s.id, decision: { judgment: "strong" } } as unknown as GameState["items"][number]);
  return { state, s };
}

describe("starting a round yourself", () => {
  it("with every goal met the round starts without a big name, in two months", () => {
    const { state, s } = onPathReady(LATE_ROUND_REPUTATION - 20);
    expect(state.reputation).toBeLessThan(ROUND_PREP_REPUTATION);
    expect(goalsMet(state, s)).toBe(true);
    expect(prepBlocker(state, s, false)).toBeNull();
    const next = act(state, { type: "ventureRound", startupId: s.id, move: "prepare", months: 2, ambition: "market" });
    expect(find(next, s.id).venture!.prep!.due).toBe(state.month + 2);
    // Missing goals: the reputation rule applies again.
    s.metrics.axes.management = 30;
    expect(prepBlocker(state, s, false)).toMatch(/Ruf/);
  });

  it("buyers hold back during the preparation, and the founders want to finish the round", () => {
    const { state, s } = onPathReady(70);
    const without = exitOfferChance(s, 0);
    s.venture!.prep = { target: 3, started: state.month, due: state.month + 2, ambition: "market", pitched: [] };
    expect(exitOfferChance(s, 0)).toBeCloseTo(without * PREP_EXIT_FACTOR, 8);
    const offer = { id: "x1", startupId: s.id, month: state.month, buyer: "Käufer", price: valuation(s.metrics) * 1.3, status: "open" as const };
    const founders = exitVote(offer, s, "no").ballots.filter((b) => b.kind === "founder");
    expect(founders.length).toBeGreaterThan(0);
    for (const b of founders) expect(b.vote).toBe("no");
  });

  it("a failed round does not end the path of a company that earns money", () => {
    let checked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { state, s } = onPathReady(70);
      state.seed = seed;
      state.market = { ...state.market, regime: "crash" };
      s.metrics.axes.management = 50;
      s.venture!.next = state.month + 1;
      const next = act(state, { type: "closeMonth" });
      const path = find(next, s.id).venture!;
      if (next.rounds.some((r) => r.startupId === s.id && r.status === "open")) continue;
      checked++;
      expect(path.ended).toBeUndefined();
      expect(path.log.some((l) => l.down)).toBe(false);
      expect(path.paper).toBe(70_000_000);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("a missed unicorn round is a setback, but good numbers keep the path open", () => {
    let checked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { state, s } = onPathReady(70);
      state.seed = seed;
      state.market = { ...state.market, regime: "crash" };
      s.venture = { ...s.venture!, stage: UNICORN_STAGE - 1, paper: 520_000_000, next: state.month + 1 };
      const next = act(state, { type: "closeMonth" });
      const path = find(next, s.id).venture!;
      if (next.rounds.some((r) => r.startupId === s.id && r.status === "open")) continue;
      checked++;
      expect(path.ended).toBeUndefined();
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("the market of a young company", () => {
  const firm = () => {
    const { state, s } = onPathReady(70);
    // Jedes Geschäftsmodell hat einen anderen Heimatmarkt: Der Umsatz füllt ihn hier gleich weit.
    s.metrics = { ...s.metrics, revenue: 2_500_000 * modellVon(s).raum, growth: 0.03, cash: 50_000_000 };
    return { state, s };
  };

  it("fills up, and opening a new one lifts the ceiling for good", () => {
    const { s } = firm();
    const before = marktView(s)!;
    const opened = applyDelta(s, { raum: 2 });
    const after = marktView(opened)!;
    expect(before.eng).toBe(true);
    expect(after.decke).toBeCloseTo(before.decke * 2, -3);
    expect(potentialGrowth(opened.metrics, raumVon(opened))).toBeGreaterThan(potentialGrowth(s.metrics, raumVon(s)));
  });

  it("the management speaks up once when the market gets tight, not every month", () => {
    const { state, s } = firm();
    let next = act(state, { type: "closeMonth" });
    next = act(next, { type: "closeMonth" });
    expect(next.mails.filter((m) => m.startupId === s.id && m.subject.includes("Markt wird zu klein")).length).toBe(1);
  });

  it("companies that were already big keep growing after loading an older game", () => {
    const { state, s } = firm();
    s.metrics = { ...s.metrics, revenue: 3_000_000 * modellVon(s).raum };
    const raum = mitRaum(state).startups.find((x) => x.id === s.id)!.raum!;
    expect(raum).toBeCloseTo(5, 5);
    expect(mitRaum(mitRaum(state)).startups.find((x) => x.id === s.id)!.raum).toBeCloseTo(raum, 5);
  });
});
