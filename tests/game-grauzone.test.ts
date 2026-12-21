import { describe, expect, it } from "vitest";
import { expertBot, runBot } from "../lib/game/bots";
import { applyAction, ctxOf, GameRuleError, netWorth, newGame } from "../lib/game/engine";
import { GRAY, grayOf, grayRead, grayMonth, politicsOptions, selfReportCost, traceSum, type GrayOffer, type GrayTrace } from "../lib/game/grauzone";
import { offerStartup, STARTUPS } from "../lib/game/startups";
import { trophyOf } from "../lib/game/trophies";
import type { GameAction, GameState, IncomeLines } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
const income = (): IncomeLines => ({ consulting: 0, boardFees: 0, payouts: 0, living: 0, interest: 0 }) as IncomeLines;

/** Month 8 with an active Pendelwerk and its first agenda item. */
function game(): GameState {
  let state = newGame(7);
  state = act(state, { type: "dd", startupId: "pendelwerk" });
  state = act(state, { type: "invest", startupId: "pendelwerk" });
  state = act(state, { type: "closeMonth" });
  return { ...state, month: 8, cash: 1_000_000 };
}

function withOffer(state: GameState, offer: Omit<GrayOffer, "id" | "month" | "from" | "title" | "text">): GameState {
  const s = structuredClone(state);
  grayOf(s).offers.push({ id: "o1", month: s.month, from: "Test", title: "Angebot", text: "", ...offer });
  return s;
}

function trace(over: Partial<GrayTrace> = {}): GrayTrace {
  return { id: "t1", kind: "bribe", label: "Test", month: 8, weight: 40, gain: 100_000, ...over };
}

