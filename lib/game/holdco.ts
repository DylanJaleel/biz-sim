import { controlPct } from "./captable";
import { fluss } from "./fluss";
import { playLux } from "./luxemburg";
import { annualEbitda, enterpriseValue } from "./ebitda";
import { COVENANT } from "./mna-config";
import { eur, type Ctx } from "./mna-core";
import { valuation } from "./sim";
import { leadOf, platformPrep } from "./team";
import { abroadOf, addEinlage, book, distributable, distribute, holdingList, holdingOf, holdingsOf, rateIn, TAX } from "./tax";
import { estateRead, propertyValue } from "./estate";
import { altTotals } from "./alternatives";
import type { HoldingCo } from "./tax-types";
import { ausgleich, BANK, kreditRahmen } from "./depotbank";
import { ASSETS, stakesValue } from "./market";
import { TRADE_FEE } from "./config";
import type { AddonTarget, AssetId, GameAction, GameState, Holder, Startup } from "./types";

// Holding-Struktur: Zwischenholding als bewusste Entscheidung, Rechte der
// Mitgesellschafter (Vetorecht, Mitverkaufspflicht) und die Passung von
// Zukäufen, die erst die Due Diligence aufdeckt.

export const HOLDCO = {
  /** Notary and tax adviser. */
  cost: 12_000,
  days: 1,
  /** Without a holding the bank wants a personal guarantee for this share of its loan. */
  guarantee: 0.25,
  /** Without drag-along buyers knock this much off the price of a group with co-owners. */
  holdout: 0.05,
  /** Co-owners from this share have a veto on big add-ons. */
  vetoMin: 5,
  /** An add-on is big from this share of the platform's enterprise value. */
  vetoSize: 0.4,
} as const;

export function holdcoBlocker(state: GameState): string | null {
  if (state.holdco) return "Deine Zwischenholding gibt es schon.";
  if (state.familyOffice === undefined) return "Eine Zwischenholding gründest du unter deinem Family Office.";
  if (state.cash < HOLDCO.cost) return `Notar und Steuerberatung kosten ${eur(HOLDCO.cost)}.`;
  return null;
}

export function foundHoldco(ctx: Ctx): void {
  const state = ctx.state;
  const why = holdcoBlocker(state);
  if (why) ctx.fail(why);
  ctx.spend("holdco", "Notar: Zwischenholding", HOLDCO.days);
  state.cash -= HOLDCO.cost;
  const had = state.holdings;
  state.holdco = { since: state.month, name: "Mittelstand Holding GmbH" };
  // The bought companies move under it (a contribution: the lock-up period starts now).
  const list = holdingList(state);
  let zh = list.find((h) => h.zwischen);
  if (!zh || !had) {
    zh = zh ?? { id: "zh", name: state.holdco.name, since: state.month, cash: 0, capital: 0, einlage: 0, profit: 0, companies: [], zwischen: true };
    if (!list.includes(zh)) list.push(zh);
    zh.companies = [];
  }
  for (const s of state.startups.filter((x) => x.status === "active" && x.lbo && !list.some((h) => h !== zh && h.companies.includes(x.id)))) contribute(state, zh, s);
  ctx.lesson("zwischenholding");
  ctx.lesson("mitverkaufspflicht");
  ctx.mail({
    kind: "system",
    from: "Notariat Dr. Albers",
    subject: "Zwischenholding eingetragen",
    body: `Die Mittelstand Holding GmbH ist gegründet (${eur(HOLDCO.cost)} für Notar und Steuerberatung). Deine gekauften Firmen hängen ab jetzt darunter. Fällt eine aus, haftet die Holding mit ihrem Geld, nicht du privat: Die Bank verzichtet auf deine persönliche Bürgschaft. Mit beurkundet ist eine Gesellschaftervereinbarung mit Mitverkaufspflicht (Drag-along) für alle Mitgesellschafter.`,
  });
}

// ---------------------------------------------------------------------------
// Haftung und Rechte
// ---------------------------------------------------------------------------

/** What the bank takes from your private account when a bought company fails: nothing under a holding. */
export function guaranteeClaim(state: GameState, bank: number, shortfall: number, startupId?: string): number {
  if (state.holdco || (startupId && holdingOf(state, startupId)) || bank <= 0 || shortfall <= 0) return 0;
  return Math.round(Math.min(shortfall, bank * HOLDCO.guarantee));
}

export function guaranteeText(state: GameState, claim: number, startupId?: string): string {
  if (state.holdco || (startupId && holdingOf(state, startupId))) return " Die Zwischenholding trennt die Haftung: Dein Privatvermögen und deine anderen Firmen bleiben unberührt.";
  return claim > 0 ? ` Ohne Zwischenholding greift deine persönliche Bürgschaft: Die Bank holt sich ${eur(claim)} von deinem Konto.` : "";
}

/** Co-owners besides you and your fund. */
export function coOwners(s: Startup): Holder[] {
  return s.capTable.filter((h) => h.kind !== "fund" && h.pct >= 0.5);
}

function vetoHolders(s: Startup): Holder[] {
  return s.capTable.filter((h) => (h.kind === "founder" || h.kind === "cofounder") && h.pct >= HOLDCO.vetoMin);
}

/** Drag-along: under the holding's shareholders' agreement all co-owners must sell along. */
export function dragAlong(state: GameState, s: Startup): boolean {
  return Boolean((state.holdco || holdingOf(state, s.id)) && s.lbo) || controlPct(s) >= 75;
}

/** Price cut of a platform sale when co-owners cannot be dragged along. */
export function holdoutDiscount(state: GameState, s: Startup): number {
  if (dragAlong(state, s) || !s.lbo) return 0;
  return coOwners(s).length > 0 ? HOLDCO.holdout : 0;
}

