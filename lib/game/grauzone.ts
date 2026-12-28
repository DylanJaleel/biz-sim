import { markenSkandal } from "./marke";
import { templateOf } from "./content";
import { dropSeats } from "./corporates";
import { eur, roundTo, type Ctx } from "./mna-core";
import { mnaOf } from "./mna-core";
import { netRandom, personOf } from "./network";
import { applyDelta, valuation } from "./sim";
import { calIndex, rawTax, taxRead, taxYearOf } from "./tax";
import { fill } from "./templates";
import type { GameAction, GameState, IncomeLines, Mail } from "./types";

// Grauzone: ein optionaler dunkler Pfad. Jede Handlung bringt sofort einen
// Vorteil und hinterlässt eine Spur. Spuren verblassen langsam; solange sie da
// sind, kann jeden Monat etwas auffliegen. Dann folgen Durchsuchung, Anwalt,
// Vergleich oder Urteil: Bußgeld das Zwei- bis Fünffache des Vorteils, Ruf weg,
// Mandate weg, eine Sperre für Gremien. Kein Game Over, aber im Schnitt lohnt es
// sich nicht. Das Spiel zeigt Folgen und Aufdeckung, keine Methoden.
//
// Automatische Teile (Angebote, Post) zählen nicht am Zähler des Spiels und
// nutzen eigene Zufallsquellen: Wer die Grauzone nie anfasst, spielt genau das
// gleiche Spiel wie vorher.

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export type GrayKind = "bribe" | "politics" | "insider" | "tax" | "cosmetics" | "dossier" | "druck";
export type PoliticsTarget = "foerder" | "auftrag" | "bau" | "kartell";
export type LawyerId = "local" | "network" | "top";

export interface GrayTrace {
  id: string;
  kind: GrayKind;
  label: string;
  month: number;
  /** 0..100: how visible it still is. Fades every month; the offshore company's grows every year instead. */
  weight: number;
  /** The advantage gained in euros: the basis of a fine. */
  gain: number;
  /** Someone else knows (the payer, an official, a buyer, a journalist): a possible whistleblower. */
  witness?: boolean;
  /** One-off check at the next month end (market surveillance after a large trade), as a chance. */
  check?: number;
  /** The buyer's own review after closing runs until this month. */
  audit?: number;
}

export interface GrayOffer {
  id: string;
  kind: "bribe" | "insider" | "cosmetics";
  /** Valid until the end of this month. */
  month: number;
  from: string;
  title: string;
  text: string;
  /** What it brings (insider: the small trade). */
  gain: number;
  /** Board item, Konzern or sale offer it is about. */
  ref: string;
  /** Insider: money needed for the small trade (the large one is four times as much). */
  volume?: number;
  /** Bilanzkosmetik: price markup on the sale. */
  uplift?: number;
}

export interface GrayCase {
  id: string;
  /** Month of the search; the verdict comes at the end of `due`. */
  month: number;
  due: number;
  source: "ermittlung" | "presse" | "hinweis" | "bafin" | "kaeufer";
  traces: GrayTrace[];
  lawyer?: LawyerId;
}

export interface GrayVerdict {
  month: number;
  kinds: GrayKind[];
  gain: number;
  fine: number;
  factor: number;
  settled: boolean;
  ban: number;
  lawyer: LawyerId;
}

export interface GrayState {
  traces: GrayTrace[];
  offers: GrayOffer[];
  /** Board items whose approval you promised for money. */
  bound: string[];
  case?: GrayCase;
  verdicts: GrayVerdict[];
  /** No board or supervisory mandates and no M&A mandates until the end of this month. */
  banUntil?: number;
  /** Month the compliance department started (missing: none). */
  compliance?: number;
  /** Offshore company without substance: since when and what it has kept from the tax office so far. */
  offshore?: { since: number; saved: number };
  /** Politics per target (`target|ref`): once a year. */
  used: { key: string; month: number }[];
  /** A rival strikes back in this month. */
  backlash?: number;
  /** Grey moves made, and the month of the last one. */
  acts: number;
  last?: number;
  declined: number;
  /** Month a refusal last earned reputation (at most once a year). */
  praised?: number;
  /** Fines still to pay, in monthly instalments. */
  debt?: { open: number; monthly: number };
  /** Everything gained in the grey zone so far (euros). */
  gained?: number;
  /** Own counter for ids, so the game's counter stays untouched. */
  seq: number;
}

export type GrayAction =
  | { type: "gray"; move: "accept"; offerId: string; size?: "small" | "large" }
  | { type: "gray"; move: "decline"; offerId: string }
  | { type: "gray"; move: "politics"; target: PoliticsTarget; ref: string; legal?: boolean }
  | { type: "gray"; move: "offshore" }
  | { type: "gray"; move: "selfReport" }
  | { type: "gray"; move: "dossier"; targetId: string }
  | { type: "gray"; move: "lawyer"; lawyer: LawyerId }
  | { type: "gray"; move: "compliance"; on: boolean };

// ---------------------------------------------------------------------------
// Zahlen
// ---------------------------------------------------------------------------

