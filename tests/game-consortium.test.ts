import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "../lib/game/engine";
import { clubEquity, clubOf, clubStructure, clubView, CONSORTIUM, drawClubDeal, houseShare, planRechnung, raisePremium, type ClubDeal, type ClubRole } from "../lib/game/consortium";
import { parseAction } from "../lib/game/validate";
import type { GameAction, GameState } from "../lib/game/types";

const act = (s: GameState, a: GameAction) => applyAction(s, a).state;
const dealIn = (s: GameState) => clubOf(s).deals.find((d) => d.id === "c1")!;

function game(): GameState {
  const s = { ...newGame(5), reputation: 95, rang: 95, cash: 400_000_000 };
  s.month = 30;
  s.market = { ...s.market, regime: "normal" };
  return s;
}

/** A company signed `age` months ago. */
function held(role: ClubRole, share: number, age: number, extra: Partial<ClubDeal> = {}): GameState {
  const s = game();
  const d = drawClubDeal(s, 40_000_000, "c1", s.month);
  const st = clubStructure(d.ask, d.ebitda, "normal", role);
  const value = clubEquity(d.ebitda, d.ask / d.ebitda, st.bank, "normal");
  Object.assign(d, { findings: [], role, share, status: "held", price: d.ask, debt: st.bank, rate: st.rate, multiple: d.ask / d.ebitda, ebitdaNow: d.ebitda, since: s.month - age, cost: Math.round((st.equity * share) / 100), seat: role === "lead", payer: "p", value, history: [{ month: s.month, value }], ...extra });
  clubOf(s).deals = [d];
  return s;
}
const raise = (pct: number): GameAction => ({ type: "consortium", dealId: "c1", move: "raise", pct });

describe("signing", () => {
  it("does not create value overnight, whatever the market climate", () => {
    for (const regime of ["boom", "normal", "weak"] as const) {
      const s = game();
      s.market = { ...s.market, regime };
      const d = drawClubDeal(s, 40_000_000, "c1", s.month);
      Object.assign(d, { findings: [], role: "co", share: 10, status: "signing", payer: "p", table: { mood: 60, rounds: [], status: "agreed", agreed: d.ask } });
      delete d.rival;
      clubOf(s).deals = [d];
      const after = dealIn(act(s, { type: "consortium", dealId: "c1", move: "sign" }));
      expect(Math.abs(after.value! - (d.ask - after.debt!)) / d.ask).toBeLessThan(0.001);
    }
  });
});

describe("buying more from the partners", () => {
  it("waits six months, then costs the value plus a premium and opens the board seat", () => {
    expect(() => act(held("co", 12, 2), raise(10))).toThrow(/ersten 6 Monaten/);
    const s = held("co", 12, 8);
    const before = dealIn(s);
    const next = act(s, raise(10));
    const d = dealIn(next);
    const price = s.cash - next.cash;
    expect(d.share).toBe(22);
    expect(d.seat).toBe(true);
    expect(price).toBeGreaterThan((before.value! * 10) / 100);
    expect(price).toBeLessThan(((before.value! * 10) / 100) * 1.3);
    expect(d.cost).toBe(before.cost! + price);
    expect(() => act(next, raise(5))).toThrow(/wieder/);
  });

  it("makes you the lead from half of the company, for a control premium", () => {
    const s = held("co", 30, 8);
    const small = raisePremium(dealIn(s), 10, "normal").total;
    const big = raisePremium(dealIn(s), 20, "normal").total;
    expect(big).toBeCloseTo(small + 0.15, 5);
    expect(dealIn(act(s, raise(20))).role).toBe("lead");
    expect(() => act({ ...s, reputation: 78, rang: 78 }, raise(20))).toThrow(/Ruf 85/);
  });

  it("is cheaper in a crisis and dearer with offended partners", () => {
    const d = dealIn(held("co", 12, 8));
    expect(raisePremium(d, 5, "crash").total).toBeLessThan(raisePremium(d, 5, "normal").total);
    expect(raisePremium({ ...d, laune: 10 }, 5, "normal").total).toBeGreaterThan(raisePremium(d, 5, "normal").total);
  });

  it("the holding pays when the holding holds the stake", () => {
    const s = held("co", 12, 8, { payer: "h1" });
    s.holdings = [{ id: "h1", name: "Test Holding", since: 1, cash: 90_000_000, capital: 25_000, profit: 0, companies: [] }] as unknown as GameState["holdings"];
    const next = act(s, raise(5));
    expect(next.cash).toBe(s.cash);
    expect(next.holdings![0]!.cash).toBeLessThan(90_000_000);
  });
});

