import { vorstandGuete } from "./vorstand-arbeit";
import { credLift } from "./results";
import { mnaRandom } from "./lbo";
import { monthlyCashFlow, valuation } from "./sim";
import type { Ctx } from "./mna-core";
import type { ExitOffer, GameState, Metrics, Round, RoundPrep, Startup, VenturePath } from "./types";
import { hausDef, hausSteigtEin, mitHaeusern } from "./haeuser";
import { HYPER, bieterFuer, imHype, leadIdVon } from "./hyper";
import { initialTerms, prepBonus } from "./rounds";
import { verkaufeTeil } from "./teilverkauf";
import {
  BEREIT_CHANCE,
  FRUEH_MAL,
  PREP_MIN_GAP,
  SEED_POST,
  STUFE_AB,
  AMBITION,
  BRIDGE_FULFIL,
  BRIDGE_MONTHS,
  DOWN_ROUND_CUT,
  DOWN_ROUND_END,
  DOWN_ROUND_END_BELOW,
  ENTRY_MAX_STAGE,
  IPO_GOALS,
  LEAD_PARTNERS,
  MEGA,
  PAPER_CREDIT,
  PAPER_FADE,
  PATH_REOPEN,
  PREP_CHANCE_MAX,
  ROUND_INVESTORS,
  RULE_OF_40,
  SALE_PAPER_SHARE,
  STAGE_GOALS,
  ROUND_MAL,
  ROUND_RAUM,
  UNICORN_ROUND_FACTOR,
  UNICORN_STAGE,
  VENTURE_CHANCE,
  VENTURE_ENTRY,
  VENTURE_GAP,
  VENTURE_MOOD,
  VENTURE_STAGES,
  investorGroup,
  type GoalId,
} from "./venture-config";

// Wachstumspfad bis zum Unicorn: Junge Firmen, die schnell wachsen, können
// Runden bei Wachstumsinvestoren holen (Serie A bis D). Jede Runde hebt den
// Papierwert, verwässert aber alle. Bis zum Verkauf oder Börsengang zählt der
// Papierwert nur zum Teil ins Vermögen; erst der Erlös zählt voll.

const mio = (n: number) => 
  Math.abs(n) >= 999_500_000 ? `${(n / 1_000_000_000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Mrd. €` : `${(n / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: n >= 100_000_000 ? 0 : 1 })} Mio. €`;
const pctText = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

/** A young company with venture investors: not a family business, a platform, the corporation or a listed company. */
export function ventureEligible(s: Startup): boolean {
  return !s.notiert && jung(s);
}

/** Grown out of a startup, listed or not: growth levers and markets work the same. */
export function jung(s: Startup): boolean {
  return !s.corporate && !s.lbo && !s.platform && s.metrics.valuedOn !== "ebitda" && !s.flags.includes("mittelstand");
}

/** What the company is worth on the market: its share price, the last venture round, or its numbers if they say more. */
export function companyValue(s: Startup): number {
  if (s.notiert) return s.notiert.kurs;
  const fundamental = valuation(s.metrics);
  return s.venture ? Math.max(fundamental, s.venture.paper) : fundamental;
}

/** What a trade buyer bases an offer on: the numbers plus part of the paper premium. */
export function saleValue(s: Startup): number {
  const fundamental = valuation(s.metrics);
  return fundamental + Math.max(0, companyValue(s) - fundamental) * SALE_PAPER_SHARE;
}

export interface CreditedValue {
  /** Your share of the fundamental value (revenue × multiple). */
  fundamental: number;
  /** Your share of the paper value (last round). */
  paper: number;
  /** What counts towards net worth until the exit. */
  credited: number;
}

/**
 * The player's stake: until the exit most of the paper gain counts;
 * the realised sale counts in full.
 */
export function stakeValues(s: Startup): CreditedValue {
  const share = s.stake / 100;
  const fundamental = share * valuation(s.metrics);
  const paper = share * companyValue(s);
  if (s.notiert) return { fundamental, paper, credited: paper };
  const credited = fundamental + Math.max(0, paper - fundamental) * PAPER_CREDIT;
  return { fundamental, paper, credited };
}

export function creditedValue(s: Startup): number {
  return s.venture || s.notiert ? stakeValues(s).credited : (s.stake / 100) * valuation(s.metrics);
}

