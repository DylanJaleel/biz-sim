import { buchVon } from "./boerse";
import { controlPct } from "./captable";
import { activeSeats, corporateFee } from "./corporates";
import { annuityOf, netLeverage } from "./lbo";
import { BANK_YEARS, COVENANT } from "./mna-config";
import { listedOf, listedPrice, marketCap } from "./market";
import { eur, mio, times, type Ctx } from "./mna-core";
import { netRandom } from "./network";
import { reiseHin } from "./fahrt";
import { monthDays } from "./office";
import { calendarMonth } from "./network-events";
import { valueEbitda } from "./ebitda";
import { JOURNALISTS } from "./press-people";
import { ANALYST_HOUSES, ANALYST_NAMES, PROMISE_TEXT, QUESTIONS, REASONS, type Answer, type AnswerOutcome, type QuestionFacts, type Topic } from "./results-texts";
import { antwortSatz } from "./results-antworten";
import { rivalsIn, rivalsOf } from "./rivals";
import { applyDelta, monthlyCashFlow, project, valuation } from "./sim";
import type { GameState, Mail, Startup } from "./types";
import { arbeitVon } from "./vorstand-arbeit";

// Zahlentag und Jahresabschluss.
//
// Daten: state.results = { cred, credLog, day, forecasts, promises, hidden, events, past, used }
//   day        der eine Termin des Quartals: Firma, Zahlen, Prüfstand der letzten Prognose,
//              geplante Fragen, Antworten, gebuchte Folgen. Status: evening → stage → done
//   forecasts  Prognose je Firma mit Basisumsatz; nach drei Monaten gegen den simulierten Umsatz gemessen
//   promises   Zusagen vom Pult mit messbarem Ziel und Frist
//   hidden     verschwiegene Schwächen; wer sie behebt, hört nie wieder davon, sonst fliegen sie auf
//   cred       Glaubwürdigkeit 0–100: verstärkt oder entwertet alles, was du ankündigst
// Zielkonflikte:
//   hohe Prognose    heute mehr Wert, in drei Monaten Fallhöhe
//   Schwäche nennen  kostet sofort, dafür keine Frage dazu und kein Auffliegen
//   zusagen          hebt den Wert heute mit deiner Glaubwürdigkeit als Pfand
//   ausweichen       gratis, wenn es keiner merkt; das Risiko bleibt Monate liegen
//   Vorbereitung     kostet Tage, die anderswo fehlen
// Wirkung auf den Wert: metrics.mood (Vertrauensaufschlag auf den Firmenwert, baut
// sich ab) oder der Börsenkurs. Eigene Zähler und Würfel: Partien ohne Zahlentag
// laufen unverändert.

export const RESULTS = {
  /** Months in the company before it reports. */
  minMonths: 3,
  minValue: 1_500_000,
  minRevenueYear: 1_000_000,
  /** Largest move of the company value on one day. */
  cap: 0.2,
  maxPrep: 2,
  forecastMonths: 3,
  promiseMonths: 6,
  hiddenMonths: 6,
  digDays: 2,
} as const;

export type RefKind = "firma" | "konzern" | "boerse";
export interface ResultRef {
  kind: RefKind;
  id: string;
}

export interface PlannedQuestion {
  topic: Topic;
  /** How much it hurts, 0..1. */
  sev: number;
  /** The hall already suspects it. */
  known: boolean;
  variant: number;
  who: string;
  house: string;
  by: "analyst" | "rival" | "press";
}

export interface AskedQuestion extends PlannedQuestion {
  text: string;
  answer?: Answer;
  /** Change of the company value (0.01 = +1 %) and of the hall. */
  effect?: number;
  hall?: number;
  reason?: string;
  quote?: string;
}

export type FindingKind = "umsatz" | "vorraete" | "rueckstellung" | "darlehen";
export interface AuditCase {
  kind: FindingKind;
  /** Result that goes away when corrected (euros a year), or the loan. */
  amount: number;
  dug?: "harmlos" | "cfo" | "groesser";
  choice?: "correct" | "explain";
  qualified?: boolean;
}

export interface ResultsDay {
  id: string;
  kind: "quartal" | "jahr";
  month: number;
  ref: ResultRef;
  status: "evening" | "stage" | "done";
  /** Growth of the last quarter and what was expected of it. */
  actual: number;
  expected: number;
  own: boolean;
  /** Analysts' estimate for the next quarter. */
  consensus: number;
  prep: number;
  plan: PlannedQuestion[];
  forecast?: number;
  named?: Topic;
  questions: AskedQuestion[];
  hall: number;
  /** Value moved so far on this day. */
  moved: number;
  valueBefore: number;
  /** Annual revenue on the day: forecasts are measured from here. */
  base: number;
  opening: string[];
  lines: string[];
  delegated?: boolean;
  audit?: AuditCase;
}

export interface Forecast {
  ref: ResultRef;
  name: string;
  month: number;
  due: number;
  value: number;
  base: number;
  cfo?: boolean;
}

export interface Promise_ {
  id: string;
  ref: ResultRef;
  name: string;
  topic: Topic;
  target: number;
  text: string;
  month: number;
  due: number;
}

export interface Hidden {
  ref: ResultRef;
  name: string;
  topic: Topic;
  month: number;
  sev: number;
  /** Not said by you but by the CFO: hurts less. */
  cfo?: boolean;
}

/** What the press picks up (press.ts reads it, results.ts never looks back). */
export interface ResultsEvent {
  month: number;
  kind: "prognose" | "schwaeche" | "testat";
  ref: ResultRef;
  name: string;
  fact: string;
}

export interface ResultsState {
  cred: number;
  credLog: { month: number; delta: number; text: string }[];
  day?: ResultsDay;
  forecasts: Forecast[];
  promises: Promise_[];
  hidden: Hidden[];
  events: ResultsEvent[];
  past: { id: string; month: number; name: string; kind: "quartal" | "jahr"; moved: number; text: string }[];
  /** How often a topic was asked (rotates the wording). */
  used: Partial<Record<Topic, number>>;
  /** Wann welche Firma zuletzt am Pult war: So kommt jede einmal dran. */
  zuletzt?: Record<string, number>;
  hits: number;
  misses: number;
  kept: number;
  broken: number;
  seq: number;
}

export type ResultsAction =
  | { type: "results"; move: "prepare"; days: 1 | 2 }
  | { type: "results"; move: "stage"; forecast: number; named?: Topic; /** Zum Saal gefahren (die Seite schickt es immer mit). */ vorOrt?: boolean }
  | { type: "results"; move: "answer"; index: number; choice: Answer }
  | { type: "results"; move: "delegate" }
  | { type: "results"; move: "wechsel"; id: string }
  | { type: "results"; move: "audit"; choice: "correct" | "explain" | "dig" };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round3 = (v: number) => Math.round(v * 1000) / 1000;
export const pctText = (v: number, sign = true) =>
  `${sign && v > 0.0004 ? "+" : v < -0.0004 ? "−" : ""}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })}\u00a0%`;
const plain = (v: number) => pctText(v, false);
const money = (v: number) => (Math.abs(v) >= 1_000_000 ? mio(v) : eur(Math.round(v / 1000) * 1000));

function empty(): ResultsState {
  return { cred: 50, credLog: [], forecasts: [], promises: [], hidden: [], events: [], past: [], used: {}, hits: 0, misses: 0, kept: 0, broken: 0, seq: 0 };
}

export function resultsOf(state: GameState): ResultsState {
  if (!state.results) state.results = empty();
  return state.results;
}

/** Read-only view for pages, bots and tests: never writes into the state. */
export function resultsRead(state: GameState): ResultsState {
  return state.results ?? empty();
}

const rand = (state: GameState, purpose: string) => netRandom(state.seed, `results|${purpose}`);
const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]!;

/** Mail without the game's counter, so other rolls stay where they are. */
function resultsMail(state: GameState, data: Omit<Mail, "id" | "month" | "read">): void {
  const rs = resultsOf(state);
  rs.seq += 1;
  state.mails.unshift({ ...data, id: `rzm${rs.seq}`, month: state.month, read: false });
  if (state.mails.length > 80) state.mails.length = 80;
}