export const GRAY = {
  /** Offers and grey moves from this month on. */
  fromMonth: 6,
  /** Chance of an offer per month (half with a compliance department). */
  offerChance: 0.3,
  /** A trace keeps this share of its weight every month. */
  fade: 0.96,
  /** Below this a trace is gone. */
  gone: 4,
  /** Detection per month: 1 - exp(-k × sum of weights × pressure). */
  k: 0.00045,
  /** Each trace someone else knows about: chance per month that this person talks. */
  whistle: 0.003,
  /** Investigators find each further open trace with this chance. */
  dig: 0.5,
  weight: { bribe: 35, politics: 40, insiderSmall: 25, insiderLarge: 50, tax: 20, taxYear: 15, cosmetics: 35, dossier: 25 },
  /** Market surveillance looks at a trade before the announcement. */
  check: { small: 0.06, large: 0.2 },
  /** The buyer reviews the books for three years, with this chance per month. */
  audit: { months: 36, chance: 0.02 },
  /** Fine as a multiple of the advantage. */
  factor: [2, 5] as const,
  /** Months of the ban by kind (the longest counts); taxes and the press cost no seat (§ 76 AktG lists neither). */
  ban: { bribe: 36, politics: 36, insider: 24, cosmetics: 24, tax: 0, dossier: 0, druck: 24 } satisfies Record<GrayKind, number>,
  /** Reputation lost: a base, plus one point per `per` euros of advantage up to `max` more. */
  reputation: { judgment: 8, settled: 4, per: 500_000, max: 8 },
  /** Fines are paid in this many monthly instalments (the court allows it), at least `minRate` a month. */
  instalments: 24,
  minRate: 5_000,
  /** Fund investors lose this much trust. */
  lpTrust: 25,
  compliance: { min: 6_000, share: 0.00015, factor: 0.5, ban: 12 },
  offshore: { setup: 30_000, fee: 15_000, share: 0.4 },
  /** Self-report: back taxes plus a surcharge and interest per year. */
  selfReport: { surcharge: 0.1, interest: 0.06 },
  insider: { cash: 0.05, min: 20_000, max: 2_000_000, gain: [0.15, 0.3] as const },
  cosmetics: { stake: 50, uplift: [0.08, 0.12] as const },
  dossier: { cut: 0.1, max: 0.12, gain: 0.06, backlash: 0.3, reputation: 4 },
  bribe: { share: 0.01, worth: 0.06, min: 20_000, max: 1_500_000 },
  /** Politics: illegal effect, bribe as a share of the gain; the legal way costs money and reputation and works sometimes, weaker. */
  politics: { legalChance: 0.35, legalStrength: 0.35, legalCost: 0.5, legalReputation: 1, again: 12 },
  /** Declining an offer: a little reputation (a clean name is noticed), at most once a year. */
  declineReputation: 1,
  /** Months without new M&A mandates after a verdict with a ban. */
  shunned: 12,
} as const;

export const LAWYERS: Record<LawyerId, { label: string; text: string; min: number; share: number; cut: number; settle: number }> = {
  local: {
    label: "Kanzlei vor Ort",
    text: "Solide Strafverteidigung, kein Spezialgebiet. Günstig, aber selten ein Vergleich.",
    min: 10_000,
    share: 0.15,
    cut: 0.2,
    settle: 0.25,
  },
  network: {
    label: "Anwalt aus dem Netzwerk",
    text: "Dein M&A-Anwalt holt einen Kollegen für Wirtschaftsstrafrecht dazu. Kennt dich und deine Firmen; je wärmer der Draht, desto eher ein Vergleich.",
    min: 20_000,
    share: 0.25,
    cut: 0.6,
    settle: 0.4,
  },
  top: {
    label: "Boutique für Wirtschaftsstrafrecht",
    text: "Die teuerste Verteidigung im Land. Senkt das Bußgeld am stärksten und verhandelt oft einen Vergleich.",
    min: 40_000,
    share: 0.4,
    cut: 0.8,
    settle: 0.55,
  },
};

export const KIND_LABEL: Record<GrayKind, string> = {
  bribe: "Bestechlichkeit im Gremium",
  politics: "Bestechung eines Amtsträgers",
  insider: "Insiderhandel",
  tax: "Steuerhinterziehung",
  cosmetics: "Bilanzkosmetik vor dem Verkauf",
  dossier: "Rufschädigung über die Presse",
  druck: "Nötigung",
};

const LESSON: Record<GrayKind, string> = {
  bribe: "korruption",
  politics: "korruption",
  insider: "insiderhandel",
  tax: "steuerhinterziehung",
  cosmetics: "bilanzdelikte",
  dossier: "korruption",
  druck: "korruption",
};

const JOURNALIST = "Lea Brandt, Investigativ-Ressort";
const BRIBERS = ["Ein Lieferant", "Ein Kaufinteressent", "Ein Berater eines Wettbewerbers", "Ein Großkunde"];

// ---------------------------------------------------------------------------
// Lesen
// ---------------------------------------------------------------------------

function empty(): GrayState {
  return { traces: [], offers: [], bound: [], verdicts: [], used: [], acts: 0, declined: 0, seq: 0 };
}

export function grayOf(state: GameState): GrayState {
  if (!state.gray) state.gray = empty();
  return state.gray;
}

/** Read-only view for pages, bots and tests: never writes into the state. */
export function grayRead(state: GameState): GrayState {
  return state.gray ?? empty();
}

const rand = (state: GameState, purpose: string) => netRandom(state.seed, `gray|${purpose}`);

function nextId(g: GrayState, prefix: string): string {
  g.seq += 1;
  return `gz${prefix}${g.seq}`;
}

/** Mail without the game's counter (see the note at the top). */
function grayMail(state: GameState, data: Omit<Mail, "id" | "month" | "read">): void {
  const g = grayOf(state);
  state.mails.unshift({ ...data, id: nextId(g, "m"), month: state.month, read: false });
  if (state.mails.length > 80) state.mails.length = 80;
}

