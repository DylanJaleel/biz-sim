import { describe, expect, it } from "vitest";
import { ctxOf, GameRuleError, newGame, upgradeState } from "../lib/game/engine";
import {
  anDerReihe,
  credLift,
  forecastRange,
  forecastReaction,
  isAnnual,
  isResultsMonth,
  judgeAnswer,
  leverageAfter,
  promiseMet,
  refRevenue,
  reporters,
  resultsMonth,
  resultsOf,
  resultsRead,
  weaknesses,
  type ResultRef,
  type ResultsDay,
} from "../lib/game/results";
import { QUESTIONS } from "../lib/game/results-texts";
import { valuation } from "../lib/game/sim";
import type { GameState } from "../lib/game/types";
import { parseAction } from "../lib/game/validate";
import { act, close, company, ownedGame } from "./helpers/owned";

/** May: the company reports. */
function quarter(prepare?: (s: GameState, id: string) => void): { state: GameState; id: string; day: ResultsDay } {
  const g = ownedGame(7);
  prepare?.(g.state, g.id);
  const state = close(g.state);
  return { state, id: g.id, day: state.results!.day! };
}

const refOf = (id: string): ResultRef => ({ kind: "firma", id });
const calm = { cred: 50, prep: 0, finance: 50, openPromises: 0, cfoUsed: 0, roll: 0.99 };

describe("Takt", () => {
  it("legt im Mai, August und November Zahlen vor, im Februar den Jahresabschluss", () => {
    const months = Array.from({ length: 14 }, (_, i) => i + 1).filter(isResultsMonth);
    expect(months).toEqual([5, 8, 11, 14]);
    expect(months.filter(isAnnual)).toEqual([5]);
  });

  it("setzt höchstens einen Termin an und nur für eine Firma von spürbarer Größe", () => {
    const { state, id, day } = quarter();
    expect(day).toMatchObject({ kind: "quartal", status: "evening", month: 8, ref: refOf(id) });
    expect(state.mails.some((m) => m.subject.includes("Zahlentag"))).toBe(true);
    // Small beginner stakes do not hold results days.
    expect(reporters(newGame(3))).toEqual([]);
    const small = structuredClone(newGame(3));
    small.month = 8;
    const notes: string[] = [];
    resultsMonth(ctxOf(small), 7, notes);
    expect(small.results).toBeUndefined();
    expect(notes).toEqual([]);
  });

  it("nennt die übrigen Firmen in einer Zeile", () => {
    const g = ownedGame(7);
    const twin = structuredClone(company(g.state, g.id));
    twin.id = "twin";
    twin.name = "Zweitfirma GmbH";
    twin.stake = 60;
    g.state.startups.push(twin);
    const state = close(g.state);
    expect(state.results!.day!.ref.id).toBe(g.id);
    expect(state.reports[0]!.notes.filter((n) => n.includes("Quartalszahlen: Zweitfirma GmbH"))).toHaveLength(1);
  });
});

describe("Prognose", () => {
  function measured(offset: number): { cred: number; mood: number; hits: number; misses: number; note: string; events: number } {
    const { state, id } = quarter();
    const rs = resultsOf(state);
    rs.day!.status = "done";
    const base = refRevenue(state, refOf(id));
    const later = structuredClone(state);
    later.month = 11;
    const actual = 0.04;
    company(later, id).metrics.revenue *= 1 + actual;
    later.results!.forecasts = [{ ref: refOf(id), name: "Test", month: 8, due: 11, value: actual + offset, base }];
    later.results!.hidden = [];
    const notes: string[] = [];
    resultsMonth(ctxOf(later), 10, notes);
    const r = resultsRead(later);
    return { cred: r.cred, mood: company(later, id).metrics.mood ?? 0, hits: r.hits, misses: r.misses, note: notes.join(" "), events: r.events.length };
  }

  it("getroffen hebt Wert und Glaubwürdigkeit, verfehlt senkt beides und wird zur Nachricht", () => {
    const hit = measured(0.005);
    expect(hit).toMatchObject({ cred: 56, mood: 0.03, hits: 1, misses: 0, events: 0 });
    expect(hit.note).toContain("Prognose getroffen");
    const miss = measured(0.05);
    expect(miss.cred).toBeLessThan(47);
    expect(miss.mood).toBeLessThan(-0.05);
    expect(miss).toMatchObject({ hits: 0, misses: 1, events: 1 });
  });

  it("Tiefstapeln bringt weniger als eine ehrliche Prognose", () => {
    const low = measured(-0.06);
    const honest = measured(0);
    expect(low.cred).toBeLessThan(honest.cred);
    expect(low.mood).toBeLessThan(honest.mood);
  });

  it("eine hohe Prognose zählt nur so weit, wie dein Wort trägt", () => {
    const { state, day } = quarter();
    const high = day.consensus + 0.04;
    expect(forecastReaction(state, day, high, 80)).toBeGreaterThan(forecastReaction(state, day, high, 20) * 1.8);
    expect(forecastReaction(state, day, day.consensus - 0.04, 80)).toBeLessThan(-0.05);
  });

  it("weist Prognosen außerhalb des Reglers zurück", () => {
    const { state, day } = quarter();
    expect(() => act(state, { type: "results", move: "stage", forecast: forecastRange(state, day).max + 0.05 })).toThrow(GameRuleError);
  });
});