export function credLabel(cred: number): string {
  if (cred >= 80) return "Dein Wort gilt";
  if (cred >= 62) return "Man glaubt dir";
  if (cred >= 40) return "Abwartend";
  if (cred >= 22) return "Man rechnet nach";
  return "Man glaubt dir nichts";
}

/** Changes your credibility and remembers why. */
export function credit(state: GameState, delta: number, text: string): void {
  const rs = resultsOf(state);
  const before = rs.cred;
  rs.cred = clamp(Math.round(rs.cred + delta), 0, 100);
  if (rs.cred === before) return;
  rs.credLog.unshift({ month: state.month, delta: rs.cred - before, text });
  if (rs.credLog.length > 14) rs.credLog.length = 14;
}

/** Investors add or cut a little for your word (−1/3 … +1/3 of a market mood). */
export const credLift = (state: GameState) => (resultsRead(state).cred - 50) / 150;

// ---------------------------------------------------------------------------
// Zahlen einer Firma
// ---------------------------------------------------------------------------

export function startupOfRef(state: GameState, ref: ResultRef): Startup | undefined {
  return ref.kind === "boerse" ? undefined : state.startups.find((s) => s.id === ref.id && s.status === "active");
}

export function refName(state: GameState, ref: ResultRef): string {
  return ref.kind === "boerse" ? (listedOf(ref.id, state.market)?.name ?? ref.id) : (state.startups.find((s) => s.id === ref.id)?.name ?? ref.id);
}

/** Annual revenue. A listed company reports the figures behind its price (boerse.ts). */
export function refRevenue(state: GameState, ref: ResultRef): number {
  if (ref.kind !== "boerse") return (startupOfRef(state, ref)?.metrics.revenue ?? 0) * 12;
  const d = listedOf(ref.id, state.market);
  if (!d) return 0;
  return buchVon(state.market, d).umsatz;
}

export function refValue(state: GameState, ref: ResultRef): number {
  if (ref.kind === "boerse") return marketCap(state.market, ref.id);
  const s = startupOfRef(state, ref);
  return s ? valuation(s.metrics) : 0;
}

export interface Figures {
  revenue: number;
  /** Growth against the quarter before. */
  growth: number;
  ebitda: number;
  margin: number;
  cash: number | null;
  /** Months of costs the cash covers. */
  months: number | null;
  /** Months until the cash is gone; null when the company earns money. */
  runway: number | null;
  leverage: number | null;
  limit: number | null;
  trust: number;
  finance: number;
  topCustomer: number;
  value: number;
}

export function figures(state: GameState, ref: ResultRef): Figures {
  const revenue = refRevenue(state, ref);
  const value = refValue(state, ref);
  const s = startupOfRef(state, ref);
  if (!s) {
    const d = listedOf(ref.id, state.market);
    const b = d ? buchVon(state.market, d) : null;
    return { revenue, growth: b?.q.at(-1)?.ist ?? (b?.wachstum ?? 0) / 4, ebitda: revenue * (b?.marge ?? 0) * 1.5, margin: (b?.marge ?? 0) * 1.5, cash: null, months: null, runway: null, leverage: null, limit: null, trust: 60, finance: 65, topCustomer: 0.1, value };
  }
  const m = s.metrics;
  const past = s.history.find((h) => h.month === state.month - 3) ?? s.history[Math.max(0, s.history.length - 4)];
  const flow = monthlyCashFlow(m);
  const ebitda = valueEbitda(m);
  const lev = s.lbo ? netLeverage(s) : null;
  return {
    revenue,
    growth: past && past.revenue > 0 ? m.revenue / past.revenue - 1 : m.growth * 3,
    ebitda,
    margin: m.revenue > 0 ? ebitda / (m.revenue * 12) : 0,
    cash: m.cash,
    months: m.opex > 0 ? Math.max(0, m.cash) / m.opex : 0,
    runway: flow < 0 ? Math.max(0, m.cash) / -flow : null,
    leverage: lev !== null && Number.isFinite(lev) ? lev : s.lbo ? 9.9 : null,
    limit: s.lbo ? COVENANT + (s.lbo.headroom ?? 0) : null,
    trust: Math.round(Math.min(m.trust, m.morale)),
    finance: Math.round(m.axes.finance),
    topCustomer: m.topCustomer,
    value,
  };
}

const mature = (state: GameState, ref: ResultRef) => ref.kind !== "firma" || startupOfRef(state, ref)?.metrics.valuedOn === "ebitda";
/** A forecast this far off still counts as met. */
export const tolerance = (state: GameState, ref: ResultRef) => (mature(state, ref) ? 0.01 : 0.025);

/** What the next quarter brings if nothing changes: the CFO's own calculation. */
export function outlook(state: GameState, ref: ResultRef): number {
  const s = startupOfRef(state, ref);
  if (!s) {
    // Half of the hidden trend is visible to the CFO.
    const d = listedOf(ref.id, state.market);
    const b = d ? buchVon(state.market, d) : null;
    return b ? clamp(b.wachstum / 4 + b.trend * 0.5, -0.2, 0.2) : 0;
  }
  const p = project(s, 3).months;
  return s.metrics.revenue > 0 && p.length > 0 ? p[p.length - 1]!.revenue / s.metrics.revenue - 1 : 0;
}

/** Real weaknesses with their weight 0..1, worst first. */
export function weaknesses(state: GameState, ref: ResultRef): { topic: Topic; sev: number }[] {
  const f = figures(state, ref);
  const s = startupOfRef(state, ref);
  const out: { topic: Topic; sev: number }[] = [];
  const add = (topic: Topic, sev: number) => {
    if (sev >= 0.25) out.push({ topic, sev: round3(clamp(sev, 0, 1)) });
  };
  const expected = outlook(state, ref);
  add("wachstum", ((mature(state, ref) ? 0.01 : 0.06) - Math.min(f.growth, expected)) / (mature(state, ref) ? 0.06 : 0.12));
  if (s) {
    const m = s.metrics;
    add("kunde", (f.topCustomer - 0.2) / 0.4);
    if (f.runway !== null) add("kasse", (12 - f.runway) / 12);
    else if (ref.kind === "firma") add("kasse", (1.5 - (f.months ?? 0)) / 1.5);
    add("marge", mature(state, ref) ? (0.1 - f.margin) / 0.1 : f.margin < -0.3 ? Math.min(0.9, -f.margin * 0.6) : 0);
    if (f.leverage !== null && f.limit) add("schulden", (f.leverage / f.limit - 0.55) / 0.45);
    else if (m.debt > 0) add("schulden", m.debt / Math.max(1, f.revenue) - 0.2);
    add("vertrauen", (58 - f.trust) / 35);
    if (s.lbo && state.month - s.lbo.acquired <= 18) add("funde", (s.findings ?? []).filter((x) => x.found).length * 0.35);
  }
  const last = resultsRead(state).day;
  if (last && sameRef(last.ref, ref) && last.own && last.actual < last.expected - tolerance(state, ref)) add("prognose", 0.35 + (last.expected - last.actual) * 4);
  return out.sort((a, b) => b.sev - a.sev);
}

export const sameRef = (a: ResultRef, b: ResultRef) => a.kind === b.kind && a.id === b.id;

export function sevOf(state: GameState, ref: ResultRef, topic: Topic): number {
  return weaknesses(state, ref).find((w) => w.topic === topic)?.sev ?? 0;
}

/** The figure behind a topic, as the laptop shows it. */
export function topicFigure(state: GameState, ref: ResultRef, topic: Topic): string {
  const f = figures(state, ref);
  switch (topic) {
    case "kunde":
      return `${plain(f.topCustomer)} des Umsatzes`;
    case "kasse":
      return f.runway !== null ? `${money(f.cash ?? 0)}, reicht ${f.runway.toLocaleString("de-DE", { maximumFractionDigits: 1 })} Monate` : f.cash !== null ? `${money(f.cash)}, ${(f.months ?? 0).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Monate Kosten` : "geordnet";
    case "marge":
      return `${pctText(f.margin, false)} Marge`;
    case "schulden":
      return f.leverage !== null ? `${times(f.leverage)} EBITDA bei Grenze ${times(f.limit ?? 0)}` : money(startupOfRef(state, ref)?.metrics.debt ?? 0);
    case "vertrauen":
      return `${f.trust} von 100`;
    case "funde":
      return (startupOfRef(state, ref)?.findings ?? []).filter((x) => x.found).map((x) => x.title).join(", ") || "keine";
    case "zusage": {
      const p = resultsRead(state).promises.find((x) => sameRef(x.ref, ref));
      return p ? p.text : "keine";
    }
    default:
      return `Umsatz ${pctText(f.growth)} im Quartal`;
  }
}