/** A refusal is noticed once a year; more often it is just business as usual. */
export const declinePays = (state: GameState) => state.month >= (state.gray?.praised ?? -12) + 12;
export const grayOpen = (state: GameState) => state.month >= GRAY.fromMonth;
export const banned = (state: GameState) => (state.gray?.banUntil ?? 0) >= state.month;
/** M&A clients stay away for a year after a verdict that came with a ban. */
export const shunned = (state: GameState) => (state.gray?.verdicts ?? []).some((v) => v.ban > 0 && state.month < v.month + GRAY.shunned);
/** Offers waiting for an answer and a case without a lawyer: the badge in the menu. */
export function grayTasks(state: GameState): number {
  const g = grayRead(state);
  return g.offers.filter((o) => o.month >= state.month).length + (g.case && !g.case.lawyer ? 1 : 0);
}

export const traceSum = (g: GrayState) => g.traces.reduce((a, t) => a + t.weight, 0);

/** A vague traffic light, never the exact number. */
export function traceLight(state: GameState): { level: "none" | "low" | "mid" | "high"; label: string; text: string } {
  const sum = traceSum(grayRead(state));
  if (sum <= 0) return { level: "none", label: "Keine Spuren", text: "Es gibt nichts, was jemand finden könnte." };
  if (sum < 30) return { level: "low", label: "Leise", text: "Ein paar Spuren, die mit der Zeit verblassen. Ein Risiko bleibt." };
  if (sum < 80) return { level: "mid", label: "Auffällig", text: "Wer genau hinsieht, findet etwas. Jeden Monat kann es auffliegen." };
  return { level: "high", label: "Brandgefährlich", text: "Zu viele Spuren auf einmal. Ermittlungen sind nur eine Frage der Zeit." };
}

/** Investigative pressure: the journalist, the rivals, an earlier case. 1 = normal. */
export function pressureOf(state: GameState): { value: number; reasons: string[] } {
  const reasons: string[] = [];
  let value = 1;
  if (state.reputation >= 60 || state.lifestyle?.protz !== undefined) {
    value += 0.35;
    reasons.push(`${JOURNALIST.split(",")[0]} recherchiert über bekannte Investoren`);
  }
  if (state.rivals) {
    value += 0.15;
    reasons.push("Rivalen suchen nach Fehlern");
  }
  const last = grayRead(state).verdicts.at(-1);
  if (last && state.month - last.month <= 36) {
    value += 0.3;
    reasons.push("Die Behörden kennen dich schon");
  }
  return { value, reasons };
}

export function complianceCost(state: GameState, worth: number): number {
  return roundTo(Math.max(GRAY.compliance.min, worth * GRAY.compliance.share), 500);
}

// ---------------------------------------------------------------------------
// Ziele der Politik
// ---------------------------------------------------------------------------

export interface PoliticsOption {
  target: PoliticsTarget;
  ref: string;
  label: string;
  /** Advantage of the illegal way. */
  gain: number;
  /** Bribe for the official. */
  bribe: number;
  /** The legal way (donation, lobby meeting); missing where there is none. */
  legal?: number;
  /** Why it is not possible right now, or null. */
  blocked: string | null;
}

const TARGET_LABEL: Record<PoliticsTarget, string> = {
  foerder: "Fördermittel",
  auftrag: "Öffentliche Ausschreibung",
  bau: "Baugenehmigung",
  kartell: "Kartellfreigabe",
};

export function politicsOptions(state: GameState): PoliticsOption[] {
  const g = grayRead(state);
  const used = (key: string) => g.used.some((u) => u.key === key && state.month < u.month + GRAY.politics.again);
  const out: PoliticsOption[] = [];
  // `value` is what the favour is worth in total; `gain` only your share of it.
  const add = (target: PoliticsTarget, ref: string, label: string, value: number, bribeShare: number, legal: boolean, share = 1) => {
    const bribe = roundTo(value * bribeShare, 1000);
    const gain = value * share;
    // A favour for a company you barely own costs more than it brings you: not offered.
    if (gain < bribe) return;
    out.push({
      target,
      ref,
      label: `${TARGET_LABEL[target]}: ${label}`,
      gain: roundTo(gain, 1000),
      bribe,
      ...(legal ? { legal: roundTo(bribe * GRAY.politics.legalCost, 1000) } : {}),
      blocked: used(`${target}|${ref}`) ? "Dazu lief in den letzten zwölf Monaten schon etwas." : null,
    });
  };
  for (const s of state.startups.filter((x) => x.status === "active" && !x.corporate && x.metrics.revenue > 0)) {
    const share = s.stake / 100;
    add("foerder", s.id, s.name, Math.min(3_000_000, Math.max(100_000, s.metrics.revenue * 4)), 0.2, true, share);
    if (s.metrics.revenue >= 50_000) add("auftrag", s.id, s.name, s.metrics.revenue * 0.08 * 12 * Math.max(0.2, s.metrics.grossMargin), 0.25, true, share);
  }
  for (const p of state.wealth?.estate?.owned ?? []) {
    if (p.kind === "wohnung" || p.kind === "penthouse") continue;
    add("bau", p.id, p.name, p.price * 0.12, 0.15, true);
  }
  for (const a of state.mna?.addons ?? []) {
    if (a.status !== "review" || !a.pending) continue;
    add("kartell", a.id, a.name, a.pending.ev * 0.12, 0.15, false);
  }
  return out;
}

/** Add-ons whose review an official waved through (platform.ts asks). */
export const cleared = (state: GameState, addonId: string) => grayRead(state).used.some((u) => u.key === `kartell|${addonId}`);

// ---------------------------------------------------------------------------
// Spuren
// ---------------------------------------------------------------------------

export function leaveTrace(ctx: Ctx, kind: GrayKind, label: string, gain: number, weight: number, extra: Partial<GrayTrace> = {}): GrayTrace {
  const state = ctx.state;
  const g = grayOf(state);
  const t: GrayTrace = { id: nextId(g, "t"), kind, label, month: state.month, weight, gain: Math.round(gain), ...extra };
  g.traces.push(t);
  g.acts += 1;
  g.last = state.month;
  g.gained = (g.gained ?? 0) + t.gain;
  ctx.lesson(LESSON[kind]);
  return t;
}