describe("the lead", () => {
  it("steers: growth and debt relief lead to different companies", () => {
    const run = (fokus: "wachstum" | "schulden") => {
      let s = act(held("lead", 40, 8), { type: "consortium", dealId: "c1", move: "fokus", fokus });
      for (let i = 0; i < 12; i++) {
        s = act({ ...s, market: { ...s.market, regime: "normal" } }, { type: "closeMonth" });
      }
      return dealIn(s);
    };
    const a = run("wachstum");
    const b = run("schulden");
    expect(a.ebitdaNow!).toBeGreaterThan(b.ebitdaNow!);
    expect(a.debt!).toBeGreaterThan(b.debt!);
    const s = act(held("lead", 40, 8), { type: "consortium", dealId: "c1", move: "fokus", fokus: "wachstum" });
    expect(() => act(s, { type: "consortium", dealId: "c1", move: "fokus", fokus: "schulden" })).toThrow(/braucht Ruhe/);
    expect(() => act(held("co", 12, 8), { type: "consortium", dealId: "c1", move: "fokus", fokus: "schulden" })).toThrow(/Lead/);
  });

  it("pays for overruling the partners, and an acquisition brings the 12 % the text promises", () => {
    const decision = { id: "b1", kind: "zukauf" as const, month: 30, due: 31, amount: 9_000_000, partner: "pay" };
    const s = held("lead", 40, 8, { decision });
    const no = dealIn(act(s, { type: "consortium", dealId: "c1", move: "decide", choice: "block" }));
    expect(no.laune).toBe(CONSORTIUM.laune - 12);
    const yes = dealIn(act(held("lead", 40, 8, { decision }), { type: "consortium", dealId: "c1", move: "decide", choice: "pay" }));
    expect(yes.ebitdaNow! / dealIn(s).ebitdaNow!).toBeCloseTo(1.12, 5);
    expect(clubView(s, "c1")!.decision!.text).toContain("12 %");
  });

  it("sells whenever they like once nobody else owns a share", () => {
    const s = held("lead", 100, 8);
    expect(clubView(s, "c1")!.exitIn).toBe(0);
    expect(dealIn(act(s, { type: "consortium", dealId: "c1", move: "exit", kind: "sale" })).status).toBe("exited");
    expect(() => act(held("lead", 40, 8), { type: "consortium", dealId: "c1", move: "exit", kind: "sale" })).toThrow(/36 Monaten/);
  });
});

describe("the partners", () => {
  it("come back two years after a blocked sale", () => {
    let s = held("lead", 40, 30, { conflict: { month: 30, due: 31, offer: 200_000_000 } });
    s = act(s, { type: "consortium", dealId: "c1", move: "conflict", choice: "block" });
    const d = dealIn(s);
    expect(d.laune).toBe(CONSORTIUM.laune - 25);
    expect(d.conflictBack).toBe(54);
    s = act({ ...s, month: 54 }, { type: "closeMonth" });
    expect(dealIn(s).conflict).toBeDefined();
  });
});

describe("the fund next to you", () => {
  it("gets its money back when you sell your stake to the partner", () => {
    const s = held("co", 12, 14, { fundShare: 8, fundCost: 5_000_000 });
    const d = dealIn(act(s, { type: "consortium", dealId: "c1", move: "sell" }));
    expect(houseShare(d)).toBe(20);
    expect(d.exit!.fund).toBeGreaterThan(0);
  });
});

it("the plan shows a chance and a risk", () => {
  const p = planRechnung({ price: 200_000_000, ebitda: 20_000_000, growth: 0.05, regime: "normal", role: "co" });
  expect(p.gut).toBeGreaterThan(1.3);
  expect(p.schlecht).toBeLessThan(1);
});

it("only sensible input reaches the rules", () => {
  expect(parseAction(raise(5))).toEqual(raise(5));
  expect(parseAction({ ...raise(5), pct: -5 })).toBeNull();
  expect(parseAction({ type: "consortium", dealId: "c1", move: "fokus", fokus: "x" })).toBeNull();
});