function factsFor(state: GameState, ref: ResultRef): QuestionFacts {
  const f = figures(state, ref);
  const rs = resultsRead(state);
  return {
    name: refName(state, ref),
    growth: pctText(f.growth),
    margin: pctText(f.margin, false),
    customer: plain(f.topCustomer),
    cash: money(f.cash ?? 0),
    runway: `${(f.runway ?? f.months ?? 0).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Monate`,
    leverage: times(f.leverage ?? 0),
    limit: times(f.limit ?? COVENANT),
    trust: String(f.trust),
    forecast: pctText(rs.day?.expected ?? 0),
    finding: (startupOfRef(state, ref)?.findings ?? []).find((x) => x.found)?.title ?? "eine Altlast",
    promise: rs.promises.find((p) => sameRef(p.ref, ref))?.text ?? "mehr Umsatz",
  };
}

// ---------------------------------------------------------------------------
// Wirkung
// ---------------------------------------------------------------------------

/** Moves the value of a company: the share price, or the confidence premium on the value of a private one. */
export function shiftValue(state: GameState, ref: ResultRef, d: number): number {
  if (d === 0) return 0;
  if (ref.kind === "boerse") {
    if (!listedOf(ref.id, state.market)) return 0;
    const price = listedPrice(state.market, ref.id);
    state.market.listed = { ...(state.market.listed ?? {}), [ref.id]: Math.max(1, Math.round(price * (1 + d) * 100) / 100) };
    return d;
  }
  const i = state.startups.findIndex((s) => s.id === ref.id && s.status === "active");
  if (i < 0) return 0;
  const s = state.startups[i]!;
  const before = s.metrics.mood ?? 0;
  const mood = round3(clamp(before + d, -0.25, 0.25));
  state.startups[i] = { ...s, metrics: { ...s.metrics, mood } };
  return mood - before;
}

function patch(state: GameState, ref: ResultRef, delta: Parameters<typeof applyDelta>[1]): void {
  const i = state.startups.findIndex((s) => s.id === ref.id && s.status === "active");
  if (ref.kind !== "boerse" && i >= 0) state.startups[i] = applyDelta(state.startups[i]!, delta);
}

/** Moves the value during the day, within the daily limit. */
function move(state: GameState, day: ResultsDay, d: number): number {
  const allowed = clamp(day.moved + d, -RESULTS.cap, RESULTS.cap) - day.moved;
  const done = round3(shiftValue(state, day.ref, round3(allowed)));
  day.moved = round3(day.moved + done);
  return done;
}

/** The bank adjusts the interest on a purchase loan after the numbers. */
function bankStep(state: GameState, ref: ResultRef, step: number): boolean {
  const i = state.startups.findIndex((s) => s.id === ref.id && s.status === "active");
  const s = state.startups[i];
  if (ref.kind !== "firma" || !s?.lbo || s.lbo.bank <= 0) return false;
  const rate = clamp(s.lbo.rate + step, 0.03, 0.14);
  if (Math.abs(rate - s.lbo.rate) < 1e-6) return false;
  state.startups[i] = { ...s, lbo: { ...s.lbo, rate, payment: annuityOf(s.lbo.bank, rate, BANK_YEARS * 12) } };
  return true;
}

// ---------------------------------------------------------------------------
// Wer berichtet
// ---------------------------------------------------------------------------

/** Months with a Zahlentag: February, May, August, November; February is the annual report. */
export const isResultsMonth = (month: number) => month >= 4 && calendarMonth(month) % 3 === 1;
export const isAnnual = (month: number) => calendarMonth(month) === 1;
export function nextResultsMonth(month: number): number {
  let m = month + 1;
  while (!isResultsMonth(m)) m += 1;
  return m;
}

function leads(state: GameState, s: Startup): boolean {
  if (controlPct(s) >= 50) return true;
  return state.rounds.some((r) => r.startupId === s.id && r.status === "closed" && (r.take === "lead" || r.take === "syndicate")) && s.stake >= 10;
}

/** Everyone who reports this quarter, most important first. */
export function reporters(state: GameState): ResultRef[] {
  return berichtende(state).map((x) => x.ref);
}

function berichtende(state: GameState): { ref: ResultRef; weight: number }[] {
  const seats = new Set(activeSeats(state).map((x) => x.id));
  const list: { ref: ResultRef; weight: number }[] = [];
  for (const s of state.startups) {
    if (s.status !== "active") continue;
    if (s.corporate) {
      // A mandate counts by its fee: no shares, but your name is on the report.
      if (seats.has(s.id)) list.push({ ref: { kind: "konzern", id: s.id }, weight: corporateFee(state, s).mine * 12 * 4 });
      continue;
    }
    const value = valuation(s.metrics);
    if (!leads(state, s) || state.month - s.joined < RESULTS.minMonths) continue;
    if (value < RESULTS.minValue && s.metrics.revenue * 12 < RESULTS.minRevenueYear) continue;
    list.push({ ref: { kind: "firma", id: s.id }, weight: (value * s.stake) / 100 });
  }
  for (const [id, st] of Object.entries(state.market.stakes ?? {})) {
    if (st.seat && st.shares > 0 && listedOf(id, state.market)) list.push({ ref: { kind: "boerse", id }, weight: st.shares * listedPrice(state.market, id) });
  }
  return list.sort((a, b) => b.weight - a.weight);
}

const refKey = (r: ResultRef) => `${r.kind}|${r.id}`;

/** Vor wie vielen Monaten die Firma zuletzt am Pult war; undefined: noch nie. */
export function zuletztAmPult(state: GameState, ref: ResultRef): number | undefined {
  const rs = resultsRead(state);
  const m = rs.zuletzt?.[refKey(ref)] ?? rs.past.find((p) => p.name === refName(state, ref))?.month;
  return m === undefined ? undefined : state.month - m;
}

/** Wer an der Reihe ist: Größe zählt, aber wer länger nicht dran war, zählt mehr. Nie zweimal hintereinander dieselbe Firma. */
export function anDerReihe(state: GameState): ResultRef | undefined {
  const alle = berichtende(state).map((x) => ({ ref: x.ref, seit: Math.min(zuletztAmPult(state, x.ref) ?? 15, 15), weight: x.weight }));
  const frisch = alle.filter((x) => x.seit > 3);
  return (frisch.length > 0 ? frisch : alle).sort((a, b) => Math.pow(Math.max(1, b.weight), 0.25) * b.seit - Math.pow(Math.max(1, a.weight), 0.25) * a.seit)[0]?.ref;
}

// ---------------------------------------------------------------------------
// Ansetzen
// ---------------------------------------------------------------------------

function planQuestions(state: GameState, ref: ResultRef): PlannedQuestion[] {
  const r = rand(state, `plan|${ref.id}|${state.month}`);
  const rs = resultsRead(state);
  const value = refValue(state, ref);
  const count = ref.kind !== "firma" || value >= 100_000_000 ? 5 : value >= 15_000_000 ? 4 : 3;
  const topics = weaknesses(state, ref);
  if (rs.promises.some((p) => sameRef(p.ref, ref))) topics.splice(1, 0, { topic: "zusage", sev: 0.3 });
  for (const t of ["strategie", "wachstum", "marge", "vertrauen", "kunde"] as const) if (!topics.some((x) => x.topic === t) && (ref.kind !== "boerse" || t !== "kunde")) topics.push({ topic: t, sev: 0.1 });
  const people = [...ANALYST_NAMES];
  const houses = [...ANALYST_HOUSES];
  // One more than will be asked: naming a weakness yourself takes its question away.
  return topics.slice(0, count + 1).map((t, i) => {
    const special = i === 1 ? r() : 1;
    const rival = special < 0.4 && rivalsIn(state) ? pick(r, rivalsOf(state)) : null;
    const press = !rival && special < 0.7 ? pick(r, JOURNALISTS) : null;
    return {
      topic: t.topic,
      sev: t.sev,
      known: r() < 0.15 + t.sev * 0.6,
      variant: rs.used[t.topic] ?? 0,
      who: rival ? rival.head : press ? press.name : people.splice(Math.floor(r() * people.length) % people.length, 1)[0]!,
      house: rival ? rival.name : press ? press.house : houses.splice(Math.floor(r() * houses.length) % houses.length, 1)[0]!,
      by: rival ? ("rival" as const) : press ? ("press" as const) : ("analyst" as const),
    };
  });
}