// ---------------------------------------------------------------------------
// Handlungen
// ---------------------------------------------------------------------------

/** Moves the grey zone forbids while a ban runs, or a promise you gave; null if fine. */
export function grayBlocks(state: GameState, action: GameAction): string | null {
  const g = state.gray;
  if (!g) return null;
  if (action.type === "meeting" && g.bound.includes(action.itemId) && action.vote !== "go")
    return "Du hast dem Bieter deine Zustimmung zugesagt und das Honorar genommen. Hier stimmst du mit Ja.";
  if (action.type === "mandate" && action.move === "accept" && shunned(state)) return "So kurz nach dem Verfahren vergibt dir kein Mandant ein Mandat.";
  if (!banned(state)) return null;
  const until = `Die Sperre nach dem Verfahren läuft noch bis ${g.banUntil! - state.month + 1 === 1 ? "Ende dieses Monats" : `in ${g.banUntil! - state.month + 1} Monaten`}.`;
  if (action.type === "joinCorporate" && action.accept) return `Aufsichtsratsmandate sind dir untersagt. ${until}`;
  return null;
}

export function playGray(ctx: Ctx, action: GrayAction): void {
  const state = ctx.state;
  const g = grayOf(state);
  switch (action.move) {
    case "compliance": {
      if (action.on === (g.compliance !== undefined)) ctx.fail(action.on ? "Die Compliance-Abteilung arbeitet schon." : "Es gibt keine Compliance-Abteilung.");
      if (action.on) {
        ctx.spend("gray", "Compliance-Abteilung aufbauen", 1);
        g.compliance = state.month;
        ctx.lesson("compliance");
      } else delete g.compliance;
      return;
    }
    case "lawyer": {
      const c = g.case;
      if (!c) ctx.fail("Gegen dich läuft kein Verfahren.");
      if (c!.lawyer) ctx.fail("Du hast schon einen Anwalt beauftragt.");
      if (action.lawyer === "network" && !networkLawyer(state)) ctx.fail("Dafür brauchst du einen Draht zum M&A-Anwalt im Netzwerk.");
      const fee = lawyerFee(state, action.lawyer);
      if (state.cash < fee) ctx.fail(`Die Kanzlei will ${eur(fee)} Vorschuss.`);
      ctx.spend("gray", `Verteidigung: ${LAWYERS[action.lawyer].label}`, 1);
      state.cash -= fee;
      c!.lawyer = action.lawyer;
      return;
    }
    case "decline": {
      const o = offerOf(ctx, action.offerId);
      g.offers = g.offers.filter((x) => x.id !== o.id);
      g.declined += 1;
      if (declinePays(state)) {
        ctx.reputation(GRAY.declineReputation);
        g.praised = state.month;
      }
      return;
    }
    case "accept":
      return accept(ctx, offerOf(ctx, action.offerId), action.size ?? "small");
    case "politics":
      return politics(ctx, action.target, action.ref, action.legal === true);
    case "offshore": {
      if (!grayOpen(state)) ctx.fail(`Das gibt es ab Monat ${GRAY.fromMonth}.`);
      if (g.offshore) ctx.fail("Die Gesellschaft gibt es schon.");
      if (g.case) ctx.fail("Während eines Verfahrens nicht.");
      if (state.cash < GRAY.offshore.setup) ctx.fail(`Die Gründung kostet ${eur(GRAY.offshore.setup)}.`);
      ctx.spend("gray", "Offshore-Gesellschaft", 1);
      state.cash -= GRAY.offshore.setup;
      g.offshore = { since: state.month, saved: 0 };
      leaveTrace(ctx, "tax", "Offshore-Gesellschaft ohne Substanz", 0, GRAY.weight.tax);
      return;
    }
    case "selfReport": {
      if (!g.offshore) ctx.fail("Es gibt nichts anzuzeigen.");
      if (g.case) ctx.fail("Zu spät: Wenn die Ermittler schon da sind, befreit eine Selbstanzeige nicht mehr.");
      const cost = selfReportCost(state);
      ctx.spend("gray", "Selbstanzeige beim Finanzamt", 1);
      state.cash -= cost;
      g.traces = g.traces.filter((t) => t.kind !== "tax");
      delete g.offshore;
      ctx.lesson("steuerhinterziehung");
      ctx.mail({
        kind: "system",
        from: "Finanzamt für Steuerstrafsachen",
        subject: "Selbstanzeige: Nachzahlung festgesetzt",
        body: `Ihre Selbstanzeige ist vollständig und kam rechtzeitig. Festgesetzt: ${eur(cost)} (hinterzogene Steuern, Zuschlag und Zinsen). Ein Strafverfahren wird nicht eingeleitet.`,
      });
      return;
    }
    case "dossier":
      return dossier(ctx, action.targetId);
  }
}

function offerOf(ctx: Ctx, id: string): GrayOffer {
  const o = grayOf(ctx.state).offers.find((x) => x.id === id && x.month >= ctx.state.month);
  if (!o) ctx.fail("Dieses Angebot liegt nicht mehr vor.");
  return o!;
}

