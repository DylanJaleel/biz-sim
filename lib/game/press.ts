import { ruhmWucht } from "./ruhm";
import { monthLabel } from "./config";
import { corporatesRead } from "./corporates";
import { grayRead, traceSum } from "./grauzone";
import { protzState } from "./lifestyle";
import { eur, mio, type Ctx } from "./mna-core";
import { CALL_GRACE_MS, momentsRead } from "./moments";
import { contactDef, contactOf, isContact, netRandom, personOf, ringOpen } from "./network";
import { calendarMonth } from "./network-events";
import { JOURNALISTS, journalistDef, type JournalistId } from "./press-people";
import { COUNTER_QUOTE, FACT_QUOTE, SHORT_QUOTE, SHOUT_LABEL, SHOUTS, SPECULATION, type ShoutAnswer, type ShoutFacts, type ShoutTopic } from "./press-texts";
import { credit, figures, outlook, pctText, resultsRead, sevOf, shiftValue, type ResultRef } from "./results";
import { rivalsIn, rivalsOf } from "./rivals";
import { applyDelta, valuation } from "./sim";
import { vorDerWand } from "./logowand";
import type { GameState, Mail, Startup } from "./types";
import { rang } from "./ruf";

// Presse: Geschichten über mehrere Monate, fünf Journalisten mit Gedächtnis,
// der Pulk vor der Tür und zwei große Auftritte im Jahr.
//
// Eine Geschichte entsteht nur aus etwas, das wirklich passiert ist. Sie läuft
// Gerücht → Anfrage → Artikel → Nachspiel; `heat` sagt, wie viele hinsehen, und
// bestimmt mit der Haltung des Hauses, wie hart sie trifft. Manche Gerüchte
// stimmen nicht (`wrong`): Wer die eigenen Zahlen kennt, dementiert dann ohne
// Risiko. Eigene Zähler und Würfel wie in moments.ts.

export type StoryKind = "uebernahme" | "kosten" | "verkauf" | "prognose" | "schwaeche" | "grau" | "protz" | "krise" | "unicorn" | "konzern";
export type StoryPhase = "geruecht" | "anfrage" | "artikel" | "nachspiel";
export type HandleChoice = "bestaetigen" | "dementieren" | "exklusiv" | "schweigen" | "gegen";

export const PHASES: StoryPhase[] = ["geruecht", "anfrage", "artikel", "nachspiel"];
export const PHASE_LABEL: Record<StoryPhase, string> = { geruecht: "Gerücht", anfrage: "Anfrage", artikel: "Artikel", nachspiel: "Nachspiel" };

export const PRESS = {
  fromMonth: 4,
  maxStories: 2,
  bigDeal: 3_000_000,
  bigSale: 3_000_000,
  scrumHeat: 45,
  scrumSeconds: 45,
  scrumAnswers: 3,
  chiefSalary: 7_500,
  chiefFee: 15_000,
  chiefReputation: 35,
  galaReputation: 35,
  factCooldown: 12,
} as const;

export interface Shout {
  /** A journalist, or "agentur" for the wire service. */
  by: string;
  topic: ShoutTopic;
  text: string;
  answer?: ShoutAnswer;
  /** What is printed the next morning. */
  print?: string;
  fair?: boolean;
  effect?: string;
}

export interface Scrum {
  status: "open" | "done";
  shown?: number;
  shouts: Shout[];
}

export interface Story {
  id: string;
  key: string;
  kind: StoryKind;
  ref?: ResultRef;
  title: string;
  claim: string;
  /** What your own files say. */
  truth: string;
  wrong: boolean;
  positive: boolean;
  started: number;
  phase: StoryPhase;
  heat: number;
  lead: JournalistId;
  handled?: StoryPhase;
  lie?: boolean;
  exposed?: boolean;
  confirmed?: boolean;
  exclusive?: JournalistId;
  headline?: string;
  /** What the article changed, in one sentence. */
  effect?: string;
  log: { month: number; text: string }[];
  scrum?: Scrum;
}

export interface Gala {
  id: string;
  name: string;
  month: number;
  status: "invited" | "inside" | "done" | "missed";
  with?: string;
  photo?: string;
  effect?: string;
  /** Vor welchem Logo du stehen geblieben bist und was daraus wurde. */
  wand?: { vor: string; foto: string; wirkung: string };
  talks: { id: string; text: string }[];
}

export interface PressState {
  stories: Story[];
  past: { month: number; title: string; text: string }[];
  /** Attitude −100…100 and memory per journalist. */
  people: Partial<Record<JournalistId, { att: number; memory: { month: number; text: string; delta: number }[] }>>;
  /** Triggers already used, newest last. */
  seen: string[];
  facts: Record<string, number>;
  shouted: Partial<Record<ShoutTopic, number>>;
  chief?: { name: string; salary: number; hired: number };
  gala?: Gala;
  seq: number;
}

export type PressAction =
  | { type: "press"; move: "handle"; storyId: string; choice: HandleChoice; to?: string }
  | { type: "press"; move: "scrumOpen"; storyId: string; at?: number }
  | { type: "press"; move: "shout"; storyId: string; index: number; answer: ShoutAnswer; at?: number }
  | { type: "press"; move: "scrumLeave"; storyId: string }
  | { type: "press"; move: "gala"; choice: string }
  | { type: "press"; move: "wand"; choice: string }
  | { type: "press"; move: "talk"; choice: string }
  | { type: "press"; move: "galaLeave" }
  | { type: "press"; move: "hire" }
  | { type: "press"; move: "fire" };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const money = (v: number) => (Math.abs(v) >= 1_000_000 ? mio(v) : eur(Math.round(v / 1000) * 1000));

function empty(): PressState {
  return { stories: [], past: [], people: {}, seen: [], facts: {}, shouted: {}, seq: 0 };
}

export function pressOf(state: GameState): PressState {
  if (!state.press) state.press = empty();
  return state.press;
}

/** Read-only view for pages, bots and tests: never writes into the state. */
export function pressRead(state: GameState): PressState {
  return state.press ?? empty();
}

const rand = (state: GameState, purpose: string) => netRandom(state.seed, `press|${purpose}`);
const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]!;

function nextId(p: PressState, prefix: string): string {
  p.seq += 1;
  return `pr${prefix}${p.seq}`;
}

function pressMail(state: GameState, data: Omit<Mail, "id" | "month" | "read">): void {
  state.mails.unshift({ ...data, id: nextId(pressOf(state), "m"), month: state.month, read: false });
  if (state.mails.length > 80) state.mails.length = 80;
}

// ---------------------------------------------------------------------------
// Journalisten
// ---------------------------------------------------------------------------

export function attitude(state: GameState, id: string): number {
  const def = journalistDef(id);
  if (!def) return 0;
  return pressRead(state).people[def.id]?.att ?? def.start;
}

export function attitudeLabel(att: number): string {
  if (att >= 40) return "wohlwollend";
  if (att >= 12) return "offen";
  if (att > -12) return "neutral";
  if (att > -40) return "misstrauisch";
  return "gegen dich";
}

function remember(state: GameState, id: string, delta: number, text?: string): void {
  const def = journalistDef(id);
  if (!def) return;
  const p = pressOf(state);
  const e = p.people[def.id] ?? { att: def.start, memory: [] };
  e.att = clamp(Math.round(e.att + delta), -100, 100);
  if (text) e.memory = [{ month: state.month, text, delta }, ...e.memory].slice(0, 5);
  p.people[def.id] = e;
}

const houseOf = (id: string) => journalistDef(id)?.house ?? "Nachrichtenagentur";

// ---------------------------------------------------------------------------
// Auslöser: nur, was wirklich passiert ist
// ---------------------------------------------------------------------------

interface Trigger {
  key: string;
  kind: StoryKind;
  ref?: ResultRef;
  title: string;
  /** The rumour as it stands, and the exaggerated version. */
  claim: [string, string];
  truth: string;
  heat: number;
  positive?: boolean;
  lead: JournalistId;
  chance: number;
}