/** The open point of the auditor, from the numbers of the year. */
function auditCase(state: GameState, ref: ResultRef): AuditCase {
  const f = figures(state, ref);
  const s = startupOfRef(state, ref);
  const r = rand(state, `audit|${ref.id}|${state.month}`);
  const kinds: FindingKind[] = ["rueckstellung"];
  if (f.growth > 0.03 || f.topCustomer > 0.3) kinds.push("umsatz", "umsatz");
  if (s && ["Industrie", "Lebensmittel", "Logistik", "Maschinenbau", "Handel"].some((x) => s.sector.includes(x))) kinds.push("vorraete", "vorraete");
  if (s && ref.kind === "firma" && s.stake >= 50 && s.metrics.cash > 100_000) kinds.push("darlehen");
  const kind = pick(r, kinds);
  if (kind === "darlehen") return { kind, amount: Math.round(clamp(s!.metrics.cash * (0.15 + r() * 0.2), 20_000, 5_000_000) / 1000) * 1000 };
  const base = Math.max(f.revenue * 0.012, Math.max(0, f.ebitda) * 0.09);
  return { kind, amount: Math.max(5_000, Math.round((base * (0.45 + r() * 0.5)) / 1000) * 1000) };
}

/** Zahlen, Erwartung und Fragen für den Termin dieser Firma. */
function tagFuer(state: GameState, ref: ResultRef): ResultsDay {
  const rs = resultsOf(state);
  const f = figures(state, ref);
  const annual = isAnnual(state.month);
  const r = rand(state, `day|${ref.id}|${state.month}`);
  const last = [...rs.forecasts].reverse().find((x) => sameRef(x.ref, ref) && x.due === state.month && !x.cfo);
  const spread = mature(state, ref) ? 0.012 : 0.04;
  rs.seq += 1;
  const day: ResultsDay = {
    id: `rz${rs.seq}`,
    kind: annual ? "jahr" : "quartal",
    month: state.month,
    ref,
    status: "evening",
    actual: round3(f.growth),
    expected: round3(last ? last.value : f.growth + (r() - 0.55) * 2 * spread),
    own: Boolean(last),
    consensus: Math.round((outlook(state, ref) + (r() - 0.45) * 2 * spread) * 200) / 200,
    prep: 0,
    plan: [],
    questions: [],
    hall: clamp(Math.round(50 + (rs.cred - 50) / 4), 20, 80),
    moved: 0,
    valueBefore: f.value,
    base: f.revenue,
    opening: [],
    lines: [],
  };
  if (annual) day.audit = auditCase(state, ref);
  else day.plan = planQuestions(state, ref);
  rs.day = day;
  rs.zuletzt = { ...rs.zuletzt, [refKey(ref)]: state.month };
  return day;
}

/** Setzt den Termin des Quartals an: Die Firmen wechseln sich ab, die übrigen berichten über den CFO. */
function planDay(ctx: Ctx, notes: string[]): void {
  const state = ctx.state;
  const refs = reporters(state);
  const ref = anDerReihe(state);
  if (!ref) return;
  const annual = isAnnual(state.month);
  tagFuer(state, ref);
  const name = refName(state, ref);
  resultsMail(state, {
    kind: "system",
    from: annual ? "Wirtschaftsprüfung" : `Finanzabteilung ${name}`,
    subject: annual ? `${name}: Offene Feststellung im Jahresabschluss` : `${name}: Zahlentag diesen Monat`,
    body: annual
      ? `Der Abschluss von ${name} ist fast fertig. Ein Punkt ist offen, den ich nicht mit dem Finanzchef, sondern mit Ihnen klären will. Du findest den Termin unter Presse & Zahlentag. Ohne dich klärt es der CFO.`
      : `${name} legt diesen Monat die Quartalszahlen vor. Du stehst am Pult, wenn du willst.${refs.length > 1 ? " Willst du lieber eine andere Firma vertreten, wechselst du am Abend davor." : ""} Zahlen, Prognose und Vorbereitung findest du unter Presse & Zahlentag. Ohne dich macht es der CFO, vorsichtig und mit kleinerer Wirkung.`,
    startupId: ref.kind === "boerse" ? undefined : ref.id,
  });
  const others = refs.filter((x) => !sameRef(x, ref)).map((x) => refName(state, x));
  if (others.length > 0) {
    const shown = others.slice(0, 3).join(", ");
    notes.push(`Quartalszahlen: ${shown}${others.length > 3 ? ` und ${others.length - 3} weitere` : ""} ${others.length === 1 ? "berichtet" : "berichten"} über den CFO, ohne Überraschungen.`);
  }
}

// ---------------------------------------------------------------------------
// Prognose, Zusage, Verschwiegenes
// ---------------------------------------------------------------------------

export function forecastRange(state: GameState, day: ResultsDay): { min: number; max: number; step: number } {
  const w = mature(state, day.ref) ? 0.08 : 0.2;
  return { min: Math.round((day.consensus - w) * 200) / 200, max: Math.round((day.consensus + w) * 200) / 200, step: 0.005 };
}

/** How the market takes a forecast on the day it is given. */
export function forecastReaction(state: GameState, day: ResultsDay, value: number, cred = resultsRead(state).cred): number {
  const scale = mature(state, day.ref) ? 1.6 : 0.6;
  const diff = value - day.consensus;
  // A low forecast is always believed; a high one only as far as your word carries.
  const believed = diff > 0 ? clamp(0.25 + cred / 80, 0.25, 1.4) : 1;
  return round3(clamp(diff * scale * believed, -0.08, 0.08));
}

/** Measured against the simulated revenue. */
function checkForecasts(state: GameState, notes: string[]): void {
  const rs = resultsOf(state);
  for (const f of rs.forecasts.filter((x) => x.due === state.month)) {
    if (refRevenue(state, f.ref) <= 0 || f.base <= 0) continue;
    const boerse = f.ref.kind === "boerse" ? listedOf(f.ref.id, state.market) : undefined;
    // Forecasts from before the companies had books of their own are measured by the last quarter.
    const roh = refRevenue(state, f.ref) / f.base - 1;
    const actual = boerse && Math.abs(roh) > 0.3 ? (buchVon(state.market, boerse).q.at(-1)?.ist ?? f.value) : roh;
    const tol = tolerance(state, f.ref);
    const gap = actual - f.value;
    const half = f.cfo ? 0.4 : 1;
    if (gap < -tol) {
      const d = shiftValue(state, f.ref, -clamp(0.02 + -gap * (mature(state, f.ref) ? 1.2 : 0.35), 0.02, 0.1) * half);
      if (f.cfo) {
        notes.push(`Prognose verfehlt: ${f.name} wuchs um ${pctText(actual)}, der CFO hatte ${pctText(f.value)} angekündigt. Wert ${pctText(d)}.`);
        continue;
      }
      rs.misses += 1;
      const hit = clamp(4 + -gap * (mature(state, f.ref) ? 120 : 45), 4, 14);
      credit(state, -hit, `Prognose für ${f.name} verfehlt: ${pctText(actual)} statt ${pctText(f.value)}`);
      rs.events.push({ month: state.month, kind: "prognose", ref: f.ref, name: f.name, fact: `${pctText(f.value)} angekündigt, ${pctText(actual)} geliefert` });
      notes.push(`Prognose verfehlt: ${f.name} wuchs um ${pctText(actual)}, angekündigt hattest du ${pctText(f.value)}. Wert ${pctText(d)}, Glaubwürdigkeit −${Math.round(hit)}.`);
    } else if (!f.cfo) {
      rs.hits += 1;
      const low = gap > tol * 3;
      const d = shiftValue(state, f.ref, low ? 0.015 : 0.03);
      credit(state, low ? 2 : 6, low ? `${f.name}: Prognose weit übertroffen, der Markt nennt es Tiefstapelei` : `Prognose für ${f.name} getroffen`);
      notes.push(
        low
          ? `Prognose übertroffen: ${f.name} wuchs um ${pctText(actual)}, du hattest nur ${pctText(f.value)} genannt. Wert ${pctText(d)}. Beim nächsten Mal rechnet der Markt deine Vorsicht ein.`
          : `Prognose getroffen: ${f.name} wuchs um ${pctText(actual)}, angekündigt waren ${pctText(f.value)}. Wert ${pctText(d)}, Glaubwürdigkeit +6.`,
      );
    }
  }
}