describe("Am Pult", () => {
  it("Zahl offenlegen kostet bei echter Schwäche, Vorbereitung und Vertrauen mildern es", () => {
    const q = { sev: 0.8, known: false, by: "analyst" as const };
    const raw = judgeAnswer(q, "zahl", calm);
    const ready = judgeAnswer(q, "zahl", { ...calm, prep: 2, cred: 90 });
    expect(raw.effect).toBeLessThan(-0.03);
    expect(ready.effect).toBeGreaterThan(raw.effect);
    expect(judgeAnswer({ ...q, sev: 0.1 }, "zahl", calm).effect).toBeGreaterThan(0);
  });

  it("keine Antwort ist immer die beste", () => {
    const strong = { ...calm, cred: 80, finance: 70 };
    const best = (q: { sev: number; known: boolean; by: "analyst" }, x: typeof calm) => (["zahl", "zusage", "ausweichen", "cfo"] as const).map((c) => ({ c, e: judgeAnswer(q, c, x).effect })).sort((a, b) => b.e - a.e)[0]!.c;
    const winners = new Set([
      best({ sev: 0.1, known: false, by: "analyst" }, { ...calm, cred: 20 }),
      best({ sev: 0.8, known: false, by: "analyst" }, strong),
      best({ sev: 0.8, known: false, by: "analyst" }, { ...calm, cred: 25 }),
      best({ sev: 0.35, known: false, by: "analyst" }, { ...strong, cred: 30, finance: 80, roll: 0 }),
    ]);
    expect(winners.size).toBeGreaterThanOrEqual(3);
  });

  it("spielt einen ganzen Zahlentag durch, bucht die Folgen sofort und bleibt unter 20 Prozent", () => {
    const { state, id, day } = quarter((s, cid) => {
      company(s, cid).metrics.topCustomer = 0.6;
    });
    const before = valuation(company(state, id).metrics);
    let s = act(state, { type: "results", move: "prepare", days: 2 });
    expect(s.daysUsed - state.daysUsed).toBe(2);
    s = act(s, { type: "results", move: "stage", forecast: day.consensus });
    expect(s.results!.day!.questions.length).toBeGreaterThanOrEqual(3);
    expect(s.results!.day!.questions.length).toBeLessThanOrEqual(5);
    expect(() => act(s, { type: "results", move: "answer", index: 1, choice: "zahl" })).toThrow(GameRuleError);
    for (let i = 0; s.results!.day!.status === "stage"; i++) s = act(s, { type: "results", move: "answer", index: i, choice: i === 0 ? "zusage" : "zahl" });
    const done = s.results!.day!;
    expect(done.status).toBe("done");
    expect(Math.abs(done.moved)).toBeLessThanOrEqual(0.2);
    expect(done.questions.every((q) => q.reason && !q.reason.includes("undefined"))).toBe(true);
    expect(done.lines.length).toBeGreaterThanOrEqual(3);
    expect(valuation(company(s, id).metrics) / before - 1).toBeCloseTo(done.moved, 1);
    expect(s.results!.promises).toHaveLength(1);
    expect(s.results!.forecasts[0]!.due).toBe(11);
    expect(() => act(s, { type: "results", move: "delegate" })).toThrow(GameRuleError);
  });

  it("wer die Schwäche selbst nennt, wird nicht mehr danach gefragt", () => {
    const { state, day } = quarter((s, cid) => {
      company(s, cid).metrics.topCustomer = 0.6;
    });
    const s = act(state, { type: "results", move: "stage", forecast: day.consensus, named: "kunde" });
    expect(s.results!.day!.questions.some((q) => q.topic === "kunde")).toBe(false);
    expect(s.results!.cred).toBe(54);
  });

  it("stellt dieselbe Frage nicht zweimal in zwei Jahren", () => {
    for (const lines of Object.values(QUESTIONS)) expect(new Set(lines.map((l) => l.toString())).size).toBe(lines.length);
    expect(Math.min(...Object.values(QUESTIONS).map((x) => x.length))).toBeGreaterThanOrEqual(6);
  });
});

