import { rundeName } from "./dealgen";
import { daysLeft, netWorth } from "./engine";
import { eventDef } from "./network-events";
import { rivalDef } from "./rivals";
import {
  CALL_SECONDS,
  callOptions,
  callText,
  crisisTpl,
  momentsRead,
  openMoments,
  PITCH_DAYS,
  PITCH_QUESTION_LIST,
  PITCH_QUESTIONS,
  pitchAnswer,
  pitchSignal,
  QUALITY_LABEL,
  talkOptions,
  type MomentKind,
  type Signal,
} from "./moments";
import { pressPageTasks } from "./press-views";
import type { GameState } from "./types";

// Was Büro und Momentseite sehen dürfen: nie die verdeckte Qualität eines
// Pitches vor der Entscheidung, nie das Ergebnis einer Börsenzuteilung vorher.

type TodayKind = MomentKind | "duel" | "results" | "press";

export const KIND_LABEL: Record<TodayKind, string> = {
  call: "Anruf",
  crisis: "Krise",
  pitch: "Pitch Day",
  talk: "Gespräch",
  market: "Börse",
  duel: "Bietgefecht",
  results: "Zahlentag",
  press: "Presse",
};

export interface TodayItem {
  id: string;
  kind: TodayKind;
  label: string;
  title: string;
  href: string;
  /** Runs against the clock (calls, market) or is a crisis. */
  urgent: boolean;
}

export interface TodayView {
  moments: TodayItem[];
  /** Results of moments decided this month. */
  done: string[];
  relaxed: boolean;
}

function titleOf(state: GameState, id: string): string {
  const m = momentsRead(state).list.find((x) => x.id === id)!;
  if (m.kind === "call" || m.kind === "market") return callText(state, m).title;
  if (m.kind === "crisis") {
    const s = state.startups.find((x) => x.id === m.startupId);
    return `${crisisTpl(m.tpl)?.title ?? "Krise"} bei ${s?.name ?? "einer Firma"}`;
  }
  if (m.kind === "pitch") return "Drei Gründer warten auf deine Fragen";
  return `Ein Gespräch beim ${eventDef(m.tpl)?.name ?? "Empfang"}`;
}

export function todayView(state: GameState): TodayView {
  const ms = momentsRead(state);
  const moments: TodayItem[] = openMoments(state).map((m) => ({
    id: m.id,
    kind: m.kind,
    label: KIND_LABEL[m.kind],
    title: titleOf(state, m.id),
    href: `/moment/${m.id}`,
    urgent: m.kind === "call" || m.kind === "market" || m.kind === "crisis",
  }));
  for (const s of state.startups.filter((x) => x.status === "offered" && x.offer?.duel?.status === "open")) {
    moments.push({
      id: `duel-${s.id}`,
      kind: "duel",
      label: KIND_LABEL.duel,
      title: `${s.name}: ${rivalDef(s.offer!.duel!.rivalId)?.name ?? "Ein Rivale"} bietet mit`,
      href: `/uebernahme/${s.id}`,
      urgent: true,
    });
  }
  for (const t of pressPageTasks(state)) moments.push({ id: `press-${t.href}`, kind: t.href === "/zahlentag" ? "results" : "press", label: t.label, title: t.title, href: t.href, urgent: false });
  const done = ms.list.filter((m) => m.month === state.month && m.status === "done" && m.result).map((m) => m.result!);
  return { moments, done, relaxed: Boolean(ms.relaxed) };
}

export interface MomentOptionView {
  id: string;
  label: string;
  hint?: string;
  default?: boolean;
  blocked?: string | null;
}

export interface PitchView {
  index: number;
  name: string;
  tagline: string;
  sector: string;
  stage: string;
  founder: string;
  asked: { id: string; label: string; answer: string; signal: Signal }[];
  /** Revealed only after the decision. */
  quality?: string;
}

