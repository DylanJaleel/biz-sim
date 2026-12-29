import { wandFirmen, wandMarke, wandWahl, type WandWahl } from "./logowand";
import type { MarkenLogo } from "./marke";
import { wohnRead } from "./wohnen";
import { monthLabel } from "./config";
import { eur, mio, times } from "./mna-core";
import { momentsRead } from "./moments";
import {
  attitude,
  attitudeLabel,
  chiefBlocker,
  companions,
  counterFacts,
  frontPage,
  galaTalks,
  handleChoices,
  PHASES,
  PHASE_LABEL,
  PRESS,
  pressRead,
  threats,
  type Companion,
  type FrontItem,
  type GalaTalk,
  type HandleChoice,
  type StoryPhase,
} from "./press";
import { JOURNALISTS, journalistDef } from "./press-people";
import { SHOUT_LABEL } from "./press-texts";
import {
  AUDIT_TITLE,
  credLabel,
  figures,
  forecastRange,
  forecastReaction,
  leverageAfter,
  anDerReihe,
  nextResultsMonth,
  zuletztAmPult,
  isAnnual,
  outlook,
  pctText,
  qualifiedRisk,
  refName,
  refValue,
  reporters,
  RESULTS,
  resultsOpen,
  resultsRead,
  tolerance,
  topicFigure,
  weaknesses,
  type FindingKind,
  type ResultsDay,
  antwortText,
  frageNr,
} from "./results";
import { TOPIC_LABEL, type Answer, type Topic } from "./results-texts";
import type { GameState } from "./types";

// Was die Szenen und die Seite „Presse“ sehen dürfen. Was der Saal schon ahnt,
// welche Fragen kommen und was der CFO wirklich rechnet, steht hier nur drin,
// wenn es durch Vorbereitung aufgedeckt ist.

const money = (v: number) => (Math.abs(v) >= 1_000_000 ? mio(v) : eur(Math.round(v / 1000) * 1000));
const de = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 1 });

export interface OptionView {
  id: string;
  label: string;
  hint: string;
  blocked?: string;
}

export interface EveningView {
  /** Warum gerade diese Firma, und für wen du stattdessen sprechen könntest. */
  warum: string;
  andere: { id: string; name: string; seit: string }[];
  figures: { label: string; value: string; warn?: boolean }[];
  actual: string;
  expected: string;
  own: boolean;
  met: boolean;
  range: { min: number; max: number; step: number; start: number };
  consensus: number;
  /** How the market takes each step of the slider. */
  reactions: Record<string, number>;
  weaknesses: { topic: Topic; label: string; figure: string }[];
  prep: { days: number; max: number; free: number; topics?: { label: string; known: boolean | null }[]; outlook?: string };
}

export interface StageView {
  opening: string[];
  value: string;
  moved: number;
  /** Value after each step, as change against the start. */
  curve: number[];
  hall: number;
  asked: { who: string; house: string; by: string; topic: string; text: string; answer?: string; effect?: number; reason?: string; quote?: string }[];
  index: number;
  options: OptionView[];
}

export interface AuditView {
  title: string;
  text: string;
  amount: string;
  figures: { label: string; value: string; warn?: boolean }[];
  options: OptionView[];
  found: string[];
}

export interface ResultsDayView {
  /** Zuhause ist ein Haus mit Garten statt des Penthouse. */
  garten: boolean;
  id: string;
  kind: ResultsDay["kind"];
  status: ResultsDay["status"];
  company: string;
  month: string;
  cred: number;
  credLabel: string;
  delegated: boolean;
  lines: string[];
  evening?: EveningView;
  stage?: StageView;
  audit?: AuditView;
}

const ANSWER_LABEL: Record<Answer, string> = { zahl: "Zahl offenlegen", zusage: "Verbindlich zusagen", ausweichen: "Ausweichen", cfo: "An den CFO geben" };

