import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { SCOUT, scoutBlocker, scoutView, scoutWert } from "../lib/game/scout";
import { parseAction } from "../lib/game/validate";
import type { GameState } from "../lib/game/types";
import { act, close } from "./helpers/owned";

function reich(seed = 3): GameState {
  const state: GameState = { ...newGame(seed), cash: 40_000_000, month: 24, reputation: 80, familyOffice: 10, office: 3 };
  state.team = [{ id: "t1", role: "operating", profile: "reiter", name: "Jonas Reiter", salary: 9000, hired: 12, mandates: [] }];
  return state;
}

describe("Frühprogramm", () => {
  it("needs a team and a clean choice", () => {
    expect(scoutBlocker(newGame(1))).toMatch(/Family Office/);
    const s = reich();
    expect(scoutBlocker(s)).toBeNull();
    expect(() => act(s, { type: "scout", move: "start", wer: "niemand", budget: "klein", zahlt: "p" })).toThrow();
    expect(() => act(s, { type: "scout", move: "start", wer: "t1", budget: "klein", zahlt: "h9" })).toThrow();
  });

  it("invests every quarter, brings winners with a right to go first and settles the rest", () => {
    let s = act(reich(), { type: "scout", move: "start", wer: "t1", budget: "gross", zahlt: "p" });
    const start = netWorth(s);
    s = close(s);
    expect(s.scout!.stakes).toHaveLength(SCOUT.budget.gross.tickets);
    expect(scoutWert(s)).toBe(3 * SCOUT.budget.gross.ticket);
    // Money moved into stakes, not lost.
    expect(Math.abs(netWorth(s) - start)).toBeLessThan(start * 0.05);
    let angebote = 0;
    let genommen = 0;
    for (let i = 0; i < 40; i++) {
      s.cash = Math.max(s.cash, 40_000_000);
      for (const x of s.scout!.stakes.filter((y) => y.status === "angebot")) {
        const f = s.startups.find((y) => y.id === x.id)!;
        if (f.status !== "offered") continue;
        angebote++;
        expect(f.name).toBe(x.name);
        // The first one is taken, the others are left to the team.
        if (genommen === 0) {
          s = act(s, { type: "invest", startupId: f.id });
          genommen++;
          break;
        }
      }
      s = close(s);
    }
    const v = scoutView(s);
    expect(angebote).toBeGreaterThan(1);
    expect(v.summe.tot).toBeGreaterThan(v.summe.treffer);
    expect(v.summe.n).toBeGreaterThanOrEqual(39);
    expect(s.scout!.stakes.some((x) => x.status === "dabei") || v.summe.treffer > 1).toBe(true);
    expect(s.scout!.stakes.filter((x) => x.ende !== undefined).length).toBeLessThanOrEqual(SCOUT.liste);
  });

  it("lets a holding pay and stops when the person leaves", () => {
    const base = reich();
    base.holdings = [{ id: "h1", name: "Holding", since: 1, cash: 500_000, capital: 0, einlage: 0, profit: 0, companies: [] }];
    let s = act(base, { type: "scout", move: "start", wer: "t1", budget: "klein", zahlt: "h1" });
    s = close(s);
    expect(s.holdings![0]!.cash).toBe(500_000 - SCOUT.budget.klein.ticket);
    s.team = [];
    s = close(s);
    expect(s.scout!.an).toBe(false);
    expect(applyAction(s, { type: "seenTrophies" } as never).state.scout!.stakes).toHaveLength(1);
  });

  it("writes to you every quarter and works in a much larger style", () => {
    let s = act({ ...reich(), cash: 400_000_000 }, { type: "scout", move: "start", wer: "t1", budget: "riesig", zahlt: "p" });
    for (let i = 0; i < 7; i++) s = close(s);
    const post = s.mails.filter((m) => m.subject === "Frühprogramm: Bericht zum Quartal");
    expect(post.length).toBeGreaterThanOrEqual(2);
    expect(post[0]!.from).toContain("Jonas Reiter");
    expect(scoutWert(s)).toBeGreaterThan(15_000_000);
    expect(parseAction({ type: "scout", move: "start", wer: "t1", budget: "riesig", zahlt: "p" })).not.toBeNull();
    expect(parseAction({ type: "scout", move: "start", wer: "t1", budget: "unendlich", zahlt: "p" })).toBeNull();
  });

  it("pays off about one and a half times over many years, with luck either way", () => {
    let ein = 0;
    let aus = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let s = act(reich(seed), { type: "scout", move: "start", wer: "t1", budget: "gross", zahlt: "p" });
      for (let i = 0; i < 48; i++) {
        s.cash = Math.max(s.cash, 40_000_000);
        s = close(s);
        if (i === 26) s = act(s, { type: "scout", move: "stop" });
      }
      ein += s.scout!.summe.einsatz;
      aus += s.scout!.summe.erloes;
    }
    expect(aus / ein).toBeGreaterThan(0.9);
    expect(aus / ein).toBeLessThan(2.3);
  });
});
