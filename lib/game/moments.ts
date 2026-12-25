import { masstab, ohneFruehphase, stufeFuer, zielGroesse } from "./angebot";
import { BUYOUT_REPUTATION, BUYOUT_WORTH } from "./config";
import { FIRST, generateDeal, LAST, type DealStage } from "./dealgen";
import { mnaRandom, targetDeal } from "./lbo";
import { LISTED } from "./market";
import { between, eur, pickOf, roundTo, type Ctx } from "./mna-core";
import { contactOf, personOf } from "./network";
import { monthDays } from "./office";
import { eventDef } from "./network-events";
import { rivalDef, rivalsIn, rivalsOf } from "./rivals";
import type { StartupDefinition } from "./startups";
import { withhold } from "./tax";
import { applyDelta } from "./sim";
import type { GameState, Startup } from "./types";
import { rang } from "./ruf";

/** Names like "ein Klinikverbund" start a sentence here. */
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Momente: was zwischen zwei Monatsabschlüssen passiert. Das Telefon klingelt,
// eine Firma gerät in eine Krise, Gründer pitchen, auf einer Gala ergibt sich
// ein Gespräch, an der Börse tut sich etwas. Alles ist aus dem Seed bestimmt;
// nur die Uhr eines Anrufs läuft im Browser. Der Server merkt sich, wann ein
// Anruf zuerst angezeigt wurde, damit Neuladen keine Zeit zurückgibt. Wer
// nichts tut, bekommt am Monatsende die Standardfolge.

export type MomentKind = "call" | "crisis" | "pitch" | "talk" | "market";
export type PitchQuality = "strong" | "mixed" | "weak";
export type Signal = "plus" | "flag" | "neutral";

export interface PitchEntry {
  def: StartupDefinition;
  quality: PitchQuality;
  /** Question ids asked so far (at most PITCH_QUESTIONS). */
  asked: string[];
}

export interface Moment {
  id: string;
  kind: MomentKind;
  /** Template within the kind (call id, crisis id, event id …). */
  tpl: string;
  month: number;
  status: "open" | "done";
  /** Server time (ms) the call was first shown: the countdown runs from here. */
  shown?: number;
  /** Crisis: steps answered so far, with the option ids. */
  picks: string[];
  startupId?: string;
  /** The caller or the person you talk to. */
  who?: string;
  pitches?: PitchEntry[];
  /** Market: money at stake until month end, its return, the jump and the listed company. */
  amount?: number;
  ret?: number;
  jump?: number;
  listed?: string;
  /** What came of it (shown on the page and in the month report). */
  result?: string;
  /** The answer came after the countdown: the default answer counted. */
  late?: boolean;
  /** Crisis handled by the operating partner. */
  delegated?: boolean;
}

export interface MomentState {
  list: Moment[];
  /** Accessibility setting: no countdown, calls wait until month end. */
  relaxed?: boolean;
  /** Results per month for the month report. */
  log: { month: number; text: string }[];
  /** Month of the last crisis per company: one a year at most, so a single holding is not worn down. */
  crises?: Record<string, number>;
}

export type MomentMove = "open" | "answer" | "ask" | "delegate" | "relax";

export interface MomentAction {
  type: "moment";
  move: MomentMove;
  momentId?: string;
  choice?: string;
  pitch?: number;
  on?: boolean;
  /** Server time in ms; set by the server action, never by the browser. */
  at?: number;
}

/** No moments in the first month: the player finds the office first. */
export const MOMENTS_FROM = 2;
/** At most this many moments per month (calls, crisis, pitch day, talks, market). */
export const MAX_MOMENTS = 3;
/** The countdown of a call or a market moment, and the grace for the network. */
export const CALL_SECONDS = 60;
export const CALL_GRACE_MS = 5_000;
/** Pitch day: every quarter, three founders, three questions each. */
export const PITCH_COUNT = 3;
export const PITCH_QUESTIONS = 3;
export const PITCH_DAYS = 1;
/** Chance of a crisis in a month with portfolio companies. */
export const CRISIS_CHANCE = 0.15;
export const CRISIS_COOLDOWN = 12;
export const MARKET_CHANCE = 0.2;

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export function momentsOf(state: GameState): MomentState {
  if (!state.moments) state.moments = { list: [], log: [] };
  return state.moments;
}

export function momentsRead(state: GameState): MomentState {
  return state.moments ?? { list: [], log: [] };
}

export function openMoments(state: GameState): Moment[] {
  return momentsRead(state).list.filter((m) => m.status === "open" && m.month === state.month);
}

function log(state: GameState, text: string): void {
  momentsOf(state).log.push({ month: state.month, text });
}

const personName = (r: () => number) => `${pickOf(r, FIRST)} ${pickOf(r, LAST)}`;

/** Companies a crisis can hit: own portfolio, no Konzern seat. */
function crisisTargets(state: GameState): Startup[] {
  return state.startups.filter((s) => s.status === "active" && s.joined > 0 && !s.corporate && s.stake > 0);
}

function operatingPartner(state: GameState): string | null {
  return state.team.find((m) => m.role === "operating")?.name ?? null;
}

// ---------------------------------------------------------------------------
// Anrufe und Börsen-Momente: Dialog mit 2–3 Antworten und Countdown
// ---------------------------------------------------------------------------

export interface CallOption {
  id: string;
  label: string;
  hint?: string;
  /** Counts when the time runs out or nobody answers. */
  default?: boolean;
  /** Why it cannot be chosen right now. */
  blocked?: string | null;
}

interface CallTpl {
  id: string;
  kind: "call" | "market";
  role: string;
  title: (m: Moment, state: GameState) => string;
  text: (m: Moment, state: GameState) => string;
  eligible: (state: GameState, worth: number) => boolean;
  options: (m: Moment, state: GameState, worth: number) => CallOption[];
  /** Applies the answer and returns what came of it. */
  resolve: (ctx: Ctx, m: Moment, choice: string) => string;
  /** Prepares numbers when the moment is planned. */
  setup?: (m: Moment, state: GameState, r: () => number, worth: number) => void;
}

const buyoutReady = (state: GameState, worth: number) => rang(state) >= BUYOUT_REPUTATION && worth >= BUYOUT_WORTH;

/** A call that went unanswered warms a little but is no meeting. */
function warmContact(state: GameState, id: string, warmth: number, meet = true): string | null {
  const c = contactOf(state, id);
  if (!c) return null;
  if (meet) c.met = true;
  c.warmth = Math.min(100, c.warmth + warmth);
  return personOf(state, c).name;
}

function startupDeal(ctx: Ctx, r: () => number, stage: DealStage): Startup {
  const def = generateDeal(r, stufeFuer(ctx, stage), ctx.id("d"), ctx.state.month, new Set(ctx.state.startups.map((s) => s.name)), undefined, masstab(ctx.worth()));
  return ctx.addDeal(def);
}

/** A family business offered exclusively: a few per cent below the referral price. */
function exclusiveTarget(ctx: Ctx, r: () => number, from: string, discount: number): Startup {
  const s = targetDeal(ctx, r, { ev: zielGroesse(ctx, r, 0.8), source: "referral", from });
  const o = s.offer!;
  const ebitda = o.multiple ? o.ev! / o.multiple : 0;
  o.ev = roundTo(o.ev! * (1 - discount), 10_000);
  if (ebitda > 0) o.multiple = Math.round((o.ev / ebitda) * 10) / 10;
  o.ticket = roundTo((o.ev * o.stake) / 100, 1000);
  return s;
}

