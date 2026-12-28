import { describe, expect, it } from "vitest";
import { applyAction, netWorth, newGame, portfolioValue } from "../lib/game/engine";
import { familyOf, fundMetrics, fundsRead, LPAC_OPTIONS, nextFundBlocker, waterfallSplit } from "../lib/game/funds";
import { building, offeneFrage, studioBlocker, studioRead, umfangSperre } from "../lib/game/studio";
import { companyValue, creditedValue, stakeValues, ventureChance } from "../lib/game/venture";
import { PAPER_CREDIT, STUDIO_DAYS, STUDIO_MAX, UNICORN_STAGE, VENTURE_STAGES } from "../lib/game/venture-config";
import { menuSections } from "../lib/navigation";
import { trophyOf } from "../lib/game/trophies";
import { lessonOf } from "../lib/game/lessons";
import { parseAction } from "../lib/game/validate";
import { valuation } from "../lib/game/sim";
import type { ExitOffer, FundState, GameAction, GameState, Startup } from "../lib/game/types";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;

/** A late-game player with a family office and Fund I. */
function withFund(invested = 0.75, seed = 7): GameState {
  const state: GameState = { ...newGame(seed), cash: 5_000_000, reputation: 90, office: 3, familyOffice: 1 };
  state.month = 40;
  state.fund = { name: "Dein Fonds I", size: 10_000_000, cash: 10_000_000 * (1 - invested), invested: 10_000_000 * invested, returned: 0, raised: 20 };
  return state;
}

function accepted(state: GameState, n: number): void {
  for (let i = 0; i < n; i++) state.exits.push({ id: `xx${i}`, startupId: "pendelwerk", month: 1, buyer: "Test", price: 1, status: "accepted" } as ExitOffer);
}

describe("fund waterfall (European, whole fund)", () => {
  it("pays capital, hurdle, catch-up, then 80/20", () => {
    const w = waterfallSplit(10_000_000, 2_000_000, 0.2, 20_000_000);
    expect(w.capital).toBe(10_000_000);
    expect(w.hurdle).toBe(2_000_000);
    expect(w.catchUp).toBeCloseTo(500_000, 0);
    expect(w.gp).toBeCloseTo(2_000_000, 0);
    expect(w.lp + w.gp).toBeCloseTo(20_000_000, 0);
    // Below capital back: no carry at all.
    expect(waterfallSplit(10_000_000, 2_000_000, 0.2, 9_000_000).gp).toBe(0);
  });

  it("converts an old Fund I and counts its deal-by-deal carry as paid", () => {
    const state = withFund(0.5);
    const old = state.fund!;
    expect(old.wf).toBeUndefined();
    const [f] = fundsRead(state);
    expect(f!.wf).toBe(true);
    expect(f!.id).toBe("fonds");
    expect(f!.fees).toBeGreaterThan(0);
    // Reading never writes.
    expect(state.fund!.wf).toBeUndefined();
    familyOf(state);
    expect(state.fund!.wf).toBe(true);
    const m = fundMetrics(state, state.fund!);
    expect(m.dpi).toBe(0);
    expect(m.investedShare).toBeCloseTo(0.5, 5);
  });

  it("old saves without the new fields play on", () => {
    let state = withFund(0.2);
    for (let i = 0; i < 3; i++) state = act(state, { type: "closeMonth" });
    expect(state.funds).toBeDefined();
    expect(state.fund!.fees).toBeGreaterThan(0);
  });
});