function accept(ctx: Ctx, o: GrayOffer, size: "small" | "large"): void {
  const state = ctx.state;
  const g = grayOf(state);
  if (o.kind === "bribe") {
    const item = state.items.find((i) => i.id === o.ref && i.status === "open");
    if (!item) ctx.fail("Über diesen Punkt ist schon entschieden.");
    state.cash += o.gain;
    g.bound.push(item!.id);
    leaveTrace(ctx, "bribe", o.title, o.gain, GRAY.weight.bribe, { witness: true });
  } else if (o.kind === "insider") {
    const volume = (o.volume ?? 0) * (size === "large" ? 4 : 1);
    if (state.cash < volume) ctx.fail(`Für den Kauf brauchst du ${eur(volume)} auf dem Konto.`);
    ctx.spend("gray", "Aktienkauf vor der Meldung", 0);
    const gain = o.gain * (size === "large" ? 4 : 1);
    state.cash += gain;
    leaveTrace(ctx, "insider", o.title, gain, size === "large" ? GRAY.weight.insiderLarge : GRAY.weight.insiderSmall, { check: GRAY.check[size] });
  } else {
    const exit = state.exits.find((e) => e.id === o.ref && e.status === "open");
    const s = exit && state.startups.find((x) => x.id === exit.startupId && x.status === "active");
    if (!exit || !s) ctx.fail("Der Verkauf läuft nicht mehr.");
    const before = exit!.price;
    exit!.price = roundTo(before * (1 + (o.uplift ?? 0.1)), 10_000);
    if (exit!.ev) exit!.ev += exit!.price - before;
    const gain = ((exit!.price - before) * s!.stake) / 100;
    leaveTrace(ctx, "cosmetics", o.title, gain, GRAY.weight.cosmetics, { witness: true, audit: state.month + GRAY.audit.months });
  }
  g.offers = g.offers.filter((x) => x.id !== o.id);
}

function politics(ctx: Ctx, target: PoliticsTarget, ref: string, legal: boolean): void {
  const state = ctx.state;
  const g = grayOf(state);
  if (!grayOpen(state)) ctx.fail(`Das gibt es ab Monat ${GRAY.fromMonth}.`);
  const opt = politicsOptions(state).find((o) => o.target === target && o.ref === ref);
  if (!opt) ctx.fail("Dieses Vorhaben gibt es nicht.");
  if (opt!.blocked) ctx.fail(opt!.blocked);
  if (legal && opt!.legal === undefined) ctx.fail("Einen legalen Weg gibt es hier nicht.");
  const cost = legal ? opt!.legal! : opt!.bribe;
  if (state.cash < cost) ctx.fail(`Dafür brauchst du ${eur(cost)}.`);
  ctx.spend("gray", legal ? `Lobby-Termin: ${opt!.label}` : `Treffen mit einem Amtsträger`, legal ? 2 : 1);
  state.cash -= cost;
  g.used.push({ key: `${target}|${ref}`, month: state.month });
  if (legal) {
    ctx.reputation(-GRAY.politics.legalReputation);
    const works = rand(state, `lobby|${target}|${ref}|${state.month}`)() < GRAY.politics.legalChance;
    if (works) effect(ctx, target, ref, GRAY.politics.legalStrength);
    ctx.mail({
      kind: "system",
      from: "Assistenz",
      subject: `Lobby-Termin: ${opt!.label}`,
      body: works
        ? `Spende und Gespräch waren offen und im Register vermerkt. Diesmal hat es geholfen: ${effectText(target, GRAY.politics.legalStrength)}`
        : "Spende und Gespräch waren offen und im Register vermerkt. Man hat zugehört, mehr nicht. Legal heißt: keine Garantie.",
    });
    return;
  }
  effect(ctx, target, ref, 1);
  leaveTrace(ctx, "politics", opt!.label, opt!.gain, GRAY.weight.politics, { witness: true });
}

function effect(ctx: Ctx, target: PoliticsTarget, ref: string, strength: number): void {
  const state = ctx.state;
  if (target === "foerder" || target === "auftrag") {
    const s = state.startups.find((x) => x.id === ref && x.status === "active");
    if (!s) return;
    const grant = Math.min(3_000_000, Math.max(100_000, s.metrics.revenue * 4));
    ctx.replace(applyDelta(s, target === "foerder" ? { cash: roundTo(grant * strength, 1000) } : { revenuePct: 0.08 * strength }));
  } else if (target === "bau") {
    const p = state.wealth?.estate?.owned.find((x) => x.id === ref);
    if (p) p.rent = Math.round(p.rent * (1 + 0.15 * strength));
  }
  // "kartell" is read by the competition authority (cleared).
}

function effectText(target: PoliticsTarget, strength: number): string {
  const pctText = (v: number) => `${Math.round(v * 100)} %`;
  switch (target) {
    case "foerder":
      return "Ein Teil der Fördermittel ist bewilligt.";
    case "auftrag":
      return `Ein öffentlicher Auftrag bringt ${pctText(0.08 * strength)} mehr Umsatz.`;
    case "bau":
      return `Die Aufstockung ist genehmigt: ${pctText(0.15 * strength)} mehr Miete.`;
    default:
      return "Die Freigabe ist sicher.";
  }
}

function dossier(ctx: Ctx, targetId: string): void {
  const state = ctx.state;
  const s = state.startups.find((x) => x.id === targetId && x.status === "offered");
  const d = s?.offer?.duel;
  if (!d || d.status !== "open") ctx.fail("Hier läuft kein Bietgefecht.");
  if (d!.log.some((l) => l.startsWith("Presse:"))) ctx.fail("Das Dossier ist schon bei der Presse.");
  ctx.spend("gray", "Dossier an die Presse", 1);
  const before = d!.rival;
  d!.rival = roundTo(d!.rival * (1 - GRAY.dossier.cut), 10_000);
  d!.max = roundTo(d!.max * (1 - GRAY.dossier.max), 10_000);
  d!.log.push("Presse: Ein Bericht über Altlasten des Rivalen macht den Inhaber vorsichtig.");
  const gain = Math.max(before - d!.rival, (s!.offer!.ev ?? 0) * GRAY.dossier.gain);
  leaveTrace(ctx, "dossier", `Dossier im Bietgefecht um ${s!.name}`, gain, GRAY.weight.dossier, { witness: true });
  const r = rand(state, `backlash|${targetId}`);
  if (r() < GRAY.dossier.backlash) grayOf(state).backlash = state.month + 1 + Math.floor(r() * 3);
}