/** Money a market moment puts at stake: a small part of the net worth, never more than the account. */
function stakeSize(state: GameState, worth: number, share: number, min: number, max: number): number {
  return Math.max(0, Math.min(roundTo(Math.min(max, Math.max(min, worth * share)), 1000), Math.floor(Math.max(0, state.cash) / 1000) * 1000));
}

const CALLS: CallTpl[] = [
  {
    id: "seller",
    kind: "call",
    role: "Inhaber",
    eligible: buyoutReady,
    title: (m) => `${m.who} will verkaufen`,
    text: (m) =>
      `„Guten Tag, ${m.who} hier. Ich führe seit dreißig Jahren einen Betrieb und will übergeben. Bevor ich zu einem Berater gehe und eine Auktion daraus wird, rede ich lieber mit jemandem direkt. Wenn Sie heute zusagen, bekommen Sie die Zahlen exklusiv, sechs Prozent unter dem, was ein Berater aufrufen würde.“`,
    options: () => [
      { id: "yes", label: "Zusagen: Schicken Sie mir die Zahlen", hint: "Exklusives Angebot, 6 % günstiger" },
      { id: "think", label: "Bedenkzeit erbitten", hint: "Er meldet sich vielleicht wieder", default: true },
      { id: "no", label: "Absagen" },
    ],
    resolve: (ctx, m, choice) => {
      const r = mnaRandom(ctx.state, `moment|${m.id}|deal`);
      if (choice === "yes") {
        const s = exclusiveTarget(ctx, r, m.who ?? "ein Inhaber", 0.06);
        ctx.lesson("deal_sourcing");
        return `${s.name} liegt exklusiv in deiner Post, 6 % unter Marktpreis.`;
      }
      // Only an answer given in time keeps the door open; silence never brings a deal.
      if (choice === "think" && !m.late && r() < 0.4) {
        const s = targetDeal(ctx, r, { ev: zielGroesse(ctx, r, 0.8), source: "market" });
        return `${m.who} ist doch zu einer Boutique gegangen. ${s.name} kommt jetzt als normales Angebot, andere bieten mit.`;
      }
      return `${m.who} hat einen anderen Käufer gefunden.`;
    },
  },
  {
    id: "founder",
    kind: "call",
    role: "Gründerin",
    eligible: () => true,
    title: (m) => `${m.who} schließt die Runde`,
    text: (m) =>
      `„Hi, hier ist ${m.who}. Wir schließen unsere Runde am Freitag, ein Platz ist noch frei. Für dich zehn Prozent unter dem Preis der anderen, weil wir dich im Beirat wollen. Ich brauche nur heute ein Ja, dass du dir das ansiehst.“`,
    options: () => [
      { id: "yes", label: "Ja, schick mir das Angebot", hint: "Startup-Angebot, Ticket 10 % günstiger" },
      { id: "docs", label: "Erst Unterlagen, dann reden", hint: "Vielleicht ist der Platz dann weg", default: true },
      { id: "no", label: "Kein Interesse" },
    ],
    resolve: (ctx, m, choice) => {
      const r = mnaRandom(ctx.state, `moment|${m.id}|deal`);
      const stage: DealStage = ctx.worth() >= 3_000_000 ? "seed" : r() < 0.6 ? "preseed" : "seed";
      if (choice === "yes") {
        const s = startupDeal(ctx, r, stage);
        s.offer!.ticket = roundTo(s.offer!.ticket * 0.9, 1000);
        ctx.lesson("deal_sourcing");
        return `${s.name} liegt in deiner Post, das Ticket 10 % unter dem Rundenpreis.`;
      }
      if (choice === "docs" && !m.late && r() < 0.5) {
        const s = startupDeal(ctx, r, stage);
        return `Die Unterlagen kamen, der Rabatt nicht: ${s.name} liegt zum normalen Preis in deiner Post.`;
      }
      return choice === "no" ? `Du hast ${m.who} abgesagt.` : `Der Platz in der Runde ist an einen anderen Angel gegangen.`;
    },
  },
  {
    id: "banker",
    kind: "call",
    role: "Bankerin",
    eligible: (state) => rang(state) >= 20,
    title: (m) => `${m.who} von der Bank`,
    text: (m) =>
      `„${m.who}, Firmenkunden. Ich habe einen Kunden, der über eine Übergabe nachdenkt, und ein paar Leute, die Sie kennen sollten. Hätten Sie morgen Zeit für ein Mittagessen? Sonst schicke ich Ihnen eine Mail.“`,
    options: (_m, state) => [
      { id: "lunch", label: "Mittagessen morgen", hint: "1 Tag, wärmt den Draht zur Bank", blocked: monthDays(state) - state.daysUsed < 1 ? "Kein Tag mehr frei" : null },
      { id: "mail", label: "Lieber per Mail", default: true },
    ],
    resolve: (ctx, m, choice) => {
      if (choice !== "lunch") {
        warmContact(ctx.state, "bank", 3, false);
        return `${m.who} schickt eine Mail mit zwei Namen. Freundlich, aber ohne Folgen.`;
      }
      ctx.spend("moment", `Mittagessen mit ${m.who}`, 1);
      const name = warmContact(ctx.state, "bank", 15);
      const r = mnaRandom(ctx.state, `moment|${m.id}|deal`);
      if (buyoutReady(ctx.state, ctx.worth()) && r() < 0.6) {
        const s = targetDeal(ctx, r, { ev: zielGroesse(ctx, r, 0.8), source: "referral", from: m.who ?? "deine Bank" });
        return `Beim Essen fällt ein Name: ${s.name} sucht eine Nachfolge. Das Angebot liegt in deiner Post.${name ? ` Der Draht zu ${name} ist wärmer.` : ""}`;
      }
      ctx.reputation(1);
      return `Gutes Gespräch, zwei neue Bekannte.${name ? ` Der Draht zu ${name} ist wärmer.` : ""}`;
    },
  },
  {
    id: "journalist",
    kind: "call",
    role: "Journalist",
    eligible: (state) => rang(state) >= 25,
    title: (m) => `${m.who} vom Wirtschaftsblatt`,
    text: (m, state) => {
      const s = crisisTargets(state)[0];
      return `„${m.who}, Wirtschaftsblatt. Wir bringen morgen ein Stück über ${s ? s.name : "neue Investoren im Mittelstand"} und hätten gern ein Zitat von Ihnen. Redaktionsschluss ist in einer Stunde.“`;
    },
    options: () => [
      { id: "interview", label: "Interview geben", hint: "Mehr Ruf, aber ein Zitat kann verdreht werden" },
      { id: "background", label: "Hintergrundgespräch, nicht zitierfähig", hint: "Kleiner, sicherer Gewinn" },
      { id: "none", label: "Kein Kommentar", default: true },
    ],
    resolve: (ctx, m, choice) => {
      const r = mnaRandom(ctx.state, `moment|${m.id}|press`);
      if (choice === "interview") {
        if (r() < 0.75) {
          ctx.reputation(2);
          return "Das Interview ist gut angekommen. Dein Name steht im Vorspann.";
        }
        ctx.reputation(-1);
        return "Ein Satz wurde aus dem Zusammenhang gerissen. Ärgerlich, aber in einer Woche vergessen.";
      }
      if (choice === "background") {
        ctx.reputation(1);
        return `${m.who} hat deine Einordnung übernommen. Ohne Namen, aber man weiß, woher sie kommt.`;
      }
      const rival = rivalsIn(ctx.state) ? rivalsOf(ctx.state)[0] : undefined;
      return rival ? `Der Artikel erscheint mit einem Zitat von ${rival.head} (${rival.name}).` : "Der Artikel erscheint ohne dich.";
    },
  },
  {
    id: "rival",
    kind: "call",
    role: "Rivale",
    eligible: (state) => rivalsIn(state),
    setup: (m, state, r) => {
      const rivals = rivalsOf(state);
      const def = rivals[Math.floor(r() * rivals.length) % rivals.length]!;
      m.listed = def.id;
      m.who = def.head;
    },
    title: (m) => `${m.who} schlägt etwas vor`,
    text: (m) =>
      `„${m.who} hier, ${rivalDef(m.listed ?? "")?.name ?? "wir kennen uns"}. Wir bieten uns ständig gegenseitig die Preise hoch, davon haben nur die Verkäufer etwas. Vorschlag: Bei den nächsten Nachfolgen bietet nur einer von uns, und wir teilen uns die Firmen auf. Unter uns, natürlich.“`,
    options: () => [
      { id: "deal", label: "Abgemacht" },
      { id: "refuse", label: "Nein, das wäre ein Kartell", hint: "Absprachen unter Bietern sind verboten" },
      { id: "hangup", label: "Auflegen", default: true },
    ],
    resolve: (ctx, m, choice) => {
      ctx.lesson("bietstrategie");
      if (choice === "deal") {
        ctx.reputation(-4);
        return `Ein Mitarbeiter von ${m.who} erzählt es weiter. Das Kartellamt stellt Fragen, und in der Branche redet man über dich.`;
      }
      if (choice === "refuse") {
        ctx.reputation(1);
        return `Du hast klar abgelehnt. ${m.who} lacht es weg, aber die Branche hört, dass du sauber spielst.`;
      }
      return `${m.who} versteht das als Nein.`;
    },
  },
  {
    id: "ipo",
    kind: "market",
    role: "Bankerin",
    eligible: (state, worth) =>
      worth >= 400_000 && state.cash >= 20_000 && (rang(state) >= 70 || ["bank", "levfin", "vcpartner", "boutique"].some((id) => (contactOf(state, id)?.met ?? false) && (contactOf(state, id)?.warmth ?? 0) >= 50)),
    setup: (m, state, r, worth) => {
      const def = pickOf(r, LISTED);
      m.listed = `${def.sector.split(" ")[0]}`;
      m.amount = roundTo(Math.min(1_500_000, Math.max(20_000, worth * 0.03)), 1000);
      // Most hot IPOs pop on the first day; some break issue price.
      m.ret = r() < 0.7 ? Math.round(between(r, 0.05, 0.35) * 1000) / 1000 : -Math.round(between(r, 0.03, 0.25) * 1000) / 1000;
    },
    title: () => "Heiße IPO-Zuteilung",
    text: (m) =>
      `„${m.who} hier. Ein Börsenneuling aus der Branche ${m.listed} ist achtfach überzeichnet, Zuteilung nur für gute Kunden. Ich kann Ihnen bis zu ${eur(m.amount ?? 0)} geben. Das Buch schließt gleich.“ Verkauft wird am Monatsende, nach dem ersten Handelstag.`,
    options: (m, state) => [
      { id: "full", label: `Volle Zuteilung: ${eur(m.amount ?? 0)}`, blocked: state.cash < (m.amount ?? 0) ? "Dafür reicht das Konto nicht" : null },
      { id: "half", label: `Halbe Zuteilung: ${eur((m.amount ?? 0) / 2)}`, blocked: state.cash < (m.amount ?? 0) / 2 ? "Dafür reicht das Konto nicht" : null },
      { id: "none", label: "Verzichten", default: true },
    ],
    resolve: (ctx, m, choice) => {
      ctx.lesson("ipo_zuteilung");
      if (choice === "none") {
        m.amount = 0;
        return "Du hast auf die Zuteilung verzichtet.";
      }
      const amount = roundTo((m.amount ?? 0) * (choice === "half" ? 0.5 : 1), 1000);
      if (ctx.state.cash < amount) ctx.fail("Dafür reicht das Konto nicht.");
      ctx.state.cash -= amount;
      m.amount = amount;
      return `Zugeteilt: ${eur(amount)}. Am Monatsende wird verkauft.`;
    },
  },
  {
    id: "earnings",
    kind: "market",
    role: "Börse",
    eligible: (state, worth) => worth >= 250_000 && (state.market.holdings.tech > 0 || state.cash >= 20_000),
    setup: (m, state, r, worth) => {
      const def = pickOf(r, LISTED);
      m.listed = def.name;
      m.jump = Math.round(between(r, 0.04, 0.12) * 1000) / 1000;
      m.amount = stakeSize(state, worth, 0.02, 5_000, 1_000_000);
      // After the jump the price drifts either way: the news is in the price already.
      m.ret = Math.round(between(r, -0.08, 0.08) * 1000) / 1000;
    },
    title: (m) => `Quartalszahlen: ${m.listed}`,
    text: (m) =>
      `${m.listed} meldet Zahlen weit über den Erwartungen. Der Kurs springt vorbörslich um ${Math.round((m.jump ?? 0) * 100)} %, der Tech-Index zieht mit. Die Börse öffnet gleich.`,
    options: (m, state) => [
      { id: "buy", label: `Auf den Zug aufspringen: ${eur(m.amount ?? 0)}`, hint: "Bis Monatsende gehalten", blocked: (m.amount ?? 0) <= 0 || state.cash < (m.amount ?? 0) ? "Dafür reicht das Konto nicht" : null },
      {
        id: "sell",
        label: "Gewinne mitnehmen: 20 % der Tech-Aktien",
        hint: "Zum Sprungkurs verkaufen",
        blocked: state.market.holdings.tech > 0 ? null : "Du hältst keine Tech-Aktien",
      },
      { id: "hold", label: "Nichts tun", default: true },
    ],
    resolve: (ctx, m, choice) => {
      ctx.lesson("ipo_zuteilung");
      const state = ctx.state;
      if (choice === "buy") {
        const amount = m.amount ?? 0;
        if (amount <= 0 || state.cash < amount) ctx.fail("Dafür reicht das Konto nicht.");
        state.cash -= amount;
        return `Gekauft für ${eur(amount)}. Abgerechnet wird am Monatsende.`;
      }
      m.amount = 0;
      if (choice === "sell") {
        const mk = state.market;
        if (!(mk.holdings.tech > 0)) ctx.fail("Du hältst keine Tech-Aktien.");
        const units = mk.holdings.tech * 0.2;
        const proceeds = units * mk.prices.tech * (1 + (m.jump ?? 0));
        const basis = mk.invested.tech * 0.2;
        mk.holdings.tech -= units;
        mk.invested.tech -= basis;
        const tax = withhold(state, "depot", proceeds - basis);
        state.cash += proceeds - tax;
        return `Ein Fünftel der Tech-Aktien zum Sprungkurs verkauft: ${eur(proceeds - tax)} nach Steuern.`;
      }
      return "Du hast den Tag ausgesessen.";
    },
  },
];