/** Deals the player is working on: somebody has looked at the books or bids. */
export function runningDeals(state: GameState): Startup[] {
  return state.startups.filter((s) => s.status === "offered" && (s.offer?.ev ?? 0) >= PRESS.bigDeal && ((s.offer!.dd ?? []).length > 0 || s.offer!.ddDone || s.offer!.duel?.status === "open" || (s.findings ?? []).length > 0));
}

/** The company most of your own money is in. */
export function topOwn(state: GameState): Startup | undefined {
  return state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake > 0).sort((a, b) => valuation(b.metrics) * b.stake - valuation(a.metrics) * a.stake)[0];
}

/** Everything that could become a story after `month` (state.month may already be the next one). */
function triggers(state: GameState, month: number): Trigger[] {
  const out: Trigger[] = [];
  for (const s of runningDeals(state)) {
    const ev = s.offer!.ev!;
    out.push({
      key: `ueb|${s.id}`,
      kind: "uebernahme",
      ref: { kind: "firma", id: s.id },
      title: `${s.name} soll verkauft werden`,
      claim: [`Du sollst mit dem Inhaber von ${s.name} über einen Kauf reden, Preis um ${money(ev)}.`, `Du sollst ${s.name} schon gekauft haben, für ${money(ev * 1.7)}, und die Hälfte der Leute soll gehen.`],
      truth: `Du verhandelst. Gefordert sind ${money(ev)}, unterschrieben ist nichts.`,
      heat: clamp(30 + Math.log2(ev / PRESS.bigDeal) * 9, 30, 70),
      lead: ev > 20_000_000 ? "wirtschaft" : "fach",
      chance: 0.35,
    });
  }
  for (const s of state.startups) {
    if (s.status !== "active") continue;
    const m = s.metrics;
    if (s.lbo && s.lbo.acquired === month && s.lbo.entryEv >= PRESS.bigDeal * 2)
      out.push({
        key: `ueb|${s.id}`,
        kind: "uebernahme",
        ref: { kind: "firma", id: s.id },
        title: `Neuer Eigentümer bei ${s.name}`,
        claim: [`${s.name} gehört jetzt dir. In der Werkshalle fragt man, was das kostet und wen.`, `${s.name} gehört jetzt dir, und ein Drittel der ${Math.round(m.team)} Leute soll bis Sommer weg sein.`],
        truth: `Du hast gekauft, ${money(s.lbo.entryEv)}. ${Math.round(m.team)} Leute, kein Abbau beschlossen.`,
        heat: 45,
        lead: "fach",
        chance: 0.7,
      });
    if (s.lbo?.levers?.costs === month)
      out.push({
        key: `kos|${s.id}|${month}`,
        kind: "kosten",
        ref: { kind: "firma", id: s.id },
        title: `Kostenprogramm bei ${s.name}`,
        claim: [`Bei ${s.name} läuft ein Kostenprogramm. Leute aus dem Betrieb reden darüber.`, `Bei ${s.name} soll jeder Zweite gehen.`],
        truth: `Das Programm läuft, rund fünf Prozent der Kosten. ${Math.round(m.team)} Leute arbeiten dort.`,
        heat: clamp(38 + m.team / 8, 38, 72),
        lead: "boulevard",
        chance: 0.8,
      });
    if (s.venture?.unicorn !== undefined && s.venture.unicorn >= month)
      out.push({
        key: `uni|${s.id}`,
        kind: "unicorn",
        ref: { kind: "firma", id: s.id },
        title: `${s.name} ist eine Milliarde wert`,
        claim: [`${s.name} ist mit über einer Milliarde bewertet, und du warst früh dabei.`, `${s.name} geht angeblich noch in diesem Quartal an die Börse.`],
        truth: `Die Bewertung stimmt. Ein Börsentermin steht nicht fest.`,
        heat: 75,
        positive: true,
        lead: "tv",
        chance: 1,
      });
    const crisis = momentsRead(state).crises?.[s.id];
    if (crisis === month && valuation(m) >= PRESS.bigDeal)
      out.push({
        key: `kri|${s.id}|${month}`,
        kind: "krise",
        ref: { kind: "firma", id: s.id },
        title: `Unruhe bei ${s.name}`,
        claim: [`Bei ${s.name} gab es einen Vorfall. Kunden berichten davon.`, `${s.name} soll den Betrieb eingestellt haben.`],
        truth: `Es gab eine Krise, der Betrieb läuft. Umsatz ${money(m.revenue)} im Monat.`,
        heat: 50,
        lead: "wirtschaft",
        chance: 0.7,
      });
  }
  for (const e of state.exits.filter((x) => x.status === "accepted" && x.month === month && x.price >= PRESS.bigSale)) {
    const s = state.startups.find((x) => x.id === e.startupId);
    const gain = (e.price * (s?.stake || 1)) / 100;
    out.push({
      key: `ver|${e.id}`,
      kind: "verkauf",
      title: `${s?.name ?? "Eine Firma"} geht an ${e.buyer}`,
      claim: [`Du hast ${s?.name ?? "eine Firma"} für ${money(e.price)} abgegeben.`, `Du sollst ${s?.name ?? "die Firma"} verramscht haben, um Schulden zu zahlen.`],
      truth: `Verkauft für ${money(e.price)} an ${e.buyer}. Kein Notverkauf.`,
      heat: clamp(35 + Math.log2(e.price / PRESS.bigSale) * 8, 35, 75),
      positive: gain > 0,
      lead: "wirtschaft",
      chance: 0.7,
    });
  }
  for (const e of resultsRead(state).events.filter((x) => x.month === month + 1 || x.month === month)) {
    out.push({
      key: `res|${e.kind}|${e.ref.id}|${e.month}`,
      kind: e.kind === "prognose" ? "prognose" : "schwaeche",
      ref: e.ref,
      title: e.kind === "prognose" ? `${e.name} liefert nicht` : e.kind === "testat" ? `Prüferin schränkt Testat von ${e.name} ein` : `${e.name}: Was am Pult fehlte`,
      claim: [`${e.name}: ${e.fact}.`, `${e.name} soll vor der Pleite stehen.`],
      truth: `${e.fact[0]!.toUpperCase()}${e.fact.slice(1)}. Zahlungsunfähig ist niemand.`,
      heat: e.kind === "prognose" ? 42 : 55,
      lead: e.kind === "prognose" ? "wirtschaft" : "investigativ",
      chance: 0.75,
    });
  }
  const gray = grayRead(state);
  const weight = traceSum(gray);
  if (weight >= 20)
    out.push({
      key: `gra|${Math.floor(month / 12)}`,
      kind: "grau",
      title: "Eine Überweisung, viele Fragen",
      claim: ["Lea Brandt hat eine Überweisung mit deinem Namen darauf. Sie fragt, wofür.", "Du sollst einen Minister bezahlt haben."],
      truth: `In deiner Akte ${gray.traces.length === 1 ? "liegt eine offene Spur" : `liegen ${gray.traces.length} offene Spuren`}. Einen Minister hast du nie getroffen.`,
      heat: clamp(35 + weight / 2, 35, 80),
      lead: "investigativ",
      chance: clamp(weight / 160, 0.1, 0.45),
    });
  if (state.lifestyle?.protz === month) {
    const p = protzState(state, Math.max(1, state.reports[0]?.worth ?? 1));
    out.push({
      key: `pro|${month}`,
      kind: "protz",
      title: "Der teure Geschmack",
      claim: [`${money(p.amount)} in einem Jahr für Luxus. Jemand hat mitgezählt.`, `Du sollst ${money(p.amount * 3)} verprasst haben, bezahlt aus der Firmenkasse.`],
      truth: `Es waren ${money(p.amount)}, aus versteuertem Geld.`,
      heat: 48,
      lead: "boulevard",
      chance: 0.9,
    });
  }
  for (const seat of corporatesRead(state).seats.filter((x) => !x.ended && x.since >= month && x.since <= month + 1)) {
    const s = state.startups.find((x) => x.id === seat.id);
    if (s)
      out.push({
        key: `kon|${s.id}`,
        kind: "konzern",
        ref: { kind: "konzern", id: s.id },
        title: `Neuer Name im Aufsichtsrat von ${s.name}`,
        claim: [`${s.name} holt dich in den Aufsichtsrat.`, `Du sollst Vorstandschef von ${s.name} werden.`],
        truth: `Du sitzt im Aufsichtsrat, nicht im Vorstand.`,
        heat: 40,
        positive: true,
        lead: "wirtschaft",
        chance: 0.8,
      });
  }
  return out;
}