describe("Fund II with investors", () => {
  it("opens only once Fund I is 70 % invested", () => {
    expect(nextFundBlocker(withFund(0.5))).toMatch(/70 %/);
    expect(nextFundBlocker(withFund(0.75))).toBeNull();
  });

  it("runs a roadshow: pitch, concessions, close; new deals go to Fund II", () => {
    let state = act(withFund(0.75), { type: "fund", move: "launch" });
    const raising = state.funds!.raising!;
    expect(raising.no).toBe(2);
    expect(raising.target).toBeGreaterThanOrEqual(10_000_000);
    // Paper gains on Fund I so the investors like the record.
    state.fund!.returned = 14_000_000;
    for (const lp of raising.lps) {
      if (state.daysUsed >= 18) state = act(state, { type: "closeMonth" });
      state = act(state, { type: "fund", move: "pitch", lpId: lp.id });
    }
    for (let lp = state.funds!.raising!.lps.find((l) => l.status === "wants"); lp; lp = state.funds!.raising!.lps.find((l) => l.status === "wants"))
      state = act(state, { type: "fund", move: "concede", lpId: lp.id });
    const lps = state.funds!.raising!.lps;
    expect(lps.every((l) => l.status === "committed" || l.status === "declined")).toBe(true);
    expect(lps.some((l) => l.status === "committed")).toBe(true);
    state = act(state, { type: "closeMonth" });
    state = act(state, { type: "fund", move: "close" });
    const fund2 = state.funds!.later[0]!;
    expect(fund2.name).toBe("Jaleel Ventures Fonds II");
    expect(fund2.size).toBeGreaterThan(0);
    expect(trophyOf("fund-2")!.earned(state, 0)).toBe(true);
    // A new direct investment: Fund II co-invests.
    const offer = state.startups.find((s) => s.status === "offered" && !s.offer?.buyout);
    if (offer) {
      state = act(state, { type: "invest", startupId: offer.id });
      expect(state.startups.find((s) => s.id === offer.id)!.capTable.some((h) => h.id === "fonds2")).toBe(true);
    }
  });

  it("parses the new moves", () => {
    expect(parseAction({ type: "fund", move: "pitch", lpId: "lp2-0" })).toEqual({ type: "fund", move: "pitch", lpId: "lp2-0" });
    expect(parseAction({ type: "fund", move: "steal" })).toBeNull();
    expect(parseAction({ type: "lpac", voteId: "lpac1", choice: "fair" })).toEqual({ type: "lpac", voteId: "lpac1", choice: "fair" });
    const found = { type: "studio", move: "found", ideaId: "idea1-0", leute: ["p1-0", "p1-1"], keep: 70, umfang: 3, zahlt: "p" };
    expect(parseAction(found)).toEqual(found);
    expect(parseAction({ ...found, keep: 95 })).toBeNull();
    expect(parseAction({ ...found, leute: ["p1-0"] })).toBeNull();
    expect(parseAction({ type: "studio", move: "antwort", startupId: "x", wahl: "ja" })).toEqual({ type: "studio", move: "antwort", startupId: "x", wahl: "ja" });
  });
});