function promiseTarget(state: GameState, ref: ResultRef, topic: Topic): { target: number; text: string } {
  const f = figures(state, ref);
  const s = startupOfRef(state, ref);
  const t = PROMISE_TEXT[topic];
  const revenue = () => {
    const target = Math.round((f.revenue * (1 + Math.max(0.01, outlook(state, ref) * 1.6))) / 10_000) * 10_000;
    return { target, text: PROMISE_TEXT.wachstum(money(target)) };
  };
  if (!s) return revenue();
  switch (topic) {
    case "kunde": {
      const target = Math.max(0.1, Math.floor(f.topCustomer * 88) / 100);
      return { target, text: t(plain(target)) };
    }
    case "kasse": {
      const target = Math.round(Math.max(s.metrics.opex * 2, (f.cash ?? 0) * 0.9) / 1000) * 1000;
      return { target, text: t(money(target)) };
    }
    case "marge": {
      const target = Math.round((f.margin + (mature(state, ref) ? 0.015 : 0.08)) * 200) / 200;
      return { target, text: t(pctText(target, false)) };
    }
    case "schulden": {
      if (f.leverage === null) return revenue();
      const target = Math.round(Math.max(0.5, f.leverage * 0.9) * 10) / 10;
      return { target, text: t(times(target)) };
    }
    case "vertrauen": {
      const target = Math.min(80, f.trust + 6);
      return { target, text: t(String(target)) };
    }
    case "funde":
    case "prognose": {
      const target = Math.min(95, f.finance + 4);
      return { target, text: t(String(target)) };
    }
    default:
      return revenue();
  }
}

export function promiseMet(state: GameState, p: Pick<Promise_, "ref" | "topic" | "target">): boolean {
  const f = figures(state, p.ref);
  if (p.ref.kind === "boerse") return f.revenue >= p.target;
  switch (p.topic) {
    case "kunde":
      return f.topCustomer <= p.target + 0.004;
    case "kasse":
      return (f.cash ?? 0) >= p.target;
    case "marge":
      return f.margin >= p.target - 0.001;
    case "schulden":
      return f.leverage === null ? f.revenue >= p.target : f.leverage <= p.target + 0.05;
    case "vertrauen":
      return f.trust >= p.target;
    case "funde":
    case "prognose":
      return f.finance >= p.target;
    default:
      return f.revenue >= p.target;
  }
}

function checkPromises(state: GameState, notes: string[]): void {
  const rs = resultsOf(state);
  const due = rs.promises.filter((p) => p.due <= state.month);
  rs.promises = rs.promises.filter((p) => p.due > state.month);
  for (const p of due) {
    if (p.ref.kind !== "boerse" && !startupOfRef(state, p.ref)) continue;
    if (promiseMet(state, p)) {
      rs.kept += 1;
      const d = shiftValue(state, p.ref, 0.05);
      credit(state, 8, `Zusage gehalten: ${p.name}, ${p.text}`);
      if (p.topic === "schulden") bankStep(state, p.ref, -0.0025);
      notes.push(`Zusage gehalten: ${p.name}, ${p.text}. Wert ${pctText(d)}, Glaubwürdigkeit +8.`);
    } else {
      rs.broken += 1;
      const d = shiftValue(state, p.ref, -0.07);
      credit(state, -12, `Zusage gebrochen: ${p.name}, ${p.text}`);
      if (p.topic === "schulden" || p.topic === "kasse") bankStep(state, p.ref, 0.005);
      rs.events.push({ month: state.month, kind: "prognose", ref: p.ref, name: p.name, fact: `zugesagt war: ${p.text}` });
      notes.push(`Zusage gebrochen: ${p.name}, ${p.text}. Vom Pult versprochen, nicht geliefert. Wert ${pctText(d)}, Glaubwürdigkeit −12.`);
    }
  }
}

const SURFACE: Partial<Record<Topic, string>> = {
  kunde: "ein Kunde trägt fast alles",
  kasse: "die Kasse ist dünn",
  marge: "die Firma verdient kaum etwas",
  schulden: "die Bank wird unruhig",
  vertrauen: "im Haus rumort es",
  funde: "eine bekannte Altlast ist nicht erledigt",
  wachstum: "das Wachstum trägt nicht",
  prognose: "die alte Prognose war nicht gedeckt",
};

/** Chance per month that a concealed weakness comes out. */
export const surfaceChance = (h: Pick<Hidden, "sev">) => 0.12 + 0.22 * h.sev;

function checkHidden(state: GameState, notes: string[]): void {
  const rs = resultsOf(state);
  const keep: Hidden[] = [];
  for (const h of rs.hidden) {
    if (state.month <= h.month) {
      keep.push(h);
      continue;
    }
    const sev = sevOf(state, h.ref, h.topic);
    // Solved in time: nobody ever hears of it.
    if (sev < 0.25 || state.month - h.month > RESULTS.hiddenMonths) continue;
    if (rand(state, `hidden|${h.ref.id}|${h.topic}|${state.month}`)() >= surfaceChance({ sev })) {
      keep.push(h);
      continue;
    }
    const half = h.cfo ? 0.5 : 1;
    const d = shiftValue(state, h.ref, -(0.05 + 0.06 * sev) * half);
    const lost = Math.round((5 + 7 * sev) * half);
    credit(state, -lost, `Verschwiegen und aufgeflogen: ${h.name}, ${SURFACE[h.topic] ?? "eine Schwäche"}`);
    patch(state, h.ref, { trust: -4 * half });
    rs.events.push({ month: state.month, kind: "schwaeche", ref: h.ref, name: h.name, fact: `${SURFACE[h.topic] ?? "eine Schwäche"} (${topicFigure(state, h.ref, h.topic)})` });
    notes.push(`Aufgeflogen: Bei ${h.name} ${SURFACE[h.topic] ?? "gibt es ein Problem"}, und am Zahlentag kam dazu kein Wort. Wert ${pctText(d)}, Glaubwürdigkeit −${lost}.`);
  }
  rs.hidden = keep;
}

function conceal(state: GameState, day: ResultsDay, topic: Topic, sev: number, cfo?: boolean): void {
  const rs = resultsOf(state);
  if (topic === "strategie" || topic === "zusage" || day.ref.kind === "boerse") return;
  rs.hidden = [...rs.hidden.filter((h) => !(sameRef(h.ref, day.ref) && h.topic === topic)), { ref: day.ref, name: refName(state, day.ref), topic, month: state.month, sev, ...(cfo ? { cfo } : {}) }].slice(-5);
}

// ---------------------------------------------------------------------------
// Bühne
// ---------------------------------------------------------------------------