/** What the head of press sees coming. */
export function threats(state: GameState): { title: string; text: string }[] {
  const seen = new Set(pressRead(state).seen);
  const out = triggers(state, state.month)
    .filter((t) => !seen.has(t.key) && !t.positive)
    .map((t) => ({ title: t.title, text: `Chance auf eine Geschichte rund ${Math.round(t.chance * 100)} %. Erste Anrufe kämen von ${journalistDef(t.lead)!.name}.` }));
  const rs = resultsRead(state);
  for (const h of rs.hidden) out.push({ title: `${h.name}: am Zahlentag verschwiegen`, text: `Das Problem ist ${sevOf(state, h.ref, h.topic) < 0.25 ? "inzwischen gelöst. Es wird niemand mehr finden" : "noch da. Behebst du es, ist auch die Geschichte weg"}.` });
  for (const f of rs.forecasts.filter((x) => !x.cfo)) {
    const now = figures(state, f.ref).revenue / Math.max(1, f.base) - 1;
    const left = f.due - state.month;
    const end = (1 + now) * (1 + (outlook(state, f.ref) * left) / 3) - 1;
    if (end < f.value - 0.01) out.push({ title: `${f.name}: Die Prognose wackelt`, text: `Angekündigt ${pctText(f.value)}, auf Kurs für ${pctText(end)}. Gemessen wird im ${monthLabel(f.due)}.` });
  }
  return out.slice(0, 5);
}

// ---------------------------------------------------------------------------
// Wirkung auf Handfestes
// ---------------------------------------------------------------------------

function patch(state: GameState, id: string | undefined, delta: Parameters<typeof applyDelta>[1]): boolean {
  const i = state.startups.findIndex((s) => s.id === id && s.status === "active");
  if (i < 0) return false;
  state.startups[i] = applyDelta(state.startups[i]!, delta);
  return true;
}

function lpTrust(state: GameState, d: number): boolean {
  if (!state.funds) return false;
  state.funds.trust = clamp(Math.round(state.funds.trust + d), 0, 100);
  return true;
}

/** A headline makes a running purchase dearer: the owner reads the paper too. */
export function raisePrice(state: GameState, id: string | undefined, share: number): number {
  const s = state.startups.find((x) => x.id === id && x.status === "offered");
  const o = s?.offer;
  if (!s || !o?.ev) return 0;
  if (o.duel?.status === "open") {
    // In a bidding war the rival gets more room instead.
    o.duel.max = Math.round(o.duel.max * (1 + share));
    return share;
  }
  o.ev = Math.round((o.ev * (1 + share)) / 10_000) * 10_000;
  o.ticket = Math.round((o.ev * o.stake) / 100 / 1000) * 1000;
  if (o.multiple) o.multiple = Math.round(o.multiple * (1 + share) * 10) / 10;
  return share;
}

/** How hard a story lands: attention, the house's attitude, your word. */
export function impactOf(state: GameState, story: Pick<Story, "heat" | "lead" | "positive" | "exclusive" | "exposed">): number {
  const att = attitude(state, story.exclusive ?? story.lead);
  const cred = resultsRead(state).cred;
  const tone = story.positive ? 1 + att / 200 : 1 - att / 200;
  const word = story.positive ? 1 + (cred - 50) / 250 : 1 - (cred - 50) / 250;
  const reach = journalistDef(story.exclusive ?? story.lead)?.reach ?? 1;
  return clamp((story.heat / 55) * tone * word * reach * (story.exclusive ? (story.positive ? 1.25 : 0.55) : 1) * (story.exposed ? 1.4 : 1) * (story.positive ? 1 : ruhmWucht(state)), 0.15, 2);
}

/** Books what a published story does. Returns what changed, in one sentence. */
function publish(ctx: Ctx, st: Story, k: number): string {
  const state = ctx.state;
  const name = st.ref ? (state.startups.find((s) => s.id === st.ref!.id)?.name ?? st.title) : "";
  const pts = (x: number) => Math.max(1, Math.round(x * k));
  switch (st.kind) {
    case "uebernahme": {
      const target = state.startups.find((s) => s.id === st.ref?.id);
      if (target?.status === "offered") {
        const up = raisePrice(state, target.id, Math.round(k * 45) / 1000);
        return target.offer!.duel?.status === "open" ? `Der Rivale im Bietgefecht um ${name} bekommt mehr Spielraum.` : `Der Inhaber von ${name} hat mitgelesen: Preis ${pctText(up)}, jetzt ${money(target.offer!.ev!)}.`;
      }
      if (patch(state, st.ref?.id, { morale: -pts(4), trust: -pts(2) })) return `Bei ${name} wird diskutiert statt gearbeitet: Moral −${pts(4)}, Vertrauen −${pts(2)}.`;
      return "Der Deal ist vom Tisch, die Geschichte auch.";
    }
    case "kosten": {
      patch(state, st.ref?.id, { morale: -pts(5), trust: -pts(4) });
      const d = shiftValue(state, st.ref!, -0.02 * k);
      return `Bewerber sagen bei ${name} ab, Kunden fragen nach. Moral −${pts(5)}, Vertrauen −${pts(4)}, Wert ${pctText(d)}.`;
    }
    case "verkauf": {
      if (st.positive && !st.exposed) {
        ctx.reputation(1);
        const up = runningDeals(state)[0];
        if (up) raisePrice(state, up.id, 0.015);
        return `Dein Ruf wächst. ${up ? `Der Inhaber von ${up.name} weiß jetzt, was du auf dem Konto hast: Preis +1,5 %.` : "Verkäufer rufen dich jetzt von selbst an."}`;
      }
      const top = topOwn(state);
      if (top) patch(state, top.id, { morale: -pts(3) });
      return top ? `Bei ${top.name} fragt man, wer als Nächstes verkauft wird: Moral −${pts(3)}.` : "Niemand fühlt sich betroffen.";
    }
    case "prognose":
    case "schwaeche": {
      const d = shiftValue(state, st.ref!, -(st.kind === "prognose" ? 0.022 : 0.03) * k);
      const lp = lpTrust(state, -pts(2));
      return `Investoren lesen es beim Frühstück. ${name}: Wert ${pctText(d)}.${lp ? ` Vertrauen deiner Fondsinvestoren −${pts(2)}.` : ""}`;
    }
    case "grau": {
      const g = state.gray;
      const t = g?.traces.slice().sort((a, b) => b.weight - a.weight)[0];
      if (t) t.weight = Math.min(100, t.weight + pts(5));
      ctx.reputation(-1);
      const lp = lpTrust(state, -pts(3));
      return `Die Behörden lesen mit: Die Spur in deiner Akte wiegt ${pts(5)} Punkte mehr. Ruf −1.${lp ? ` Fondsinvestoren −${pts(3)}.` : ""}`;
    }
    case "protz": {
      ctx.reputation(-1);
      const top = topOwn(state);
      if (top) patch(state, top.id, { morale: -pts(3) });
      return `Ruf −1.${top ? ` Bei ${top.name} hängt der Artikel in der Teeküche: Moral −${pts(3)}.` : ""}`;
    }
    case "krise": {
      patch(state, st.ref?.id, { revenuePct: -0.008 * k, trust: -pts(3) });
      return `Kunden bestellen vorsichtiger. ${name}: Umsatz ${pctText(-0.008 * k)}, Vertrauen −${pts(3)}.`;
    }
    case "unicorn":
    case "konzern": {
      ctx.reputation(1);
      patch(state, st.ref?.id, { morale: pts(2) });
      const up = runningDeals(state)[0];
      if (up) raisePrice(state, up.id, 0.02);
      return `Bewerbungen, Einladungen, Ruf +1.${up ? ` Und ${up.name} verlangt 2 % mehr, weil du es dir leisten kannst.` : ""}`;
    }
  }
}