export function lawyerFee(state: GameState, id: LawyerId): number {
  const c = grayRead(state).case;
  const gain = c ? c.traces.reduce((a, t) => a + t.gain, 0) : 0;
  const l = LAWYERS[id];
  return roundTo(Math.max(l.min, gain * l.share), 1000);
}

/** The M&A lawyer of the network, if you have met him. */
export function networkLawyer(state: GameState): { name: string; warmth: number } | null {
  const c = state.contacts.find((x) => x.id === "kanzlei" && x.met);
  return c ? { name: personOf(state, c).name, warmth: c.warmth } : null;
}

export function selfReportCost(state: GameState): number {
  const o = grayRead(state).offshore;
  if (!o) return 0;
  const years = Math.max(0, (state.month - o.since) / 12);
  return roundTo(o.saved * (1 + GRAY.selfReport.surcharge + GRAY.selfReport.interest * years), 1000);
}

// ---------------------------------------------------------------------------
// Monatslauf
// ---------------------------------------------------------------------------

/** After the month turned (state.month is the new month, `month` the one that ended). */
export function grayMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const state = ctx.state;
  if (!state.gray && !grayOpen(state)) return;
  const g = grayOf(state);
  let flow = 0;
  if (g.case && g.case.due <= month) verdict(ctx, g.case, notes);
  if (g.backlash !== undefined && g.backlash <= month) {
    delete g.backlash;
    ctx.reputation(-GRAY.dossier.reputation);
    notes.push("Ein Rivale schlägt zurück: Die Presse fragt, wer das Dossier gestreut hat. Dein Ruf leidet.");
  }
  if (g.debt) {
    const pay = Math.min(g.debt.open, g.debt.monthly);
    state.cash -= pay;
    flow -= pay;
    g.debt.open -= pay;
    if (g.debt.open <= 0) delete g.debt;
  }
  if (g.compliance !== undefined) {
    const cost = complianceCost(state, ctx.worth());
    state.cash -= cost;
    flow -= cost;
  }
  if (g.offshore && calIndex(month) === 11) {
    const year = taxYearOf(month);
    const y = taxRead(state).years.find((x) => x.year === year);
    const saved = roundTo(Math.max(0, y ? rawTax(y, "p") : 0) * GRAY.offshore.share, 100);
    state.cash += saved - GRAY.offshore.fee;
    flow += saved - GRAY.offshore.fee;
    g.offshore.saved += saved;
    g.gained = (g.gained ?? 0) + saved;
    const t = g.traces.find((x) => x.kind === "tax" && x.label.startsWith("Offshore"));
    if (t) {
      t.gain += saved;
      t.weight = Math.min(100, t.weight + GRAY.weight.taxYear);
    }
    if (saved > 0) notes.push(`Offshore-Gesellschaft: ${eur(saved)} Steuern dieses Jahres nicht erklärt. Die Spur wird größer.`);
  }
  if (flow !== 0) income.gray = Math.round((income.gray ?? 0) + flow);
  // Traces fade; the offshore company's only once it is closed.
  for (const t of g.traces) if (!(t.kind === "tax" && g.offshore)) t.weight *= GRAY.fade;
  g.traces = g.traces.filter((t) => t.weight >= GRAY.gone || (t.kind === "tax" && g.offshore));
  if (!g.case) detect(ctx, month);
  g.offers = g.offers.filter((o) => o.month >= state.month);
  g.bound = g.bound.filter((id) => state.items.some((i) => i.id === id && i.status === "open"));
  planOffers(ctx);
}

function detect(ctx: Ctx, month: number): void {
  const state = ctx.state;
  const g = grayOf(state);
  if (g.traces.length === 0) return;
  const r = rand(state, `detect|${month}`);
  // Specific checks first: market surveillance, the buyer's review, a whistleblower.
  for (const t of g.traces) {
    if (t.check !== undefined) {
      const hit = r() < t.check;
      delete t.check;
      if (hit) return open(ctx, t, "bafin");
    }
    if (t.audit !== undefined && t.audit >= month && r() < GRAY.audit.chance) return open(ctx, t, "kaeufer");
    if (t.witness && r() < GRAY.whistle) return open(ctx, t, "hinweis");
  }
  const sum = traceSum(g);
  const chance = 1 - Math.exp(-GRAY.k * sum * pressureOf(state).value);
  if (r() >= chance) return;
  let pick = r() * sum;
  for (const t of g.traces) {
    pick -= t.weight;
    if (pick <= 0) return open(ctx, t, state.reputation >= 60 && r() < 0.5 ? "presse" : "ermittlung");
  }
  open(ctx, g.traces[g.traces.length - 1]!, "ermittlung");
}