export interface VentureCheck {
  id: GoalId;
  label: string;
  /** What the company shows, as text. */
  value: string;
  target: string;
  /** 0..1 */
  score: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const euro = (v: number) => `${(Math.round(v / 1000) * 1000).toLocaleString("de-DE")} €`;

/** Share of good board decisions at this company (strong counts full, fair half); 0.5 without any. */
export function boardQuality(state: GameState, s: Startup): number {
  if (s.vorstand) return Math.min(1, vorstandGuete(state, s));
  const decided = state.items.filter((i) => i.startupId === s.id && i.decision && !i.decision.lapsed);
  if (decided.length === 0) return 0.5;
  const points = decided.reduce((sum, i) => sum + (i.decision!.judgment === "strong" ? 1 : i.decision!.judgment === "fair" ? 0.5 : 0), 0);
  return points / decided.length;
}

/** EBITDA margin of this month: gross profit minus running costs, per euro of revenue. */
export function ebitdaMargin(m: Metrics): number {
  return m.revenue > 0 ? (m.revenue * m.grossMargin - m.opex) / m.revenue : 0;
}

/** Rule of 40 in percent: growth per year (from this month's growth) plus EBITDA margin. */
export function ruleOf40(m: Metrics): number {
  return (Math.pow(1 + Math.max(-0.5, m.growth), 12) - 1 + ebitdaMargin(m)) * 100;
}

/** From Serie B on, and for big companies, investors accept the Rule of 40 instead of the monthly growth target. */
export function ruleOf40Counts(m: Metrics, stage: number): boolean {
  return stage >= RULE_OF_40.fromStage || m.revenue >= RULE_OF_40.minRevenue;
}

function goalCheck(state: GameState, s: Startup, id: GoalId, target: number, stage: number): VentureCheck {
  const m = s.metrics;
  switch (id) {
    case "revenue":
      return { id, label: "Umsatz", value: `${euro(m.revenue)} im Monat`, target: euro(target), score: clamp01(m.revenue / target) };
    case "value":
      return { id, label: "Bewertung nach Zahlen", value: mio(valuation(m)), target: mio(target), score: clamp01(valuation(m) / target) };
    case "growth": {
      const plain = clamp01(m.growth / target);
      if (!ruleOf40Counts(m, stage)) return { id, label: "Wachstum", value: `${pctText(m.growth * 100)} im Monat`, target: pctText(target * 100), score: plain };
      const r40 = ruleOf40(m);
      return {
        id,
        label: "Wachstum oder Rule of 40",
        value: `${pctText(m.growth * 100)} im Monat · Rule of 40: ${Math.round(r40)} %`,
        target: `${pctText(target * 100)} im Monat oder Rule of 40 ab ${RULE_OF_40.target} %`,
        score: Math.max(plain, clamp01(r40 / RULE_OF_40.target)),
      };
    }
    case "product":
      return { id, label: "Produkt & Kundenbindung", value: `${Math.round(m.axes.product)} von 100`, target: String(target), score: clamp01(m.axes.product / target) };
    case "customers":
      return {
        id,
        label: "Kundenbreite",
        value: `größter Kunde ${Math.round(m.topCustomer * 100)} %`,
        target: `höchstens ${Math.round(target * 100)} %`,
        score: m.topCustomer <= target ? 1 : clamp01(1 - (m.topCustomer - target) / 0.4),
      };
    case "margin":
      return {
        id,
        label: "Rohmarge (Unit Economics)",
        value: `${Math.round(m.grossMargin * 100)} %`,
        target: `${Math.round(target * 100)} %`,
        score: clamp01(m.grossMargin / target),
      };
    case "market":
      return { id, label: "Vertrieb & Markt", value: `${Math.round(m.axes.market)} von 100`, target: String(target), score: clamp01(m.axes.market / target) };
    case "management": {
      const team = (m.axes.management + m.morale) / 2;
      return { id, label: "Führung & Team", value: `${Math.round(team)} von 100`, target: String(target), score: clamp01(team / target) };
    }
    case "burn": {
      const flow = monthlyCashFlow(m) / Math.max(1, m.revenue);
      return {
        id,
        label: "Weg zur Profitabilität",
        value: `Cashflow ${Math.round(flow * 100)} % vom Umsatz`,
        target: `mindestens ${Math.round(target * 100)} %`,
        score: flow >= target ? 1 : clamp01(1 - (target - flow) / 0.4),
      };
    }
    case "finance":
      return { id, label: "Saubere Zahlen", value: `${Math.round(m.axes.finance)} von 100`, target: String(target), score: clamp01(m.axes.finance / target) };
    case "board": {
      const board = boardQuality(state, s);
      return { id, label: "Beirat", value: `${Math.round(board * 100)} % gute Entscheidungen`, target: `${Math.round(target * 100)} %`, score: clamp01(board / target) };
    }
  }
}

/** The milestones investors of a round look at (default: the next round; "ipo" for the listing). */
export function ventureChecks(state: GameState, s: Startup, stage: number | "ipo" = zielStufe(state, s)): VentureCheck[] {
  const index = stage === "ipo" ? IPO_GOALS : Math.min(UNICORN_STAGE, Math.max(0, stage));
  return STAGE_GOALS[index]!.goals.map(([id, target]) => goalCheck(state, s, id, target, index));
}

/** The milestones still missing, as one readable line (for refusals). */
export function missingText(checks: VentureCheck[]): string {
  const missing = checks.filter((c) => c.score < 0.999);
  if (missing.length === 0) return "Alle Ziele waren erfüllt, am Ende fehlte das Glück.";
  return `Es fehlten: ${missing.map((c) => `${c.label} (${c.value}, Ziel ${c.target})`).join("; ")}.`;
}

export function fulfilment(checks: VentureCheck[]): number {
  return checks.reduce((sum, c) => sum + c.score, 0) / checks.length;
}

/** Chance that the next round of the path comes together. */
export function ventureChance(state: GameState, s: Startup): number {
  if (imHype(s)) return hypePreis(s) ? 0.95 : 0.05;
  const f = fulfilment(ventureChecks(state, s));
  const mood = VENTURE_MOOD[state.market.regime];
  const rare = zielStufe(state, s) >= UNICORN_STAGE ? UNICORN_ROUND_FACTOR : 1;
  return Math.max(VENTURE_CHANCE.min, Math.min(VENTURE_CHANCE.max, (VENTURE_CHANCE.base + VENTURE_CHANCE.span * f) * mood * rare));
}

/** Most that investors outside a hype pay for the whole company. Up to the Serie A they also pay for the promise, later only for revenue. */
export const rundenDecke = (s: Startup) =>
  (s.venture?.stage ?? 0) < 1 && valuation(s.metrics) < VENTURE_STAGES[1]!.post ? Math.max(VENTURE_STAGES[1]!.post * 0.5, valuation(s.metrics) * FRUEH_MAL) : Math.max(s.metrics.revenue * 12 * ROUND_MAL, valuation(s.metrics) * 1.5);

/** What investors pay in a hype for the next round and the stage that price means; null while the revenue still has to grow into it. */
export function hypePreis(s: Startup): { preis: number; stufe: number } | null {
  const path = s.venture;
  const naechste = Math.min(UNICORN_STAGE, (path?.stage ?? -1) + 1);
  const jahr = s.metrics.revenue * 12;
  const alt = path?.paper ?? 0;
  const preis = Math.min(jahr * HYPER.mal, Math.max(VENTURE_STAGES[naechste]!.post * 1.1, alt * 1.6, jahr * HYPER.malMin));
  if (preis < alt * 1.25 || preis < VENTURE_STAGES[naechste]!.post * (naechste === UNICORN_STAGE ? 0.96 : 0.6)) return null;
  // Who grows this fast skips a letter: the price decides the stage.
  let stufe = naechste;
  while (stufe < UNICORN_STAGE && preis >= VENTURE_STAGES[stufe + 1]!.post * 0.96) stufe += 1;
  return { preis, stufe };
}

/** Chance of going all the way from today's stage to the unicorn, if the company keeps today's numbers. */
export function unicornOdds(state: GameState, s: Startup): number {
  const stage = stufeVon(state, s);
  if (s.venture?.unicorn) return 1;
  if (s.venture?.ended) return 0;
  const p = ventureChance(state, s);
  const steps = UNICORN_STAGE - Math.max(0, stage);
  return Math.pow(p, steps);
}

/** Growth investors come on their own: worth enough, growing fast (or, when big, the Rule of 40). */
export function ventureEntryReady(state: GameState, s: Startup): boolean {
  if (s.stake <= 0) return false;
  return (["value", "growth"] as const).every((id) => goalCheck(state, s, id, VENTURE_ENTRY[id], 0).score >= 0.999);
}

/**
 * Wo die Firma auf der Leiter steht: nach der letzten Runde oder nach ihrer Größe, je nachdem, was höher ist.
 * So stehen zwei gleich große Firmen nie auf ganz verschiedenen Stufen. −1 = Pre-Seed.
 */
export function stufeVon(state: GameState, s: Startup): number {
  const wert = valuation(s.metrics);
  if (s.venture) return Math.max(s.venture.stage, entryStage(wert));
  const seed = wert >= SEED_POST || state.rounds.some((r) => r.startupId === s.id && r.status === "closed" && r.label.startsWith("Seed"));
  return seed ? entryStage(wert) : -1;
}

/** Wohin die nächste Runde führt. */
export function zielStufe(state: GameState, s: Startup): number {
  return Math.min(UNICORN_STAGE, stufeVon(state, s) + 1);
}

export const stufenName = (stufe: number) => (stufe < 0 ? "Pre-Seed" : VENTURE_STAGES[stufe]!.label);

/** Für die Anzeige an der Firma: Stufe heute und ob die nächste Runde anstehen kann. */
export function rundenStand(state: GameState, s: Startup): { stufe: string; bereit: string | null } | null {
  if (!ventureEligible(s) || s.status !== "active") return null;
  const path = s.venture;
  if (path?.unicorn !== undefined) return { stufe: "Unicorn", bereit: null };
  const frei = s.stake > 0 && !path?.prep && path?.ended === undefined && !s.gang && !state.rounds.some((r) => r.startupId === s.id && r.status === "open");
  const letzte = Math.max(-99, ...state.rounds.filter((r) => r.startupId === s.id && r.status === "closed").map((r) => r.month));
  const bereit = frei && (path !== undefined || state.month - letzte >= PREP_MIN_GAP) && ventureChecks(state, s).every((c) => c.score >= 0.999);
  return { stufe: stufenName(stufeVon(state, s)), bereit: bereit ? stufenName(zielStufe(state, s)) : null };
}

/** The level a company enters the path at: Seed, or the stage its value already has (at most ENTRY_MAX_STAGE). */
export function entryStage(value: number): number {
  let stage = 0;
  for (let i = 1; i <= ENTRY_MAX_STAGE; i++) if (value >= VENTURE_STAGES[i]!.post) stage = i;
  return stage;
}

function gap(r: () => number): number {
  return VENTURE_GAP[0] + Math.floor(r() * (VENTURE_GAP[1] - VENTURE_GAP[0] + 1));
}

/**
 * Once a month: fast companies join the path, companies on the path try for
 * their next round, ended paths let the paper value fade.
 */
export function ventureMonth(ctx: Ctx, notes: string[]): void {
  const state = ctx.state;
  const month = state.month;
  for (const s of state.startups) {
    if (s.status !== "active" || !ventureEligible(s)) continue;
    const path = s.venture;
    if (!path) {
      if (!ventureEntryReady(state, s)) continue;
      const value = valuation(s.metrics);
      const stage = Math.max(0, stufeVon(state, s));
      const r = mnaRandom(state, `venture|enter|${s.id}`);
      ctx.replace({ ...s, venture: { stage, paper: value, since: month, next: month + gap(r), log: [{ stage, month, lead: "", amount: 0, post: value }] } });
      ctx.lesson("venture_path");
      const level = VENTURE_STAGES[stage]!.label;
      const next = VENTURE_STAGES[stage + 1]!.label;
      const why =
        s.metrics.growth >= VENTURE_ENTRY.growth
          ? `${pctText(s.metrics.growth * 100)} Wachstum im Monat`
          : `einer Rule of 40 von ${Math.round(ruleOf40(s.metrics))} % (Wachstum im Jahr plus EBITDA-Marge)`;
      ctx.mail({
        kind: "round",
        from: s.name,
        subject: `${s.name} ist auf dem Radar der Wachstumsinvestoren`,
        body: `Mit ${mio(value)} Bewertung und ${why} hat ${s.name} ${level}-Niveau erreicht. Ab jetzt schauen Wachstumsinvestoren hin: Wachstum, Marge, Markt, Team und gute Beiratsentscheidungen entscheiden, ob eine ${next} kommt. Den Weg, die Ziele und die Wachstumshebel zeigt die Firmenseite unter „Wachstum“.`,
        startupId: s.id,
      });
      if (s.metrics.growth < VENTURE_ENTRY.growth) ctx.lesson("rule_of_40");
      continue;
    }
    if (path.prep?.target === "ipo") {
      if (month >= path.prep.due) ipoTry(ctx, s, path, path.prep, notes);
      continue;
    }
    if (path.ended !== undefined && path.stage < UNICORN_STAGE && month - path.ended >= PATH_REOPEN.months && fulfilment(ventureChecks(state, s)) >= PATH_REOPEN.fulfil) {
      // Better numbers open the door again: the investors look at the company anew.
      const reopened: VenturePath = { ...path, next: month + 2 };
      delete reopened.ended;
      ctx.replace({ ...s, venture: reopened });
      const label = stufenName(zielStufe(state, s));
      ctx.mail({
        kind: "round",
        from: s.name,
        subject: `${s.name}: Die Investoren schauen wieder hin`,
        body: `Die Zahlen haben sich erholt: Fast alle Ziele für die ${label} sind erfüllt. Der Weg nach oben ist wieder offen. Du kannst die Runde selbst vorbereiten, sonst klopfen die Investoren in ein paar Monaten von allein an.`,
        startupId: s.id,
      });
      continue;
    }
    if (path.unicorn !== undefined && path.ended === undefined && s.stake > 0) {
      megaRunde(ctx, s, path);
      continue;
    }
    if (path.ended !== undefined || path.unicorn !== undefined) {
      // Without a new round the paper value drifts back to what the numbers say.
      const fundamental = valuation(s.metrics);
      if (path.ended !== undefined && path.paper > fundamental) ctx.replace({ ...s, venture: { ...path, paper: Math.max(fundamental, path.paper * PAPER_FADE) } });
      continue;
    }
    const prep = path.prep;
    if (month < (prep ? prep.due : path.next) || path.stage >= UNICORN_STAGE) continue;
    if (state.rounds.some((r) => r.startupId === s.id && r.status === "open")) continue;
    const r = mnaRandom(state, `venture|${s.id}|${path.stage}|${month}`);
    if (imHype(s)) {
      // Im Hype zählt nur, ob der Umsatz den nächsten Preis noch halbwegs trägt.
      if (hypePreis(s)) openVentureRound(ctx, s, path, r, prep, 1);
      else ctx.replace({ ...s, venture: { ...path, next: month + 1 } });
      continue;
    }
    // Der Umsatz muss den nächsten Preis tragen, sonst wartet die Firma lieber.
    const ziel = zielStufe(state, s);
    if (rundenDecke(s) < Math.max(path.paper * 1.15, VENTURE_STAGES[ziel]!.post * (ziel === UNICORN_STAGE ? 0.96 : STUFE_AB))) {
      ctx.replace({ ...s, venture: { ...withoutPrep(path), next: month + 3 } });
      if (prep) ctx.mail({ kind: "round", from: s.name, subject: `${s.name}: Noch zu früh für die nächste Runde`, body: `Die letzte Bewertung von ${mio(path.paper)} ist dem Umsatz weit voraus. Mehr zahlt gerade niemand, und zum selben Preis lohnt sich eine Runde nicht. Erst muss der Umsatz nachwachsen, in drei Monaten versuchen wir es wieder.`, startupId: s.id });
      continue;
    }
    const checks = ventureChecks(state, s);
    const f = fulfilment(checks);
    const chance = preparedChance(state, s, prep);
    if (r() < chance) openVentureRound(ctx, s, path, r, prep, f);
    else if (monthlyCashFlow(s.metrics) >= 0 && f >= DOWN_ROUND_END_BELOW) noRound(ctx, s, path, r, checks, notes);
    else if (f >= BRIDGE_FULFIL && !path.log.some((l) => l.bridge && l.stage === path.stage)) bridgeRound(ctx, s, path, checks, notes);
    else downRound(ctx, s, path, r, notes, checks);
  }
}

/** Chance of the next round, with what the player's preparation adds. */
export function preparedChance(state: GameState, s: Startup, prep: RoundPrep | undefined): number {
  const chance = ventureChance(state, s);
  if (!prep) return chance;
  const rare = zielStufe(state, s) >= UNICORN_STAGE ? UNICORN_ROUND_FACTOR : 1;
  const mit = Math.max(VENTURE_CHANCE.min, Math.min(PREP_CHANCE_MAX, chance + prepBonus(prep).total * rare));
  const bereit = prep.target !== "ipo" && !imHype(s) && fulfilment(ventureChecks(state, s)) >= 0.999;
  return bereit ? Math.max(mit, BEREIT_CHANCE[state.market.regime] * rare) : mit;
}

function withoutPrep(path: VenturePath): VenturePath {
  const next = { ...path };
  delete next.prep;
  return next;
}

/** Names of the investors who lead the round to a stage. */
export function investorsFor(stage: number | "ipo"): string[] {
  return ROUND_INVESTORS[investorGroup(stage)]!.names;
}

function openVentureRound(ctx: Ctx, s: Startup, path: VenturePath, r: () => number, prep: RoundPrep | undefined, fulfil: number): void {
  const state = ctx.state;
  const hype = imHype(s) ? hypePreis(s) : null;
  const stage = hype?.stufe ?? zielStufe(state, s);
  const def = VENTURE_STAGES[stage]!;
  const price = AMBITION[prep?.ambition ?? "market"].price;
  // The paper value of the last round sets a floor: investors pay at least a little more than last time.
  const post = Math.round((hype?.preis ?? Math.min(rundenDecke(s), Math.max(def.post * (0.9 + r() * 0.25) * price * (1 + credLift(state) * 0.15), path.paper * 1.3))) / 100_000) * 100_000;
  const amount = Math.round((post * def.dilution) / 100_000) * 100_000;
  const names = investorsFor(stage);
  // An investor the player pitched leads; otherwise whoever the market sends.
  const leadName = (prep && prep.pitched.length > 0 ? names[prep.pitched[0]! % names.length] : undefined) ?? names[Math.floor(r() * names.length) % names.length]!;
  const terms = initialTerms(stage, prep, fulfil, r);
  // Ein Investor vom Markt, im Höhenflug drei; dazu die großen Häuser, die gerade hinschauen.
  const basis = hype
    ? bieterFuer(post - amount, names, r)
    : [{ lead: leadName, preMoney: post - amount, pref: terms.pref, seat: terms.seat, kauft: 0, wunsch: `Ein Fonds aus der Gegend. ${terms.seat ? "Kommt in den Beirat" : "Bleibt im Hintergrund"} und macht wenig Wind.` }];
  const angebote = mitHaeusern(state, s, post - amount, amount, basis).map((b) => ({ ...b, betrag: b.betrag ?? amount }));
  const bieter = angebote.length > 1 ? angebote : undefined;
  const wer = hype ? 1 : 0;
  const erst = bieter?.[wer];
  if (erst) Object.assign(terms, { rivals: bieter!.length - 1, pref: erst.pref, seat: erst.seat });
  const label = stage === UNICORN_STAGE ? "Pre-IPO-Runde" : def.label;
  const round: Round = {
    id: ctx.id("r"),
    startupId: s.id,
    month: state.month,
    status: "open",
    label,
    amount: erst?.betrag ?? amount,
    preMoney: erst?.preMoney ?? post - amount,
    leadId: leadIdVon(erst ?? { lead: leadName }),
    lead: erst?.lead ?? leadName,
    down: false,
    venture: stage,
    terms,
    ...(bieter ? { bieter, gewaehlt: wer } : {}),
  };
  state.rounds.push(round);
  ctx.replace({ ...s, flags: [...s.flags.filter((f) => f !== "round_open"), "round_open"], venture: { ...withoutPrep(path), next: state.month + (hype ? hypeGap(r) : gap(r)) } });
  ctx.lesson("term_sheet");
  if (stage >= 2) ctx.lesson("spaete_runden");
  if (investorGroup(stage) === 2) ctx.lesson("crossover");
  const unicorn = stage === UNICORN_STAGE;
  const conditions = [
    terms.pref > 1 ? `Liquidationspräferenz ${terms.pref.toLocaleString("de-DE")}×` : "1× Liquidationspräferenz",
    terms.seat ? "ein Sitz im Beirat" : "",
    terms.rivals > 0 ? `${terms.rivals} weitere${terms.rivals === 1 ? "s" : ""} Term Sheet${terms.rivals === 1 ? "" : "s"} liegen vor` : "",
  ]
    .filter(Boolean)
    .join(", ");
  if (bieter) {
    ctx.mail({
      kind: "round",
      from: `${s.name}, Geschäftsführung`,
      subject: angebote.some((b) => b.haus) ? `${s.name}: ${angebote.find((b) => b.haus)!.lead} will dabei sein` : `${s.name}: Drei Investoren überbieten sich`,
      body: `Für die ${label} über ${mio(amount)} liegen ${["zwei", "drei", "vier", "fünf"][bieter.length - 2]} Angebote auf dem Tisch: ${bieter.map((b) => `${b.lead} mit ${mio(b.preMoney + b.betrag)}`).join(", ")}. Die Bedingungen sind sehr verschieden.${unicorn ? " Mit dieser Runde wäre die Firma ein Unicorn." : ""} Du suchst aus, die Gesellschafterversammlung stimmt ab.`,
      startupId: s.id,
      roundId: round.id,
    });
    return;
  }
  ctx.mail({
    kind: "round",
    from: `${leadName}`,
    subject: `Term Sheet für ${s.name}: ${label} über ${mio(amount)}`,
    body: `${leadName} bietet ${mio(amount)} bei ${mio(post)} Bewertung nach dem Geld.${unicorn ? " Damit wäre die Firma mehr als eine Milliarde wert: ein Unicorn." : ""} Die neuen Investoren bekommen ${Math.round(def.dilution * 100)} % der Firma, alle anderen werden verwässert. Bedingungen: ${conditions}. Vor der Abstimmung kannst du verhandeln und anteilig mitziehen. Die Gesellschafterversammlung entscheidet bis Monatsende.`,
    startupId: s.id,
    roundId: round.id,
  });
}

const hypeGap = (r: () => number) => HYPER.runde[0] + Math.floor(r() * (HYPER.runde[1] - HYPER.runde[0] + 1));

/** After the billion: private money keeps coming as long as the numbers carry the price. */
function megaRunde(ctx: Ctx, s: Startup, path: VenturePath): void {
  const state = ctx.state;
  if (path.prep || s.gang || state.month < path.next || state.rounds.some((r) => r.startupId === s.id && r.status === "open")) return;
  const r = mnaRandom(state, `mega|${s.id}|${state.month}`);
  const hype = imHype(s);
  const decke = s.metrics.revenue * 12 * (hype ? HYPER.mal : MEGA.mal);
  const post = Math.round(Math.min(decke, path.paper * (MEGA.faktor[0] + r() * (MEGA.faktor[1] - MEGA.faktor[0]))) / 1_000_000) * 1_000_000;
  if (post < path.paper * 1.2 || (!hype && s.metrics.growth < MEGA.wachstum)) {
    ctx.replace({ ...s, venture: { ...path, next: state.month + 3 } });
    return;
  }
  const amount = Math.round((post * MEGA.anteil) / 1_000_000) * 1_000_000;
  const bieter = mitHaeusern(state, s, post - amount, amount, bieterFuer(post - amount, investorsFor("ipo"), r)).map((b) => ({ ...b, betrag: b.betrag ?? amount }));
  const lead = bieter[1]!;
  const round: Round = {
    id: ctx.id("r"),
    startupId: s.id,
    month: state.month,
    status: "open",
    label: "Wachstumsrunde",
    amount: lead.betrag,
    preMoney: lead.preMoney,
    leadId: leadIdVon(lead),
    lead: lead.lead,
    down: false,
    venture: UNICORN_STAGE,
    terms: { pref: lead.pref, seat: lead.seat, rivals: 2, asked: [] },
    bieter,
    gewaehlt: 1,
  };
  state.rounds.push(round);
  ctx.replace({ ...s, flags: [...s.flags.filter((f) => f !== "round_open"), "round_open"], venture: { ...path, next: state.month + (hype ? hypeGap(r) : gap(r)) } });
  ctx.mail({
    kind: "round",
    from: `${s.name}, Geschäftsführung`,
    subject: `${s.name}: ${mio(post)} ohne Börse`,
    body: `Wir müssen nicht an die Börse, um weiter zu wachsen. Mehrere Investoren bieten rund ${mio(amount)} bei einer Bewertung um ${mio(post)}. Einer von ihnen würde dir auch Anteile abkaufen. Du suchst aus, die Gesellschafterversammlung stimmt ab.`,
    startupId: s.id,
    roundId: round.id,
  });
}

/**
 * Close, but not enough: the insiders bridge with a convertible loan (Wandeldarlehen)
 * that buys six more months. No new price, the next try comes sooner.
 */
function bridgeRound(ctx: Ctx, s: Startup, path: VenturePath, checks: VentureCheck[], notes: string[]): void {
  const state = ctx.state;
  const burn = Math.max(0, -monthlyCashFlow(s.metrics));
  const amount = Math.max(250_000, Math.round((burn * BRIDGE_MONTHS) / 10_000) * 10_000);
  const next: VenturePath = {
    ...withoutPrep(path),
    next: state.month + BRIDGE_MONTHS,
    log: [...path.log, { stage: path.stage, month: state.month, lead: "Bestandsinvestoren", amount, post: path.paper, bridge: true }],
  };
  ctx.replace({ ...s, venture: next, metrics: { ...s.metrics, cash: s.metrics.cash + amount } });
  ctx.lesson("bridge");
  const label = stufenName(zielStufe(state, s));
  const text = `${s.name}: Für die ${label} reicht es knapp nicht. Die Bestandsinvestoren geben ${mio(amount)} als Wandeldarlehen (Bridge), damit die Firma ${BRIDGE_MONTHS} Monate Zeit für die fehlenden Ziele hat. ${missingText(checks)}`;
  notes.push(text);
  ctx.mail({ kind: "round", from: s.name, subject: `Bridge statt ${label}`, body: text, startupId: s.id });
}

/**
 * A company that earns its own money does not have to take a worse price: no
 * investor leads this time, the price stays, the next try comes in half a year.
 */
function noRound(ctx: Ctx, s: Startup, path: VenturePath, r: () => number, checks: VentureCheck[], notes: string[]): void {
  const state = ctx.state;
  ctx.replace({ ...s, venture: { ...withoutPrep(path), next: state.month + gap(r) } });
  const label = stufenName(zielStufe(state, s));
  const text = `${s.name}: Für die ${label} findet sich diesmal kein Lead-Investor. Weil die Firma eigenes Geld verdient, muss niemand zu schlechteren Preisen nachgeben: Bewertung und Weg nach oben bleiben, der nächste Versuch kommt in gut einem Jahr. Du kannst die Runde auch selbst wieder vorbereiten. ${missingText(checks)}`;
  notes.push(text);
  ctx.mail({ kind: "round", from: s.name, subject: `${label}: diesmal kein Lead`, body: text, startupId: s.id });
}

function downRound(ctx: Ctx, s: Startup, path: VenturePath, r: () => number, notes: string[], checks: VentureCheck[]): void {
  const state = ctx.state;
  // Only a company far from its goals loses the investors, and better numbers bring them back.
  const ends = r() < DOWN_ROUND_END && fulfilment(checks) < DOWN_ROUND_END_BELOW;
  const paper = Math.max(valuation(s.metrics), path.paper * (1 - DOWN_ROUND_CUT));
  const next: VenturePath = {
    ...withoutPrep(path),
    paper,
    next: state.month + gap(r),
    log: [...path.log, { stage: path.stage, month: state.month, lead: "", amount: 0, post: paper, down: true }],
    ...(ends ? { ended: state.month } : {}),
  };
  ctx.replace({ ...s, venture: next, metrics: { ...s.metrics, morale: Math.max(0, s.metrics.morale - 6) } });
  ctx.lesson("down_round");
  const label = stufenName(zielStufe(state, s));
  const text = ends
    ? `${s.name}: Kein Investor will die ${label} führen. Die Bewertung sinkt auf ${mio(paper)} (Down Round). Der Weg nach oben ist vorerst zu Ende; der Papierwert nähert sich wieder den Zahlen. ${missingText(checks)}`
    : `${s.name}: Die ${label} platzt. Neue Bewertung nur ${mio(paper)} (Down Round). In einem Jahr gibt es einen neuen Versuch, wenn die Zahlen stimmen. ${missingText(checks)}`;
  notes.push(text);
  ctx.mail({ kind: "round", from: s.name, subject: ends ? "Wachstumsrunde abgesagt" : "Down Round", body: text, startupId: s.id });
}

/** The shareholders accepted a round of the path: new stage, new paper value, perhaps the unicorn. */
export function ventureRoundClosed(ctx: Ctx, round: Round, notes: string[]): void {
  const state = ctx.state;
  const s = state.startups.find((x) => x.id === round.startupId);
  if (!s?.venture || round.venture === undefined) return;
  const post = round.preMoney + round.amount;
  const path: VenturePath = {
    ...s.venture,
    stage: round.venture,
    paper: post,
    since: state.month,
    log: [...s.venture.log, { stage: round.venture, month: state.month, lead: round.lead, amount: round.amount, post }],
  };
  // Growth money buys people and reach: more team, a little more growth, higher costs.
  const m = s.metrics;
  const metrics = {
    ...m,
    growth: m.growth + 0.004,
    opex: m.opex + Math.round(round.amount / 60 / 100) * 100,
    team: m.team + Math.max(2, Math.round(round.amount / 400_000)),
    axes: { ...m.axes, market: Math.min(100, m.axes.market + 3), management: Math.min(100, m.axes.management + 2) },
  };
  // New investors open doors: the market the company can reach gets bigger.
  let next: Startup = { ...s, venture: path, metrics, raum: (s.raum ?? 1) * ROUND_RAUM * (round.bieter?.[round.gewaehlt ?? -1]?.raum ?? 1) };
  // Dieser Investor kauft dir zusätzlich eigene Anteile zum Preis der Runde ab.
  const kauft = round.bieter?.[round.gewaehlt ?? -1]?.kauft ?? 0;
  if (kauft > 0) next = verkaufeTeil(ctx, next, kauft / 100, post, round.lead, notes);
  // The lead takes the venture capital seat of the board: a partner who watches the numbers.
  if (round.terms?.seat) {
    const partner = hausDef(round.leadId.replace("haus-", ""))?.person ?? LEAD_PARTNERS[(round.venture + s.id.length) % LEAD_PARTNERS.length]!;
    const short = partner.replace(/^Dr\. /, "").split(" ")[0]!;
    next = {
      ...next,
      board: next.board.map((b) =>
        b.seat === "vc" ? { ...b, name: partner, short, title: round.lead, zusage: `Sitz aus der ${round.label} zugesagt`, personality: "numbers" as const, interests: ["growth", "cash"] as typeof b.interests } : b,
      ),
    };
    notes.push(`${s.name}: ${partner} von ${round.lead} übernimmt den Sitz der Investoren im Beirat.`);
  }
  if (s.venture.unicorn !== undefined) {
    ctx.replace(next);
    hausSteigtEin(ctx, s.id, round, notes);
    if (Math.floor(post / 5_000_000_000) > Math.floor(s.venture.paper / 5_000_000_000)) {
      ctx.reputation(3);
      state.news.unshift({ month: state.month, title: `${s.name} ist ${mio(post)} wert`, text: "Ganz ohne Börse. Die Branche reibt sich die Augen.", startupIds: [s.id] });
    }
    return;
  }
  if (round.venture >= UNICORN_STAGE) {
    next = { ...next, venture: { ...path, unicorn: state.month, unicornStake: s.stake } };
    ctx.replace(next);
    hausSteigtEin(ctx, s.id, round, notes);
    celebrateUnicorn(ctx, next, post, notes);
    return;
  }
  ctx.replace(next);
  hausSteigtEin(ctx, s.id, round, notes);
}

function celebrateUnicorn(ctx: Ctx, s: Startup, post: number, notes: string[]): void {
  const state = ctx.state;
  ctx.reputation(5);
  ctx.lesson("unicorn");
  const mine = (s.stake / 100) * post;
  const text = `${s.name} ist ein Unicorn: ${mio(post)} Bewertung. Dein Anteil von ${pctText(s.stake)} ist auf dem Papier ${mio(mine)} wert. Erst ein Verkauf oder Börsengang macht daraus echtes Geld.`;
  notes.push(text);
  state.news.unshift({ month: state.month, title: `Titelseite: ${s.name} knackt die Milliarde`, text, startupIds: [s.id] });
  ctx.mail({
    kind: "news",
    from: "Wirtschaftsblatt, Titelseite",
    subject: `${s.name} ist ein Unicorn`,
    body: `${text} Die Branche staunt: Aus einer Beiratsrunde ist eine der wertvollsten jungen Firmen des Landes geworden. In deiner Vitrine steht jetzt ein goldener Tombstone.`,
    startupId: s.id,
  });
}

/** Chance that the banks take the company public: the milestones of a listed company, the market mood and the preparation. */
export function ipoChance(state: GameState, s: Startup, prep?: RoundPrep): number {
  const base = (0.2 + 0.55 * fulfilment(ventureChecks(state, s, "ipo"))) * VENTURE_MOOD[state.market.regime];
  const max = prep ? PREP_CHANCE_MAX : VENTURE_CHANCE.max;
  return Math.max(VENTURE_CHANCE.min, Math.min(max, base + (prep ? prepBonus(prep).total : 0)));
}

/**
 * The prepared listing: the banks test the story against the milestones of a
 * listed company. Yes: an IPO offer for the shareholders' meeting. No: the
 * window is closed for now, with reasons.
 */
function ipoTry(ctx: Ctx, s: Startup, path: VenturePath, prep: RoundPrep, notes: string[]): void {
  const state = ctx.state;
  if (state.exits.some((e) => e.startupId === s.id && e.status === "open") || s.flags.includes("round_open")) {
    ctx.replace({ ...s, venture: { ...path, prep: { ...prep, due: state.month + 1 } } });
    return;
  }
  const checks = ventureChecks(state, s, "ipo");
  const mood = VENTURE_MOOD[state.market.regime];
  const chance = ipoChance(state, s, prep);
  const r = mnaRandom(state, `venture|ipo|${s.id}|${state.month}`);
  ctx.replace({ ...s, venture: withoutPrep(path) });
  ctx.lesson("lockup");
  if (r() >= chance) {
    const text = `${s.name}: Die Banken raten vom Börsengang ab. Das Börsenfenster ist für diese Geschichte gerade zu. ${missingText(checks)}`;
    notes.push(text);
    ctx.mail({ kind: "exit", from: "Konsortium der Emissionsbanken", subject: `${s.name}: Börsengang verschoben`, body: text, startupId: s.id });
    return;
  }
  const price = Math.round((companyValue(s) * AMBITION[prep.ambition].price * (0.95 + r() * 0.2) * mood) / 100_000) * 100_000;
  const offer: ExitOffer = { id: ctx.id("x"), startupId: s.id, month: state.month, buyer: "Börsengang in Frankfurt", price, status: "open", ipo: true };
  state.exits.push(offer);
  ctx.mail({
    kind: "exit",
    from: "Konsortium der Emissionsbanken",
    subject: `${s.name} ist börsenreif: ${mio(price)}`,
    body: `Nach Roadshow und Bookbuilding (Fondsmanager zeichnen Aktien zu einem Preis) steht der Ausgabepreis: ${mio(price)} für die ganze Firma. Die Hälfte deines Erlöses kommt sofort, für die andere Hälfte gilt eine Sperrfrist (Lock-up). Die Gesellschafterversammlung entscheidet bis Monatsende.`,
    startupId: s.id,
    exitId: offer.id,
  });
}

/** A round of the path the shareholders turned down: the investor walks, a new try comes later. */
export function ventureRoundFailed(ctx: Ctx, round: Round): void {
  const s = ctx.state.startups.find((x) => x.id === round.startupId);
  if (!s?.venture || round.venture === undefined) return;
  ctx.replace({ ...s, venture: { ...s.venture, next: ctx.state.month + VENTURE_GAP[1] } });
}

/** Companies the player held when they became a unicorn. */
export function unicorns(state: GameState): Startup[] {
  return state.startups.filter((s) => s.venture?.unicorn !== undefined && (s.venture.unicornStake ?? 0) > 0);
}

export interface VentureView {
  eligible: boolean;
  stage: number;
  stages: { label: string; post: number; reached: boolean; current: boolean; month?: number }[];
  paper: number;
  fundamental: number;
  credited: number;
  /** Player's share of paper and fundamental value. */
  stakePaper: number;
  chance: number;
  odds: number;
  checks: VentureCheck[];
  next?: number;
  ended?: number;
  unicorn?: number;
  log: VenturePath["log"];
  /** Closed rounds before the path (Pre-Seed, Seed and their extensions) and bridges in between, oldest first. */
  early: { label: string; month: number; amount: number; post: number; lead: string }[];
  entry: typeof VENTURE_ENTRY;
  /** Not on the path yet, but every entry goal is met: it joins at the end of the month. */
  entryReady: boolean;
}

export function ventureView(state: GameState, s: Startup): VentureView {
  const path = s.venture;
  const values = stakeValues(s);
  const early = state.rounds
    .filter((r) => r.startupId === s.id && r.status === "closed" && r.venture === undefined && r.amount > 0)
    .map((r) => ({ label: r.label, month: r.month, amount: r.amount, post: r.preMoney + r.amount, lead: r.lead }));
  const seed = early.find((r) => r.label === "Seed");
  const stage = stufeVon(state, s);
  return {
    eligible: ventureEligible(s),
    stage,
    stages: VENTURE_STAGES.map((d, i) => ({
      label: d.label,
      post: i === 0 && (seed || path) ? (seed?.post ?? path?.log.find((l) => l.stage === 0)?.post ?? d.post) : (path?.log.find((l) => l.stage === i && !l.down)?.post ?? d.post),
      reached: i <= stage,
      current: i === stage,
      month: path?.log.find((l) => l.stage === i && !l.down)?.month ?? (i === 0 ? (seed?.month ?? path?.since) : undefined),
    })),
    paper: companyValue(s),
    fundamental: valuation(s.metrics),
    credited: values.credited,
    stakePaper: values.paper,
    chance: ventureChance(state, s),
    odds: unicornOdds(state, s),
    checks: ventureChecks(state, s),
    next: path?.next,
    ended: path?.ended,
    unicorn: path?.unicorn,
    log: path?.log ?? [],
    early,
    entry: VENTURE_ENTRY,
    entryReady: !path && s.status === "active" && ventureEntryReady(state, s),
  };
}