const HEADLINE: Record<StoryKind, (name: string, st: Story) => string> = {
  uebernahme: (n) => `${n}: Wer kauft, wer zahlt, wer geht`,
  kosten: (n) => `Sparen bei ${n}: „Uns hat keiner gefragt“`,
  verkauf: (_n, st) => st.title,
  prognose: (n) => `${n} verfehlt das eigene Ziel`,
  schwaeche: (_n, st) => st.title,
  grau: () => "Die Überweisung",
  protz: () => "Was kostet dieses Leben?",
  krise: (n) => `Vorfall bei ${n}: Kunden wollen Antworten`,
  unicorn: (n) => `Eine Milliarde: Wie ${n} groß wurde`,
  konzern: (_n, st) => st.title,
};

// ---------------------------------------------------------------------------
// Umgang mit einer Geschichte
// ---------------------------------------------------------------------------

/** Real facts the player can put against a story, strongest first. */
export function counterFacts(state: GameState): { id: string; text: string; strength: number }[] {
  const p = pressRead(state);
  const free = (id: string) => (p.facts[id] ?? -99) + PRESS.factCooldown <= state.month;
  const own = state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake > 0);
  const out: { id: string; text: string; strength: number }[] = [];
  const team = Math.round(own.reduce((a, s) => a + s.metrics.team, 0));
  if (team >= 15) out.push({ id: "team", text: `${team.toLocaleString("de-DE")} Menschen arbeiten in deinen Firmen`, strength: clamp(8 + Math.log2(team) * 1.6, 8, 22) });
  const best = own.filter((s) => s.history.length > 6).map((s) => ({ s, g: s.metrics.revenue / Math.max(1, s.history[Math.max(0, s.history.length - 13)]!.revenue) - 1 })).sort((a, b) => b.g - a.g)[0];
  if (best && best.g > 0.08) out.push({ id: "wachstum", text: `${best.s.name} ist in einem Jahr um ${pctText(best.g)} gewachsen`, strength: clamp(8 + best.g * 14, 8, 20) });
  const rs = resultsRead(state);
  if (rs.hits > 0 && rs.hits >= rs.misses) out.push({ id: "prognose", text: `${rs.hits} von ${rs.hits + rs.misses} Prognosen gehalten`, strength: clamp(10 + rs.hits * 2, 10, 20) });
  if (rs.kept > 0) out.push({ id: "zusage", text: `${rs.kept} ${rs.kept === 1 ? "Zusage" : "Zusagen"} vom Pult eingelöst`, strength: clamp(10 + rs.kept * 3, 10, 22) });
  const given = state.wealth?.foundation ? 1 : 0;
  if (given) out.push({ id: "stiftung", text: "Deine Stiftung zahlt jeden Monat aus, ohne Pressefoto", strength: 16 });
  return out.filter((f) => free(f.id)).sort((a, b) => b.strength - a.strength).slice(0, 3);
}

/** Choices for the running phase; null = nothing to decide now. */
export function handleChoices(state: GameState, st: Story): HandleChoice[] | null {
  if ((st.phase !== "geruecht" && st.phase !== "anfrage") || st.handled === st.phase) return null;
  const out: HandleChoice[] = [];
  if (!st.wrong && !st.confirmed) out.push("bestaetigen");
  if ((!st.positive || st.wrong) && !st.confirmed && !st.lie) out.push("dementieren");
  if (!st.exclusive && !st.wrong) out.push("exklusiv");
  out.push("schweigen");
  if (!st.positive && counterFacts(state).length > 0) out.push("gegen");
  return out;
}

function note(st: Story, month: number, text: string): void {
  st.log.push({ month, text });
}

function handle(ctx: Ctx, st: Story, choice: HandleChoice, to: string | undefined): void {
  const state = ctx.state;
  const allowed = handleChoices(state, st);
  if (!allowed) ctx.fail("Gerade gibt es dazu nichts zu entscheiden.");
  if (!allowed!.includes(choice)) ctx.fail("Das geht bei dieser Geschichte nicht.");
  const lead = journalistDef(st.lead)!;
  const heat = (d: number) => (st.heat = clamp(Math.round(st.heat + d), 0, 100));
  switch (choice) {
    case "bestaetigen": {
      st.confirmed = true;
      if (st.lie) {
        // Taking it back hurts, being found out hurts three times as much.
        st.lie = false;
        credit(state, -5, `Presse: Dementi zu „${st.title}“ zurückgenommen`);
        note(st, state.month, `Du nimmst dein Dementi zurück. ${lead.name} schreibt beide Sätze auf.`);
        remember(state, st.lead, -4, "Dementi zurückgenommen");
        break;
      }
      heat(st.positive ? 6 : -10);
      remember(state, st.lead, 5, "Hast bestätigt, ohne zu zögern");
      if (!st.positive) credit(state, 2, `Presse: „${st.title}“ bestätigt`);
      const up = st.kind === "uebernahme" ? raisePrice(state, st.ref?.id, 0.03) : 0;
      note(st, state.month, `Du bestätigst.${up ? " Jetzt wissen es alle, auch die anderen Bieter: Preis +3 %." : " Es gibt nichts mehr zu enthüllen."}`);
      break;
    }
    case "dementieren": {
      if (st.wrong) {
        heat(-30);
        credit(state, 2, `Presse: falsches Gerücht zu Recht dementiert`);
        remember(state, st.lead, 2, "Dein Dementi stimmte");
        note(st, state.month, `Du dementierst, und es stimmt. ${lead.name} prüft nach und nimmt den Satz raus.`);
      } else {
        heat(-22);
        st.lie = true;
        note(st, state.month, `Du dementierst. ${lead.name} schreibt mit, Datum und Uhrzeit inklusive.`);
      }
      break;
    }
    case "exklusiv": {
      const j = journalistDef(to ?? "");
      if (!j) ctx.fail("Wem willst du die Geschichte geben?");
      st.exclusive = j!.id;
      st.confirmed = true;
      st.lie = false;
      heat(-6);
      for (const x of JOURNALISTS) remember(state, x.id, x.id === j!.id ? 14 : -5, x.id === j!.id ? `Exklusiv bekommen: ${st.title}` : undefined);
      note(st, state.month, `${j!.name} (${j!.house}) bekommt alles, die anderen lesen es bei ihr oder ihm nach. Nächsten Monat steht es im Blatt.`);
      break;
    }
    case "schweigen": {
      // Small rumours die of boredom, big ones feed on silence.
      const small = st.heat < 40;
      heat(small || st.positive ? -10 : 9);
      remember(state, st.lead, -2, small ? undefined : "Kein Rückruf");
      note(st, state.month, small ? "Du schweigst. So klein, wie die Sache ist, reicht das vielleicht." : "Du schweigst. Bei dieser Größe wird daraus ein Absatz: „ließ Anfragen unbeantwortet“.");
      break;
    }
    case "gegen": {
      const f = counterFacts(state).find((x) => x.id === to) ?? counterFacts(state)[0]!;
      ctx.spend("press", `Gegengeschichte: ${f.text}`, 1);
      const p = pressOf(state);
      p.facts[f.id] = state.month;
      // Talking about jobs while cutting them convinces nobody.
      const fits = st.kind === "kosten" && f.id === "team" ? 0.3 : st.kind === "grau" ? 0.6 : 1;
      heat(-f.strength * fits);
      remember(state, "fach", 4, "Hast Fakten geliefert");
      note(st, state.month, `Du setzt einen Fakt dagegen: ${f.text}. ${fits < 0.5 ? "Ausgerechnet jetzt über Arbeitsplätze zu reden, überzeugt keinen." : fits < 1 ? "Er stimmt, aber er beantwortet die Frage nicht." : "Er stimmt, und jeder kann ihn nachprüfen."}`);
      break;
    }
  }
  st.handled = st.phase;
}