/** Wann diese Firma vor dem heutigen Termin zuletzt dran war. */
function zuletztBevor(state: GameState, d: ResultsDay): number | undefined {
  const m = resultsRead(state).past.find((p) => p.name === refName(state, d.ref) && p.month < d.month)?.month;
  return m === undefined ? undefined : d.month - m;
}

function eveningView(state: GameState, d: ResultsDay, free: number): EveningView {
  const f = figures(state, d.ref);
  const range = forecastRange(state, d);
  const reactions: Record<string, number> = {};
  for (let v = range.min; v <= range.max + 1e-9; v += range.step) reactions[(Math.round(v * 1000) / 1000).toFixed(3)] = forecastReaction(state, d, v);
  const rows: EveningView["figures"] = [
    { label: "Umsatz im Jahr", value: money(f.revenue) },
    f.ebitda >= 0 ? { label: "EBITDA", value: `${money(f.ebitda)} (${pctText(f.margin, false)})` } : { label: "Verlust im Jahr", value: money(-f.ebitda), warn: true },
  ];
  if (f.cash !== null) rows.push({ label: "Kasse", value: f.runway !== null ? `${money(f.cash)}, reicht ${de(f.runway)} Monate` : money(f.cash), warn: f.runway !== null && f.runway < 9 });
  if (f.leverage !== null && f.limit !== null) rows.push({ label: "Schulden", value: `${times(f.leverage)} EBITDA, Grenze ${times(f.limit)}`, warn: f.leverage > f.limit * 0.8 });
  rows.push({ label: d.ref.kind === "boerse" ? "Börsenwert" : "Firmenwert", value: money(f.value) });
  const vor = zuletztBevor(state, d);
  return {
    warum: vor === undefined ? `${refName(state, d.ref)} legt zum ersten Mal mit dir Zahlen vor.` : `Zuletzt standest du für ${refName(state, d.ref)} vor ${vor} Monaten am Pult.`,
    andere:
      d.prep === 0
        ? reporters(state)
            .filter((x) => x.id !== d.ref.id)
            .slice(0, 6)
            .map((x) => {
              const seit = zuletztAmPult(state, x);
              return { id: x.id, name: refName(state, x), seit: seit === undefined ? "noch nie dabei" : `zuletzt vor ${seit} Monaten` };
            })
        : [],
    figures: rows,
    actual: pctText(d.actual),
    expected: pctText(d.expected),
    own: d.own,
    met: d.actual >= d.expected - tolerance(state, d.ref),
    range: { ...range, start: d.consensus },
    consensus: d.consensus,
    reactions,
    weaknesses: weaknesses(state, d.ref).slice(0, 5).map((w) => ({ topic: w.topic, label: TOPIC_LABEL[w.topic], figure: topicFigure(state, d.ref, w.topic) })),
    prep: {
      days: d.prep,
      max: RESULTS.maxPrep,
      free,
      ...(d.prep >= 1 ? { topics: d.plan.slice(0, -1).map((q) => ({ label: TOPIC_LABEL[q.topic], known: d.prep >= 2 ? q.known : null })) } : {}),
      ...(d.prep >= 2 ? { outlook: pctText(outlook(state, d.ref)) } : {}),
    },
  };
}