/** A co-owner with a veto blocks an add-on that is big without a checked fit, or that clearly does not fit. */
export function addonVeto(state: GameState, platform: Startup, a: AddonTarget): string | null {
  const holder = vetoHolders(platform).sort((x, y) => y.pct - x.pct)[0];
  if (!holder) return null;
  const who = `${holder.name} (${holder.pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %, Vetorecht)`;
  const fit = fitKnown(state, a) ? addonFit(state, a) : null;
  if (fit?.level === "bad") return `${who} legt ein Veto ein: Die Prüfung zeigt, dass ${a.name} nicht zu ${platform.name} passt.`;
  const ev = enterpriseValue(platform.metrics);
  const size = (a.revenue * a.grossMargin - a.opex) * 12 * a.multiple;
  if (!fit && size > ev * HOLDCO.vetoSize) return `${who} stimmt einem so großen Zukauf nur zu, wenn eine Commercial Due Diligence die Passung zeigt.`;
  return null;
}

// ---------------------------------------------------------------------------
// Passung von Zukäufen
// ---------------------------------------------------------------------------

export type FitCriterion = "branche" | "kultur" | "standort" | "kunden";
export const FIT_CRITERIA: { id: FitCriterion; label: string; good: string; bad: string }[] = [
  { id: "branche", label: "Branche", good: "gleiches Kerngeschäft, Einkauf lässt sich bündeln", bad: "anderes Geschäft, kaum gemeinsamer Einkauf" },
  { id: "kultur", label: "Kultur", good: "ähnliche Führung, Leute wollen mitziehen", bad: "Inhabergeführt und stolz, Widerstand gegen die Gruppe" },
  { id: "standort", label: "Standort", good: "nah genug für gemeinsame Touren und Lager", bad: "weit weg, doppelte Verwaltung bleibt" },
  { id: "kunden", label: "Kunden", good: "Kunden kaufen auch bei der Plattform (Cross-Selling)", bad: "Kunden überschneiden sich, sie wechseln zur Konkurrenz" },
];

export type AddonFitLevel = "good" | "ok" | "bad";
export interface AddonFit {
  level: AddonFitLevel;
  score: number;
  criteria: Record<FitCriterion, -1 | 0 | 1>;
}

/** Odds per criterion: good, average (the rest), bad. */
const ODDS: Record<FitCriterion, [number, number]> = { branche: [0.5, 0.15], kultur: [0.3, 0.3], standort: [0.35, 0.25], kunden: [0.3, 0.3] };

export const FIT_EFFECT = {
  /** Extra chance that the savings come, and the share of the add-on's EBITDA saved on top. */
  good: { synergy: 0.15, churn: -0.05, extra: 0.1, cost: 1 },
  ok: { synergy: 0, churn: 0, extra: 0, cost: 1 },
  /** Dis-synergies: costlier integration, people leave, lasting double costs. */
  bad: { synergy: -0.2, churn: 0.2, extra: -0.1, cost: 1.5 },
} as const;
/** A bad fit: share of the add-on's team that resigns at closing. */
export const FIT_LEAVERS = 0.15;

/** Fixed by the seed: the same add-on always fits the same way. */
export function addonFit(state: GameState, a: AddonTarget): AddonFit {
  const r = rand(state.seed, `fit|${a.id}`);
  const criteria = {} as Record<FitCriterion, -1 | 0 | 1>;
  let sum = 0;
  for (const c of FIT_CRITERIA) {
    const x = r();
    const [good, bad] = ODDS[c.id];
    const v = x < good ? 1 : x > 1 - bad ? -1 : 0;
    criteria[c.id] = v;
    sum += v;
  }
  return { level: sum >= 2 ? "good" : sum <= -1 ? "bad" : "ok", score: sum / 4, criteria };
}

/** The fit shows after a commercial due diligence, or when a partner on the platform prepared the add-on. */
export function fitKnown(state: GameState, a: AddonTarget): boolean {
  if (a.dd.includes("commercial")) return true;
  const p = state.startups.find((s) => s.id === a.platformId);
  return Boolean(p && platformPrep(state, p).reveal);
}

/** At closing: with a bad fit key people resign right away. */
export function fitAtClose(state: GameState, a: AddonTarget): { level: AddonFitLevel; leavers: number } {
  const fit = addonFit(state, a);
  return { level: fit.level, leavers: fit.level === "bad" ? Math.max(1, Math.round(a.team * FIT_LEAVERS)) : 0 };
}

/** Extra yearly savings (or double costs) of a finished integration, a term of its own next to the regular synergies. */
export function fitSynergy(level: AddonFitLevel | undefined, ebitda: number): number {
  return FIT_EFFECT[level ?? "ok"].extra * Math.max(0, ebitda);
}