// ---------------------------------------------------------------------------
// Pressepulk
// ---------------------------------------------------------------------------

function shoutFacts(state: GameState, st: Story): ShoutFacts {
  const deal = state.startups.find((s) => s.id === st.ref?.id && s.status === "offered") ?? runningDeals(state)[0];
  const ref = st.ref ? state.startups.find((s) => s.id === st.ref!.id && s.status === "active") : undefined;
  const top = ref ?? topOwn(state);
  const own = state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake > 0);
  const f = top ? figures(state, { kind: top.corporate ? "konzern" : "firma", id: top.id }) : null;
  return {
    company: top?.name ?? "Ihrer Firma",
    deal: deal?.name ?? "die Firma",
    price: money(deal?.offer?.ev ?? 0),
    team: Math.round(own.reduce((a, s) => a + s.metrics.team, 0)).toLocaleString("de-DE"),
    growth: pctText(f?.growth ?? 0),
    worth: money(state.reports[0]?.worth ?? state.cash),
    cred: String(resultsRead(state).cred),
    rival: rivalsIn(state) ? (rivalsOf(state)[0]?.name ?? "Die Konkurrenz") : "Die Konkurrenz",
  };
}

const MAIN_TOPICS: Record<StoryKind, ShoutTopic[]> = {
  uebernahme: ["preis", "jobs", "geld"],
  kosten: ["jobs", "zahlen", "plan"],
  verkauf: ["plan", "jobs", "geld"],
  prognose: ["zahlen", "geld", "plan"],
  schwaeche: ["zahlen", "geld", "plan"],
  grau: ["grau", "geld", "plan"],
  protz: ["privat", "jobs", "geld"],
  krise: ["zahlen", "jobs", "geld"],
  unicorn: ["zahlen", "privat", "plan"],
  konzern: ["plan", "zahlen", "privat"],
};

function makeScrum(state: GameState, st: Story): Scrum {
  const p = pressOf(state);
  const r = rand(state, `pulk|${st.id}`);
  const f = shoutFacts(state, st);
  const can = (t: ShoutTopic) =>
    t === "preis" ? runningDeals(state).length > 0 || state.startups.some((s) => s.id === st.ref?.id && s.status === "offered") : t === "grau" ? grayRead(state).traces.length > 0 : t === "jobs" || t === "zahlen" ? topOwn(state) !== undefined : true;
  const topics = [...MAIN_TOPICS[st.kind], "jobs", "geld", "zahlen", "rivale", "privat", "plan", "preis", "grau"].filter((t, i, all) => all.indexOf(t) === i && can(t as ShoutTopic)).slice(0, 6) as ShoutTopic[];
  while (topics.length < 6) topics.push("plan");
  const by: string[] = [st.lead, ...JOURNALISTS.map((j) => j.id).filter((x) => x !== st.lead), "agentur"];
  const shouts = topics.map((topic, i) => {
    const lines = SHOUTS[topic];
    const n = p.shouted[topic] ?? 0;
    p.shouted[topic] = n + 1;
    return { by: by[i]!, topic, text: lines[(n + (state.seed % lines.length)) % lines.length]!(f) };
  });
  for (let i = shouts.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [shouts[i], shouts[j]] = [shouts[j]!, shouts[i]!];
  }
  return { status: "open", shouts };
}

/** What a topic touches when it is answered with a fact (+) or left lying (−). */
function shoutEffect(ctx: Ctx, st: Story, topic: ShoutTopic, answered: boolean): string {
  const state = ctx.state;
  const top = state.startups.find((s) => s.id === st.ref?.id && s.status === "active") ?? topOwn(state);
  switch (topic) {
    case "preis": {
      const id = state.startups.some((s) => s.id === st.ref?.id && s.status === "offered") ? st.ref!.id : runningDeals(state)[0]?.id;
      const up = raisePrice(state, id, answered ? 0.025 : 0.015);
      return up ? `Kaufpreis ${pctText(up)}` : "";
    }
    case "jobs":
      return top && patch(state, top.id, { morale: answered ? 3 : -3 }) ? `${top.name}: Moral ${answered ? "+3" : "−3"}` : "";
    case "geld": {
      if (lpTrust(state, answered ? 3 : -3)) return `Fondsinvestoren ${answered ? "+3" : "−3"}`;
      if (!top) return "";
      patch(state, top.id, { trust: answered ? 2 : -2 });
      return `${top.name}: Vertrauen ${answered ? "+2" : "−2"}`;
    }
    case "zahlen": {
      if (!top) return "";
      const d = shiftValue(state, { kind: "firma", id: top.id }, answered ? 0.01 : -0.012);
      return `${top.name}: Wert ${pctText(d)}`;
    }
    case "grau": {
      const t = state.gray?.traces[0];
      if (!t) return "";
      t.weight = clamp(t.weight + (answered ? 2 : 4), 0, 100);
      if (answered) credit(state, 2, "Offene Fragen vor Kameras eingeräumt");
      return answered ? "Spur +2, Glaubwürdigkeit +2" : "Spur +4";
    }
    case "privat":
      remember(state, "boulevard", answered ? 6 : -4, answered ? "Hast gelacht statt geschwiegen" : undefined);
      return `Blitz am Morgen ${answered ? "+6" : "−4"}`;
    case "plan":
      remember(state, "tv", answered ? 5 : -3, answered ? "Lieferte einen sendbaren Satz" : undefined);
      return `Kanal Eins ${answered ? "+5" : "−3"}`;
    case "rivale": {
      if (!rivalsIn(state)) return "";
      credit(state, answered ? 1 : -1, answered ? "Ruhig über einen Rivalen gesprochen" : "Der Rivale hatte das letzte Wort");
      return `Glaubwürdigkeit ${answered ? "+1" : "−1"}`;
    }
  }
}

function shout(ctx: Ctx, st: Story, index: number, answer: ShoutAnswer): void {
  const state = ctx.state;
  const sc = st.scrum!;
  const q = sc.shouts[index];
  if (!q || q.answer) ctx.fail("Diese Frage ist schon beantwortet.");
  const r = rand(state, `shout|${st.id}|${index}`);
  const f = shoutFacts(state, st);
  const att = attitude(state, q!.by);
  const cred = resultsRead(state).cred;
  // A house that likes you prints the sentence, one that does not prints what is left of it.
  const fair = att + (cred - 50) / 2 + (r() - 0.5) * 30 >= (q!.by === "boulevard" ? 8 : -5);
  q!.answer = answer;
  q!.fair = fair;
  const heat = (d: number) => (st.heat = clamp(Math.round(st.heat + d), 0, 100));
  if (answer === "fakt") {
    const text = FACT_QUOTE[q!.topic];
    q!.print = fair ? `„${text.say(f)}“` : text.cut(f);
    q!.effect = shoutEffect(ctx, st, q!.topic, true);
    heat(fair ? -10 : -3);
    credit(state, 1, "Vor der Kamera eine Zahl genannt");
    remember(state, q!.by, 3);
  } else if (answer === "knapp") {
    q!.print = pick(r, fair ? SHORT_QUOTE.say.map((x) => `„${x}“`) : SHORT_QUOTE.cut);
    q!.effect = "";
    heat(-3);
    remember(state, q!.by, -1);
  } else {
    const text = COUNTER_QUOTE[q!.topic];
    // A sharp answer needs a name that carries it.
    const lands = cred >= 58;
    q!.print = fair && lands ? `„${text.say}“` : text.cut;
    q!.effect = lands ? "Die anderen Fragen werden leiser" : "Das war der Satz des Tages, leider";
    heat(lands ? -9 : 9);
    remember(state, q!.by, -9, "Vor laufender Kamera abgekanzelt");
  }
  if (sc.shouts.filter((x) => x.answer).length >= PRESS.scrumAnswers) closeScrum(ctx, st, 1);
}