function stageView(state: GameState, d: ResultsDay): StageView {
  const index = d.questions.findIndex((q) => !q.answer);
  const q = d.questions[index];
  const finance = figures(state, d.ref).finance;
  const cfoUsed = d.questions.some((x) => x.answer === "cfo");
  const said = d.questions.reduce((a, x) => a + (x.effect ?? 0), 0);
  const curve = [0, d.moved - said];
  for (const x of d.questions) if (x.answer) curve.push(curve[curve.length - 1]! + (x.effect ?? 0));
  // Deine Worte stehen im Vordergrund, was sie bedeuten, klein darunter. Die Reihenfolge wechselt von Frage zu Frage.
  const sinn: Record<Answer, string> = {
    zahl: `Zahl auf den Tisch${d.prep >= 2 && q ? (q.known ? ". Der Saal ahnt sie schon" : ". Damit rechnet hier keiner") : ""}`,
    zusage: "Bindende Zusage, in sechs Monaten wird gemessen",
    ausweichen: "Ausweichen. Das Problem bleibt, und jemand könnte es merken",
    cfo: `Der CFO übernimmt. ${d.prep >= 1 ? `Zahlenwerk ${finance} von 100` : finance >= 60 ? "Er kennt seine Zahlen" : "Er blättert viel"}${cfoUsed ? ", und er stand heute schon einmal auf" : ""}`,
  };
  const ids = (["zahl", "zusage", "ausweichen", "cfo"] as const).filter((id) => q?.topic !== "zusage" || id !== "zusage");
  const start = q ? (frageNr(state, q) + index) % ids.length : 0;
  const options: OptionView[] = q ? [...ids.slice(start), ...ids.slice(0, start)].map((id) => ({ id, label: antwortText(state, d, q, id), hint: sinn[id] })) : [];
  return {
    opening: d.opening,
    value: money(refValue(state, d.ref)),
    moved: d.moved,
    curve,
    hall: d.hall,
    asked: d.questions.map((x) => ({
      who: x.who,
      house: x.house,
      by: x.by,
      topic: TOPIC_LABEL[x.topic],
      text: x.text,
      ...(x.answer ? { answer: ANSWER_LABEL[x.answer], effect: x.effect, reason: x.reason, quote: x.quote } : {}),
    })),
    index,
    options,
  };
}

const AUDIT_TEXT: Record<FindingKind, (company: string, amount: string) => string> = {
  umsatz: (c, a) => `${a} Ergebnis hängen an Rechnungen, die ${c} im Dezember geschrieben hat. Geliefert wurde im Januar.`,
  vorraete: (c, a) => `Im Lager von ${c} liegt Ware, die seit zwei Jahren keiner bestellt. In den Büchern steht sie ${a} zu hoch.`,
  rueckstellung: (c, a) => `Ein Kunde von ${c} verlangt Geld zurück. Dafür fehlt eine Rückstellung über ${a}.`,
  darlehen: (c, a) => `${a} sind aus ${c} an dich geflossen. Es gibt keinen Vertrag und keine Zinsen dazu.`,
};

function auditView(state: GameState, d: ResultsDay): AuditView {
  const a = d.audit!;
  const f = figures(state, d.ref);
  const after = leverageAfter(state, d);
  const company = refName(state, d.ref);
  const risk = Math.round(qualifiedRisk(state, d) * 20) * 5;
  const loan = a.kind === "darlehen";
  const rows: AuditView["figures"] = [{ label: loan ? "Darlehen" : "Zu viel ausgewiesen", value: money(a.amount) }];
  if (!loan) rows.push({ label: "EBITDA danach", value: `${money(f.ebitda)} → ${money(f.ebitda - a.amount)}` });
  if (after !== null && f.limit !== null) rows.push({ label: "Schulden danach", value: `${times(after)}, Grenze ${times(f.limit)}`, warn: after > f.limit });
  return {
    title: AUDIT_TITLE[a.kind],
    text: AUDIT_TEXT[a.kind](company, money(a.amount)),
    amount: money(a.amount),
    figures: rows,
    found: d.opening,
    options: [
      {
        id: "correct",
        label: loan ? "Zurückzahlen" : "Korrigieren",
        hint: loan ? `${money(a.amount)} von deinem Privatkonto. Glaubwürdigkeit +7.` : `Das Ergebnis fällt wirklich, der Wert auch.${after !== null && f.limit !== null && after > f.limit ? " Die Bankgrenze reißt." : ""} Glaubwürdigkeit +7.`,
        ...(loan && state.cash < a.amount ? { blocked: `Dir fehlen ${eur(a.amount - state.cash)}.` } : {}),
      },
      { id: "explain", label: "Erklären, warum es stimmt", hint: `Rund ${risk} % Risiko, dass sie es ins Testat schreibt. Das kostet Wert, Zins und dein Wort.` },
      { id: "dig", label: "Nachbohren", hint: a.dug ? "Die Ordner sind durch." : `Kostet ${RESULTS.digDays} Tage. Danach weißt du, ob mehr dahintersteckt, und wer.`, ...(a.dug ? { blocked: "Schon erledigt." } : {}) },
    ],
  };
}