describe("the six grey moves each bring an advantage and leave a trace", () => {
  it("a bribe pays at once and binds your vote", () => {
    const base = game();
    const item = base.items.find((i) => i.status === "open")!;
    const s = act(withOffer(base, { kind: "bribe", gain: 50_000, ref: item.id }), { type: "gray", move: "accept", offerId: "o1" });
    expect(s.cash).toBe(base.cash + 50_000);
    expect(grayRead(s).traces.map((t) => t.kind)).toEqual(["bribe"]);
    expect(grayRead(s).bound).toContain(item.id);
    expect(() => act(s, { type: "meeting", itemId: item.id, argument: null, vote: "no" })).toThrow(GameRuleError);
  });

  it("insider trading pays more and is checked more closely in large volume", () => {
    const base = withOffer(game(), { kind: "insider", gain: 5_000, ref: "pendelwerk", volume: 20_000 });
    const small = act(base, { type: "gray", move: "accept", offerId: "o1", size: "small" });
    const large = act(base, { type: "gray", move: "accept", offerId: "o1", size: "large" });
    expect(small.cash - base.cash).toBe(5_000);
    expect(large.cash - base.cash).toBe(20_000);
    expect(grayRead(large).traces[0]!.weight).toBeGreaterThan(grayRead(small).traces[0]!.weight);
    expect(grayRead(large).traces[0]!.check).toBe(GRAY.check.large);
  });

  it("dressed-up books raise the sale price and leave a buyer's audit for later", () => {
    const base = structuredClone(game());
    base.exits.push({ id: "e1", startupId: "pendelwerk", month: 8, buyer: "Käufer AG", price: 2_000_000, status: "open" });
    const s = act(withOffer(base, { kind: "cosmetics", gain: 0, ref: "e1", uplift: 0.1 }), { type: "gray", move: "accept", offerId: "o1" });
    expect(s.exits.find((e) => e.id === "e1")!.price).toBe(2_200_000);
    const t = grayRead(s).traces[0]!;
    expect(t.kind).toBe("cosmetics");
    expect(t.gain).toBeGreaterThan(0);
    expect(t.audit).toBe(8 + GRAY.audit.months);
  });

  it("bribing an official works fully; the legal lobby route costs reputation and leaves no trace", () => {
    const base = structuredClone(game());
    base.startups.find((x) => x.id === "pendelwerk")!.stake = 60;
    const opt = politicsOptions(base).find((o) => o.target === "foerder")!;
    expect(opt.legal).toBeLessThan(opt.bribe);
    const s = act(base, { type: "gray", move: "politics", target: "foerder", ref: opt.ref });
    expect(s.cash).toBe(base.cash - opt.bribe);
    expect(s.startups.find((x) => x.id === "pendelwerk")!.metrics.cash).toBeGreaterThan(base.startups.find((x) => x.id === "pendelwerk")!.metrics.cash);
    expect(grayRead(s).traces[0]!.kind).toBe("politics");
    const legal = act(base, { type: "gray", move: "politics", target: "foerder", ref: opt.ref, legal: true });
    expect(grayRead(legal).traces).toHaveLength(0);
    expect(legal.reputation).toBeLessThan(base.reputation);
    // Twelve months the same project cannot be pushed again.
    expect(() => act(s, { type: "gray", move: "politics", target: "foerder", ref: opt.ref })).toThrow(GameRuleError);
  });

  it("a favour for a company you barely own is not offered", () => {
    const base = structuredClone(game());
    base.startups.find((x) => x.id === "pendelwerk")!.stake = 5;
    expect(politicsOptions(base).filter((o) => o.ref === "pendelwerk")).toHaveLength(0);
  });

  it("an offshore company saves tax every December and its trace grows", () => {
    const s = act(game(), { type: "gray", move: "offshore" });
    expect(grayRead(s).offshore).toBeDefined();
    const before = grayRead(s).traces[0]!.weight;
    const ctx = ctxOf(structuredClone(s));
    // Month 15 is December of year 2 (month 1 is October).
    ctx.state.month = 16;
    grayMonth(ctx, 15, income(), []);
    expect(grayRead(ctx.state).traces.find((t) => t.kind === "tax")!.weight).toBe(before + GRAY.weight.taxYear);
  });

  it("a press dossier knocks the rival's bid down", () => {
    const base = structuredClone(game());
    const def = STARTUPS.find((d) => d.id !== "pendelwerk")!;
    const target = { ...offerStartup(def, 8), id: "duelziel", status: "offered" as const };
    target.offer!.duel = { rivalId: "r1", you: 1_000_000, rival: 1_100_000, max: 1_400_000, conceptValue: 0.05, round: 0, status: "open", due: 9, log: [] };
    base.startups.push(target);
    const s = act(base, { type: "gray", move: "dossier", targetId: target.id });
    const duel = s.startups.find((x) => x.id === target.id)!.offer!.duel!;
    expect(duel.rival).toBeLessThan(1_100_000);
    expect(duel.max).toBeLessThan(1_400_000);
    expect(grayRead(s).traces[0]!.kind).toBe("dossier");
    expect(() => act(s, { type: "gray", move: "dossier", targetId: target.id })).toThrow(GameRuleError);
  });
});