/** You reach the car. What was left lying becomes speculation. */
function closeScrum(ctx: Ctx, st: Story, weight: 0.5 | 1): void {
  const sc = st.scrum;
  if (!sc || sc.status === "done") return;
  const state = ctx.state;
  sc.status = "done";
  const f = shoutFacts(state, st);
  const left = sc.shouts.filter((x) => !x.answer);
  // Two of the open questions make it into the papers, one if somebody else spoke for you.
  left.slice(0, weight === 1 ? 2 : 1).forEach((q) => {
    q.print = SPECULATION[q.topic](f);
    q.effect = shoutEffect(ctx, st, q.topic, false);
  });
  st.heat = clamp(st.heat + (weight === 1 ? 4 : 2), 0, 100);
  const said = sc.shouts.filter((x) => x.answer).length;
  note(st, state.month, said > 0 ? `Vor der Tür: ${said} von ${sc.shouts.length} Fragen beantwortet. Den Rest beantworten andere.` : "Vor der Tür: Du gehst durch, ohne ein Wort. Die Bilder senden sie trotzdem.");
}

// ---------------------------------------------------------------------------
// Großer Auftritt
// ---------------------------------------------------------------------------

const GALAS: Record<number, string> = { 11: "Premiere in der Oper", 3: "Frühjahrsgala der Oper" };

export interface Companion {
  id: string;
  name: string;
  role: string;
  hint: string;
}

/** With whom you could walk the carpet. */
export function companions(state: GameState): Companion[] {
  const out: Companion[] = [];
  const contact = state.contacts.filter((c) => c.met && isContact(c.id) && ringOpen(state, contactDef(c.id).ring)).sort((a, b) => b.warmth - a.warmth)[0];
  if (contact) {
    const p = personOf(state, contact);
    out.push({ id: `kontakt-${contact.id}`, name: p.name, role: `${p.role}, ${p.org}`, hint: "Der Kontakt vergisst den Abend nicht. Die Presse fragt, was ihr gerade zusammen macht." });
  }
  const top = topOwn(state);
  const ceo = top?.board.find((b) => b.seat === "ceo");
  if (top && ceo) out.push({ id: `firma-${top.id}`, name: ceo.name, role: `Geschäftsführung ${top.name}`, hint: `Ein Foto für die Belegschaft von ${top.name}. Und ein Hinweis an alle, wo dein Geld liegt.` });
  const deal = runningDeals(state)[0];
  const owner = deal?.board.find((b) => b.seat === "ceo");
  if (deal && owner) out.push({ id: `deal-${deal.id}`, name: owner.name, role: `Inhaber von ${deal.name}`, hint: "Er wird sich geehrt fühlen und länger warten. Aber ein Foto mit dem Verkäufer verrät den Deal." });
  const op = state.team[0];
  if (op) out.push({ id: `team-${op.id}`, name: op.name, role: "Partner aus deinem Team", hint: "Zeigt, dass du nicht allein arbeitest. Für die Fotografen die langweiligste Wahl." });
  out.push({ id: "allein", name: "Niemand", role: "Du gehst allein", hint: "Mehr Zeit für die Presse am Teppich. Weniger Schutz vor ihren Fragen." });
  return out;
}

export interface GalaTalk {
  id: string;
  name: string;
  role: string;
  hint: string;
}

export function galaTalks(state: GameState): GalaTalk[] {
  const g = pressRead(state).gala;
  const had = new Set(g?.talks.map((t) => t.id));
  const out: GalaTalk[] = [];
  const sorted = [...JOURNALISTS].sort((a, b) => attitude(state, a.id) - attitude(state, b.id));
  const worst = sorted[0]!;
  out.push({ id: `presse-${worst.id}`, name: worst.name, role: worst.house, hint: `Haltung: ${attitudeLabel(attitude(state, worst.id))}. Zehn Minuten ohne Notizblock ändern manchmal mehr als zehn Dementis.` });
  if (state.funds) out.push({ id: "fonds", name: "Zwei deiner Fondsinvestoren", role: "Fonds", hint: `Vertrauen gerade ${Math.round(state.funds.trust)} von 100. Sie wollen hören, was sie sonst nur lesen.` });
  if (state.startups.some((s) => s.status === "active" && s.lbo && s.lbo.bank > 0)) out.push({ id: "bank", name: "Vorstand deiner Hausbank", role: "Bank", hint: "Über Zinsen spricht man in der Oper nicht. Danach schon." });
  const cold = state.contacts.filter((c) => c.met && isContact(c.id) && ringOpen(state, contactDef(c.id).ring) && `kontakt-${c.id}` !== g?.with).sort((a, b) => a.warmth - b.warmth)[0];
  if (cold) {
    const p = personOf(state, cold);
    out.push({ id: `kontakt-${cold.id}`, name: p.name, role: `${p.role}, ${p.org}`, hint: "Ihr habt lange nicht gesprochen." });
  }
  return out.filter((t) => !had.has(t.id));
}

function walkCarpet(ctx: Ctx, g: Gala, choice: string): void {
  const state = ctx.state;
  const c = companions(state).find((x) => x.id === choice);
  if (!c) ctx.fail("Diese Begleitung hat heute keine Zeit.");
  ctx.spend("press", g.name, 1);
  g.with = choice;
  g.status = "inside";
  const [kind, ...rest] = choice.split("-");
  const id = rest.join("-");
  if (kind === "kontakt") {
    const con = contactOf(state, id);
    if (con) con.warmth = clamp(con.warmth + 10, 0, 100);
    g.photo = `${c!.name} an deiner Seite: Was haben die beiden vor?`;
    g.effect = `${c!.name}: Wärme +10.`;
  } else if (kind === "firma") {
    const s = state.startups.find((x) => x.id === id)!;
    patch(state, id, { morale: 5 });
    const d = shiftValue(state, { kind: "firma", id }, 0.02);
    g.photo = `${s.name} auf dem roten Teppich: Investor zeigt sein bestes Pferd`;
    g.effect = `${s.name}: Moral +5, Wert ${pctText(d)}.`;
  } else if (kind === "deal") {
    const s = state.startups.find((x) => x.id === id)!;
    s.offer!.expires += 1;
    const up = raisePrice(state, id, 0.04);
    g.photo = `Mit dem Inhaber von ${s.name} in der Oper: Läuft da ein Verkauf?`;
    g.effect = `${s.name}: Der Inhaber gibt dir einen Monat mehr. Der Preis steigt um ${pctText(up)}, denn jetzt wissen es alle.`;
    // The photo is the news: the story starts at once.
    const t = triggers(state, state.month).find((x) => x.key === `ueb|${id}`);
    if (t) startStory(state, { ...t, heat: t.heat + 10 }, false);
  } else if (kind === "team") {
    g.photo = `Investor bringt sein Team mit, nicht seinen Schmuck`;
    credit(state, 2, "Premiere: das Team nach vorn gestellt");
    g.effect = "Glaubwürdigkeit +2.";
  } else {
    for (const j of JOURNALISTS) remember(state, j.id, 3);
    remember(state, "tv", 4, "Blieb am Teppich stehen und redete");
    g.photo = "Er kommt allein, bleibt stehen und redet";
    g.effect = "Alle Häuser +3, Kanal Eins +7.";
  }
  state.news.unshift({ month: state.month, title: g.photo, text: `${g.name}. Foto: Blitz am Morgen.`, startupIds: [] });
  if (state.news.length > 24) state.news.length = 24;
}