export function resultsDayView(state: GameState, free: number): ResultsDayView | null {
  const d = resultsRead(state).day;
  if (!d || d.month !== state.month) return null;
  const rs = resultsRead(state);
  return {
    id: d.id,
    kind: d.kind,
    status: d.status,
    company: refName(state, d.ref),
    garten: (wohnRead(state).lives ?? "penthouse") !== "penthouse",
    month: monthLabel(d.month),
    cred: rs.cred,
    credLabel: credLabel(rs.cred),
    delegated: d.delegated === true,
    lines: d.lines,
    ...(d.kind === "quartal" && d.status === "evening" ? { evening: eveningView(state, d, free) } : {}),
    ...(d.kind === "quartal" && d.status !== "evening" ? { stage: stageView(state, d) } : {}),
    ...(d.kind === "jahr" ? { audit: auditView(state, d) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Pulk und Auftritt
// ---------------------------------------------------------------------------

export interface ScrumView {
  storyId: string;
  title: string;
  status: "open" | "done";
  shown?: number;
  relaxed: boolean;
  seconds: number;
  max: number;
  answered: number;
  shouts: { index: number; who: string; house: string; topic: string; text: string; answered: boolean; print?: string; fair?: boolean; effect?: string }[];
  cred: number;
}

export function scrumView(state: GameState, id: string): ScrumView | null {
  const st = pressRead(state).stories.find((x) => x.id === id);
  if (!st?.scrum) return null;
  const sc = st.scrum;
  return {
    storyId: st.id,
    title: st.headline ?? st.title,
    status: sc.status,
    shown: sc.shown,
    relaxed: Boolean(momentsRead(state).relaxed),
    seconds: PRESS.scrumSeconds,
    max: PRESS.scrumAnswers,
    answered: sc.shouts.filter((q) => q.answer).length,
    shouts: sc.shouts.map((q, index) => {
      const j = journalistDef(q.by);
      return { index, who: j?.name ?? "Zuruf", house: j?.house ?? "Agentur", topic: SHOUT_LABEL[q.topic], text: q.text, answered: q.answer !== undefined, print: q.print, fair: q.fair, effect: q.effect };
    }),
    cred: resultsRead(state).cred,
  };
}

export interface GalaView {
  name: string;
  status: "invited" | "inside" | "done" | "missed";
  companions: Companion[];
  talks: GalaTalk[];
  had: string[];
  photo?: string;
  effect?: string;
  wand: {
    marke: MarkenLogo;
    firmen: { id: string; name: string; sector: string; marke: boolean }[];
    wahl: WandWahl[];
    /** Noch nicht an der Wand vorbei. */
    offen: boolean;
    ergebnis?: { vor: string; foto: string; wirkung: string };
  };
}

export function galaView(state: GameState): GalaView | null {
  const g = pressRead(state).gala;
  if (!g || g.month !== state.month) return null;
  return { name: g.name, status: g.status, companions: g.status === "invited" ? companions(state) : [], talks: g.status === "inside" ? galaTalks(state) : [], had: g.talks.map((t) => t.text), photo: g.photo, effect: g.effect, wand: { marke: wandMarke(state), firmen: wandFirmen(state).map((s) => ({ id: s.id, name: s.name, sector: s.sector, marke: state.marke?.firmen[s.id] === "voll" })), wahl: wandWahl(state), offen: g.status === "inside" && !g.wand && g.talks.length === 0, ...(g.wand ? { ergebnis: g.wand } : {}) } };
}

// ---------------------------------------------------------------------------
// Seite „Presse & Zahlentag“
// ---------------------------------------------------------------------------

export interface StoryView {
  id: string;
  title: string;
  claim: string;
  truth: string;
  phase: number;
  phases: string[];
  phaseLabel: string;
  heat: number;
  heatLabel: string;
  lead: string;
  house: string;
  attitude: string;
  positive: boolean;
  choices: (Omit<OptionView, "id"> & { id: HandleChoice })[] | null;
  facts: { id: string; text: string }[];
  journalists: { id: string; name: string; house: string; attitude: string }[];
  scrumOpen: boolean;
  log: { month: string; text: string }[];
  next: string;
}

const NEXT: Record<StoryPhase, string> = {
  geruecht: "Nächsten Monat kommt die Anfrage mit Frist.",
  anfrage: "Nächsten Monat wird gedruckt, wenn genug übrig ist.",
  artikel: "Nächsten Monat flaut es ab.",
  nachspiel: "Nächsten Monat ist es vorbei.",
};

const CHOICE: Record<HandleChoice, { label: string; hint: string }> = {
  bestaetigen: { label: "Bestätigen", hint: "Nichts mehr zu enthüllen, etwas mehr Glaubwürdigkeit. Dafür wissen es alle." },
  dementieren: { label: "Dementieren", hint: "Stimmt dein Dementi, ist die Sache fast vom Tisch. Stimmt es nicht, fliegt es oft auf und kostet dein Wort." },
  exklusiv: { label: "Einem Haus exklusiv geben", hint: "Dieses Haus schreibt fairer. Die anderen merken es sich." },
  schweigen: { label: "Schweigen", hint: "Kleine Gerüchte sterben daran, große wachsen." },
  gegen: { label: "Einen Fakt dagegensetzen", hint: "Nur Wahres aus deinen Büchern. Kostet einen Tag." },
};

export interface PressPageView {
  month: string;
  front: { lead: FrontItem; items: FrontItem[] };
  tasks: { href: string; label: string; title: string; text: string }[];
  stories: StoryView[];
  cred: { value: number; label: string; log: { month: string; delta: number; text: string }[]; record: string };
  next: { label: string; company: string | null };
  forecasts: { name: string; value: string; due: string }[];
  promises: { name: string; text: string; due: string; now: string }[];
  journalists: { id: string; name: string; house: string; desk: string; drive: string; att: number; label: string; memory: { month: string; text: string; delta: number }[] }[];
  chief: { name: string; salary: string; threats: { title: string; text: string }[] } | null;
  chiefOffer: { blocker: string | null; salary: string; fee: string } | null;
  past: { month: string; title: string; text: string }[];
}

/** What waits on stage, at the door or at the opera (also for the bar in the office). */
export function pressPageTasks(state: GameState): PressPageView["tasks"] {
  const p = pressRead(state);
  const day = resultsOpen(state);
  const tasks: PressPageView["tasks"] = [];
  if (day)
    tasks.push({
      href: "/zahlentag",
      label: day.kind === "jahr" ? "Jahresabschluss" : "Zahlentag",
      title: day.kind === "jahr" ? `Die Prüferin von ${refName(state, day.ref)} hat eine Frage` : `${refName(state, day.ref)} legt Zahlen vor`,
      text: day.status === "stage" ? "Der Saal wartet auf deine Antwort." : day.kind === "jahr" ? "Ein Punkt im Abschluss ist offen." : "Du stehst am Pult. Bereite dich am Abend davor vor.",
    });
  for (const s of p.stories.filter((x) => x.scrum?.status === "open")) tasks.push({ href: `/pulk/${s.id}`, label: "Vor der Tür", title: "Die Presse steht vor dem Ausgang", text: `Sie rufen wegen: ${s.headline ?? s.title}` });
  if (p.gala && p.gala.month === state.month && (p.gala.status === "invited" || p.gala.status === "inside")) tasks.push({ href: "/auftritt", label: "Großer Auftritt", title: p.gala.name, text: "Wen du mitbringst, steht morgen in der Zeitung. Kostet einen Tag." });
  return tasks;
}

export function pressPageView(state: GameState): PressPageView {
  const p = pressRead(state);
  const rs = resultsRead(state);
  const tasks = pressPageTasks(state);
  const m = nextResultsMonth(state.month);
  const top = anDerReihe(state);
  const who = JOURNALISTS.map((j) => ({ id: j.id, name: j.name, house: j.house, attitude: attitudeLabel(attitude(state, j.id)) }));
  const facts = counterFacts(state).map((f) => ({ id: f.id, text: f.text }));
  return {
    month: monthLabel(state.month),
    front: frontPage(state),
    tasks,
    stories: p.stories.map((s) => {
      const j = journalistDef(s.lead)!;
      const choices = handleChoices(state, s);
      return {
        id: s.id,
        title: s.headline ?? s.title,
        claim: s.claim,
        truth: s.truth,
        phase: PHASES.indexOf(s.phase),
        phases: PHASES.map((x) => PHASE_LABEL[x]),
        phaseLabel: PHASE_LABEL[s.phase],
        heat: s.heat,
        heatLabel: s.heat >= 65 ? "Alle sehen hin" : s.heat >= 40 ? "Es spricht sich herum" : s.heat >= 18 ? "Eine Randnotiz" : "Kaum jemand hört zu",
        lead: j.name,
        house: j.house,
        attitude: attitudeLabel(attitude(state, s.lead)),
        positive: s.positive,
        choices: choices?.map((c) => ({ id: c, ...CHOICE[c], ...(c === "bestaetigen" && s.lie ? { label: "Dementi zurücknehmen", hint: "Kostet Glaubwürdigkeit 5. Auffliegen kostet 12." } : {}) })) ?? null,
        facts,
        journalists: who,
        scrumOpen: s.scrum?.status === "open",
        log: s.log.map((l) => ({ month: monthLabel(l.month), text: l.text })).reverse(),
        next: NEXT[s.phase],
      };
    }),
    cred: {
      value: rs.cred,
      label: credLabel(rs.cred),
      log: rs.credLog.slice(0, 5).map((l) => ({ month: monthLabel(l.month), delta: l.delta, text: l.text })),
      record: rs.hits + rs.misses + rs.kept + rs.broken === 0 ? (rs.forecasts.length + rs.promises.length > 0 ? "Deine erste Ankündigung wird noch gemessen." : "Noch hast du nichts angekündigt, woran man dich messen könnte.") : `Prognosen: ${rs.hits} getroffen, ${rs.misses} verfehlt. Zusagen: ${rs.kept} gehalten, ${rs.broken} gebrochen.`,
    },
    next: { label: `${isAnnual(m) ? "Jahresabschluss" : "Zahlentag"} im ${monthLabel(m)}`, company: top ? refName(state, top) : null },
    forecasts: rs.forecasts.filter((f) => !f.cfo).map((f) => ({ name: f.name, value: pctText(f.value), due: monthLabel(f.due) })),
    promises: rs.promises.map((x) => ({ name: x.name, text: x.text, due: monthLabel(x.due), now: topicFigure(state, x.ref, x.topic === "strategie" ? "wachstum" : x.topic) })),
    journalists: JOURNALISTS.map((j) => {
      const att = attitude(state, j.id);
      return { id: j.id, name: j.name, house: j.house, desk: j.desk, drive: j.drive, att, label: attitudeLabel(att), memory: (p.people[j.id]?.memory ?? []).slice(0, 3).map((x) => ({ month: monthLabel(x.month), text: x.text, delta: x.delta })) };
    }),
    chief: p.chief ? { name: p.chief.name, salary: eur(p.chief.salary), threats: threats(state) } : null,
    chiefOffer: p.chief ? null : { blocker: chiefBlocker(state), salary: eur(PRESS.chiefSalary), fee: eur(PRESS.chiefFee) },
    past: p.past.slice(0, 6).map((x) => ({ month: monthLabel(x.month), title: x.title, text: x.text })),
  };
}
