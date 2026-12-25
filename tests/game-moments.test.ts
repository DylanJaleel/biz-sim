import { describe, expect, it } from "vitest";
import { applyAction, ctxOf, GameRuleError, newGame, upgradeState } from "../lib/game/engine";
import { targetDeal } from "../lib/game/lbo";
import {
  CALL_SECONDS,
  CRISIS_COOLDOWN,
  CRISIS_TIER,
  eventTalk,
  MAX_MOMENTS,
  momentsMonth,
  PITCH_QUESTION_LIST,
  PITCH_QUESTIONS,
  pitchSignal,
  planMoments,
  type Moment,
} from "../lib/game/moments";
import { momentView, todayView } from "../lib/game/moments-views";
import { mitbieter, planRivalHouses, rivalSignal } from "../lib/game/rivals";
import { duelView } from "../lib/game/rivals-views";
import { parseAction } from "../lib/game/validate";
import type { GameAction, GameState, Startup } from "../lib/game/types";

const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
const close = (state: GameState) => act(state, { type: "closeMonth" });

function rich(seed = 4, extra: Partial<GameState> = {}): GameState {
  return { ...newGame(seed), reputation: 75, cash: 6_000_000, month: 12, ...extra };
}

function withMoment(state: GameState, m: Partial<Moment> & Pick<Moment, "kind" | "tpl">): { state: GameState; id: string } {
  const id = `mo-test-${m.tpl}`;
  const next = structuredClone(state);
  next.moments = { list: [...(next.moments?.list ?? []), { id, month: next.month, status: "open", picks: [], who: "Max Muster", ...m }], log: [], ...(state.moments?.relaxed ? { relaxed: true } : {}) };
  return { state: next, id };
}

/** A rich game that owns one active company (a family business bought outright). */
function withCompany(seed = 4): { state: GameState; company: Startup } {
  const state = rich(seed);
  const deal = targetDeal(ctxOf(state), () => 0.5, { ev: 3_000_000, source: "referral", from: "Test" });
  const s = state.startups.find((x) => x.id === deal.id)!;
  s.status = "active";
  s.joined = state.month - 3;
  s.stake = 100;
  return { state, company: s };
}

const momentOf = (state: GameState, id: string) => state.moments!.list.find((m) => m.id === id)!;

describe("Takt der Momente", () => {
  it("bringt im ersten Monat nichts und danach nie mehr als drei im Monat", () => {
    const start = newGame(2);
    planMoments(ctxOf(start));
    expect(start.moments?.list ?? []).toHaveLength(0);
    for (let month = 2; month <= 40; month++) {
      const { state } = withCompany(month);
      state.month = month;
      state.reputation = 90;
      eventTalk(ctxOf(state), "golf");
      planMoments(ctxOf(state));
      const now = state.moments!.list.filter((m) => m.month === month);
      expect(now.length).toBeLessThanOrEqual(MAX_MOMENTS);
      if (month % 3 === 0) expect(now.some((m) => m.kind === "pitch")).toBe(true);
    }
  });

  it("ist aus dem Seed bestimmt und wird mit Ruf und Vermögen häufiger", () => {
    const count = (rep: number, cash: number) => {
      let n = 0;
      for (let month = 2; month <= 61; month++) {
        if (month % 3 === 0) continue;
        const s = { ...newGame(11), month, reputation: rep, cash };
        planMoments(ctxOf(s));
        n += s.moments!.list.filter((m) => m.kind === "call").length;
      }
      return n;
    };
    expect(count(10, 150_000)).toBe(count(10, 150_000));
    expect(count(90, 40_000_000)).toBeGreaterThan(count(10, 150_000));
  });

  it("verträgt viele Monate ohne Reaktion: Standardfolgen, Zeilen im Monatsbericht", () => {
    let { state } = withCompany(6);
    state.month = 2;
    for (let i = 0; i < 14; i++) state = close({ ...state, daysUsed: 0 });
    const lines = state.reports.flatMap((r) => r.moments ?? []);
    expect(lines.length).toBeGreaterThan(0);
    // One crisis a year per company at most.
    const hits = state.reports.flatMap((r) => (r.moments ?? []).filter((l) => l.includes("Geschäftsführung hat es allein")).map(() => r.month));
    for (let i = 1; i < hits.length; i++) expect(hits[i]! - hits[i - 1]!).toBeGreaterThanOrEqual(CRISIS_COOLDOWN);
    // Silence never brings a deal: only an answer in time does.
    expect(lines.filter((l) => l.includes("Nicht reagiert")).every((l) => !l.includes("in deiner Post"))).toBe(true);
    expect(state.moments!.list.every((m) => m.month >= state.month - 2)).toBe(true);
    expect(state.moments!.list.filter((m) => m.month < state.month).every((m) => m.status === "done")).toBe(true);
  });
});