describe("Spätfolgen", () => {
  it("eine gebrochene Zusage kostet mehr, als sie gebracht hat; eine gehaltene zahlt sich aus", () => {
    const run = (target: number) => {
      const { state, id } = quarter();
      resultsOf(state).day!.status = "done";
      state.month = 14;
      state.results!.forecasts = [];
      state.results!.promises = [{ id: "p", ref: refOf(id), name: "Test", topic: "wachstum", target, text: "mehr Umsatz", month: 8, due: 14 }];
      expect(promiseMet(state, state.results!.promises[0]!)).toBe(target === 1);
      const notes: string[] = [];
      resultsMonth(ctxOf(state), 13, notes);
      return { mood: company(state, id).metrics.mood ?? 0, cred: state.results!.cred };
    };
    expect(run(1)).toEqual({ mood: 0.05, cred: 58 });
    expect(run(1e12)).toEqual({ mood: -0.07, cred: 38 });
  });

  it("Verschwiegenes fliegt auf, solange es stimmt, und verschwindet, wenn es behoben ist", () => {
    const run = (fixed: boolean) => {
      const { state, id } = quarter((s, cid) => {
        company(s, cid).metrics.topCustomer = 0.6;
      });
      const rs = resultsOf(state);
      rs.day!.status = "done";
      rs.hidden = [{ ref: refOf(id), name: "Test", topic: "kunde", month: 8, sev: 1 }];
      company(state, id).metrics.topCustomer = fixed ? 0.1 : 0.6;
      const notes: string[] = [];
      for (let m = 9; m <= 14 && rs.hidden.length > 0; m++) {
        state.month = m;
        resultsMonth(ctxOf(state), m - 1, notes);
      }
      return { cred: rs.cred, found: notes.some((n) => n.includes("Aufgeflogen")), left: rs.hidden.length };
    };
    expect(run(true)).toEqual({ cred: 50, found: false, left: 0 });
    const caught = run(false);
    expect(caught.found).toBe(true);
    expect(caught.cred).toBeLessThan(45);
  });

  it("ohne Spieler übernimmt der CFO, kleiner in beide Richtungen und ohne Folgen für dein Wort", () => {
    const { state } = quarter();
    const s = close(state);
    const past = s.results!.past[0]!;
    expect(past.text).toContain("CFO");
    expect(Math.abs(past.moved)).toBeLessThanOrEqual(0.04);
    expect(s.results!.cred).toBe(50);
    expect(s.reports[0]!.notes.some((n) => n.includes("CFO"))).toBe(true);
  });
});

describe("Jahresabschluss", () => {
  function annual(): { state: GameState; id: string } {
    const g = ownedGame(4);
    company(g.state, g.id).joined = 1;
    const state = close(g.state);
    expect(state.results!.day).toMatchObject({ kind: "jahr", month: 5 });
    state.results!.day!.audit = { kind: "rueckstellung", amount: 100_000 };
    return { state, id: g.id };
  }

  it("Korrigieren senkt das Ergebnis wirklich und hebt die Glaubwürdigkeit", () => {
    const { state, id } = annual();
    const before = company(state, id).metrics;
    const s = act(state, { type: "results", move: "audit", choice: "correct" });
    const after = company(s, id).metrics;
    expect(after.ebitdaLtm).toBe(before.ebitdaLtm! - 100_000);
    expect(after.cash).toBeLessThan(before.cash);
    expect(valuation(after)).toBeLessThan(valuation(before));
    expect(s.results!.cred).toBe(57);
  });

  it("zeigt vor der Korrektur, was die Bank danach sieht", () => {
    const { state, id } = annual();
    company(state, id).lbo = { acquired: 1, entryEv: 6_000_000, entryEbitda: 900_000, equity: 3_000_000, bank: 3_000_000, rate: 0.06, payment: 40_000, vendors: [], earnouts: [], breach: 0, status: "ok", handover: [] };
    const s = act(state, { type: "results", move: "audit", choice: "correct" });
    expect(s.results!.day!.lines.join(" ")).toMatch(/Covenant hält|Verschuldung liegt/);
    expect(leverageAfter(state, state.results!.day!)).toBeGreaterThan(0);
  });

  it("Nachbohren kostet Tage und geht nur einmal", () => {
    const { state } = annual();
    const s = act(state, { type: "results", move: "audit", choice: "dig" });
    expect(s.daysUsed - state.daysUsed).toBe(2);
    expect(s.results!.day!.audit!.dug).toBeDefined();
    expect(() => act(s, { type: "results", move: "audit", choice: "dig" })).toThrow(GameRuleError);
    expect(act(s, { type: "results", move: "audit", choice: "explain" }).results!.day!.status).toBe("done");
  });

  it("das Gesellschafterdarlehen zahlst du privat zurück oder gar nicht", () => {
    const { state, id } = annual();
    state.results!.day!.audit = { kind: "darlehen", amount: 200_000 };
    const s = act(state, { type: "results", move: "audit", choice: "correct" });
    expect(state.cash - s.cash).toBe(200_000);
    expect(company(s, id).metrics.cash - company(state, id).metrics.cash).toBe(200_000);
    expect(() => act({ ...state, cash: 1_000 }, { type: "results", move: "audit", choice: "correct" })).toThrow(GameRuleError);
  });
});