export interface MomentView {
  id: string;
  kind: MomentKind;
  label: string;
  status: "open" | "done";
  title: string;
  text: string;
  who?: string;
  role?: string;
  result?: string;
  late?: boolean;
  relaxed: boolean;
  /** Calls and market moments run against the clock. */
  countdown: boolean;
  seconds: number;
  shown?: number;
  options: MomentOptionView[];
  crisis?: {
    company: string;
    startupId: string;
    step: number;
    steps: number;
    question?: string;
    history: { question: string; answer: string; reply: string }[];
    operatingPartner: string | null;
  };
  pitches?: PitchView[];
  questions?: { id: string; label: string }[];
  questionsPerPitch: number;
  pitchDays: number;
  daysLeft: number;
}

export function momentView(state: GameState, id: string): MomentView | null {
  const ms = momentsRead(state);
  const m = ms.list.find((x) => x.id === id);
  if (!m) return null;
  const base = {
    id: m.id,
    kind: m.kind,
    label: KIND_LABEL[m.kind],
    status: m.status,
    title: titleOf(state, m.id),
    who: m.who,
    result: m.result,
    late: m.late,
    relaxed: Boolean(ms.relaxed),
    countdown: false,
    seconds: CALL_SECONDS,
    shown: m.shown,
    options: [] as MomentOptionView[],
    questionsPerPitch: PITCH_QUESTIONS,
    pitchDays: PITCH_DAYS,
    daysLeft: daysLeft(state),
  };
  if (m.kind === "call" || m.kind === "market") {
    const t = callText(state, m);
    return { ...base, text: t.text, role: t.role, countdown: true, options: callOptions(state, m, netWorth(state)) };
  }
  if (m.kind === "crisis") {
    const t = crisisTpl(m.tpl)!;
    const s = state.startups.find((x) => x.id === m.startupId);
    const step = t.steps[m.picks.length];
    return {
      ...base,
      text: s ? t.intro(s) : "",
      options: m.status === "open" && step && s ? step.options.map((o) => ({ id: o.id, label: o.label })) : [],
      crisis: {
        company: s?.name ?? "",
        startupId: m.startupId ?? "",
        step: m.picks.length,
        steps: t.steps.length,
        question: step && s ? step.question(s) : undefined,
        history: m.picks.map((pid, i) => {
          const st = t.steps[i]!;
          const o = st.options.find((x) => x.id === pid)!;
          return { question: s ? st.question(s) : "", answer: o.label, reply: o.reply };
        }),
        operatingPartner: state.team.find((x) => x.role === "operating")?.name ?? null,
      },
    };
  }
  if (m.kind === "pitch") {
    const pitches: PitchView[] = (m.pitches ?? []).map((p, index) => ({
      index,
      name: p.def.name,
      tagline: p.def.tagline,
      sector: p.def.sector,
      stage: rundeName(p.def.stage ?? "seed", p.def.metrics.revenue),
      founder: p.def.board.find((b) => b.seat === "ceo")?.name ?? "",
      asked: p.asked.map((q) => ({ id: q, label: PITCH_QUESTION_LIST.find((x) => x.id === q)?.label ?? q, answer: pitchAnswer(p, q), signal: pitchSignal(p, q) })),
      ...(m.status === "done" ? { quality: QUALITY_LABEL[p.quality] } : {}),
    }));
    return {
      ...base,
      text: "Drei Gründerinnen und Gründer, je zehn Minuten. Du hast pro Pitch drei Fragen. Wähle sie gut: Die Antworten zeigen Stärken und Warnsignale. Am Ende lädst du höchstens eine Firma ein.",
      pitches,
      questions: PITCH_QUESTION_LIST,
      options: m.status === "open" ? [...pitches.map((p) => ({ id: `p${p.index}`, label: `${p.name} einladen` })), { id: "none", label: "Niemanden einladen", default: true }] : [],
    };
  }
  return {
    ...base,
    text: `Der Abend beim ${eventDef(m.tpl)?.name ?? "Empfang"} ist fast vorbei. Für ein längeres Gespräch bleibt noch Zeit. Mit wem?`,
    options: m.status === "open" ? talkOptions(state, m, netWorth(state)).map((o) => ({ id: o.id, label: o.label, hint: o.hint })) : [],
  };
}