const SOURCE_TEXT: Record<GrayCase["source"], { from: string; subject: string; body: string }> = {
  ermittlung: {
    from: "Staatsanwaltschaft",
    subject: "Durchsuchung in deinem Büro",
    body: "Heute früh standen Ermittler mit einem Durchsuchungsbeschluss vor der Tür. Sie haben Akten und Rechner mitgenommen.",
  },
  presse: {
    from: JOURNALIST,
    subject: "Anfrage vor Veröffentlichung",
    body: "Wir veröffentlichen am Wochenende eine Recherche über dich und bitten um Stellungnahme. Die Staatsanwaltschaft hat die Unterlagen ebenfalls; am Morgen danach war sie bei dir.",
  },
  hinweis: {
    from: "Staatsanwaltschaft",
    subject: "Ermittlungsverfahren nach einem Hinweis",
    body: "Jemand aus deinem Umfeld hat ausgesagt. Wer etwas weiß, kann über das Hinweisgebersystem melden und ist geschützt. Die Ermittler waren heute bei dir.",
  },
  bafin: {
    from: "BaFin, Marktüberwachung",
    subject: "Auffällige Wertpapiergeschäfte",
    body: "Unsere Systeme melden jedes Geschäft, das kurz vor einer Pflichtmitteilung auffällig groß ist. Ihre Käufe sind darunter. Wir haben die Staatsanwaltschaft eingeschaltet; sie war heute bei Ihnen.",
  },
  kaeufer: {
    from: "Kanzlei des Käufers",
    subject: "Garantieverletzung: Klage und Strafanzeige",
    body: "Unsere Mandantin hat die Bücher nach dem Kauf geprüft. Die Zahlen waren geschönt. Wir verlangen Rückzahlung und Schadenersatz und haben Strafanzeige gestellt.",
  },
};

function open(ctx: Ctx, trigger: GrayTrace, source: GrayCase["source"]): void {
  const state = ctx.state;
  const g = grayOf(state);
  const r = rand(state, `dig|${trigger.id}`);
  const traces = g.traces.filter((t) => t === trigger || r() < GRAY.dig);
  g.traces = g.traces.filter((t) => !traces.includes(t));
  g.case = { id: nextId(g, "c"), month: state.month, due: state.month + 1, source, traces };
  const text = SOURCE_TEXT[source];
  grayMail(state, {
    kind: "gray",
    from: text.from,
    subject: text.subject,
    body: `${text.body} Es geht um: ${[...new Set(traces.map((t) => KIND_LABEL[t.kind]))].join(", ")}. Beauftrage in der Akte einen Anwalt; das Urteil oder ein Vergleich kommt Ende nächsten Monats.`,
  });
}

/** Settlement or judgment. The fine joins the instalments. */
function verdict(ctx: Ctx, c: GrayCase, notes: string[]): void {
  const state = ctx.state;
  const g = grayOf(state);
  const r = rand(state, `verdict|${c.id}`);
  const lawyer = c.lawyer ?? "local";
  // Without a choice you get a court-appointed local firm; its bill joins the fine.
  const unpaid = c.lawyer ? 0 : lawyerFee(state, "local");
  const l = LAWYERS[lawyer];
  const warm = lawyer === "network" ? (networkLawyer(state)?.warmth ?? 0) / 250 : 0;
  const settled = r() < l.settle + warm;
  const coop = g.compliance !== undefined;
  const [lo, hi] = GRAY.factor;
  const factor = Math.round(Math.min(hi, Math.max(lo, lo + r() * (hi - lo) - l.cut - (coop ? GRAY.compliance.factor : 0) - (settled ? 0.3 : 0))) * 10) / 10;
  const gain = c.traces.reduce((a, t) => a + t.gain, 0);
  const fine = roundTo(Math.max(10_000, gain * factor), 1000);
  const kinds = [...new Set(c.traces.map((t) => t.kind))];
  const longest = Math.max(0, ...kinds.map((k) => GRAY.ban[k]));
  const ban = longest === 0 ? 0 : Math.max(6, Math.round((longest - (coop ? GRAY.compliance.ban : 0)) * (settled ? 0.5 : 1)));
  const open = (g.debt?.open ?? 0) + fine + unpaid;
  g.debt = { open, monthly: roundTo(Math.max(GRAY.minRate, open / GRAY.instalments), 100) };
  const rep = (settled ? GRAY.reputation.settled : GRAY.reputation.judgment) + Math.min(GRAY.reputation.max, Math.round(gain / GRAY.reputation.per));
  state.reputation = Math.max(0, state.reputation - rep);
  if (kinds.includes("tax")) delete g.offshore;
  const lost: string[] = [];
  if (ban > 0) {
    g.banUntil = Math.max(g.banUntil ?? 0, state.month + ban - 1);
    const seats = dropSeats(state);
    if (seats.length > 0) lost.push(`Aufsichtsrat: ${seats.join(", ")}`);
    const m = mnaOf(state);
    for (const x of m.mandates.filter((y) => ["offered", "prep", "marketing", "bids", "signing"].includes(y.status))) {
      x.status = "failed";
      x.outcome = { ev: 0, fee: 0, reputation: 0, mood: "failed", text: "Der Mandant hat das Mandat wegen des Verfahrens entzogen." };
      m.record.mandatesFailed += 1;
      lost.push(`Mandat ${x.company}`);
    }
    if (state.funds) {
      state.funds.trust = Math.max(0, state.funds.trust - GRAY.lpTrust);
      lost.push("Vertrauen deiner Fonds-Investoren");
    }
  }
  g.verdicts.push({ month: state.month, kinds, gain: Math.round(gain), fine, factor, settled, ban, lawyer });
  delete g.case;
  ctx.lesson("compliance");
  const what = kinds.map((k) => KIND_LABEL[k]).join(", ");
  markenSkandal(ctx, settled ? "Vergleich mit der Staatsanwaltschaft" : `Urteil wegen ${what}`, settled ? 2 : 3);
  const text = settled
    ? `Vergleich im Verfahren wegen ${what}: Geldauflage ${eur(fine)} (${factor.toLocaleString("de-DE")}-fach des Vorteils von ${eur(gain)}).`
    : `Urteil wegen ${what}: ${eur(fine)} Geldstrafe und Abschöpfung (${factor.toLocaleString("de-DE")}-fach des Vorteils von ${eur(gain)}).`;
  const banText = `${ban > 0 ? ` ${ban} Monate keine Aufsichtsratsmandate, ein Jahr lang keine neuen M&A-Mandate.` : ""} Zahlbar in Raten von ${eur(g.debt.monthly)} im Monat.`;
  notes.push(text + banText);
  grayMail(state, {
    kind: "gray",
    from: l.label,
    subject: settled ? "Das Verfahren endet mit einem Vergleich" : "Das Urteil ist gesprochen",
    body: `${text}${banText}${lost.length > 0 ? ` Verloren: ${lost.join("; ")}.` : ""} Dein Ruf leidet: −${rep}.${coop ? " Die Compliance-Abteilung hat mit den Behörden zusammengearbeitet; das hat das Bußgeld gesenkt." : ""} Das Spiel geht weiter.`,
  });
}