/** Everything decided on the evening before takes effect with the first sentence. */
function openStage(ctx: Ctx, day: ResultsDay, forecast: number, named: Topic | undefined): void {
  const state = ctx.state;
  const rs = resultsOf(state);
  const name = refName(state, day.ref);
  if (!day.own) {
    const surprise = clamp((day.actual - day.expected) * (mature(state, day.ref) ? 1.5 : 0.6), -0.05, 0.05);
    const d = move(state, day, surprise);
    day.opening.push(
      Math.abs(d) < 0.004 ? `Umsatz ${pctText(day.actual)} im Quartal. Genau das stand in den Schätzungen.` : `Umsatz ${pctText(day.actual)}, erwartet waren ${pctText(day.expected)}. ${d > 0 ? "Eine angenehme Überraschung" : "Der Saal hatte mehr eingepreist"}: Wert ${pctText(d)}.`,
    );
  } else day.opening.push(`Umsatz ${pctText(day.actual)}, deine Prognose war ${pctText(day.expected)}. ${day.actual >= day.expected - tolerance(state, day.ref) ? "Gehalten." : "Verfehlt, und jeder hier hat die alte Folie dabei."}`);
  day.forecast = Math.round(forecast * 1000) / 1000;
  const f = move(state, day, forecastReaction(state, day, forecast));
  const diff = forecast - day.consensus;
  day.opening.push(
    Math.abs(diff) < 0.003
      ? `Prognose ${pctText(forecast)}: wie erwartet. Keiner schaut auf.`
      : diff > 0
        ? `Prognose ${pctText(forecast)}, die Analysten hatten ${pctText(day.consensus)}. ${rs.cred >= 40 ? "Sie rechnen neu" : "Sie glauben dir die Hälfte"}: Wert ${pctText(f)}.`
        : `Prognose ${pctText(forecast)}, die Analysten hatten ${pctText(day.consensus)}. Vorsicht kostet heute: Wert ${pctText(f)}.`,
  );
  rs.forecasts = [...rs.forecasts.filter((x) => !sameRef(x.ref, day.ref)), { ref: day.ref, name, month: day.month, due: day.month + RESULTS.forecastMonths, value: day.forecast, base: day.base }];
  if (named) {
    const w = sevOf(state, day.ref, named);
    day.named = named;
    const known = day.plan.find((q) => q.topic === named)?.known ?? false;
    const d = move(state, day, -(0.008 + 0.03 * w) * (known ? 0.4 : 1));
    credit(state, 4, `${name}: Schwäche selbst benannt`);
    day.hall = clamp(day.hall + 6, 0, 100);
    day.opening.push(`Du nennst es selbst: ${topicFigure(state, day.ref, named)}. Wert ${pctText(d)}, Glaubwürdigkeit +4. Diese Frage kommt heute nicht mehr.`);
    rs.hidden = rs.hidden.filter((h) => !(sameRef(h.ref, day.ref) && h.topic === named));
  }
  const facts = factsFor(state, day.ref);
  day.questions = day.plan
    .filter((q) => q.topic !== named)
    .slice(0, day.plan.length - 1)
    .map((q) => {
      const lines = QUESTIONS[q.topic];
      rs.used[q.topic] = (rs.used[q.topic] ?? 0) + 1;
      return { ...q, text: lines[frageNr(state, q)]!(facts) };
    });
  day.status = "stage";
}

/** Welche Fassung der Frage gestellt wird: Danach richten sich auch die Antworten. */
export function frageNr(state: Pick<GameState, "seed">, q: Pick<PlannedQuestion, "topic" | "variant">): number {
  const n = QUESTIONS[q.topic].length;
  return (q.variant + (state.seed % n)) % n;
}

/** Was du sagst, wenn du so antwortest. */
export function antwortText(state: GameState, day: ResultsDay, q: PlannedQuestion, choice: Answer): string {
  return antwortSatz(q.topic, frageNr(state, q), choice, topicFigure(state, day.ref, q.topic), q.topic === "zusage" ? "" : promisePreview(state, day, q.topic));
}

export interface AnswerResult {
  outcome: AnswerOutcome;
  effect: number;
  hall: number;
  cred: number;
  disclosed: boolean;
}

/** What an answer does, from the numbers, your word and your preparation. Pure, so it can be tested. */
export function judgeAnswer(
  q: Pick<PlannedQuestion, "sev" | "known" | "by">,
  choice: Answer,
  x: { cred: number; prep: number; finance: number; openPromises: number; cfoUsed: number; roll: number },
): AnswerResult {
  const p = x.prep * 0.004;
  const hard = q.sev >= 0.3;
  const sharp = q.by === "analyst" ? 1 : 1.3;
  const out = (outcome: AnswerOutcome, effect: number, hall: number, cred: number, disclosed: boolean): AnswerResult => ({ outcome, effect: round3(effect < 0 ? effect * sharp : effect), hall, cred, disclosed });
  if (choice === "zahl") {
    if (!hard) return out("good", 0.014 + p, 6, 1, true);
    if (q.known) return out("known", -(0.01 + 0.045 * q.sev) * 0.4 + (x.cred / 100) * 0.02 + p, 5, 2, true);
    return out("bad", -(0.012 + 0.05 * q.sev) + (x.cred / 100) * 0.015 + p, -4, 2, true);
  }
  if (choice === "zusage") {
    if (x.cred < 35) return out("commitDoubt", -0.008, -4, 0, true);
    if (x.openPromises >= 2) return out("commitMany", 0.004, -2, 0, true);
    return out("commit", 0.01 + (0.035 * x.cred) / 100 + p, 8, 0, true);
  }
  if (choice === "ausweichen") {
    if (!hard) return out("dodgeSilly", -0.008, -6, 0, false);
    const caught = (q.known ? 0.65 : 0.22) + (x.cred < 40 ? 0.15 : 0) + (q.by === "analyst" ? 0 : 0.1) - x.prep * 0.08;
    return x.roll < caught ? out("dodgeCaught", -(0.015 + 0.04 * q.sev), -14, -3, false) : out("dodgeOk", 0, -2, 0, false);
  }
  if (x.cfoUsed > 0) return out("cfoAgain", -0.014, -9, -1, x.finance >= 60);
  if (x.finance >= 60) return out("cfoGood", 0.008 - (hard && !q.known ? 0.02 * q.sev : 0) + p / 2, 2, 0, true);
  return out("cfoWeak", -0.012 - 0.012 * q.sev, -8, 0, false);
}

function answer(ctx: Ctx, day: ResultsDay, index: number, choice: Answer): void {
  const state = ctx.state;
  const rs = resultsOf(state);
  const q = day.questions[index];
  if (!q) ctx.fail("Diese Frage wurde nicht gestellt.");
  if (q!.answer) ctx.fail("Diese Frage ist beantwortet.");
  if (day.questions.findIndex((x) => !x.answer) !== index) ctx.fail("Eine Frage nach der anderen.");
  if (choice === "zusage" && q!.topic === "zusage") ctx.fail("Auf eine offene Zusage antwortet man nicht mit der nächsten.");
  const r = rand(state, `answer|${day.id}|${index}`);
  const gesagt = antwortText(state, day, q!, choice);
  const res = judgeAnswer(q!, choice, {
    cred: rs.cred,
    prep: day.prep,
    finance: figures(state, day.ref).finance,
    openPromises: rs.promises.length,
    cfoUsed: day.questions.filter((x) => x.answer === "cfo").length,
    roll: r(),
  });
  const effect = move(state, day, res.effect);
  day.hall = clamp(day.hall + res.hall, 0, 100);
  if (res.cred !== 0) credit(state, res.cred, res.cred > 0 ? `${refName(state, day.ref)}: Zahl auf den Tisch gelegt` : `${refName(state, day.ref)}: vor Publikum ausgewichen`);
  Object.assign(q!, { answer: choice, effect, hall: res.hall, reason: pick(r, REASONS[res.outcome]) });
  if (choice === "zusage") {
    const goal = promiseTarget(state, day.ref, q!.topic);
    rs.seq += 1;
    rs.promises.push({ id: `rzp${rs.seq}`, ref: day.ref, name: refName(state, day.ref), topic: q!.topic, target: goal.target, text: goal.text, month: state.month, due: state.month + RESULTS.promiseMonths });
  }
  q!.quote = gesagt;
  if (!res.disclosed && q!.sev >= 0.3) conceal(state, day, q!.topic, q!.sev, choice === "cfo");
  if (day.questions.every((x) => x.answer)) finishStage(ctx, day);
}

/** What the commitment would be, before the player makes it. */
export function promisePreview(state: GameState, day: ResultsDay, topic: Topic): string {
  return promiseTarget(state, day.ref, topic).text;
}