function callTpl(id: string): CallTpl | undefined {
  return CALLS.find((c) => c.id === id);
}

export function callOptions(state: GameState, m: Moment, worth: number): CallOption[] {
  return callTpl(m.tpl)?.options(m, state, worth) ?? [];
}

export function callText(state: GameState, m: Moment): { title: string; text: string; role: string } {
  const t = callTpl(m.tpl);
  return t ? { title: t.title(m, state), text: t.text(m, state), role: t.role } : { title: "Anruf", text: "", role: "" };
}

/** The countdown ran out: answered after CALL_SECONDS plus grace. */
export function callExpired(m: Moment, at: number | undefined, relaxed: boolean): boolean {
  if (relaxed || m.shown === undefined || at === undefined) return false;
  return at - m.shown > CALL_SECONDS * 1000 + CALL_GRACE_MS;
}

// ---------------------------------------------------------------------------
// Krisen: zwei Schritte, jede Antwort zählt 0 bis 2 Punkte
// ---------------------------------------------------------------------------

interface CrisisOption {
  id: string;
  label: string;
  score: number;
  reply: string;
}

interface CrisisTpl {
  id: string;
  title: string;
  intro: (s: Startup) => string;
  steps: { question: (s: Startup) => string; options: CrisisOption[] }[];
  /** Extra hit on one axis when handled badly. */
  axis: keyof Startup["metrics"]["axes"];
}