describe("venture studio", () => {
  it("stays closed until reputation and sales are there", () => {
    const state = { ...newGame(2), reputation: 60 };
    expect(studioBlocker(state)).toMatch(/Ruf 75/);
    const nav = menuSections({ reputation: 60, unread: 0, openItems: 0, networkTasks: 0, familyOffice: false, exits: 0 });
    const studio = nav.flatMap((s) => s.entries).find((e) => e.item.href === "/studio")!;
    expect(studio.locked).toMatch(/ab Ruf 75/);
  });

  /** The two strongest complementary people of this half-year. */
  const duo = (state: GameState) => studioRead(state).leute!.slice(0, 2).map((l) => l.id);
  const gruenden = (state: GameState, i = 0, extra: object = {}) =>
    act(state, { type: "studio", move: "found", ideaId: studioRead(state).pool[i]!.id, leute: duo(state), keep: 70, umfang: 1, zahlt: "p", ...extra } as never);

  it("takes a problem from an own company, which becomes the first customer and saves money later", () => {
    let state = withFund(0.3, 5);
    accepted(state, 2);
    // A running company of your own brings the problem.
    const eigene = state.startups.find((x) => x.id === "pendelwerk")!;
    eigene.status = "active";
    eigene.stake = 60;
    eigene.capTable = [{ id: "g", name: "Gründer", kind: "founder", pct: 40 }];
    delete eigene.offer;
    const idea = studioRead(state).pool.find((i) => i.problem)!;
    const kostet = idea.problem!.kostet;
    const before = state.startups.find((x) => x.id === idea.problem!.firma)!.metrics.opex;
    state = act(state, { type: "studio", move: "found", ideaId: idea.id, leute: duo(state), keep: 70, umfang: 1, zahlt: "p" });
    const s = state.startups.find((x) => x.studio)!;
    expect(s.status).toBe("active");
    expect(s.stake).toBe(70);
    expect(s.capTable.reduce((sum, h) => sum + h.pct, 0) + s.stake).toBeCloseTo(100, 6);
    expect(s.capTable.filter((h) => h.kind === "founder")).toHaveLength(2);
    expect(state.studio!.founded).toBe(1);
    expect(trophyOf("studio")!.earned(state, 0)).toBe(true);
    const pilot = () => state.startups.find((x) => x.id === idea.problem!.firma)!;
    expect(kostet).toBeGreaterThan(0);
    expect(pilot().metrics.opex).not.toBe(before);
    // The prototype stands: money flows by itself, and the first customer saves.
    state.startups.find((x) => x.id === s.id)!.metrics.axes.product = 90;
    const paid = state.startups.find((x) => x.id === s.id)!.playerCost!;
    state = act(state, { type: "closeMonth" });
    const after = state.startups.find((x) => x.id === s.id)!;
    expect(after.studio!.tranches[1]!.released).toBe(state.month);
    expect(after.playerCost!).toBeGreaterThan(paid);
    expect(after.studio!.pilot!.spart).toBeGreaterThan(0);
    expect(state.mails.some((m) => m.subject.startsWith(`${pilot().name} spart`))).toBe(true);
    // The month starts with the studio days already in the calendar.
    expect(state.calendar.some((c) => c.label.includes(s.name) && c.days === STUDIO_DAYS)).toBe(true);
    // The fund is asked: a conflict for the LPAC.
    state = act(state, { type: "studio", move: "fundAsk", startupId: s.id });
    const vote = state.funds!.votes.find((v) => v.kind === "studio")!;
    state = act(state, { type: "lpac", voteId: vote.id, choice: "fair" });
    const done = state.funds!.votes.find((v) => v.id === vote.id)!;
    expect(["approved", "rejected"]).toContain(done.status);
    if (done.status === "approved") expect(state.startups.find((x) => x.id === s.id)!.capTable.some((h) => h.kind === "fund")).toBe(true);
  });

  it("stops the money when you turn the tap off, and a holding can own the company", () => {
    let state = withFund(0.3, 5);
    accepted(state, 2);
    state.holdings = [{ id: "h1", name: "Holding", since: 1, cash: 5_000_000, capital: 0, einlage: 0, profit: 0, companies: [] }];
    const cash = state.cash;
    state = gruenden(state, 0, { zahlt: "h1" });
    const s = state.startups.find((x) => x.studio)!;
    expect(state.cash).toBe(cash);
    expect(state.holdings![0]!.companies).toContain(s.id);
    expect(state.holdings![0]!.cash).toBeLessThan(5_000_000);
    state = act(state, { type: "studio", move: "hahn", startupId: s.id });
    state.startups.find((x) => x.id === s.id)!.metrics.axes.product = 90;
    state = act(state, { type: "closeMonth" });
    expect(state.startups.find((x) => x.id === s.id)!.studio!.tranches[1]!.released).toBeUndefined();
  });

  it("puts questions to you whose answers change the company; silence lets the team decide", () => {
    let gefragt = 0;
    let folgen = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let state = withFund(0.3, seed);
      accepted(state, 2);
      state = gruenden(state);
      const id = state.startups.find((x) => x.studio)!.id;
      for (let i = 0; i < 22; i++) {
        state.cash = Math.max(state.cash, 5_000_000);
        const s = state.startups.find((x) => x.id === id)!;
        if (s.status !== "active" || s.studio!.built !== undefined) break;
        const f = offeneFrage(state, s);
        if (f && seed % 2 === 0) {
          gefragt++;
          expect(f.antworten.length).toBeGreaterThanOrEqual(2);
          const a = f.antworten.filter((x) => !x.tage && x.id !== "schluss").at(-1)!;
          state = act(state, { type: "studio", move: "antwort", startupId: id, wahl: a.id });
          expect(state.startups.find((x) => x.id === id)!.studio!.verlauf!.at(-1)!.text).toContain(a.label);
          expect(() => act(state, { type: "studio", move: "antwort", startupId: id, wahl: a.id })).toThrow();
        }
        state = act(state, { type: "closeMonth" });
      }
      const s = state.startups.find((x) => x.id === id)!;
      const v = s.studio!.verlauf ?? [];
      folgen += v.filter((x) => x.id === "folge").length;
      const fragen = v.filter((x) => x.id !== "folge" && x.id !== "knapp").map((x) => x.id);
      expect(new Set(fragen).size).toBe(fragen.length);
      expect(s.capTable.reduce((sum, h) => sum + h.pct, 0) + s.stake).toBeCloseTo(100, 4);
      if (seed % 2 === 1 && v.length > 0) expect(v.some((x) => x.text.startsWith("Ohne dich entschieden") || x.id === "folge")).toBe(true);
    }
    expect(gefragt).toBeGreaterThan(3);
    expect(folgen).toBeGreaterThan(0);
  });

  it("closes a company in good order and hands back what is left", () => {
    let state = withFund(0.3, 5);
    accepted(state, 2);
    state = gruenden(state);
    const s = state.startups.find((x) => x.studio)!;
    s.studio!.founded = state.month - 8;
    s.metrics.revenue = 2_000;
    s.studio!.frage = { id: "schwenk", bis: state.month + 1 };
    const cash = state.cash;
    const rest = Math.round((s.metrics.cash * s.stake) / 100);
    state = act(state, { type: "studio", move: "antwort", startupId: s.id, wahl: "schluss" });
    expect(state.cash).toBe(cash + rest);
    expect(state.startups.find((x) => x.id === s.id)!.status).toBe("dead");
  });

  it("allows a limited number of companies in the building phase and opens bigger starts with wealth", () => {
    let state = withFund(0.3, 9);
    accepted(state, 2);
    for (let i = 0; i < STUDIO_MAX; i++) state = gruenden(state);
    expect(building(state)).toHaveLength(STUDIO_MAX);
    const leute = studioRead(newGame(9)).leute!.slice(0, 2).map((l) => l.id);
    expect(() => applyAction(state, { type: "studio", move: "found", ideaId: studioRead(state).pool[0]?.id ?? "x", leute, keep: 70, umfang: 1, zahlt: "p" })).toThrow(/Studio-Firmen/);
    expect(umfangSperre(5_000_000, 1)).toBeNull();
    expect(umfangSperre(5_000_000, 8)).toMatch(/Vermögen/);
    expect(umfangSperre(90_000_000, 8)).toBeNull();
  });
});