describe("Anrufe mit Countdown", () => {
  it("nach Ablauf der Uhr gilt die Standardantwort, Neuladen hilft nicht", () => {
    const base = withMoment(rich(), { kind: "call", tpl: "journalist" });
    let s = act(base.state, { type: "moment", move: "open", momentId: base.id, at: 1_000 });
    expect(momentOf(s, base.id).shown).toBe(1_000);
    // A second "open" (reload) keeps the first time.
    s = act(s, { type: "moment", move: "open", momentId: base.id, at: 50_000 });
    expect(momentOf(s, base.id).shown).toBe(1_000);
    const late = act(s, { type: "moment", move: "answer", momentId: base.id, choice: "interview", at: 1_000 + (CALL_SECONDS + 10) * 1000 });
    expect(momentOf(late, base.id).late).toBe(true);
    expect(momentOf(late, base.id).picks).toEqual(["none"]);
    expect(late.reputation).toBe(base.state.reputation);
    const inTime = act(s, { type: "moment", move: "answer", momentId: base.id, choice: "background", at: 1_000 + 20_000 });
    expect(momentOf(inTime, base.id).late).toBeUndefined();
    expect(momentOf(inTime, base.id).picks).toEqual(["background"]);
    // Gains above 70 come in fractions (reputationGain): count the carried rest too.
    expect(inTime.reputation + (inTime.reputationRest ?? 0)).toBeGreaterThan(base.state.reputation);
  });

  it("mit „Zeitdruck aus“ läuft keine Uhr", () => {
    const base = withMoment(rich(), { kind: "call", tpl: "journalist" });
    let s = act(base.state, { type: "moment", move: "relax", on: true });
    s = act(s, { type: "moment", move: "open", momentId: base.id, at: 1_000 });
    s = act(s, { type: "moment", move: "answer", momentId: base.id, choice: "background", at: 10_000_000 });
    expect(momentOf(s, base.id).picks).toEqual(["background"]);
    expect(s.moments!.relaxed).toBe(true);
  });

  it("unbeantwortet nimmt der Monat die Standardfolge; der Rivale mit dem Kartell kostet Ruf", () => {
    const base = withMoment(rich(), { kind: "call", tpl: "founder" });
    const after = close(base.state);
    expect(momentOf(after, base.id).status).toBe("done");
    expect(after.reports[0]!.moments!.some((l) => l.includes("Nicht reagiert"))).toBe(true);
    const rival = withMoment({ ...rich(), rivals: { since: 1, duels: {} } }, { kind: "call", tpl: "rival", listed: "aurum", who: "Marcus Hallgarten" });
    const deal = act(rival.state, { type: "moment", move: "answer", momentId: rival.id, choice: "deal" });
    expect(deal.reputation).toBeLessThan(rival.state.reputation);
    expect(deal.lessons).toContain("bietstrategie");
  });

  it("die IPO-Zuteilung kostet jetzt Geld und kommt am Monatsende mit Ergebnis zurück", () => {
    const base = withMoment(rich(), { kind: "market", tpl: "ipo", amount: 100_000, ret: 0.2, listed: "Software" });
    const s = act(base.state, { type: "moment", move: "answer", momentId: base.id, choice: "full" });
    expect(s.cash).toBe(base.state.cash - 100_000);
    const ctx = ctxOf(s);
    const cashBefore = s.cash;
    const lines = momentsMonth(ctx, s.month);
    expect(s.cash).toBeGreaterThan(cashBefore + 100_000);
    expect(s.cash).toBeLessThanOrEqual(cashBefore + 120_000);
    expect(lines.some((l) => l.includes("IPO-Zuteilung"))).toBe(true);
  });
});