export const CRISES: CrisisTpl[] = [
  {
    id: "hack",
    title: "Hackerangriff",
    axis: "product",
    intro: (s) => `Montag, 6:40 Uhr. Bei ${s.name} sind alle Server verschlüsselt, auf den Bildschirmen steht eine Lösegeldforderung über 180.000 € in Bitcoin.`,
    steps: [
      {
        question: () => "Was passiert zuerst?",
        options: [
          { id: "contain", label: "Systeme vom Netz, Notfallteam und Polizei holen", score: 2, reply: "Erst eindämmen, dann reden. Die Polizei kennt die Gruppe und rät vom Zahlen ab." },
          { id: "check", label: "Erst intern prüfen lassen, was betroffen ist", score: 1, reply: "Die IT braucht zwei Tage. In der Zeit breitet sich der Angriff weiter aus." },
          { id: "pay", label: "Zahlen, damit es schnell weitergeht", score: 0, reply: "Gezahlt. Der Schlüssel entschlüsselt nur die Hälfte, und die Gruppe weiß jetzt, dass ihr zahlt." },
        ],
      },
      {
        question: () => "Kundendaten könnten abgeflossen sein. Wie informierst du?",
        options: [
          { id: "open", label: "Sofort offen: Kunden und Datenschutzbehörde binnen 72 Stunden", score: 2, reply: "So verlangt es die DSGVO. Die Kunden danken die Offenheit." },
          { id: "later", label: "Erst wenn sicher ist, was fehlt", score: 1, reply: "Die Frist ist knapp verpasst. Die Behörde mahnt, die Kunden fragen, warum so spät." },
          { id: "quiet", label: "Gar nicht, vielleicht merkt es keiner", score: 0, reply: "Ein Sicherheitsforscher findet die Daten im Netz. Jetzt steht es in der Zeitung." },
        ],
      },
    ],
  },
  {
    id: "customer",
    title: "Großkunde kündigt",
    axis: "market",
    intro: (s) => `${upper(s.names.customer)} kündigt bei ${s.name} zum Quartalsende. Das ist ein großer Teil des Umsatzes.`,
    steps: [
      {
        question: () => "Wie reagierst du?",
        options: [
          { id: "visit", label: "Mit der Geschäftsführung hinfahren und zuhören", score: 2, reply: "Es geht nicht um den Preis, sondern um einen verärgerten Projektleiter. Das lässt sich lösen." },
          { id: "discount", label: "Sofort einen Preisnachlass anbieten", score: 1, reply: "Der Kunde nimmt den Rabatt und bleibt vorerst. Die Marge leidet." },
          { id: "accept", label: "Akzeptieren und neue Kunden suchen", score: 0, reply: "Der Umsatz fehlt sofort, neue Kunden brauchen Monate." },
        ],
      },
      {
        question: () => "Was sagst du dem Team?",
        options: [
          { id: "honest", label: "Offen: was wir verlieren und wie wir es auffangen", score: 2, reply: "Die Leute ziehen mit. Zwei Verkäufer melden sich mit Ideen." },
          { id: "freeze", label: "Einen Einstellungsstopp ankündigen", score: 1, reply: "Vernünftig, aber die Stimmung kippt etwas." },
          { id: "silent", label: "Nichts, bis es entschieden ist", score: 0, reply: "Die Gerüchte sind schneller. Zwei gute Leute bewerben sich woanders." },
        ],
      },
    ],
  },
  {
    id: "recall",
    title: "Rückruf",
    axis: "product",
    intro: (s) => `Bei ${s.name} meldet die Qualitätssicherung: Ein Bauteil kann überhitzen. Passiert ist noch nichts.`,
    steps: [
      {
        question: () => "Was tust du?",
        options: [
          { id: "recall", label: "Freiwilliger Rückruf, sofort", score: 2, reply: "Teuer, aber sauber. Die Prüfstelle lobt das schnelle Handeln." },
          { id: "swap", label: "Stiller Austausch bei der nächsten Wartung", score: 1, reply: "Billiger, aber es dauert Monate, und ein Händler wundert sich laut." },
          { id: "wait", label: "Abwarten, bis die Prüfstelle sich meldet", score: 0, reply: "Ein Gerät brennt in einer Werkstatt. Jetzt kommt der Rückruf unter Zwang." },
        ],
      },
      {
        question: () => "Eine Zeitung fragt an. Wer spricht und was?",
        options: [
          { id: "facts", label: "Die Geschäftsführung: Fakten, Hotline, Entschuldigung", score: 2, reply: "Ein Gesicht, klare Fakten, ein Plan. Der Bericht bleibt sachlich." },
          { id: "lawyer", label: "Ein schriftliches Statement vom Anwalt", score: 1, reply: "Korrekt, aber kalt. Die Leser verstehen nicht, was sie tun sollen." },
          { id: "nocomment", label: "Kein Kommentar", score: 0, reply: "„Firma schweigt“ steht in der Überschrift." },
        ],
      },
    ],
  },
  {
    id: "shitstorm",
    title: "Shitstorm",
    axis: "market",
    intro: (s) => `Ein Video eines wütenden Kunden von ${s.name} geht viral: zwei Millionen Aufrufe über Nacht.`,
    steps: [
      {
        question: () => "Wann und wie reagiert die Firma?",
        options: [
          { id: "fast", label: "Binnen Stunden: zuhören, Fehler zugeben, lösen", score: 2, reply: "Der Kunde postet ein Update: Problem gelöst. Die Welle ebbt ab." },
          { id: "tomorrow", label: "Morgen, wenn sich alle beruhigt haben", score: 1, reply: "Bis dahin haben drei Portale berichtet." },
          { id: "delete", label: "Kritische Kommentare löschen", score: 0, reply: "Screenshots der gelöschten Kommentare gehen jetzt auch viral." },
        ],
      },
      {
        question: (s) => `Ein Influencer fordert den Rücktritt der Geschäftsführung von ${s.name}.`,
        options: [
          { id: "back", label: "Hinter die Geschäftsführung stellen, Lösung zeigen", score: 2, reply: "Haltung plus Lösung: Das Thema ist nach einer Woche durch." },
          { id: "silent", label: "Schweigen", score: 1, reply: "Es wird leiser, aber langsam." },
          { id: "fire", label: "Die Geschäftsführung freistellen", score: 0, reply: "Das Netz feiert einen Tag, die Firma hat danach keine Führung." },
        ],
      },
    ],
  },
  {
    id: "keyperson",
    title: "Schlüsselperson geht",
    axis: "management",
    intro: (s) => `Der Vertriebschef von ${s.name} wechselt zu ${s.names.competitor} und könnte Kunden mitnehmen.`,
    steps: [
      {
        question: () => "Wie gehst du vor?",
        options: [
          { id: "release", label: "Sofort freistellen und die wichtigsten Kunden selbst anrufen", score: 2, reply: "Die Kunden hören es von euch zuerst. Fast alle bleiben." },
          { id: "counter", label: "Ein Gegenangebot machen", score: 1, reply: "Er bleibt drei Monate und geht dann doch, mit mehr Wissen." },
          { id: "let", label: "Ziehen lassen", score: 0, reply: "Er nimmt zwei Großkunden mit." },
        ],
      },
      {
        question: () => "Wer übernimmt den Vertrieb?",
        options: [
          { id: "interim", label: "Interim-Manager aus dem Netzwerk, dann in Ruhe suchen", score: 2, reply: "In zwei Wochen sitzt jemand Erfahrenes auf dem Stuhl." },
          { id: "best", label: "Der beste Verkäufer rückt nach", score: 1, reply: "Gut im Verkaufen, neu im Führen. Es ruckelt." },
          { id: "founder", label: "Die Gründung übernimmt nebenbei", score: 0, reply: "Neben allem anderen bleibt der Vertrieb liegen." },
        ],
      },
    ],
  },
];