function talk(ctx: Ctx, g: Gala, choice: string): void {
  const state = ctx.state;
  if (g.talks.length >= 2) ctx.fail("Der dritte Gong. Mehr Gespräche gehen heute nicht.");
  const t = galaTalks(state).find((x) => x.id === choice);
  if (!t) ctx.fail("Diese Person steht gerade woanders.");
  let text = "";
  if (choice.startsWith("presse-")) {
    const id = choice.slice(7);
    remember(state, id, 13, "Gespräch im Foyer, ohne Notizblock");
    text = `${t!.name} klappt das Telefon zu und hört zu. Haltung +13.`;
  } else if (choice === "fonds") {
    lpTrust(state, 5);
    text = "Du sagst, was schlecht läuft, bevor sie fragen. Vertrauen +5.";
  } else if (choice === "bank") {
    const s = state.startups.filter((x) => x.status === "active" && x.lbo && x.lbo.bank > 0).sort((a, b) => b.lbo!.bank - a.lbo!.bank)[0]!;
    if (s.lbo!.status === "ok" && resultsRead(state).cred >= 45) {
      s.lbo!.headroom = Math.min(1, (s.lbo!.headroom ?? 0) + 0.1);
      text = `Beim zweiten Glas: „Bei ${s.name} schauen wir nicht auf die Nachkommastelle.“ Covenant-Spielraum +0,1× EBITDA.`;
    } else text = "Er ist freundlich und legt sich auf nichts fest. Dein Wort reicht ihm gerade nicht.";
  } else {
    const con = contactOf(state, choice.slice(8));
    if (con) con.warmth = clamp(con.warmth + 14, 0, 100);
    text = `${t!.name} freut sich mehr, als du erwartet hast. Wärme +14.`;
  }
  g.talks.push({ id: choice, text });
  if (g.talks.length >= 2) g.status = "done";
}

// ---------------------------------------------------------------------------
// Pressechefin
// ---------------------------------------------------------------------------

const CHIEFS = ["Marit Jansen", "Helene Rothfuß", "Aylin Demir", "Cornelia Behr"];
export const chiefCandidate = (state: GameState) => pick(rand(state, "chief"), CHIEFS);
export const chiefSalary = (state: GameState) => state.press?.chief?.salary ?? 0;