/** Fines not yet paid: they count against your net worth. */
export const grayDebt = (state: GameState) => state.gray?.debt?.open ?? 0;

// ---------------------------------------------------------------------------
// Angebote
// ---------------------------------------------------------------------------

function planOffers(ctx: Ctx): void {
  const state = ctx.state;
  if (!grayOpen(state) || banned(state)) return;
  const g = grayOf(state);
  if (g.offers.length > 0) return;
  const r = rand(state, `offer|${state.month}`);
  const chance = GRAY.offerChance * (g.compliance !== undefined ? 0.5 : 1);
  if (r() >= chance) return;
  const kinds: GrayOffer["kind"][] = [];
  const items = state.items.filter((i) => i.status === "open" && !g.bound.includes(i.id) && state.startups.some((s) => s.id === i.startupId && s.status === "active"));
  if (items.length > 0) kinds.push("bribe");
  const seats = state.startups.filter((s) => s.status === "active" && s.corporate);
  if (seats.length > 0 && state.cash >= GRAY.insider.min) kinds.push("insider");
  // A compliance department stops the books being dressed up in your group.
  const sales = state.exits.filter((e) => {
    const s = state.startups.find((x) => x.id === e.startupId);
    return e.status === "open" && !e.ipo && s?.status === "active" && s.stake >= GRAY.cosmetics.stake;
  });
  if (sales.length > 0 && g.compliance === undefined) kinds.push("cosmetics");
  if (kinds.length === 0) return;
  const kind = kinds[Math.floor(r() * kinds.length) % kinds.length]!;
  const id = nextId(g, "o");
  if (kind === "bribe") {
    const item = items[Math.floor(r() * items.length) % items.length]!;
    const s = state.startups.find((x) => x.id === item.startupId)!;
    // Bribes are sized to the company, but nobody offers more than you visibly matter.
    const gain = roundTo(Math.min(GRAY.bribe.max, Math.max(GRAY.bribe.min, Math.min(valuation(s.metrics) * GRAY.bribe.share, ctx.worth() * GRAY.bribe.worth))), 5000);
    const who = BRIBERS[Math.floor(r() * BRIBERS.length) % BRIBERS.length]!;
    const title = fill(templateOf(item.templateId).title, s);
    g.offers.push({
      id,
      kind,
      month: state.month,
      from: who,
      title: `Beraterhonorar für ein Ja bei ${s.name}`,
      text: `${who} von ${s.name} bietet dir ein „Beraterhonorar“ von ${eur(gain)}, wenn du im ${s.corporate ? "Aufsichtsrat" : "Beirat"} bei „${title}“ mit Ja stimmst. Ohne Vertrag, ohne Leistung.`,
      gain,
      ref: item.id,
    });
  } else if (kind === "insider") {
    const s = seats[Math.floor(r() * seats.length) % seats.length]!;
    const volume = roundTo(Math.min(GRAY.insider.max, Math.max(GRAY.insider.min, state.cash * GRAY.insider.cash)), 1000);
    const up = GRAY.insider.gain[0] + r() * (GRAY.insider.gain[1] - GRAY.insider.gain[0]);
    const good = r() < 0.5;
    g.offers.push({
      id,
      kind,
      month: state.month,
      from: `Aufsichtsrat ${s.name}`,
      title: good ? `${s.name}: Übernahmeangebot vor der Meldung` : `${s.name}: schwache Zahlen vor der Meldung`,
      text: good
        ? `In der Sitzung lag es auf dem Tisch: ${s.name} bekommt nächste Woche ein Übernahmeangebot. Noch weiß es der Markt nicht. Wer jetzt Aktien kauft, verdient sofort.`
        : `Die Quartalszahlen von ${s.name} werden schlecht, die Gewinnwarnung kommt nächste Woche. Wer jetzt auf fallende Kurse setzt, verdient sofort.`,
      gain: Math.round(volume * up),
      ref: s.id,
      volume,
    });
  } else {
    const e = sales[Math.floor(r() * sales.length) % sales.length]!;
    const s = state.startups.find((x) => x.id === e.startupId)!;
    const uplift = GRAY.cosmetics.uplift[0] + r() * (GRAY.cosmetics.uplift[1] - GRAY.cosmetics.uplift[0]);
    g.offers.push({
      id,
      kind,
      month: state.month,
      from: `Finanzchef von ${s.name}`,
      title: `${s.name}: Zahlen schönen vor dem Verkauf`,
      text: `Der Finanzchef schlägt vor, die Zahlen für ${e.buyer} „freundlicher“ darzustellen. Der Preis stiege um etwa ${Math.round(uplift * 100)} %. Im Kaufvertrag garantierst du, dass sie stimmen.`,
      gain: Math.round((e.price * uplift * s.stake) / 100),
      ref: e.id,
      uplift,
    });
  }
  const o = g.offers[g.offers.length - 1]!;
  grayMail(state, { kind: "gray", from: o.from, subject: o.title, body: `${o.text} Vorteil etwa ${eur(o.gain)}. Das Angebot gilt bis Monatsende; du findest es in der Akte.` });
}