export function crisisTpl(id: string): CrisisTpl | undefined {
  return CRISES.find((c) => c.id === id);
}

export type CrisisTier = "excellent" | "good" | "ok" | "poor" | "bad";

export const CRISIS_TIER: Record<CrisisTier, { label: string; revenuePct: number; trust: number; morale: number; reputation: number; axis: number }> = {
  excellent: { label: "souverän gelöst", revenuePct: 0, trust: 4, morale: 2, reputation: 1, axis: 0 },
  good: { label: "gut gelöst", revenuePct: 0, trust: 2, morale: 0, reputation: 1, axis: 0 },
  ok: { label: "ordentlich gelöst", revenuePct: -0.01, trust: 0, morale: 0, reputation: 0, axis: 0 },
  poor: { label: "mit Schrammen überstanden", revenuePct: -0.025, trust: -1, morale: -1, reputation: 0, axis: 0 },
  bad: { label: "schlecht gelaufen", revenuePct: -0.06, trust: -5, morale: -4, reputation: -2, axis: -2 },
};

export function crisisTier(score: number): CrisisTier {
  return score >= 4 ? "excellent" : score === 3 ? "good" : score === 2 ? "ok" : score === 1 ? "poor" : "bad";
}

function settleCrisis(ctx: Ctx, m: Moment, tier: CrisisTier, how: string): string {
  const t = crisisTpl(m.tpl)!;
  const s = ctx.state.startups.find((x) => x.id === m.startupId);
  const e = CRISIS_TIER[tier];
  m.status = "done";
  if (!s || s.status !== "active") {
    m.result = `${t.title}: Die Firma gehört nicht mehr zu deinem Portfolio.`;
    return m.result;
  }
  ctx.replace(applyDelta(s, { revenuePct: e.revenuePct, trust: e.trust, morale: e.morale, ...(e.axis ? { axes: { [t.axis]: e.axis } } : {}) }));
  if (e.reputation) ctx.reputation(e.reputation);
  ctx.lesson("krisenkommunikation");
  const loss = Math.round(-e.revenuePct * 100);
  m.result = `${s.name}, ${t.title}: ${how} ${e.label}. Umsatz ${loss > 0 ? `−${loss} %` : "stabil"}${e.reputation > 0 ? ", dein Ruf steigt" : e.reputation < 0 ? ", dein Ruf leidet" : ""}.`;
  return m.result;
}

// ---------------------------------------------------------------------------
// Pitch Day: drei Gründer, je drei von acht Fragen, Warnsignale und Stärken
// ---------------------------------------------------------------------------

export interface PitchQuestion {
  id: string;
  label: string;
}

export const PITCH_QUESTION_LIST: PitchQuestion[] = [
  { id: "umsatz", label: "Wie schnell wächst ihr wirklich?" },
  { id: "kunden", label: "Wie viel Umsatz hängt am größten Kunden?" },
  { id: "geld", label: "Wie lange reicht euer Geld?" },
  { id: "team", label: "Wer im Team hat so etwas schon einmal aufgebaut?" },
  { id: "produkt", label: "Warum bleiben eure Kunden?" },
  { id: "wettbewerb", label: "Was könnt ihr, was die Konkurrenz nicht kann?" },
  { id: "anteile", label: "Wem gehört die Firma heute?" },
  { id: "fehler", label: "Was ist bisher am meisten schiefgegangen?" },
];

const pctText = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

function runwayOf(def: StartupDefinition): number {
  const m = def.metrics;
  const burn = Math.max(0, m.opex - m.revenue * m.grossMargin);
  return burn > 0 ? m.cash / burn : 99;
}

/** What a question reveals about a pitch: from the real numbers where there are some. */
export function pitchSignal(p: PitchEntry, q: string): Signal {
  const m = p.def.metrics;
  const founders = p.def.capTable.filter((h) => h.kind === "founder" || h.kind === "cofounder").reduce((a, h) => a + h.pct, 0);
  const three = (v: number, plus: number, flag: number, higherIsBetter = true): Signal =>
    higherIsBetter ? (v >= plus ? "plus" : v < flag ? "flag" : "neutral") : v <= plus ? "plus" : v > flag ? "flag" : "neutral";
  switch (q) {
    case "umsatz":
      return three(m.growth, 0.07, 0.035);
    case "kunden":
      return three(m.topCustomer, 0.2, 0.35, false);
    case "geld":
      return three(runwayOf(p.def), 12, 7);
    case "team":
      return three(m.axes.management, 62, 45);
    case "produkt":
      return three(m.axes.product, 66, 48);
    case "wettbewerb":
      return three(m.axes.edge, 55, 35);
    case "anteile":
      return three(founders, 62, 50);
    default:
      return p.quality === "strong" ? "plus" : p.quality === "weak" ? "flag" : "neutral";
  }
}