describe("Verträglichkeit", () => {
  it("lädt alte Spielstände ohne die neuen Felder und lässt sie beim Lesen unberührt", () => {
    const old = structuredClone(newGame(9));
    expect(old.results).toBeUndefined();
    const up = upgradeState(old);
    resultsRead(up);
    expect(credLift(up)).toBe(0);
    expect(up.results).toBeUndefined();
    expect(close(up).month).toBe(2);
  });

  it("ein Vertrauensaufschlag wirkt auf den Wert und baut sich ab", () => {
    const { state, id } = ownedGame(8);
    const s = company(state, id);
    const plain = valuation(s.metrics);
    s.metrics.mood = 0.1;
    expect(valuation(s.metrics)).toBeCloseTo(plain * 1.1, 0);
    expect(company(close(state), id).metrics.mood).toBeCloseTo(0.088, 3);
  });

  it("gleicher Seed, gleicher Zahlentag", () => {
    expect(quarter().day).toEqual(quarter().day);
  });

  it("prüft jede Eingabe", () => {
    const ok = [
      { type: "results", move: "prepare", days: 1 },
      { type: "results", move: "stage", forecast: 0.03, named: "kunde" },
      { type: "results", move: "answer", index: 0, choice: "zusage" },
      { type: "results", move: "delegate" },
      { type: "results", move: "audit", choice: "dig" },
    ];
    for (const a of ok) expect(parseAction(a)).toEqual(a);
    const bad = [
      { type: "results", move: "prepare", days: 9 },
      { type: "results", move: "stage", forecast: "viel" },
      { type: "results", move: "stage", forecast: Infinity },
      { type: "results", move: "stage", forecast: 0.03, named: "zusage" },
      { type: "results", move: "answer", index: -1, choice: "zahl" },
      { type: "results", move: "answer", index: 0, choice: "lügen" },
      { type: "results", move: "audit", choice: "verbrennen" },
      { type: "results", move: "x" },
    ];
    for (const a of bad) expect(parseAction(a)).toBeNull();
  });

  it("findet echte Schwächen aus echten Zahlen", () => {
    const { state, id } = ownedGame(8);
    company(state, id).metrics.topCustomer = 0.7;
    expect(weaknesses(state, refOf(id)).map((w) => w.topic)).toContain("kunde");
    company(state, id).metrics.topCustomer = 0.1;
    expect(weaknesses(state, refOf(id)).map((w) => w.topic)).not.toContain("kunde");
  });
});

describe("Zahlentag: Jede Firma kommt dran", () => {
  it("nie zweimal dieselbe hintereinander, und am Abend davor darf man wechseln", () => {
    const s: GameState = { ...newGame(4), month: 20 };
    const basis = s.startups[0]!;
    s.startups = ["gross", "mittel", "klein"].map((id, i) => ({ ...structuredClone(basis), id, name: id, status: "active" as const, stake: 80, capTable: [], joined: 1, metrics: { ...structuredClone(basis.metrics), revenue: [4_000_000, 600_000, 300_000][i]! } }));
    const dran: string[] = [];
    for (let q = 0; q < 6; q++) {
      const ref = anDerReihe(s)!;
      dran.push(ref.id);
      s.results = { ...resultsRead(s), zuletzt: { ...s.results?.zuletzt, [`firma|${ref.id}`]: s.month } };
      s.month += 3;
    }
    expect(dran[0]).toBe("gross");
    expect(new Set(dran).size).toBe(3);
    dran.slice(1).forEach((id, i) => expect(id).not.toBe(dran[i]));
  });
});