describe("traces, discovery and the verdict", () => {
  it("traces fade slowly and vanish in the end", () => {
    const s = structuredClone(game());
    grayOf(s).traces.push(trace({ weight: 10 }));
    const ctx = ctxOf(s);
    grayMonth(ctx, 8, income(), []);
    expect(grayRead(s).traces[0]?.weight ?? 0).toBeCloseTo(10 * GRAY.fade);
    for (let m = 9; m < 60; m++) {
      s.month = m + 1;
      grayOf(s).case = undefined;
      grayMonth(ctx, m, income(), []);
    }
    expect(grayRead(s).traces).toHaveLength(0);
  });

  it("a heavy trace is found sooner or later", () => {
    const s = structuredClone(game());
    grayOf(s).traces.push(trace({ weight: 400 }), trace({ id: "t2", weight: 400 }));
    expect(traceSum(grayRead(s))).toBe(800);
    const ctx = ctxOf(s);
    for (let m = 8; m < 40 && !grayRead(s).case; m++) {
      s.month = m + 1;
      grayMonth(ctx, m, income(), []);
    }
    expect(grayRead(s).case).toBeDefined();
  });

  it("the verdict costs two to five times the advantage, bans board seats and the game goes on", () => {
    const s = structuredClone(game());
    s.cash = -200_000;
    const g = grayOf(s);
    g.case = { id: "c1", month: 8, due: 8, source: "presse", traces: [trace({ gain: 100_000 })], lawyer: "top" };
    const notes: string[] = [];
    grayMonth(ctxOf(s), 8, income(), notes);
    const v = grayRead(s).verdicts[0]!;
    expect(v.fine).toBeGreaterThanOrEqual(2 * 100_000);
    expect(v.fine).toBeLessThanOrEqual(5 * 100_000);
    expect(v.ban).toBeGreaterThan(0);
    expect(grayRead(s).banUntil).toBeGreaterThanOrEqual(s.month);
    expect(grayRead(s).debt!.open).toBeGreaterThan(0);
    expect(netWorth(s)).toBeLessThan(netWorth({ ...s, gray: undefined }));
    expect(() => act(s, { type: "joinCorporate", accept: true })).toThrow(GameRuleError);
    expect(notes.join(" ")).toMatch(/Raten/);
    // Deep in the red, the month still closes: debts follow the usual liquidity rules.
    let next = s;
    for (let i = 0; i < 3; i++) next = act(next, { type: "closeMonth" });
    expect(next.month).toBe(s.month + 3);
  });

  it("a timely voluntary disclosure costs back taxes plus surcharge, but no case", () => {
    const s = structuredClone(game());
    const g = grayOf(s);
    g.offshore = { since: 8, saved: 100_000 };
    g.traces.push(trace({ kind: "tax", gain: 100_000 }));
    s.month = 32;
    expect(selfReportCost(s)).toBe(roundK(100_000 * (1 + GRAY.selfReport.surcharge + GRAY.selfReport.interest * 2)));
    const after = act(s, { type: "gray", move: "selfReport" });
    expect(after.cash).toBe(s.cash - selfReportCost(s));
    expect(grayRead(after).offshore).toBeUndefined();
    expect(grayRead(after).traces.filter((t) => t.kind === "tax")).toHaveLength(0);
    expect(grayRead(after).case).toBeUndefined();
  });
});

const roundK = (v: number) => Math.round(v / 1000) * 1000;

describe("staying clean", () => {
  it("earns the white vest after ten years without a grey move", () => {
    const vest = trophyOf("weisse-weste")!;
    const s = { ...newGame(1), month: 121 };
    expect(vest.earned(s, 0)).toBe(true);
    expect(vest.earned({ ...s, gray: { ...grayRead(s), last: 30 } }, 0)).toBe(false);
  });

  it("the bots never touch the grey zone", () => {
    const run = runBot(expertBot(), 3, 30);
    expect(run.gray?.verdicts ?? []).toHaveLength(0);
    expect(run.gray?.gains ?? 0).toBe(0);
  });

  it("a refusal earns reputation at most once a year", () => {
    const base = withOffer({ ...game(), reputation: 50 }, { kind: "insider", gain: 5_000, ref: "pendelwerk", volume: 20_000 });
    const once = act(base, { type: "gray", move: "decline", offerId: "o1" });
    expect(grayRead(once).praised).toBe(once.month);
    const again = act(withOffer({ ...once, month: once.month + 3 }, { kind: "insider", gain: 5_000, ref: "pendelwerk", volume: 20_000 }), { type: "gray", move: "decline", offerId: "o1" });
    expect(grayRead(again).praised).toBe(once.month);
    expect(again.reputationRest ?? 0).toBe(once.reputationRest ?? 0);
  });

  it("old saves without the grey zone load and play on", () => {
    const s = game();
    delete (s as Partial<GameState>).gray;
    const next = act(s, { type: "closeMonth" });
    expect(next.month).toBe(9);
    expect(grayRead(next).verdicts).toEqual([]);
  });

  it("validates grey moves", () => {
    expect(parseAction({ type: "gray", move: "politics", target: "bau", ref: "p1" })).not.toBeNull();
    expect(parseAction({ type: "gray", move: "politics", target: "mond", ref: "p1" })).toBeNull();
    expect(parseAction({ type: "gray", move: "lawyer", lawyer: "top" })).not.toBeNull();
    expect(parseAction({ type: "gray", move: "lawyer", lawyer: "cousin" })).toBeNull();
  });
});