describe("growth path to the unicorn", () => {
  function onPath(stage: number, paper: number): { state: GameState; s: Startup } {
    const state = newGame(3);
    const s = state.startups.find((x) => x.id === "pendelwerk")!;
    s.status = "active";
    s.stake = 8;
    s.joined = 1;
    s.venture = { stage, paper, since: 1, next: 99, log: [] };
    return { state, s };
  }

  it("counts the paper value only in part until the exit", () => {
    const { state, s } = onPath(3, 210_000_000);
    const v = stakeValues(s);
    expect(companyValue(s)).toBe(210_000_000);
    expect(v.paper).toBeCloseTo(16_800_000, -3);
    expect(v.credited).toBeLessThan(v.paper);
    expect(v.credited - v.fundamental).toBeCloseTo((v.paper - v.fundamental) * PAPER_CREDIT, 0);
    expect(portfolioValue(state)).toBeCloseTo(creditedValue(s), 0);
    expect(netWorth(state)).toBeLessThan(state.cash + v.paper);
  });

  it("a closed pre-IPO round makes a unicorn: news, mail, trophy", () => {
    const { state, s } = onPath(UNICORN_STAGE - 1, 520_000_000);
    const stage = VENTURE_STAGES[UNICORN_STAGE]!;
    const amount = stage.post * stage.dilution;
    state.rounds.push({
      id: "r-u",
      startupId: s.id,
      month: state.month,
      label: "Pre-IPO-Runde",
      amount,
      preMoney: stage.post - amount,
      leadId: "growth-x",
      lead: "Atlas Growth",
      down: false,
      status: "open",
      venture: UNICORN_STAGE,
    });
    s.flags.push("round_open");
    expect(() => applyAction(state, { type: "round", roundId: "r-u", take: "lead", vote: "go" })).toThrow(/Wachstumsinvestor/);
    const next = act(state, { type: "round", roundId: "r-u", take: "none", vote: "go" });
    const u = next.startups.find((x) => x.id === s.id)!;
    expect(u.venture!.unicorn).toBe(next.month);
    expect(next.trophies.some((t) => t.id === "unicorn")).toBe(true);
    expect(next.mails.some((m) => m.subject.includes("Unicorn"))).toBe(true);
    expect(next.news[0]!.title).toContain(s.name);
    expect(lessonOf("unicorn").title).toBe("Unicorn");
  });

  it("chance grows with good numbers and is deterministic", () => {
    const { state, s } = onPath(1, 22_000_000);
    s.metrics.growth = 0.01;
    s.metrics.axes.market = 30;
    const low = ventureChance(state, s);
    s.metrics.growth = 0.06;
    s.metrics.axes.market = 90;
    expect(ventureChance(state, s)).toBeGreaterThan(low);
    expect(valuation(s.metrics)).toBeLessThan(companyValue(s));
  });
});

describe("LPAC options", () => {
  it("has a clean option for every kind", () => {
    for (const kind of Object.keys(LPAC_OPTIONS) as (keyof typeof LPAC_OPTIONS)[]) expect(LPAC_OPTIONS[kind].length).toBeGreaterThanOrEqual(2);
    const f: FundState = { name: "x", size: 1, cash: 0, invested: 0, returned: 0, raised: 0 };
    expect(f.terms).toBeUndefined();
  });
});