/** The founder's answer, in her own words. */
export function pitchAnswer(p: PitchEntry, q: string): string {
  const d = p.def;
  const m = d.metrics;
  const sig = pitchSignal(p, q);
  const founders = d.capTable.filter((h) => h.kind === "founder" || h.kind === "cofounder").reduce((a, h) => a + h.pct, 0);
  const pick = (plus: string, neutral: string, flag: string) => (sig === "plus" ? plus : sig === "flag" ? flag : neutral);
  switch (q) {
    case "umsatz":
      return pick(
        `„${pctText(m.growth)} im Monat, seit einem halben Jahr, ohne bezahlte Werbung.“`,
        `„Rund ${pctText(m.growth)} im Monat. Mal mehr, mal weniger.“`,
        `„Letzten Monat waren es ${pctText(m.growth)}, aber das Potenzial ist riesig, der Markt ist Milliarden schwer.“ Sie weicht auf die Marktgröße aus.`,
      );
    case "kunden":
      return pick(
        `„Kein Kunde macht mehr als ${Math.round(m.topCustomer * 100)} % aus. Wir sind breit aufgestellt.“`,
        `„Der größte Kunde ist ${d.names.customer} mit etwa ${Math.round(m.topCustomer * 100)} %.“`,
        `„${upper(d.names.customer)} ist unser Anker, etwa ${Math.round(m.topCustomer * 100)} %. Die sind sehr zufrieden.“ Ein einziger Kunde trägt die Firma.`,
      );
    case "geld": {
      const months = Math.round(Math.min(99, runwayOf(d)));
      return pick(
        `„${months >= 99 ? "Wir verdienen schon Geld" : `${months} Monate`}, auch ohne diese Runde.“`,
        `„Etwa ${months} Monate. Mit der Runde dann zwei Jahre.“`,
        `„Ehrlich gesagt noch ${months} Monate. Deshalb ja die Runde.“ Wenig Zeit, wenig Verhandlungsspielraum.`,
      );
    }
    case "team":
      return pick(
        "„Mein Mitgründer hat seine letzte Firma verkauft, unsere Vertriebschefin kommt von einem Marktführer.“",
        "„Wir sind ein junges Team, aber wir lernen schnell und haben gute Mentoren.“",
        "„Wir machen das zum ersten Mal, aber mit viel Leidenschaft. Die Rollen klären wir noch.“ Wer was verantwortet, bleibt offen.",
      );
    case "produkt":
      return pick(
        "„Weil sie es jeden Tag nutzen. Von hundert Kunden kündigen im Jahr drei.“",
        "„Die meisten bleiben, ein paar wechseln nach dem ersten Jahr.“",
        "„Die Kündigungen sind gerade etwas hoch, das liegt am alten Release.“ Kunden gehen, und es gibt eine Ausrede.",
      );
    case "wettbewerb":
      return pick(
        `„${d.names.competitor} ist größer, aber wir haben zwei Patente und die bessere Technik. Kunden wechseln zu uns, nicht umgekehrt.“`,
        `„${d.names.competitor} macht etwas Ähnliches. Wir sind schneller und günstiger.“`,
        "„Konkurrenz haben wir eigentlich keine.“ Wer keine Konkurrenz sieht, kennt seinen Markt nicht.",
      );
    case "anteile":
      return pick(
        `„Die Gründer halten zusammen ${Math.round(founders)} %, ein Fonds den Rest, sauberer Mitarbeiterpool.“`,
        `„Die Gründer haben gut die Hälfte, ${Math.round(founders)} %, dazu ein Fonds und Angels.“`,
        `„Wir Gründer halten noch ${Math.round(founders)} %. Ein früher Investor hat ziemlich viel bekommen.“ Wenig Anteil, wenig Antrieb für die nächsten Jahre.`,
      );
    default:
      return pick(
        "„Wir haben ein Jahr an einem Produkt gebaut, das keiner wollte. Seitdem sprechen wir jede Woche mit Kunden, bevor wir etwas bauen.“",
        "„Ein Großkunde ist abgesprungen. Daraus haben wir gelernt.“",
        "„Eigentlich nichts Größeres. Es läuft wirklich gut.“ Wer keinen Fehler nennt, hat nicht ehrlich hingesehen.",
      );
  }
}

export const QUALITY_LABEL: Record<PitchQuality, string> = { strong: "stark", mixed: "gemischt", weak: "schwach" };

/** Makes a generated deal fit its hidden quality: strong ones grow faster and stand broader, weak ones the other way. */
function shapePitch(def: StartupDefinition, quality: PitchQuality): void {
  const m = def.metrics;
  const d = quality === "strong" ? 10 : quality === "weak" ? -12 : 0;
  for (const k of Object.keys(m.axes) as (keyof typeof m.axes)[]) m.axes[k] = Math.max(10, Math.min(92, m.axes[k] + d));
  if (quality === "strong") {
    m.growth = Math.min(0.12, Math.round(m.growth * 1.35 * 1000) / 1000);
    m.topCustomer = Math.min(m.topCustomer, 0.18);
  } else if (quality === "weak") {
    m.growth = Math.round(m.growth * 0.55 * 1000) / 1000;
    m.topCustomer = Math.max(m.topCustomer, 0.42);
    m.cash = roundTo(m.cash * 0.6, 1000);
  }
}

function planPitchDay(ctx: Ctx, m: Moment, r: () => number): void {
  const state = ctx.state;
  const qualities: PitchQuality[] = ["strong", "mixed", "weak"];
  for (let i = qualities.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1)) % (i + 1);
    [qualities[i], qualities[j]] = [qualities[j]!, qualities[i]!];
  }
  const taken = new Set(state.startups.map((s) => s.name));
  const rich = ctx.worth() >= 2_000_000;
  m.pitches = qualities.map((quality, i) => {
    const stage: DealStage = ohneFruehphase(state, ctx.worth()) ? "growth" : rich ? (r() < 0.5 ? "seed" : "growth") : r() < 0.5 ? "preseed" : "seed";
    // Own ids, so the game's counter (and every roll keyed on it) stays as it was.
    const def = generateDeal(r, stage, `dp${state.month}-${i}`, state.month, taken, undefined, masstab(ctx.worth()));
    taken.add(def.name);
    shapePitch(def, quality);
    return { def, quality, asked: [] };
  });
}