function rand(seed: number, purpose: string): () => number {
  // Same generator as the engine; kept local so this module needs no engine import.
  let h = 2166136261;
  const text = `${seed}|${purpose}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Ansicht: Gesellschaftsstruktur
// ---------------------------------------------------------------------------

export interface StructureCompany {
  id: string;
  name: string;
  kind: "startup" | "buyout" | "platform";
  label: string;
  stake: number;
  fundPct: number;
  value: number;
  lead?: string;
  coOwners: { name: string; pct: number; veto: boolean }[];
  bank?: { amount: number; leverage: number; limit: number };
  addons: number;
  rights: string[];
  /** Eingebracht in eine Holding: Sperrfrist (§ 22 UmwStG) bis zu diesem Monat, Gewinn, der dann privat nachversteuert würde. */
  lock?: { until: number; gain: number };
}

export interface StructureHolding {
  id: string;
  name: string;
  since: number;
  cash: number;
  depot: number;
  capital: number;
  einlage: number;
  profit: number;
  distributable: number;
  /** Darlehen zwischen deinen Holdings: von anderen geliehen, an andere verliehen. */
  owed: number;
  lent: number;
  buyer: boolean;
  zwischen: boolean;
  family: boolean;
  /** Gehört der Familienholding: Ausschüttungen gehen an sie. */
  parent?: { id: string; name: string };
  /** Sitz in Luxemburg, mit oder ohne Substanz. */
  lux?: import("./luxemburg-regeln").LuxSitz;
  /** Was die Holding heute wert ist (mit Firmen, Immobilien und Töchtern). */
  value: number;
  /** Immobilien der Holding nach Hypothek. */
  estate: { count: number; equity: number };
  /** Konsum über die Holding (Dienstwagen, Jet …). */
  perks: { label: string; price: number }[];
  attach: string | null;
  /** Wohin eine Ausschüttung geht und was sie auf den Gewinnanteil kostet (0..1). */
  payout: { to: string; parent: boolean; rate: number };
  companies: StructureCompany[];
}

export interface StructureView {
  founded: boolean;
  holdco?: { name: string; since: number };
  blocker: string | null;
  cost: number;
  days: number;
  worth: number;
  cash: number;
  fund?: { name: string; size: number };
  direct: StructureCompany[];
  bought: StructureCompany[];
  viaFund: StructureCompany[];
  corporate?: { id: string; name: string };
  /** Bank loans in bought companies that you guarantee personally without a holding. */
  guarantee: number;
  guaranteeShare: number;
  holdout: number;
  vetoMin: number;
  vetoSize: number;
  /** Beteiligungsholdings (auch die Zwischenholding) mit ihren Firmen. */
  holdings: StructureHolding[];
  /** Firmen, die du privat hältst. */
  privat: StructureCompany[];
  assignable: { id: string; name: string; value: number; gain: number }[];
  holding: { blocker: string | null; notary: number; capital: number; days: number; upkeep: number; assign: number; assignDays: number };
  family?: { id: string; name: string };
  familyBlocker: string | null;
  lux: { blocker: string | null; notary: number; capital: number; days: number; upkeep: number; substance: number };
}

export function structureView(state: GameState, worth: number): StructureView {
  const active = state.startups.filter((s) => s.status === "active");
  const node = (s: Startup): StructureCompany => {
    const fundPct = s.capTable.filter((h) => h.kind === "fund").reduce((sum, h) => sum + h.pct, 0);
    // Veto and drag-along are rules of the bought companies; startups have their own board (see the company page).
    const vetoes = new Set(s.lbo ? vetoHolders(s).map((h) => h.id) : []);
    const rights: string[] = [];
    if (s.lbo) {
      if (vetoes.size > 0) rights.push(`Vetorecht bei großen Zukäufen (ab ${Math.round(HOLDCO.vetoSize * 100)} % des Firmenwerts) und bei Zukäufen, die nicht passen`);
      if (coOwners(s).length > 0)
        rights.push(
          dragAlong(state, s) ? "Mitverkaufspflicht: Beim Verkauf verkaufen alle mit" : `Keine Mitverkaufspflicht: Käufer ziehen ${Math.round(HOLDCO.holdout * 100)} % ab`,
        );
    }
    const c = holdingOf(state, s.id)?.contributed?.[s.id];
    const lockLeft = c ? c.month + TAX.lock - state.month : 0;
    return {
      lock: c && lockLeft > 0 ? { until: c.month + TAX.lock, gain: Math.round(Math.max(0, c.value - c.basis) * (1 - Math.floor((state.month - c.month) / 12) / 7)) } : undefined,
      id: s.id,
      name: s.name,
      kind: s.platform ? "platform" : s.lbo ? "buyout" : "startup",
      label: s.platform ? "Plattform" : s.lbo ? "Gekaufter Familienbetrieb" : s.sector,
      stake: s.stake,
      fundPct,
      value: (valuation(s.metrics) * s.stake) / 100,
      lead: leadOf(state, s)?.member.name,
      coOwners: coOwners(s)
        .sort((a, b) => Number(vetoes.has(b.id)) - Number(vetoes.has(a.id)) || b.pct - a.pct)
        .map((h) => ({ name: h.name, pct: h.pct, veto: vetoes.has(h.id) })),
      bank: s.lbo && s.lbo.bank > 0 ? { amount: s.lbo.bank, leverage: s.lbo.bank / Math.max(1, annualEbitda(s.metrics)), limit: COVENANT + (s.lbo.headroom ?? 0) } : undefined,
      addons: s.platform?.addons.length ?? 0,
      rights,
    };
  };
  const companies = active.filter((s) => !s.corporate);
  const bought = companies.filter((s) => s.lbo).map(node);
  const corp = active.find((s) => s.corporate);
  return {
    founded: state.familyOffice !== undefined,
    holdco: state.holdco,
    blocker: holdcoBlocker(state),
    cost: HOLDCO.cost,
    days: HOLDCO.days,
    worth,
    cash: state.cash,
    fund: state.fund ? { name: state.fund.name, size: state.fund.size } : undefined,
    direct: companies.filter((s) => !s.lbo && s.stake > 0).map(node),
    bought,
    viaFund: companies.filter((s) => !s.lbo && s.stake <= 0).map(node),
    corporate: corp ? { id: corp.id, name: corp.name } : undefined,
    guarantee: state.holdco ? 0 : Math.round(bought.reduce((sum, c) => sum + (c.bank?.amount ?? 0), 0) * HOLDCO.guarantee),
    guaranteeShare: HOLDCO.guarantee,
    holdout: HOLDCO.holdout,
    vetoMin: HOLDCO.vetoMin,
    vetoSize: HOLDCO.vetoSize,
    holdings: holdingsOf(state).map((h) => ({
      family: Boolean(h.family),
      parent: h.parent ? { id: h.parent, name: holdingsOf(state).find((x) => x.id === h.parent)?.name ?? "Familienholding" } : undefined,
      lux: h.lux ? { ...h.lux } : undefined,
      value: holdingValue(state, h),
      estate: (() => {
        const own = estateRead(state).owned.filter((p) => p.owner === h.id);
        return { count: own.length, equity: Math.round(own.reduce((a, p) => a + propertyValue(p, state.month) - (p.loan?.balance ?? 0), 0)) };
      })(),
      perks: (h.perks ?? []).map((p) => ({ label: p.label, price: p.price })),
      attach: h.family || h.parent ? null : attachBlocker(state, h),
      payout: h.parent
        ? { to: holdingsOf(state).find((x) => x.id === h.parent)?.name ?? "Familienholding", parent: true, rate: TAX.taxable8b * rateIn(state, h.parent, "hdiv") }
        : { to: "dich privat", parent: false, rate: abroadOf(state) === "ae" && h.lux?.substance ? 0 : rateIn(state, "p", "payout") },
      id: h.id,
      name: h.name,
      since: h.since,
      cash: Math.round(h.cash),
      depot: Math.round(depotValue(state, h)),
      capital: h.capital,
      einlage: Math.round(h.einlage),
      profit: Math.round(h.profit),
      distributable: Math.round(distributable(h)),
      owed: Math.round(owedBy(h)),
      lent: Math.round(lentBy(state, h.id)),
      buyer: Boolean(h.buyer),
      zwischen: Boolean(h.zwischen),
      companies: active.filter((s) => h.companies.includes(s.id)).map(node),
    })),
    privat: companies.filter((s) => s.stake > 0 && !holdingOf(state, s.id)).map(node),
    assignable: assignable(state).map((s) => ({ id: s.id, name: s.name, value: stakeValue(s), gain: Math.round(stakeValue(s) - (s.playerCost ?? 0)) })),
    holding: { blocker: holdingBlocker(state), ...HOLDING },
    family: (() => {
      const f = holdingsOf(state).find((h) => h.family);
      return f ? { id: f.id, name: f.name } : undefined;
    })(),
    familyBlocker: holdingBlocker(state, "family"),
    lux: { blocker: holdingBlocker(state, "lu"), ...LUX },
  };
}

// ---------------------------------------------------------------------------
// Beteiligungsholdings: gründen, Firmen umhängen, Geld rein, raus und untereinander
// ---------------------------------------------------------------------------

export const HOLDING = {
  /** Notar und Handelsregister. */
  notary: 2_500,
  /** Stammkapital: geht auf das Konto der Holding. */
  capital: 25_000,
  days: 2,
  /** Buchhaltung und Jahresabschluss je Jahr (im Dezember). */
  upkeep: 3_000,
  /** Notar für das Umhängen einer Beteiligung (Einbringung). */
  assign: 1_000,
  assignDays: 1,
  max: 4,
} as const;

/** Luxemburger Holding (S.à r.l.): günstiger zu gründen, teurer im Unterhalt, und nur mit Substanz sinnvoll. */
export const LUX = {
  notary: 8_000,
  /** Mindestkapital einer S.à r.l. */
  capital: 12_000,
  days: 3,
  /** Buchhaltung, Domizil und Abschluss je Jahr. */
  upkeep: 18_000,
  /** Substanz: eigenes Büro und ein Geschäftsführer vor Ort, je Monat. */
  substance: 15_000,
} as const;

/** The other holdings as targets of a transfer, with what tells them apart. */
export function otherHoldings(list: Pick<StructureHolding, "id" | "name" | "family" | "lux" | "zwischen">[], id: string): { id: string; name: string; note: string }[] {
  return list
    .filter((x) => x.id !== id)
    .map((x) => ({ id: x.id, name: x.name, note: x.family ? "Familienholding" : x.lux ? "Luxemburg" : x.zwischen ? "Zwischenholding" : "Beteiligungsholding" }));
}

const HOLDING_NAMES = ["Nordlicht Beteiligungen GmbH", "Lindenhof Holding GmbH", "Kontorhaus Invest GmbH", "Elbbrücke Capital GmbH", "Weinberg Beteiligungs GmbH"];
const FAMILY_NAME = "Familienholding GmbH";
const LUX_NAMES = ["Moselle Participations S.à r.l.", "Kirchberg Holding S.à r.l.", "Grund Capital S.à r.l."];

/** Your own holdings (not the intermediate holding of the succession programme). */
const ownHoldings = (state: GameState) => holdingsOf(state).filter((h) => !h.zwischen);

export function holdingBlocker(state: GameState, variant?: "family" | "lu"): string | null {
  if (ownHoldings(state).length >= HOLDING.max) return `Mehr als ${HOLDING.max} Holdings lohnen sich nicht: Jede kostet Buchhaltung und Abschluss.`;
  if (variant === "family" && holdingsOf(state).some((h) => h.family)) return "Eine Familienholding hast du schon.";
  if (variant === "lu") {
    if (holdingsOf(state).some((h) => h.lux)) return "Eine Holding in Luxemburg hast du schon.";
    if (state.cash < LUX.notary + LUX.capital) return `Notar ${eur(LUX.notary)} und Stammkapital ${eur(LUX.capital)} musst du aufbringen.`;
    return null;
  }
  if (state.cash < HOLDING.notary + HOLDING.capital) return `Notar ${eur(HOLDING.notary)} und Stammkapital ${eur(HOLDING.capital)} musst du aufbringen.`;
  return null;
}

/** Holdings that can hang under the family holding: everything on top except the family holding itself. */
export function attachable(state: GameState): HoldingCo[] {
  return holdingsOf(state).filter((h) => !h.family && !h.parent);
}

export function attachBlocker(state: GameState, h: HoldingCo): string | null {
  const family = holdingsOf(state).find((x) => x.family);
  if (!family) return "Gründe zuerst eine Familienholding oder mache eine Holding dazu.";
  if (h.family) return "Die Familienholding steht oben, sie hängt unter niemandem.";
  if (h.parent) return `${h.name} hängt schon unter der ${family.name}.`;
  if (state.cash < HOLDING.assign) return `Der Notar kostet ${eur(HOLDING.assign)}.`;
  return null;
}

/** What one of your holdings is worth: account, depot, its companies, its property (after loans), infrastructure and loans, and the holdings below it. */
export function holdingValue(state: GameState, h: HoldingCo, depth = 0): number {
  const companies = state.startups.filter((s) => s.status === "active" && h.companies.includes(s.id)).reduce((a, s) => a + stakeValue(s), 0);
  const estate = estateRead(state)
    .owned.filter((p) => p.owner === h.id)
    .reduce((a, p) => a + propertyValue(p, state.month) - (p.loan?.balance ?? 0), 0);
  const below = depth > 3 ? 0 : holdingsOf(state).filter((x) => x.parent === h.id).reduce((a, x) => a + holdingValue(state, x, depth + 1), 0);
  return Math.round(h.cash + depotValue(state, h) + companies + estate + altTotals(state, h.id).total + below + lentBy(state, h.id) - owedBy(h));
}

/** What a holding owes your other holdings, and what they owe it. */
export const owedBy = (h: HoldingCo) => Object.values(h.owes ?? {}).reduce((a, v) => a + v, 0);
export const lentBy = (state: GameState, id: string) => holdingsOf(state).reduce((a, x) => a + (x.owes?.[id] ?? 0), 0);

/**
 * Money from one of your holdings to another as a loan (Gesellschafterdarlehen): no payout to you,
 * so no tax. Money going back pays off the debt first. Borrowed money is not profit: the
 * borrower cannot distribute it, so the loan is no way around the tax on payouts.
 */
export function transferBetween(state: GameState, from: HoldingCo, to: HoldingCo, amount: number): void {
  from.cash -= amount;
  to.cash += amount;
  fluss(state, from.id, to.id, amount, "Darlehen");
  const repaid = Math.min(amount, from.owes?.[to.id] ?? 0);
  if (repaid > 0) {
    const left = { ...from.owes, [to.id]: from.owes![to.id]! - repaid };
    if (left[to.id]! <= 0) delete left[to.id];
    from.owes = left;
  }
  if (amount > repaid) to.owes = { ...(to.owes ?? {}), [from.id]: (to.owes?.[from.id] ?? 0) + amount - repaid };
}

/** Value of your stake today, as the structure shows it. */
const stakeValue = (s: Startup) => Math.round((valuation(s.metrics) * s.stake) / 100);

/** Hangs a privately held stake into a holding at book value; the hidden gain is locked for seven years. */
function contribute(state: GameState, h: HoldingCo, s: Startup): void {
  const basis = Math.max(0, Math.round(s.playerCost ?? 0));
  h.companies.push(s.id);
  h.contributed = { ...(h.contributed ?? {}), [s.id]: { month: state.month, value: stakeValue(s), basis } };
  addEinlage(state, h, basis);
}

export function assignBlocker(state: GameState, s: Startup): string | null {
  if (s.status !== "active" || s.stake <= 0 || s.corporate) return "Umhängen kannst du nur Firmen, an denen du Anteile hältst.";
  if (holdingOf(state, s.id)) return `${s.name} hängt schon unter einer Holding.`;
  if (state.exits.some((e) => e.startupId === s.id && e.status === "open")) return "Während eines Verkaufs hängst du nichts um.";
  if (state.cash < HOLDING.assign) return `Der Notar kostet ${eur(HOLDING.assign)}.`;
  return null;
}

/** Private companies that could move under a holding. */
export function assignable(state: GameState): Startup[] {
  return state.startups.filter((s) => s.status === "active" && s.stake > 0 && !s.corporate && !holdingOf(state, s.id));
}

export type HoldingAction = Extract<GameAction, { type: "holding" }>;

export function playHolding(ctx: Ctx, action: HoldingAction): void {
  const state = ctx.state;
  if (action.move === "found") {
    const variant = action.variant;
    const why = holdingBlocker(state, variant);
    if (why) ctx.fail(why);
    const lu = variant === "lu";
    const notary = lu ? LUX.notary : HOLDING.notary;
    const capital = lu ? LUX.capital : HOLDING.capital;
    ctx.spend("holding", lu ? "Notar in Luxemburg: Holding gründen" : "Notar: Holding gründen", lu ? LUX.days : HOLDING.days);
    state.cash -= notary + capital;
    const list = holdingList(state);
    const name =
      variant === "family" && !list.some((h) => h.name === FAMILY_NAME)
        ? FAMILY_NAME
        : ((lu ? LUX_NAMES : HOLDING_NAMES).find((n) => !list.some((h) => h.name === n)) ?? `Beteiligungs GmbH ${list.length + 1}`);
    const first = !list.some((h) => h.buyer) && !lu;
    list.push({
      id: ctx.id("h"),
      name,
      since: state.month,
      cash: capital,
      capital,
      einlage: 0,
      profit: 0,
      companies: [],
      ...(first ? { buyer: true } : {}),
      ...(variant === "family" ? { family: true } : {}),
      ...(lu ? { lux: { substance: false } } : {}),
    });
    ctx.lesson("holdingprivileg");
    if (variant === "family") ctx.lesson("familienholding");
    if (lu) ctx.lesson("hinzurechnung");
    const what = lu
      ? `Ohne Substanz vor Ort (Büro, Geschäftsführer) rechnet das Finanzamt ihre passiven Erträge dir privat zu (Hinzurechnungsbesteuerung): Schalte unter Holding › Struktur Substanz ein, ${eur(LUX.substance)} im Monat.`
      : variant === "family"
        ? "Sie steht oben: Hänge deine anderen Holdings unter Holding › Struktur darunter. Schütten sie an die Familienholding aus, sind 95 % steuerfrei (§ 8b KStG), und das Geld arbeitet hier weiter, in Immobilien, im Depot oder in deinem Konsum."
        : `${first ? "Neue Beteiligungen kaufst du ab jetzt über sie. " : ""}Verkauft die Holding eine Beteiligung, sind 95 % des Gewinns steuerfrei (§ 8b KStG), effektiv rund 1,5 % Steuer statt rund 28 % privat. Das Geld bleibt in der Holding und arbeitet dort weiter. Erst wenn sie an dich ausschüttet, kostet es Abgeltungsteuer. Bestehende Anteile hängst du unter Holding › Struktur um.`;
    ctx.mail({
      kind: "system",
      from: lu ? "Notariat Me Weber, Luxemburg" : "Notariat Dr. Albers",
      subject: `${name} eingetragen`,
      body: `Die ${name} ist gegründet: ${eur(notary)} für Notar und Register, ${eur(capital)} Stammkapital liegen auf ihrem Konto. ${what}`,
    });
    return;
  }
  const h = holdingList(state).find((x) => x.id === action.holdingId);
  if (!h) ctx.fail("Diese Holding gibt es nicht.");
  switch (action.move) {
    case "assign": {
      const s = state.startups.find((x) => x.id === action.startupId);
      if (!s) ctx.fail("Diese Firma gibt es nicht.");
      const why = assignBlocker(state, s);
      if (why) ctx.fail(why);
      ctx.spend("holding", `Einbringung ${s.name}`, HOLDING.assignDays);
      state.cash -= HOLDING.assign;
      contribute(state, h, s);
      ctx.lesson("einbringung");
      ctx.mail({
        kind: "system",
        from: "Notariat Dr. Albers",
        subject: `${s.name} hängt jetzt unter der ${h.name}`,
        body: `Deine Anteile an ${s.name} (heute rund ${eur(stakeValue(s))} wert, gekauft für ${eur(s.playerCost ?? 0)}) gehören jetzt der ${h.name}. Eingebracht zum Buchwert: Heute fällt keine Steuer an. Aber: Verkauft die Holding innerhalb von 7 Jahren, wird der Gewinn bis heute nachträglich privat versteuert, jedes volle Jahr ein Siebtel weniger (Sperrfrist, § 22 UmwStG).`,
      });
      return;
    }
    case "family": {
      if (h.family) {
        if (holdingsOf(state).some((x) => x.parent === h.id)) ctx.fail("Unter der Familienholding hängen noch andere Holdings.");
        delete h.family;
        return;
      }
      if (h.zwischen) ctx.fail("Die Zwischenholding hält deine Firmen und trennt die Haftung. Als Familienholding nimmst du eine eigene Holding darüber.");
      if (h.parent) ctx.fail("Eine Holding, die unter einer anderen hängt, kann nicht oben stehen.");
      if (holdingsOf(state).some((x) => x.family)) ctx.fail("Eine Familienholding hast du schon.");
      h.family = true;
      ctx.lesson("familienholding");
      return;
    }
    case "attach": {
      const why = attachBlocker(state, h);
      if (why) ctx.fail(why);
      const family = holdingList(state).find((x) => x.family)!;
      ctx.spend("holding", `Einbringung ${h.name}`, HOLDING.assignDays);
      state.cash -= HOLDING.assign;
      h.parent = family.id;
      // Anteilstausch zum Buchwert (§ 21 UmwStG): what you put into it counts as your contribution to the family holding.
      addEinlage(state, family, h.capital + Math.max(0, h.einlage));
      ctx.lesson("familienholding");
      ctx.mail({
        kind: "system",
        from: "Notariat Dr. Albers",
        subject: `${h.name} hängt jetzt unter der ${family.name}`,
        body: `Deine Anteile an der ${h.name} gehören jetzt der ${family.name}, eingebracht zum Buchwert: Heute fällt keine Steuer an. Schüttet die ${h.name} aus, geht das Geld an die ${family.name}: Von Gewinnen bleiben 95 % steuerfrei (§ 8b KStG, rund 1,5 % Steuer). Erst wenn die Familienholding an dich ausschüttet, kostet es Abgeltungsteuer.`,
      });
      return;
    }
    case "substance": {
      if (!h.lux) ctx.fail("Substanz braucht nur eine Holding im Ausland.");
      playLux(ctx, h.lux.substance ? { type: "luxemburg", move: "aufgeben", holdingId: h.id } : { type: "luxemburg", move: "leitung", holdingId: h.id, wer: "vorort" });
      return;
    }
    case "buyer": {
      const on = !h.buyer;
      for (const x of holdingList(state)) delete x.buyer;
      if (on) h.buyer = true;
      return;
    }
    case "deposit": {
      const amount = Math.round(action.amount ?? 0);
      if (amount <= 0) ctx.fail("Wie viel willst du einlegen?");
      if (state.cash < amount) ctx.fail("So viel liegt nicht auf deinem Konto.");
      state.cash -= amount;
      h.cash += amount;
      addEinlage(state, h, amount);
      fluss(state, "p", h.id, amount, "Einlage");
      return;
    }
    case "transfer": {
      const amount = Math.round(action.amount ?? 0);
      const to = holdingList(state).find((x) => x.id === action.toId);
      if (!to || to.id === h.id) ctx.fail("An welche deiner anderen Holdings soll das Geld gehen?");
      if (amount <= 0) ctx.fail("Wie viel soll überwiesen werden?");
      if (h.cash < amount) ctx.fail(`Auf dem Konto der ${h.name} liegen nur ${eur(Math.max(0, h.cash))}.`);
      // No mail: the accounts show it at once, and the inbox stays for things that need you.
      transferBetween(state, h, to, amount);
      return;
    }
    case "trade": {
      tradeInHolding(state, h, action.assetId!, Math.round(action.amount ?? 0), ctx.fail);
      ctx.lesson("holdingprivileg");
      return;
    }
    case "distribute": {
      const amount = Math.round(action.amount ?? 0);
      if (amount <= 0) ctx.fail("Wie viel soll die Holding ausschütten?");
      if (amount > distributable(h)) ctx.fail(`Ausschütten kann die Holding höchstens ${eur(distributable(h))}: Rücklagen und deine Einlagen, das Stammkapital bleibt.`);
      const r = distribute(state, h.id, amount);
      ctx.lesson("holdingprivileg");
      if (r.to) {
        ctx.lesson("familienholding");
        ctx.mail({
          kind: "system",
          from: h.name,
          subject: `Ausschüttung an die ${r.to}`,
          body: `Die ${h.name} hat ${eur(amount)} an die ${r.to} ausgeschüttet. ${r.taxable > 0 ? `Davon ${eur(r.taxable)} aus Gewinnen: 95 % sind steuerfrei (§ 8b KStG), die ${r.to} zahlt rund ${eur(r.tax)} mit dem nächsten Bescheid. ` : ""}${amount - r.taxable > 0 ? `${eur(amount - r.taxable)} sind Einlagen, die kommen steuerfrei zurück. ` : ""}Das Geld liegt jetzt in der ${r.to}: Dort kannst du es anlegen, Immobilien kaufen oder an dich ausschütten.`,
        });
        return;
      }
      ctx.mail({
        kind: "system",
        from: h.name,
        subject: "Ausschüttung an dich",
        body: `Die ${h.name} hat ${eur(amount)} an dich ausgeschüttet. ${r.taxable > 0 ? `Davon ${eur(r.taxable)} aus Gewinnen: Die Holding behält ${eur(r.tax)} Steuer ein und führt sie ab. ` : ""}${amount - r.taxable > 0 ? `${eur(amount - r.taxable)} sind deine Einlagen, die kommen steuerfrei zurück. ` : ""}Auf deinem Konto: ${eur(r.net)}.`,
      });
      return;
    }
  }
}

/** Which holding pays for a move: the owner of the company, or the buying holding for a new purchase. */
export function payingHolding(state: GameState, action: GameAction): { id: string; startupId: string; fresh: boolean } | null {
  const holdings = holdingsOf(state);
  if (holdings.length === 0) return null;
  let target: string | undefined;
  let fresh = false;
  switch (action.type) {
    case "invest":
    case "buyout":
    case "takeover":
    case "diligence":
      target = action.startupId;
      fresh = true;
      break;
    case "acquire":
    case "examine": {
      // An add-on belongs to its platform: whoever owns the platform pays.
      const addon = state.mna?.addons.find((a) => a.id === action.targetId);
      target = addon ? addon.platformId : action.targetId;
      fresh = !addon;
      break;
    }
    case "buyShares":
      target = state.shareOffers.find((o) => o.id === action.offerId)?.startupId;
      break;
    case "anteile":
    case "abfinden":
      target = action.startupId;
      break;
    case "round":
      target = state.rounds.find((r) => r.id === action.roundId)?.startupId;
      break;
    case "platform":
      target = action.startupId;
      break;
    case "rivale":
      if (action.pay === "du") target = action.startupId;
      break;
    default:
      return null;
  }
  if (!target) return null;
  const owner = holdings.find((h) => h.companies.includes(target));
  if (owner) return owner.cash > 0 ? { id: owner.id, startupId: target, fresh: false } : null;
  const wanted = "payer" in action ? action.payer : undefined;
  const buyer = fresh ? holdings.find((h) => (wanted === undefined ? h.buyer : h.id === wanted)) : undefined;
  return buyer ? { id: buyer.id, startupId: target, fresh: true } : null;
}

/** What the bank would still lend on this owner's depot, up to four fifths of the limit: beyond that a small dip already triggers a call. */
function depotFuer(state: GameState, owner: string): Pick<Buyers["list"][number], "depot"> {
  const rahmen = kreditRahmen(state, owner);
  const kredit = Math.round(state.market.kredit?.[owner]?.balance ?? 0);
  const frei = Math.floor(rahmen * 0.8 - kredit);
  return frei >= 1_000 ? { depot: { frei, kredit, grenze: Math.floor(rahmen * BANK.nachschuss), zins: BANK.zins[state.market.regime] } } : {};
}

/** Who can buy a new company: you or one of your holdings, and who does unless you choose. */
export function buyersOf(state: GameState): Buyers {
  const holdings = holdingsOf(state);
  return {
    list: [{ id: "p", name: "Du privat", cash: Math.floor(state.cash), ...depotFuer(state, "p") }, ...holdings.map((h) => ({ id: h.id, name: h.name, cash: Math.floor(h.cash), ...depotFuer(state, h.id) }))],
    start: holdings.find((h) => h.buyer)?.id ?? "p",
  };
}

/** An add-on: the platform's owner pays, there is no choice. */
export function addonBuyers(state: GameState, platformId: string): Buyers {
  const owner = holdingOf(state, platformId);
  const all = buyersOf(state).list;
  return owner ? { list: all.filter((b) => b.id === "p" || b.id === owner.id), start: owner.id, fixed: true } : { list: all.slice(0, 1), start: "p", fixed: true };
}

/** More shares of a company you already hold: its holding pays, or for a private stake you choose. */
export function shareBuyers(state: GameState, startupId: string): Buyers {
  return holdingOf(state, startupId) ? addonBuyers(state, startupId) : { ...buyersOf(state), start: "p" };
}

/**
 * A holding pays for more shares of a private stake: the whole stake moves under it first
 * (book value, no tax today), so the company has one owner. Returns the state to play on.
 */
export function bringIn(state: GameState, action: GameAction, holdingId: string): { state: GameState; blocker: string | null } {
  const startupId =
    action.type === "anteile" || action.type === "abfinden"
      ? action.startupId
      : action.type === "buyShares"
      ? state.shareOffers.find((o) => o.id === action.offerId)?.startupId
      : action.type === "round" && action.take !== "none"
        ? state.rounds.find((r) => r.id === action.roundId)?.startupId
        : action.type === "rivale" && action.pay === "du"
          ? action.startupId
          : undefined;
  if (!startupId || holdingOf(state, startupId)) return { state, blocker: null };
  const next = structuredClone(state);
  const s = next.startups.find((x) => x.id === startupId);
  const h = holdingList(next).find((x) => x.id === holdingId);
  if (!s || !h || s.status !== "active" || s.corporate) return { state, blocker: null };
  if (next.exits.some((e) => e.startupId === s.id && e.status === "open")) return { state, blocker: "Während eines Verkaufs hängst du nichts um. Zahl privat oder warte ab." };
  contribute(next, h, s);
  return { state: next, blocker: null };
}

export interface Buyers {
  list: { id: string; name: string; cash: number; depot?: { frei: number; kredit: number; /** Kreditsumme, ab der die Bank Geld nachverlangt. */ grenze: number; zins: number } }[];
  start: string;
  fixed?: boolean;
}

/**
 * Plays a purchase with the holding's money first: its account and yours are
 * pooled for the move, the holding pays what it can, you put in the rest.
 * A new company bought this way belongs to the holding.
 */
export function playWithHolding<R>(state: GameState, payer: { id: string; startupId: string; fresh: boolean }, play: (s: GameState) => { state: GameState; result: R }): { state: GameState; result: R } {
  const list = holdingsOf(state);
  const held = list.find((h) => h.id === payer.id)!.cash;
  const pooled: GameState = { ...state, cash: state.cash + held, holdings: list.map((h) => ({ ...h, companies: [...h.companies], cash: h.id === payer.id ? 0 : h.cash })) };
  const out = play(pooled);
  const next = out.state;
  const spent = state.cash + held - next.cash;
  const fromHolding = Math.max(0, Math.min(spent, held));
  const h = holdingList(next).find((x) => x.id === payer.id)!;
  h.cash += held - fromHolding;
  next.cash -= held - fromHolding;
  const own = Math.max(0, spent - fromHolding);
  // Die Anreise zum Kauf hat dann die Holding bezahlt, nicht du.
  if (own === 0) next.reisen = state.reisen;
  if (own > 0) fluss(next, "p", h.id, own, "Zuschuss zu einem Kauf");
  const s = next.startups.find((x) => x.id === payer.startupId);
  if (payer.fresh) {
    if (s && s.status === "active" && s.stake > 0 && !holdingOf(next, s.id)) {
      h.companies.push(s.id);
      addEinlage(next, h, own);
    }
  } else addEinlage(next, h, own);
  return out;
}

/** Companies bought under an intermediate holding hang below it. */
export function attachBought(state: GameState): void {
  if (!state.holdco || !state.holdings) return;
  const zh = state.holdings.find((h) => h.zwischen);
  if (!zh) return;
  for (const s of state.startups.filter((x) => x.status === "active" && x.lbo && !holdingOf(state, x.id))) {
    zh.companies.push(s.id);
    addEinlage(state, zh, Math.max(0, Math.round(s.playerCost ?? 0)));
  }
}

/** December: bookkeeping and annual accounts of every holding (you pay in if its account is short). */
export function holdingsMonth(state: GameState, calMonth: number, notes: string[]): void {
  if (calMonth !== 11 || !state.holdings) return;
  for (const h of state.holdings) {
    const cost = h.lux ? LUX.upkeep : HOLDING.upkeep;
    if (h.cash < cost) {
      state.cash -= cost;
      addEinlage(state, h, cost);
      fluss(state, "p", h.id, cost, "Jahresabschluss");
    } else h.cash -= cost;
    h.profit -= cost;
    book(state, h.id, "hcost", -cost);
  }
  if (state.holdings.length > 0) notes.push(`Jahresabschluss deiner Holdings: ${eur(state.holdings.reduce((a, h) => a + (h.lux ? LUX.upkeep : HOLDING.upkeep), 0))} für Buchhaltung und Abschluss.`);
}

// ---------------------------------------------------------------------------
// Depot der Holding: Aktienfonds zu 80 % steuerfrei, Zinsen voll steuerpflichtig
// ---------------------------------------------------------------------------

/** Share of a gain or payout taxed in the holding: equity funds 20 %, interest and bonds in full. */
export const depotShare = (id: AssetId) => (id === "tech" || id === "dividenden" ? 1 - TAX.fundFree : 1);

export function depotValue(state: GameState, h: HoldingCo): number {
  // Strategic stakes in listed companies the holding holds count as securities too (stakes.ts).
  return ASSETS.reduce((sum, a) => sum + (h.depot?.units[a.id] ?? 0) * state.market.prices[a.id], 0) + stakesValue(state.market, h.id);
}

/** Buys (amount > 0) or sells (amount < 0) in the holding's depot. */
export function tradeInHolding(state: GameState, h: HoldingCo, id: AssetId, amount: number, fail: (m: string) => never): void {
  if (!ASSETS.some((a) => a.id === id) || amount === 0) fail("Diese Anlage gibt es nicht.");
  const price = state.market.prices[id];
  const depot = (h.depot ??= { units: {}, invested: {} });
  if (amount > 0) {
    const fee = Math.max(1, Math.round(amount * TRADE_FEE));
    if (h.cash < amount + fee) fail(`So viel Geld hat die ${h.name} nicht.`);
    h.cash -= amount + fee;
    h.profit -= fee;
    depot.units[id] = (depot.units[id] ?? 0) + amount / price;
    depot.invested[id] = (depot.invested[id] ?? 0) + amount;
    return;
  }
  const units = depot.units[id] ?? 0;
  const held = units * price;
  const sell = Math.min(-amount, held);
  if (sell <= 0) fail(`Davon hält die ${h.name} nichts.`);
  const fee = Math.max(1, Math.round(sell * TRADE_FEE));
  const share = sell / held;
  const gain = sell - fee - (depot.invested[id] ?? 0) * share;
  const tax = book(state, h.id, "hdepot", gain, depotShare(id));
  h.cash += sell - fee;
  h.profit = Math.round(h.profit + gain - tax);
  depot.units[id] = units * (1 - share);
  depot.invested[id] = (depot.invested[id] ?? 0) * (1 - share);
  if ((depot.units[id] ?? 0) < 1e-6) {
    delete depot.units[id];
    delete depot.invested[id];
  }
  ausgleich(state, h.id);
}

/** Interest and dividends in the holdings' depots, at the prices before this month's move (like the private depot). */
export function holdingDepotPayouts(state: GameState, month: number): void {
  for (const h of state.holdings ?? []) {
    if (!h.depot) continue;
    for (const a of ASSETS) {
      const value = (h.depot.units[a.id] ?? 0) * state.market.prices[a.id];
      if (a.yield <= 0 || a.payEvery <= 0 || month % a.payEvery !== 0 || value <= 0) continue;
      const amount = (value * a.yield * a.payEvery) / 12;
      const tax = book(state, h.id, "hdepot", amount, depotShare(a.id));
      h.cash += amount;
      h.profit = Math.round(h.profit + amount - tax);
    }
  }
}