export function chiefBlocker(state: GameState): string | null {
  if (state.press?.chief) return "Deine Pressestelle ist besetzt.";
  if (rang(state) < PRESS.chiefReputation) return `Ab Ruf ${PRESS.chiefReputation} bewirbt sich jemand, der die Häuser kennt.`;
  if (state.cash < PRESS.chiefFee) return `Die Vermittlung kostet ${eur(PRESS.chiefFee)}.`;
  return null;
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

export function scrumExpired(sc: Scrum, at: number | undefined, relaxed: boolean): boolean {
  if (relaxed || sc.shown === undefined || at === undefined) return false;
  return at - sc.shown > PRESS.scrumSeconds * 1000 + CALL_GRACE_MS;
}

export function playPress(ctx: Ctx, a: PressAction): void {
  const state = ctx.state;
  if (a.move === "hire") {
    const why = chiefBlocker(state);
    if (why) ctx.fail(why);
    ctx.spend("hire", "Gespräche für die Pressestelle", 1);
    state.cash -= PRESS.chiefFee;
    pressOf(state).chief = { name: chiefCandidate(state), salary: PRESS.chiefSalary, hired: state.month };
    return;
  }
  const p = pressOf(state);
  if (a.move === "fire") {
    if (!p.chief) ctx.fail("Du hast keine Pressechefin.");
    state.cash -= p.chief!.salary;
    delete p.chief;
    return;
  }
  if (a.move === "gala" || a.move === "wand" || a.move === "talk" || a.move === "galaLeave") {
    const g = p.gala;
    if (!g || g.month !== state.month || g.status === "done" || g.status === "missed") ctx.fail("Diesen Monat rollt niemand einen Teppich aus.");
    if (a.move === "gala") {
      if (g!.status !== "invited") ctx.fail("Du bist schon drinnen.");
      walkCarpet(ctx, g!, a.choice);
    } else if (a.move === "wand") {
      if (g!.status !== "inside" || g!.wand || g!.talks.length > 0) ctx.fail("An der Wand bist du schon vorbei.");
      g!.wand = { vor: a.choice, ...vorDerWand(ctx, a.choice) };
    } else if (a.move === "talk") {
      if (g!.status !== "inside") ctx.fail("Erst über den Teppich.");
      talk(ctx, g!, a.choice);
    } else g!.status = g!.status === "invited" ? "missed" : "done";
    return;
  }
  const st = p.stories.find((x) => x.id === a.storyId);
  if (!st) ctx.fail("Diese Geschichte ist vorbei.");
  if (a.move === "handle") {
    handle(ctx, st!, a.choice, a.to);
    return;
  }
  const sc = st!.scrum;
  if (!sc || sc.status === "done") ctx.fail("Vor der Tür steht niemand mehr.");
  const relaxed = Boolean(momentsRead(state).relaxed);
  if (a.move === "scrumOpen") {
    if (sc!.shown === undefined && a.at !== undefined && !relaxed) sc!.shown = a.at;
    return;
  }
  if (a.move === "scrumLeave" || scrumExpired(sc!, a.at, relaxed)) {
    closeScrum(ctx, st!, 1);
    return;
  }
  shout(ctx, st!, a.index, a.answer);
}

/** Open things for the menu badge and the desk. */
export function pressTasks(state: GameState): number {
  const p = pressRead(state);
  const day = state.results?.day;
  return (
    p.stories.filter((s) => handleChoices(state, s) !== null || s.scrum?.status === "open").length +
    (p.gala && p.gala.month === state.month && (p.gala.status === "invited" || p.gala.status === "inside") ? 1 : 0) +
    (day && day.month === state.month && day.status !== "done" ? 1 : 0)
  );
}

// ---------------------------------------------------------------------------
// Monatsabschluss (state.month ist schon der neue Monat)
// ---------------------------------------------------------------------------

function startStory(state: GameState, t: Trigger, wrong: boolean): Story {
  const p = pressOf(state);
  const st: Story = {
    id: nextId(p, "s"),
    key: t.key,
    kind: t.kind,
    ...(t.ref ? { ref: t.ref } : {}),
    title: t.title,
    claim: t.claim[wrong ? 1 : 0],
    truth: t.truth,
    wrong,
    positive: t.positive === true,
    started: state.month,
    phase: "geruecht",
    heat: Math.round(clamp(t.heat, 10, 90)),
    lead: t.lead,
    log: [],
  };
  p.stories.push(st);
  p.seen = [...p.seen, t.key].slice(-40);
  const j = journalistDef(t.lead)!;
  note(st, state.month, `Gerücht: ${st.claim}`);
  pressMail(state, { kind: "news", from: `${j.name}, ${j.house}`, subject: `Kurze Frage: ${t.title}`, body: `${st.claim} Ich schreibe daran, mit Ihnen oder ohne Sie. Rufen Sie mich zurück? ${j.name}` });
  return st;
}

function expose(ctx: Ctx, st: Story, notes: string[]): void {
  const state = ctx.state;
  st.lie = false;
  st.exposed = true;
  st.heat = clamp(st.heat + 28, 0, 100);
  credit(state, -12, `Presse: Dementi zu „${st.title}“ war falsch`);
  for (const j of JOURNALISTS) remember(state, j.id, j.id === st.lead ? -26 : -5, j.id === st.lead ? `Hast gelogen: ${st.title}` : undefined);
  note(st, state.month, "Das Dementi fällt um. Jemand hat das Protokoll weitergegeben.");
  notes.push(`Presse: Dein Dementi zu „${st.title}“ war falsch, und ${journalistDef(st.lead)!.name} kann es belegen. Glaubwürdigkeit −12.`);
}

function stepStory(ctx: Ctx, st: Story, month: number, notes: string[]): boolean {
  const state = ctx.state;
  const p = pressOf(state);
  const chief = p.chief;
  const r = rand(state, `step|${st.id}|${month}`);
  if ((st.phase === "geruecht" || st.phase === "anfrage") && st.handled !== st.phase) {
    if (chief) {
      st.heat = clamp(st.heat - 7, 0, 100);
      remember(state, st.lead, 1);
      note(st, month, `${chief.name} ruft zurück, sagt wenig und bleibt freundlich.`);
    } else st.heat = clamp(st.heat + (st.positive || st.heat < 40 ? -5 : 4), 0, 100); // like silence, at half strength
  }
  const target = state.startups.find((s) => s.id === st.ref?.id);
  // Some lies have an end date: a purchase is filed, a programme is felt.
  const certain = st.kind === "uebernahme" && target?.status === "active";
  if (st.lie && (certain || (st.kind === "kosten" && st.phase === "anfrage") || r() < 0.15 + st.heat / 260 + (st.lead === "investigativ" ? 0.15 : 0))) expose(ctx, st, notes);
  if (st.phase === "artikel") {
    if (st.scrum?.status === "open") closeScrum(ctx, st, chief ? 0.5 : 1);
    st.phase = "nachspiel";
    st.heat = Math.round(st.heat * 0.6);
    note(st, state.month, st.exposed ? "Im Nachspiel geht es nur noch um den Satz, der nicht stimmte." : st.positive ? "Zwei Einladungen in Talkshows. Du sagst eine ab." : "Es wird ruhiger. Im Archiv bleibt es.");
    return true;
  }
  if (st.phase === "nachspiel") {
    p.past.unshift({ month: state.month, title: st.headline ?? st.title, text: st.log[st.log.length - 1]?.text ?? "" });
    if (p.past.length > 12) p.past.length = 12;
    if (!st.exposed && st.confirmed) credit(state, 1, `Presse: Geschichte „${st.title}“ sauber beendet`);
    return false;
  }
  if (st.phase === "anfrage" && !st.exclusive && st.heat < 18) {
    notes.push(`Presse: „${st.title}“ erscheint nicht. Es war zu wenig daran.`);
    p.past.unshift({ month: state.month, title: st.title, text: "Nie erschienen." });
    return false;
  }
  if (st.phase === "geruecht" && !st.exclusive) {
    st.phase = "anfrage";
    if (st.kind === "uebernahme" && target?.status === "offered" && st.heat >= 20) {
      const up = raisePrice(state, target.id, 0.02);
      note(st, state.month, `Das Gerücht ist beim Inhaber angekommen: Preis ${pctText(up)}.`);
      notes.push(`Presse: Über ${target.name} wird geredet. Der Kaufpreis steigt um ${pctText(up)}.`);
    }
    const j = journalistDef(st.lead)!;
    note(st, state.month, `${j.house} schickt Fragen mit Frist. Danach wird gedruckt.`);
    return true;
  }
  // Published.
  st.phase = "artikel";
  const name = st.ref ? (target?.name ?? st.title) : st.title;
  st.headline = st.exposed ? `${st.title}: Das Dementi war falsch` : HEADLINE[st.kind](name, st);
  // A story that turned out wrong has little left to print.
  const k = impactOf(state, st) * (st.wrong ? 0.4 : 1) * (chief ? 0.85 : 1);
  const effect = publish(ctx, st, k);
  st.effect = effect;
  const house = houseOf(st.exclusive ?? st.lead);
  note(st, state.month, `${house}: „${st.headline}“. ${effect}`);
  notes.push(`Presse, ${house}: „${st.headline}“. ${effect}`);
  state.news.unshift({ month: state.month, title: st.headline, text: `${house}. ${effect}`, startupIds: st.ref && target ? [st.ref.id] : [] });
  if (state.news.length > 24) state.news.length = 24;
  if (st.heat >= PRESS.scrumHeat) st.scrum = makeScrum(state, st);
  return true;
}

export function pressMonth(ctx: Ctx, month: number, notes: string[]): void {
  const state = ctx.state;
  if (state.month < PRESS.fromMonth) return;
  const p0 = pressRead(state);
  const found = p0.stories.length < PRESS.maxStories + 1 ? triggers(state, month).filter((t) => !p0.seen.includes(t.key)) : [];
  const galaName = GALAS[calendarMonth(state.month)];
  if (!state.press && found.length === 0 && !(galaName && state.reputation >= PRESS.galaReputation)) return;
  const p = pressOf(state);
  p.stories = p.stories.filter((st) => stepStory(ctx, st, month, notes));
  // Old grudges and old friendships fade.
  for (const j of JOURNALISTS) {
    const e = p.people[j.id];
    if (e && month % 3 === 0) e.att = Math.round(e.att + (j.start - e.att) * 0.06);
  }
  // At most one new story a month, never more than two at once.
  if (p.stories.length < PRESS.maxStories) {
    for (const t of found.sort((a, b) => b.heat - a.heat)) {
      const r = rand(state, `start|${t.key}|${month}`);
      if (r() >= t.chance) continue;
      startStory(state, t, r() < 0.3);
      notes.push(`Presse: Es gibt ein Gerücht. „${t.title}“, ${journalistDef(t.lead)!.name} fragt nach.`);
      break;
    }
  }
  if (p.gala && p.gala.month < state.month && p.gala.status === "invited") {
    if (p.chief) for (const j of JOURNALISTS) remember(state, j.id, 1);
    notes.push(`${p.gala.name}: Dein Platz blieb leer.${p.chief ? ` ${p.chief.name} war da und hat Hände geschüttelt.` : ""}`);
    p.gala.status = "missed";
  }
  if (galaName && state.reputation >= PRESS.galaReputation) {
    p.gala = { id: nextId(p, "g"), name: galaName, month: state.month, status: "invited", talks: [] };
    pressMail(state, { kind: "news", from: "Intendanz der Oper", subject: `Einladung: ${galaName}`, body: "Zwei Karten, dritte Reihe, und davor sechzig Meter roter Teppich. Wen du mitbringst, steht morgen in der Zeitung. Der Abend kostet einen Tag. Du findest die Einladung unter Presse & Zahlentag." });
  }
}

// ---------------------------------------------------------------------------
// Titelseite
// ---------------------------------------------------------------------------

export interface FrontItem {
  month: number;
  title: string;
  text: string;
  house?: string;
}

/** The front page of the Wirtschaftsblatt, all of it from the game. */
export function frontPage(state: GameState): { lead: FrontItem; items: FrontItem[] } {
  const p = pressRead(state);
  const items: FrontItem[] = [];
  for (const st of p.stories.filter((x) => x.headline)) items.push({ month: state.month, title: st.headline!, text: st.effect ?? st.claim, house: houseOf(st.exclusive ?? st.lead) });
  for (const st of p.stories) for (const q of st.scrum?.shouts ?? []) if (q.print && q.answer && items.length < 4) items.push({ month: state.month, title: q.print, text: `${houseOf(q.by)} zum Thema ${SHOUT_LABEL[q.topic]}.`, house: houseOf(q.by) });
  for (const d of resultsRead(state).past.slice(0, 1)) if (state.month - d.month <= 2) items.push({ month: d.month, title: `${d.name}: ${d.kind === "jahr" ? "Jahresabschluss" : "Quartalszahlen"} bewegen den Wert um ${pctText(d.moved)}`, text: d.text });
  for (const n of state.news) if (!items.some((i) => i.title === n.title) && items.length < 7) items.push({ month: n.month, title: n.title, text: n.text });
  if (items.length === 0) items.push({ month: state.month, title: "Ein ruhiger Monat", text: "Keine deiner Firmen macht Schlagzeilen. Die Redaktion prüft, warum." });
  return { lead: items[0]!, items: items.slice(1, 7) };
}