function choosePitch(ctx: Ctx, m: Moment, choice: string): string {
  const pitches = m.pitches ?? [];
  m.status = "done";
  ctx.lesson("pitch_bewertung");
  const idx = choice.startsWith("p") ? Number(choice.slice(1)) : -1;
  const p = pitches[idx];
  if (!p) {
    m.result = "Pitch Day: Keiner der drei hat dich überzeugt, du lädst niemanden ein.";
    return m.result;
  }
  const def = p.def;
  const founder = def.board.find((b) => b.seat === "ceo");
  def.arrives = ctx.state.month;
  def.diligence = [
    { label: "Wachstum", text: `${pctText((1 + def.metrics.growth) ** 12 - 1)} im Jahr. ${def.metrics.growth >= 0.05 ? "Die Nachfrage ist echt." : "Solide, aber kein Selbstläufer."}`, tone: def.metrics.growth >= 0.05 ? "good" : "warn" },
    ...def.diligence.slice(1).filter((x) => x.label !== "Kunden"),
    ...(def.metrics.topCustomer > 0.35 ? [{ label: "Kunden", text: `${Math.round(def.metrics.topCustomer * 100)} % des Umsatzes kommen von einem einzigen Kunden.`, tone: "bad" as const }] : []),
  ];
  def.mail = {
    from: `${founder?.name ?? def.name}, ${def.name}`,
    subject: `Nach dem Pitch Day: ${def.tagline}`,
    body: `Danke für Ihre Fragen beim Pitch Day. Wie besprochen: ${def.metrics.revenue.toLocaleString("de-DE")} € Umsatz im Monat, ${pctText(def.metrics.growth)} Wachstum. Für ${def.stake} % und einen Sitz im Beirat sind Sie dabei.`,
  };
  const s = ctx.addDeal(def);
  m.result = `Pitch Day: Du lädst ${s.name} ein. Das Angebot liegt in deiner Post (Einschätzung im Nachhinein: ${QUALITY_LABEL[p.quality]}).`;
  return m.result;
}

// ---------------------------------------------------------------------------
// Gespräche auf Veranstaltungen
// ---------------------------------------------------------------------------

export interface TalkOption {
  id: string;
  label: string;
  hint: string;
}

export function talkOptions(state: GameState, m: Moment, worth: number): TalkOption[] {
  const def = eventDef(m.tpl);
  const out: TalkOption[] = [
    { id: "founder", label: "Die Gründerin mit dem Pitch auf der Serviette", hint: "Vielleicht ein früher Deal" },
    { id: "insider", label: `${def?.guests.includes("levfin") || def?.guests.includes("boutique") ? "Der Fondspartner an der Bar" : "Die Bankerin am Stehtisch"}`, hint: "Wärmt zwei Kontakte, ein Hauch Ruf" },
  ];
  if (buyoutReady(state, worth)) out.unshift({ id: "owner", label: "Der Inhaber, der früh gehen will", hint: "Vielleicht eine Nachfolge ohne Auktion" });
  return out;
}

function settleTalk(ctx: Ctx, m: Moment, choice: string): string {
  const state = ctx.state;
  const def = eventDef(m.tpl);
  const r = mnaRandom(state, `moment|${m.id}|talk`);
  m.status = "done";
  const at = def?.name ?? "der Veranstaltung";
  if (choice === "owner" && buyoutReady(state, ctx.worth())) {
    if (r() < 0.6) {
      const s = exclusiveTarget(ctx, r, `ein Gast bei ${at}`, 0.03);
      m.result = `${at}: Der Inhaber von ${s.name} spricht zuerst mit dir. Das Angebot liegt in deiner Post.`;
    } else m.result = `${at}: Der Inhaber will doch erst in zwei Jahren übergeben. Ihr bleibt in Kontakt.`;
  } else if (choice === "founder") {
    if (r() < 0.65) {
      const s = startupDeal(ctx, r, ctx.worth() >= 3_000_000 ? "seed" : "preseed");
      m.result = `${at}: Die Serviette war gut. ${s.name} schickt dir ein Angebot.`;
    } else m.result = `${at}: Nette Idee, aber noch zu früh für Geld.`;
  } else if (choice === "insider") {
    const names = (def?.guests ?? ["bank"]).slice(0, 2).map((id) => warmContact(state, id, 8)).filter(Boolean);
    ctx.reputation(1);
    m.result = `${at}: Gute Gespräche${names.length ? ` mit ${names.join(" und ")}` : ""}. Man kennt dich jetzt besser.`;
  } else m.result = `${at}: Du bist früh gegangen.`;
  return m.result;
}

/** After attending an event: one conversation to choose (if the month has room). */
export function eventTalk(ctx: Ctx, eventId: string): void {
  const state = ctx.state;
  const list = momentsOf(state).list;
  if (list.filter((m) => m.month === state.month).length >= MAX_MOMENTS) return;
  if (list.some((m) => m.kind === "talk" && m.month === state.month && m.tpl === eventId)) return;
  list.push({ id: `mo${state.month}-${eventId}`, kind: "talk", tpl: eventId, month: state.month, status: "open", picks: [] });
}

// ---------------------------------------------------------------------------
// Takt: welche Momente ein Monat bringt
// ---------------------------------------------------------------------------

/** How busy the phone is: more reputation and more money, more calls. */
export function intensity(reputation: number, worth: number): number {
  const rich = Math.max(0, Math.log10(Math.max(1, worth) / 150_000)) * 0.12;
  return Math.min(0.95, Math.max(0.4, 0.4 + reputation / 250 + rich));
}