describe("Krise in einer Portfoliofirma", () => {
  it("gute Antworten kosten wenig, schlechte viel Umsatz und Ruf", () => {
    const { state, company } = withCompany();
    const m = withMoment(state, { kind: "crisis", tpl: "hack", startupId: company.id });
    const good = act(act(m.state, { type: "moment", move: "answer", momentId: m.id, choice: "contain" }), { type: "moment", move: "answer", momentId: m.id, choice: "open" });
    const bad = act(act(m.state, { type: "moment", move: "answer", momentId: m.id, choice: "pay" }), { type: "moment", move: "answer", momentId: m.id, choice: "quiet" });
    const rev = (s: GameState) => s.startups.find((x) => x.id === company.id)!.metrics.revenue;
    expect(rev(good)).toBeCloseTo(company.metrics.revenue * (1 + CRISIS_TIER.excellent.revenuePct), 0);
    expect(rev(bad)).toBeCloseTo(company.metrics.revenue * (1 + CRISIS_TIER.bad.revenuePct), 0);
    expect(good.reputation).toBeGreaterThan(bad.reputation);
    expect(momentOf(good, m.id).status).toBe("done");
    expect(good.lessons).toContain("krisenkommunikation");
  });

  it("delegieren geht nur mit Operating Partner und gibt ein ordentliches Ergebnis; ohne Antwort entscheidet die Geschäftsführung", () => {
    const { state, company } = withCompany();
    const m = withMoment(state, { kind: "crisis", tpl: "customer", startupId: company.id });
    expect(() => act(m.state, { type: "moment", move: "delegate", momentId: m.id })).toThrow(GameRuleError);
    const withOp = structuredClone(m.state);
    withOp.team.push({ id: "op1", role: "operating", name: "Dr. Petra Lang", salary: 20_000, hired: 1 });
    const d = act(withOp, { type: "moment", move: "delegate", momentId: m.id });
    const rev = (s: GameState) => s.startups.find((x) => x.id === company.id)!.metrics.revenue;
    expect(rev(d)).toBeCloseTo(company.metrics.revenue * (1 + CRISIS_TIER.ok.revenuePct), 0);
    expect(momentOf(d, m.id).delegated).toBe(true);
    const ignored = structuredClone(m.state);
    momentsMonth(ctxOf(ignored), ignored.month);
    expect(rev(ignored)).toBeCloseTo(company.metrics.revenue * (1 + CRISIS_TIER.poor.revenuePct), 0);
  });
});