function finishStage(ctx: Ctx, day: ResultsDay): void {
  const state = ctx.state;
  const rs = resultsOf(state);
  const name = refName(state, day.ref);
  day.status = "done";
  // Big weaknesses nobody asked about and you did not mention stay in the drawer.
  const said = new Set([...day.questions.map((q) => q.topic), ...(day.named ? [day.named] : [])]);
  for (const w of weaknesses(state, day.ref)) if (!said.has(w.topic) && w.sev >= 0.5) conceal(state, day, w.topic, w.sev, day.delegated);
  day.lines.push(`Wert von ${name}: ${money(day.valueBefore)} → ${money(refValue(state, day.ref))} (${pctText(day.moved)}).`);
  if (day.ref.kind !== "boerse") {
    const trust = Math.round(clamp(day.moved * 40, -5, 5));
    const morale = Math.round((day.hall - 50) / 8);
    if (trust || morale) {
      patch(state, day.ref, { trust, morale });
      day.lines.push(`Im Haus wurde mitgehört: Vertrauen ${trust >= 0 ? "+" : "−"}${Math.abs(trust)}, Moral ${morale >= 0 ? "+" : "−"}${Math.abs(morale)}.`);
    }
  }
  const s = startupOfRef(state, day.ref);
  if (s?.lbo && s.lbo.bank > 0) {
    const step = day.moved >= 0.03 && rs.cred >= 55 ? -0.0025 : day.moved <= -0.04 || rs.cred < 30 ? 0.0025 : 0;
    if (step && bankStep(state, day.ref, step)) day.lines.push(step < 0 ? "Die Hausbank senkt den Zins um 0,25 Punkte." : "Die Hausbank erhöht den Zins um 0,25 Punkte.");
  }
  if (s?.venture || (s && !s.lbo && !s.corporate)) day.lines.push(`Die nächste Finanzierungsrunde rechnet mit deinem Wort: Glaubwürdigkeit ${rs.cred} macht ${pctText(credLift(state) * 0.15)} auf die Bewertung.`);
  if (day.forecast !== undefined && !day.delegated) day.lines.push(`In drei Monaten wird gemessen: Umsatz ${pctText(day.forecast)}.`);
  const mine = rs.hidden.filter((h) => h.month === state.month && sameRef(h.ref, day.ref));
  if (mine.length > 0 && !day.delegated) day.lines.push(`Nicht gesagt: ${mine.map((h) => topicFigure(state, h.ref, h.topic)).join("; ")}. Behebst du es, erfährt es niemand. Sonst fliegt es irgendwann auf.`);
  rs.past.unshift({ id: day.id, month: state.month, name, kind: "quartal", moved: day.moved, text: day.delegated ? "Der CFO hat vorgetragen." : `Prognose ${pctText(day.forecast ?? 0)}, ${day.questions.length} Fragen.` });
  if (rs.past.length > 12) rs.past.length = 12;
}

/** The CFO presents: careful forecast, no commitments, half the movement in either direction. */
function delegate(ctx: Ctx, day: ResultsDay): void {
  const state = ctx.state;
  if (day.kind === "jahr") {
    settleAudit(ctx, day, "correct", true);
    return;
  }
  const rs = resultsOf(state);
  const name = refName(state, day.ref);
  const good = figures(state, day.ref).finance >= 60;
  day.delegated = true;
  if (day.status === "evening") {
    const surprise = day.own ? 0 : clamp((day.actual - day.expected) * (mature(state, day.ref) ? 0.75 : 0.3), -0.025, 0.025);
    const vorstand = startupOfRef(state, day.ref)?.vorstand;
    move(state, day, surprise + (good ? 0.006 : -0.004) + (vorstand ? arbeitVon(state, startupOfRef(state, day.ref)!).koennen * 0.02 : 0));
    day.opening.push(`${vorstand ? `${vorstand.name} trägt vor` : "Der CFO liest vor"}: Umsatz ${pctText(day.actual)}, erwartet waren ${pctText(day.expected)}.`);
    const value = Math.round((Math.min(day.consensus, outlook(state, day.ref)) - tolerance(state, day.ref) / 2) * 1000) / 1000;
    day.forecast = value;
    rs.forecasts = [...rs.forecasts.filter((x) => !sameRef(x.ref, day.ref)), { ref: day.ref, name, month: day.month, due: day.month + RESULTS.forecastMonths, value, base: day.base, cfo: true }];
    const top = weaknesses(state, day.ref)[0];
    if (top && top.sev >= 0.4 && !good) conceal(state, day, top.topic, top.sev, true);
  } else {
    for (const q of day.questions.filter((x) => !x.answer)) {
      const effect = move(state, day, good ? 0.002 : -0.008);
      Object.assign(q, { answer: "cfo", effect, hall: 0, reason: "Du bist gegangen. Der CFO antwortet allein." });
    }
    credit(state, -2, `${name}: mitten in der Fragerunde gegangen`);
  }
  finishStage(ctx, day);
}

// ---------------------------------------------------------------------------
// Jahresabschluss
// ---------------------------------------------------------------------------

export const AUDIT_TITLE: Record<FindingKind, string> = {
  umsatz: "Umsatz zu früh gebucht",
  vorraete: "Vorräte zu hoch bewertet",
  rueckstellung: "Rückstellung fehlt",
  darlehen: "Darlehen an den Gesellschafter",
};

/** Leverage if the finding is corrected: what the bank would see. */
export function leverageAfter(state: GameState, day: ResultsDay): number | null {
  const s = startupOfRef(state, day.ref);
  if (!s?.lbo || !day.audit || day.audit.kind === "darlehen") return null;
  const lev = netLeverage(corrected(s, day.audit));
  return Number.isFinite(lev) ? lev : 9.9;
}

function corrected(s: Startup, a: AuditCase): Startup {
  const m = s.metrics;
  const cash = a.kind === "rueckstellung" ? -a.amount * 0.6 : a.kind === "umsatz" ? -a.amount * 0.2 : 0;
  const revenuePct = a.kind === "umsatz" && m.revenue > 0 ? -Math.min(0.03, (a.amount / (m.revenue * 12)) * 0.6) : 0;
  const next = applyDelta(s, { cash, revenuePct });
  return m.ebitdaLtm === undefined ? next : { ...next, metrics: { ...next.metrics, ebitdaLtm: Math.round(m.ebitdaLtm - a.amount) } };
}

/** Risk of a qualified opinion when you argue instead of correcting. */
export function qualifiedRisk(state: GameState, day: ResultsDay): number {
  const f = figures(state, day.ref);
  const weight = clamp((day.audit?.amount ?? 0) / Math.max(1, Math.abs(f.ebitda) * 0.15 + f.revenue * 0.01), 0.2, 1.4);
  return clamp(0.2 + weight * 0.3 - (resultsRead(state).cred - 50) / 200 - (f.finance - 50) / 250 + (day.audit?.dug === "cfo" ? 0.2 : day.audit?.dug === "harmlos" ? -0.2 : 0), 0.05, 0.9);
}

function settleAudit(ctx: Ctx, day: ResultsDay, choice: "correct" | "explain", byCfo = false): void {
  const state = ctx.state;
  const rs = resultsOf(state);
  const a = day.audit!;
  const name = refName(state, day.ref);
  const loan = a.kind === "darlehen";
  a.choice = choice;
  day.status = "done";
  if (byCfo) {
    day.delegated = true;
    // The CFO talks most of it away: an owner who stays out sees a small step, not a crash.
    if (!loan) a.amount = Math.round(a.amount / 3 / 1000) * 1000;
  }
  if (choice === "correct") {
    if (loan) {
      // The money goes back to the company; without a full account the CFO agrees on interest instead.
      const paid = byCfo ? 0 : a.amount;
      if (paid > 0 && state.cash < paid) ctx.fail(`Dafür fehlen dir ${eur(paid - state.cash)} auf dem Privatkonto.`);
      state.cash -= paid;
      patch(state, day.ref, { cash: paid });
      day.lines.push(paid > 0 ? `Du zahlst ${money(paid)} aus eigener Tasche an ${name} zurück. Das Geld liegt wieder in der Firma.` : "Der CFO legt einen Vertrag mit Zinsen nach. Die Prüferin akzeptiert es, die Notiz bleibt im Bericht.");
    } else {
      const before = refValue(state, day.ref);
      const i = state.startups.findIndex((s) => s.id === day.ref.id && s.status === "active");
      if (day.ref.kind !== "boerse" && i >= 0) state.startups[i] = corrected(state.startups[i]!, a);
      else move(state, day, -clamp(a.amount / Math.max(1, before) / 2, 0.005, 0.04));
      day.lines.push(`Ergebnis korrigiert: ${money(a.amount)} weniger Gewinn im Jahr. Wert ${money(before)} → ${money(refValue(state, day.ref))}.`);
      const s = startupOfRef(state, day.ref);
      if (s?.lbo) {
        const lev = netLeverage(s);
        const limit = COVENANT + (s.lbo.headroom ?? 0);
        day.lines.push(lev > limit ? `Die Verschuldung liegt damit bei ${Number.isFinite(lev) ? times(lev) : "mehr als dem Zehnfachen des"} EBITDA, erlaubt sind ${times(limit)}. Die Bank misst zum nächsten Quartalsende.` : `Covenant hält: ${times(lev)} EBITDA bei Grenze ${times(limit)}.`);
      }
    }
    if (!byCfo) {
      credit(state, 7, `${name}: Abschluss korrigiert, bevor es jemand verlangte`);
      day.lines.push("Uneingeschränktes Testat. Glaubwürdigkeit +7.");
    } else day.lines.push("Uneingeschränktes Testat. Der CFO hat den Punkt ohne dich geklärt.");
  } else {
    const roll = rand(state, `testat|${day.id}`)();
    a.qualified = roll < qualifiedRisk(state, day);
    if (a.qualified) {
      const d = move(state, day, -0.08);
      credit(state, -11, `${name}: eingeschränktes Testat`);
      const bank = bankStep(state, day.ref, 0.005);
      patch(state, day.ref, { trust: -5 });
      rs.events.push({ month: state.month, kind: "testat", ref: day.ref, name, fact: `Testat eingeschränkt wegen: ${AUDIT_TITLE[a.kind]}` });
      day.lines.push(`Die Prüferin schreibt den Punkt ins Testat: eingeschränkt. Wert ${pctText(d)}, Glaubwürdigkeit −11.${bank ? " Die Bank legt 0,5 Punkte auf den Zins." : ""}`);
    } else day.lines.push(`Die Prüferin folgt deiner Erklärung und unterschreibt. ${loan ? "Das Darlehen bleibt" : `Das Ergebnis bleibt, ${money(a.amount)} inklusive`}. Sie hat es sich trotzdem notiert.`);
  }
  rs.past.unshift({ id: day.id, month: state.month, name, kind: "jahr", moved: refValue(state, day.ref) / Math.max(1, day.valueBefore) - 1, text: `${AUDIT_TITLE[a.kind]}: ${choice === "correct" ? "korrigiert" : a.qualified ? "eingeschränktes Testat" : "erklärt"}.` });
  if (rs.past.length > 12) rs.past.length = 12;
}