/** Month start: draws the moments of the new month. Never more than MAX_MOMENTS. */
export function planMoments(ctx: Ctx): void {
  const state = ctx.state;
  const ms = momentsOf(state);
  ms.list = ms.list.filter((m) => m.month >= state.month - 2);
  ms.log = ms.log.filter((l) => l.month >= state.month - 2);
  if (state.month < MOMENTS_FROM) return;
  const r = mnaRandom(state, `moments|${state.month}`);
  const worth = ctx.worth();
  const plan: Omit<Moment, "id">[] = [];
  const base = { month: state.month, status: "open" as const, picks: [] as string[] };
  // Pitch day once a quarter.
  if (state.month % 3 === 0) plan.push({ ...base, kind: "pitch", tpl: "pitch" });
  // A crisis now and then in a portfolio company.
  const targets = crisisTargets(state).filter((s) => state.month - (ms.crises?.[s.id] ?? -CRISIS_COOLDOWN) >= CRISIS_COOLDOWN);
  if (targets.length > 0 && r() < CRISIS_CHANCE) {
    const s = targets[Math.floor(r() * targets.length) % targets.length]!;
    plan.push({ ...base, kind: "crisis", tpl: pickOf(r, CRISES).id, startupId: s.id });
  }
  // Calls: one or two, more often with reputation and money.
  const busy = intensity(state.reputation, worth);
  const calls = CALLS.filter((c) => c.kind === "call" && c.eligible(state, worth));
  const callCount = (r() < busy ? 1 : 0) + (r() < busy - 0.4 ? 1 : 0);
  const used = new Set<string>();
  for (let i = 0; i < callCount && calls.length > 0; i++) {
    const free = calls.filter((c) => !used.has(c.id));
    if (free.length === 0) break;
    const t = pickOf(r, free);
    used.add(t.id);
    plan.push({ ...base, kind: "call", tpl: t.id });
  }
  // The stock market: a quarterly earnings day or a hot IPO.
  const market = CALLS.filter((c) => c.kind === "market" && c.eligible(state, worth));
  if (market.length > 0 && r() < MARKET_CHANCE) plan.push({ ...base, kind: "market", tpl: pickOf(r, market).id });
  const room = Math.max(0, MAX_MOMENTS - ms.list.filter((m) => m.month === state.month).length);
  for (const [i, p] of plan.slice(0, room).entries()) {
    // Ids without the game's counter: planning moments must not shift other rolls.
    const m: Moment = { ...p, id: `mo${state.month}-${i}` };
    const t = callTpl(m.tpl);
    if (m.kind === "call" || m.kind === "market") {
      m.who = personName(r);
      t?.setup?.(m, state, r, worth);
    }
    if (m.kind === "pitch") planPitchDay(ctx, m, r);
    if (m.kind === "crisis" && m.startupId) ms.crises = { ...ms.crises, [m.startupId]: state.month };
    ms.list.push(m);
  }
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

function momentOf(ctx: Ctx, id: string | undefined): Moment {
  const m = momentsOf(ctx.state).list.find((x) => x.id === id);
  if (!m || m.month !== ctx.state.month) ctx.fail("Diesen Moment gibt es nicht mehr.");
  if (m!.status !== "open") ctx.fail("Das ist schon entschieden.");
  return m!;
}

function answerCall(ctx: Ctx, m: Moment, choice: string | undefined, at: number | undefined): void {
  const state = ctx.state;
  const t = callTpl(m.tpl)!;
  const worth = ctx.worth();
  const options = t.options(m, state, worth);
  const fallback = options.find((o) => o.default) ?? options[options.length - 1]!;
  let option = options.find((o) => o.id === choice);
  if (!option) ctx.fail("Diese Antwort gibt es nicht.");
  if (callExpired(m, at, Boolean(momentsRead(state).relaxed))) {
    m.late = true;
    option = fallback;
  }
  if (option!.blocked && option !== fallback) ctx.fail(option!.blocked);
  const text = t.resolve(ctx, m, option!.id);
  m.status = "done";
  m.picks = [option!.id];
  m.result = `${t.title(m, state)}: ${m.late ? "Zu spät, es galt die Standardantwort. " : ""}${text}`;
  log(state, m.result);
}

export function playMoment(ctx: Ctx, action: MomentAction): void {
  const state = ctx.state;
  if (action.move === "relax") {
    momentsOf(state).relaxed = Boolean(action.on);
    return;
  }
  const m = momentOf(ctx, action.momentId);
  switch (action.move) {
    case "open": {
      if (m.shown === undefined && action.at !== undefined) m.shown = action.at;
      return;
    }
    case "ask": {
      if (m.kind !== "pitch") ctx.fail("Fragen gibt es nur am Pitch Day.");
      const p = m.pitches?.[action.pitch ?? -1];
      if (!p) ctx.fail("Diesen Pitch gibt es nicht.");
      if (!PITCH_QUESTION_LIST.some((q) => q.id === action.choice)) ctx.fail("Diese Frage gibt es nicht.");
      if (p!.asked.includes(action.choice!)) ctx.fail("Diese Frage hast du schon gestellt.");
      if (p!.asked.length >= PITCH_QUESTIONS) ctx.fail(`Pro Pitch hast du ${PITCH_QUESTIONS} Fragen.`);
      if ((m.pitches ?? []).every((x) => x.asked.length === 0)) ctx.spend("moment", "Pitch Day", PITCH_DAYS);
      p!.asked.push(action.choice!);
      return;
    }
    case "delegate": {
      if (m.kind !== "crisis") ctx.fail("Delegieren geht nur bei einer Krise.");
      const op = operatingPartner(state);
      if (!op) ctx.fail("Dafür brauchst du einen Operating Partner im Team.");
      m.delegated = true;
      log(state, settleCrisis(ctx, m, "ok", `${op} hat übernommen:`));
      return;
    }
    case "answer": {
      if (m.kind === "call" || m.kind === "market") return answerCall(ctx, m, action.choice, action.at);
      if (m.kind === "pitch") {
        if (action.choice !== "none" && !/^p[0-2]$/.test(action.choice ?? "")) ctx.fail("Diese Wahl gibt es nicht.");
        log(state, choosePitch(ctx, m, action.choice!));
        return;
      }
      if (m.kind === "talk") {
        if (!talkOptions(state, m, ctx.worth()).some((o) => o.id === action.choice)) ctx.fail("Mit dieser Person kannst du nicht sprechen.");
        log(state, settleTalk(ctx, m, action.choice!));
        return;
      }
      // Crisis: one step at a time.
      const t = crisisTpl(m.tpl)!;
      const step = t.steps[m.picks.length];
      if (!step?.options.some((o) => o.id === action.choice)) ctx.fail("Diese Antwort gibt es nicht.");
      m.picks.push(action.choice!);
      if (m.picks.length >= t.steps.length) log(state, settleCrisis(ctx, m, crisisTier(crisisScore(m)), "Du hast es"));
      return;
    }
  }
}

export function crisisScore(m: Moment): number {
  const t = crisisTpl(m.tpl);
  if (!t) return 0;
  return m.picks.reduce((a, id, i) => a + (t.steps[i]?.options.find((o) => o.id === id)?.score ?? 0), 0);
}

// ---------------------------------------------------------------------------
// Monatsende: Standardfolgen und Abrechnung
// ---------------------------------------------------------------------------

/** Month end: open moments take their default course, market money comes back. Returns the lines for the report. */
export function momentsMonth(ctx: Ctx, month: number): string[] {
  const state = ctx.state;
  if (!state.moments) return [];
  for (const m of state.moments.list.filter((x) => x.month === month && x.status === "open")) {
    try {
      if (m.kind === "call" || m.kind === "market") {
        const t = callTpl(m.tpl)!;
        const fallback = t.options(m, state, ctx.worth()).find((o) => o.default)!;
        m.status = "done";
        m.late = true;
        m.result = `${t.title(m, state)}: Nicht reagiert. ${t.resolve(ctx, m, fallback.id)}`;
      } else if (m.kind === "crisis") {
        const op = operatingPartner(state);
        if (op) m.delegated = true;
        settleCrisis(ctx, m, op ? "ok" : "poor", op ? `${op} hat übernommen:` : "Die Geschäftsführung hat es allein");
      } else if (m.kind === "pitch") {
        m.status = "done";
        m.result = "Pitch Day ohne dich: Niemand wurde eingeladen.";
      } else {
        m.status = "done";
        m.result = `${eventDef(m.tpl)?.name ?? "Veranstaltung"}: Kein weiteres Gespräch.`;
      }
    } catch {
      m.status = "done";
      m.result = "Ohne Folgen verstrichen.";
    }
    log(state, m.result!);
  }
  // Money in IPO shares or the earnings trade comes back after the month.
  for (const m of state.moments.list.filter((x) => x.month === month && x.kind === "market" && (x.amount ?? 0) > 0 && x.ret !== undefined)) {
    const amount = m.amount!;
    const back = amount * (1 + m.ret!);
    const tax = withhold(state, "depot", back - amount);
    state.cash += back - tax;
    m.amount = 0;
    log(state, `${m.tpl === "ipo" ? "IPO-Zuteilung" : `Kauf nach den Zahlen von ${m.listed}`}: ${m.ret! >= 0 ? "+" : "−"}${Math.round(Math.abs(m.ret!) * 100)} %, zurück aufs Konto ${eur(back - tax)}.`);
  }
  return state.moments.log.filter((l) => l.month === month).map((l) => l.text);
}