describe("Pitch Day", () => {
  function pitchDay(seed = 3) {
    const state = { ...newGame(seed), month: 3, cash: 400_000, reputation: 30 };
    planMoments(ctxOf(state));
    const m = state.moments!.list.find((x) => x.kind === "pitch")!;
    return { state, id: m.id };
  }

  it("drei Gründer, je drei Fragen, die Antworten zeigen Stärken und Warnsignale", () => {
    const { state, id } = pitchDay();
    const m = momentOf(state, id);
    expect(m.pitches).toHaveLength(3);
    expect(new Set(m.pitches!.map((p) => p.quality))).toEqual(new Set(["strong", "mixed", "weak"]));
    // Over all eight questions the strong founder shows more strengths and fewer warnings than the weak one.
    const score = (q: "strong" | "weak") => {
      const p = m.pitches!.find((x) => x.quality === q)!;
      return PITCH_QUESTION_LIST.reduce((a, x) => a + (pitchSignal(p, x.id) === "plus" ? 1 : pitchSignal(p, x.id) === "flag" ? -1 : 0), 0);
    };
    expect(score("strong")).toBeGreaterThan(score("weak"));
    let s = state;
    for (const q of PITCH_QUESTION_LIST.slice(0, PITCH_QUESTIONS)) s = act(s, { type: "moment", move: "ask", momentId: id, pitch: 0, choice: q.id });
    expect(s.daysUsed).toBe(state.daysUsed + 1);
    expect(() => act(s, { type: "moment", move: "ask", momentId: id, pitch: 0, choice: PITCH_QUESTION_LIST[5]!.id })).toThrow(GameRuleError);
    const view = momentView(s, id)!;
    expect(view.pitches![0]!.asked).toHaveLength(PITCH_QUESTIONS);
    expect(view.pitches![0]!.quality).toBeUndefined();
    expect(JSON.stringify(view)).not.toContain('"strong"');
  });

  it("wer einlädt, bekommt ein Angebot; danach zeigt sich die Einschätzung", () => {
    const { state, id } = pitchDay(5);
    const before = state.startups.length;
    const s = act(state, { type: "moment", move: "answer", momentId: id, choice: "p1" });
    expect(s.startups.length).toBe(before + 1);
    expect(s.startups.at(-1)!.status).toBe("offered");
    expect(momentView(s, id)!.pitches!.every((p) => p.quality)).toBe(true);
    expect(s.lessons).toContain("pitch_bewertung");
  });
});

describe("Bietgefecht live", () => {
  it("Halten zählt als Runde, das Signal verrät, wie viel Luft der Rivale hat", () => {
    for (let seed = 5; seed < 60; seed++) {
      const state = rich(seed, { reputation: 80, cash: 8_000_000 });
      const ctx = ctxOf(state);
      const deal = targetDeal(ctx, () => 0.5, { ev: 3_000_000, source: "market" });
      planRivalHouses(ctx);
      mitbieter(ctx, deal.id);
      const d = deal.offer?.duel;
      if (!d) continue;
      const sig = rivalSignal(d);
      expect(sig.mood).toBeGreaterThanOrEqual(5);
      expect(sig.mood).toBeLessThanOrEqual(95);
      expect(rivalSignal({ ...d, rival: d.max }).mood).toBeLessThan(sig.mood + 1);
      expect(duelView(state, deal.id)!.rivalSignal).toBeTruthy();
      const held = act(state, { type: "duel", targetId: deal.id, move: "hold" });
      expect(duelView(held, deal.id)!.round).toBe(1);
      expect(held.daysUsed).toBe(state.daysUsed);
      return;
    }
    throw new Error("no duel");
  });
});

describe("Alte Spielstände und Eingaben", () => {
  it("lädt Spielstände ohne Momente und schließt den Monat", () => {
    const old = { ...rich() } as GameState;
    delete old.moments;
    const up = upgradeState(old);
    expect(todayView(up).moments).toEqual([]);
    expect(momentsMonth(ctxOf(structuredClone(up)), up.month)).toEqual([]);
    expect(() => close(up)).not.toThrow();
  });

  it("nimmt die Zeit nie vom Browser und lehnt Unsinn ab", () => {
    expect(parseAction({ type: "moment", move: "answer", momentId: "mo3-0", choice: "yes", at: 5 })).toEqual({ type: "moment", move: "answer", momentId: "mo3-0", choice: "yes" });
    expect(parseAction({ type: "moment", move: "ask", momentId: "mo3-0", pitch: 7, choice: "team" })).toBeNull();
    expect(parseAction({ type: "moment", move: "relax", on: "ja" })).toBeNull();
    expect(parseAction({ type: "moment", move: "fly", momentId: "x" })).toBeNull();
    expect(parseAction({ type: "duel", targetId: "d1", move: "hold" })).toEqual({ type: "duel", targetId: "d1", move: "hold" });
  });
});