function dig(ctx: Ctx, day: ResultsDay): void {
  const state = ctx.state;
  const a = day.audit!;
  if (a.dug) ctx.fail("Mehr ist in den Ordnern nicht zu finden.");
  ctx.spend("results", `Belege prüfen, ${refName(state, day.ref)}`, RESULTS.digDays);
  const r = rand(state, `dig|${day.id}`)();
  const finance = figures(state, day.ref).finance;
  // Clean books are usually clean; sloppy ones hide somebody.
  const cfo = clamp(0.35 - (finance - 50) / 120, 0.1, 0.6);
  if (r < cfo) {
    a.dug = "cfo";
    a.amount = Math.round((a.amount * 1.3) / 1000) * 1000;
    patch(state, day.ref, { axes: { finance: 8 }, morale: -3 });
    day.opening.push(`Der CFO wusste davon. Eine Mail vom Herbst: „Das schieben wir ins neue Jahr.“ Du trennst dich noch am selben Abend von ihm. Der Betrag ist größer: ${money(a.amount)}. Die Nachfolgerin räumt auf, das Zahlenwerk wird besser.`);
  } else if (r < cfo + 0.4) {
    a.dug = "harmlos";
    a.amount = Math.max(1_000, Math.round((a.amount * 0.35) / 1000) * 1000);
    day.opening.push(`Drei Ordner später: Der größte Teil ist belegt. Offen bleiben ${money(a.amount)}, und die Prüferin sieht es auch so.`);
  } else {
    a.dug = "groesser";
    a.amount = Math.round((a.amount * 1.15) / 1000) * 1000;
    day.opening.push(`Es stimmt, und es ist etwas mehr: ${money(a.amount)}. Niemand hat gelogen. Es hat nur niemand gefragt.`);
  }
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

export function playResults(ctx: Ctx, a: ResultsAction): void {
  const state = ctx.state;
  const day = state.results?.day;
  if (!day || day.status === "done" || day.month !== state.month) ctx.fail("Diesen Monat steht kein Zahlentag an.");
  const d = day!;
  switch (a.move) {
    case "prepare": {
      if (d.kind !== "quartal" || d.status !== "evening") ctx.fail("Zum Vorbereiten ist es zu spät.");
      const more = a.days - d.prep;
      if (more <= 0) ctx.fail("So gut vorbereitet bist du schon.");
      ctx.spend("results", `Vorbereitung Zahlentag ${refName(state, d.ref)}`, more);
      d.prep = a.days;
      return;
    }
    case "stage": {
      if (d.kind !== "quartal" || d.status !== "evening") ctx.fail("Du stehst schon am Pult.");
      const range = forecastRange(state, d);
      if (a.forecast < range.min - 1e-9 || a.forecast > range.max + 1e-9) ctx.fail(`Die Prognose muss zwischen ${pctText(range.min)} und ${pctText(range.max)} liegen.`);
      if (a.named && !weaknesses(state, d.ref).some((w) => w.topic === a.named)) ctx.fail("Diese Schwäche gibt es gerade nicht.");
      if (a.vorOrt) {
        const ort = resultsOrt(state, d);
        reiseHin(ctx, `zahlen|${d.id}`, ort, `Zahlentag ${refName(state, d.ref)}`, "results", 0, monthDays(state) - state.daysUsed);
      }
      openStage(ctx, d, a.forecast, a.named);
      return;
    }
    case "answer":
      if (d.status !== "stage") ctx.fail("Noch hat niemand gefragt.");
      answer(ctx, d, a.index, a.choice);
      return;
    case "delegate":
      delegate(ctx, d);
      return;
    case "wechsel": {
      if (d.status !== "evening" || d.prep > 0) ctx.fail("Dafür ist es zu spät: Du hast dich schon vorbereitet.");
      const neu = reporters(state).find((x) => x.id === a.id && !sameRef(x, d.ref));
      if (!neu) ctx.fail("Diese Firma legt in diesem Quartal keine Zahlen vor.");
      const rs = resultsOf(state);
      // Die Firma, für die du nicht sprichst, war damit auch nicht dran.
      const zuletzt = { ...rs.zuletzt };
      delete zuletzt[refKey(d.ref)];
      rs.zuletzt = zuletzt;
      tagFuer(state, neu!);
      return;
    }
    case "audit":
      if (d.kind !== "jahr") ctx.fail("Die Prüferin kommt erst zum Jahresabschluss.");
      if (a.choice === "dig") dig(ctx, d);
      else settleAudit(ctx, d, a.choice);
      return;
  }
}

/** Wo der Saal steht: am Sitz der Firma, für Aktiengesellschaften in Frankfurt. */
export const resultsOrt = (state: GameState, day: ResultsDay): string => startupOfRef(state, day.ref)?.names.city ?? "Frankfurt";

/** The day still waits for the player. */
export function resultsOpen(state: GameState): ResultsDay | null {
  const d = state.results?.day;
  return d && d.month === state.month && d.status !== "done" ? d : null;
}

// ---------------------------------------------------------------------------
// Monatsabschluss (state.month ist schon der neue Monat)
// ---------------------------------------------------------------------------

export function resultsMonth(ctx: Ctx, month: number, notes: string[]): void {
  const state = ctx.state;
  if (!state.results && !(isResultsMonth(state.month) && reporters(state).length > 0)) return;
  const rs = resultsOf(state);
  const day = rs.day;
  if (day && day.status !== "done") {
    if (day.status === "stage" || day.month === month) delegate(ctx, day);
    notes.push(`${day.kind === "jahr" ? "Jahresabschluss" : "Zahlentag"} ${refName(state, day.ref)}: Der CFO hat übernommen. ${day.lines[0] ?? ""}`);
  } else if (day && day.month === month) notes.push(`${day.kind === "jahr" ? "Jahresabschluss" : "Zahlentag"} ${refName(state, day.ref)}: ${day.lines[0] ?? "erledigt."}`);
  checkForecasts(state, notes);
  checkPromises(state, notes);
  checkHidden(state, notes);
  rs.events = rs.events.filter((e) => e.month >= state.month - 3);
  if (isResultsMonth(state.month)) planDay(ctx, notes);
  rs.forecasts = rs.forecasts.filter((x) => x.due > state.month);
}
