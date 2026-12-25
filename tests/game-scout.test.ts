import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame } from "../lib/game/engine";
import { fundMetrics, fundsRead } from "../lib/game/funds";
import { SCOUT, scoutBlocker, scoutWert, ticketFuer } from "../lib/game/scout";
import { TAG } from "../lib/game/scout-tag";
import { scoutView } from "../lib/game/scout-view";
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
    expect(scoutWert(s)).toBe(3 * s.scout!.stakes[0]!.ticket);
    expect(s.scout!.stakes[0]!.ticket).toBe(SCOUT.budget.gross.mindestens);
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
    expect(s.holdings![0]!.cash).toBe(500_000 - SCOUT.budget.klein.mindestens);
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
    // 2 % of the wealth a year, not a fixed sum far above it.
    expect(s.scout!.stakes[0]!.ticket).toBeGreaterThan(300_000);
    expect(s.scout!.stakes[0]!.ticket).toBeLessThan(400_000);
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

  it("sizes the tickets by wealth and by the fund that pays", () => {
    expect(ticketFuer("riesig", 10_000_000)).toBe(SCOUT.budget.riesig.mindestens);
    expect(ticketFuer("riesig", 480_000_000)).toBe(400_000);
    expect(ticketFuer("riesig", 480_000_000, 24_000_000)).toBe(100_000);
  });

  it("lets the fund pay: it counts as invested and the money comes back to the fund", () => {
    let s = reich();
    s.fund = { name: "Dein Fonds", size: 20_000_000, cash: 20_000_000, invested: 0, returned: 0, raised: 20 };
    s = act(s, { type: "scout", move: "start", wer: "t1", budget: "gross", zahlt: "fonds" });
    const eigenes = scoutWert(s);
    for (let i = 0; i < 30; i++) {
      s = close(s);
      if (i === 20) s = act(s, { type: "scout", move: "stop" });
    }
    const f = fundsRead(s)[0]!;
    expect(f.invested).toBeGreaterThan(1_000_000);
    expect(s.scout!.stakes.every((x) => x.von === "fonds")).toBe(true);
    // Nothing of it is your private wealth.
    expect(scoutWert(s)).toBe(eigenes);
    expect(f.returned).toBeGreaterThan(0);
    expect(fundMetrics(s, f).tvpi).toBeGreaterThan(0);
  });

  it("holds a pitch day twice a year where money, sale and silence each have a consequence", () => {
    let s = act(reich(5), { type: "scout", move: "start", wer: "t1", budget: "riesig", zahlt: "p" });
    let guard = 0;
    while (!s.scout!.tag && guard++ < 14) s = close(s);
    const tag = s.scout!.tag!;
    expect((s.month - 1) % 6).toBe(TAG.monat);
    expect(tag.firmen.length).toBeGreaterThan(1);
    const [a, b] = tag.firmen;
    expect(scoutView(s).tag!.firmen[0]!.zeichen).toHaveLength(3);
    s = act(s, { type: "scout", move: "besuch" });
    expect(scoutView(s).tag!.firmen[0]!.zeichen).toHaveLength(4);
    const vorher = s.scout!.stakes.find((x) => x.id === a!.id)!;
    const cash = s.cash;
    s = act(s, { type: "scout", move: "wahl", id: a!.id, wahl: "viel" });
    const nachher = s.scout!.stakes.find((x) => x.id === a!.id)!;
    expect(s.cash).toBe(cash - nachher.nach!);
    expect(nachher.pct).toBeGreaterThan(vorher.pct);
    expect(() => act(s, { type: "scout", move: "wahl", id: a!.id, wahl: "raus" })).toThrow();
    const reichtum = netWorth(s);
    s = act(s, { type: "scout", move: "wahl", id: b!.id, wahl: "raus" });
    expect(s.cash).toBeGreaterThan(cash - nachher.nach!);
    expect(netWorth(s)).toBeLessThan(reichtum);
    // Months later you hear whether the sale was right.
    const name = s.scout!.stakes.find((x) => x.id === b!.id)!.name;
    for (let i = 0; i < 26 && s.scout!.stakes.some((x) => x.id === b!.id && x.spaeter !== undefined); i++) s = close(s);
    expect(s.scout!.stakes.find((x) => x.id === b!.id)?.spaeter).toBeUndefined();
    expect(name.length).toBeGreaterThan(0);
  });

  it("keeps the sums of each year even when old companies are folded away", () => {
    let s = act(reich(2), { type: "scout", move: "start", wer: "t1", budget: "riesig", zahlt: "p" });
    for (let i = 0; i < 40; i++) {
      s.cash = Math.max(s.cash, 40_000_000);
      s = close(s);
    }
    const v = scoutView(s);
    expect(v.frueher).toBeUndefined();
    expect(v.jahrgaenge.reduce((n, j) => n + j.n, 0)).toBe(v.summe.n);
    expect(v.jahrgaenge.reduce((n, j) => n + j.einsatz, 0)).toBeCloseTo(v.summe.einsatz, 0);
    expect(v.jahrgaenge.reduce((n, j) => n + j.erloes, 0)).toBeCloseTo(v.summe.erloes, 0);
  });
});
