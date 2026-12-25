import { CFO_NAME } from "./diligence";
import { fundDistribute, fundId, fundsOf, investing, investingFund, investingFundRead, logFundDeal } from "./funds";
import { bankRate, mnaRandom, structureDeal } from "./lbo";
import { DD_COST, DD_MODULES, type DdModule } from "./mna-config";
import { between, DD_LABEL, eur, generateFindings, mio, pickOf, priceAfterFindings, roundTo, times, type Ctx } from "./mna-core";
import { ownerAnswer, TAKEOVER } from "./takeover";
import { roundsFor } from "./negotiation";
import { rivalDef, rivalRecord, rivalsIn, rivalsOf } from "./rivals";
import { book, holdingsOf, TAX, withhold } from "./tax";
import { FUND_MAX_DEAL } from "./config";
import type { Finding, GameState, IncomeLines, Regime, TakeoverTerms } from "./types";
import { rang } from "./ruf";

// Konsortial-Buyouts (Club Deals): Ab hohem Ruf und Vermögen bietet eine Bank
// oder ein großer Fonds einen Platz im Konsortium für eine Firma mit 100 bis
// 800 Mio. € Unternehmenswert an. Du wählst die Rolle (Co-Investor oder Lead),
// prüfst mit der CFO, verhandelst am Tisch, finanzierst mit Akquisitionskredit
// und hältst die Firma mit den Partnern bis zum Exit. Der Erlös wird nach
// Anteilen verteilt; der Lead bekommt Gebühren und mehr Einfluss.

export const CONSORTIUM = {
  reputation: 75,
  worth: 25_000_000,
  ev: [100_000_000, 800_000_000] as [number, number],
  /** The biggest deal offered is about this many times your net worth. */
  evPerWorth: 10,
  multiple: [8, 11] as [number, number],
  /** A teaser stays open this long; then the sponsor asks the next investor. */
  teaserMonths: 2,
  cooldown: 5,
  chance: 0.35,
  maxHeld: 3,
  /** Your share of the equity: co-investor or lead. */
  coShare: [5, 24] as [number, number],
  leadShare: [25, 50] as [number, number],
  leadReputation: 85,
  /** Your fund can put in up to as much as you, within its per-deal limit. */
  fundRatio: 1,
  /** Acquisition loan: at most this many times EBITDA and this share of the price. */
  bankLeverage: 4.5,
  bankShare: 0.6,
  /** Fees of the lead: once at closing (share of the price) and every year (share of the price). */
  leadFee: 0.01,
  monitoring: 0.0025,
  /** Share of EBITDA that ends up as free cash flow before interest. */
  cashConversion: 0.55,
  /** From this stake a co-investor gets a board seat; from `block` a veto on major decisions. */
  seatPct: 20,
  block: 25,
  /** Months before the lead may sell; the sponsor sells after `sponsorExit` months. */
  holdMin: 36,
  sponsorExit: 66,
  /** A co-investor may sell his stake to the sponsor after this many months, at a discount. */
  secondaryFrom: 12,
  secondaryDiscount: 0.15,
  conflictFrom: 24,
  conflictChance: 0.05,
  decisionEvery: 6,
  rivalChance: 0.4,
  ipoMin: 250_000_000,
  exitCost: 0.02,
  ipoCost: 0.05,
  /** DD for a deal this size costs a fraction of a small deal's rates. */
  ddScale: 0.15,
  /** Unfound problems surface this many months after closing. */
  surfaceAfter: 3,
  days: { join: 1, dd: 2, offer: 1, sign: 2, exit: 2, sell: 1, raise: 2, fokus: 1 },
  /** Buying more from the partners: first after `raiseFrom` months, then every `raiseEvery`, at most `raiseMax` points at once. */
  raiseFrom: 6,
  raiseEvery: 6,
  raiseMax: 25,
  /** From this house share you lead, whoever led before. */
  control: 50,
  /** Partners' goodwill at the start, 0..100. */
  laune: 60,
} as const;

/** Exit and valuation multiple relative to the entry multiple, by market climate. */
export const CLUB_REGIME: Record<Regime, { multiple: number; growth: number }> = {
  boom: { multiple: 1.08, growth: 0.03 },
  normal: { multiple: 1, growth: 0 },
  weak: { multiple: 0.92, growth: -0.03 },
  crash: { multiple: 0.82, growth: -0.08 },
};

/** Where the lead steers the company: money into growth, or into the debt. */
export type ClubFokus = "wachstum" | "ausgewogen" | "schulden";
export const FOKUS: Record<ClubFokus, { title: string; text: string; growth: number; cash: number }> = {
  wachstum: { title: "Wachstum", text: "Rund 2,5 % mehr EBITDA im Jahr, dafür geht ein Drittel des Cashflows in Leute und Technik statt in den Kredit. Lohnt sich in guten Jahren, in schwachen verpufft es.", growth: 0.025, cash: 0.65 },
  ausgewogen: { title: "Ausgewogen", text: "Die Firma läuft nach Plan, der Cashflow tilgt den Kredit.", growth: 0, cash: 1 },
  schulden: { title: "Schulden runter", text: "Ein Drittel mehr Geld in die Tilgung, dafür 1,5 % weniger EBITDA im Jahr. Schützt, wenn der Markt kippt.", growth: -0.015, cash: 1.3 },
};
/** How much a push for growth brings, by market climate. */
const FOKUS_KLIMA: Record<Regime, number> = { boom: 1.5, normal: 1, weak: 0, crash: -0.5 };

export type ClubRole = "lead" | "co";
export type ClubStatus = "teaser" | "dd" | "table" | "signing" | "held" | "exited" | "declined" | "lost" | "expired";
export type ClubTone = "follow" | "harder" | "softer";
export type ClubDecisionKind = "zukauf" | "recap" | "kosten" | "ceo";
export type ClubExitKind = "sale" | "ipo" | "tag" | "drag" | "secondary" | "sponsor" | "insolvency";

export interface ClubDecision {
  id: string;
  kind: ClubDecisionKind;
  month: number;
  /** Answer by the end of this month. */
  due: number;
  amount: number;
  /** What the partners want. */
  partner: string;
}

export interface ClubDeal {
  id: string;
  name: string;
  sector: string;
  /** Who sells: a group carving out a division, a family, or another fund. */
  seller: string;
  sellerKind: "konzern" | "familie" | "fonds";
  sellerPerson: string;
  sellerTitle: string;
  /** Who offers the seat: a bank or a large fund (the lead when you are co-investor). */
  sponsor: string;
  sponsorKind: "bank" | "pe";
  offered: number;
  due: number;
  ask: number;
  /** Annual EBITDA as the seller presents it. */
  ebitda: number;
  /** Planned growth of EBITDA per year. */
  growth: number;
  findings: Finding[];
  /** Hidden: the seller's lowest price. */
  pain: number;
  rival?: { id: string; max: number };
  status: ClubStatus;
  role?: ClubRole;
  /** Your share of the equity in percent; the fund's share on top. */
  share?: number;
  withFund?: boolean;
  fundShare?: number;
  fundId?: string;
  /** Who pays and receives: "p" or a holding id. */
  payer?: string;
  dd?: { modules: DdModule[]; cost: number };
  table?: { mood: number; rounds: { offer: number; counter?: number; say: string }[]; status: "open" | "agreed" | "walked" | "left"; agreed?: number };
  // After closing:
  price?: number;
  debt?: number;
  rate?: number;
  multiple?: number;
  since?: number;
  ebitdaNow?: number;
  /** What you and the fund paid in total (purchase and capital calls). */
  cost?: number;
  fundCost?: number;
  /** Equity value of the whole company (100 %), updated every month. */
  value?: number;
  seat?: boolean;
  decision?: ClubDecision;
  conflict?: { month: number; due: number; offer: number };
  conflictDone?: boolean;
  /** After a blocked sale the partner comes back in this month. */
  conflictBack?: number;
  /** Goodwill of the partners, 0..100 (missing: CONSORTIUM.laune). */
  laune?: number;
  fokus?: ClubFokus;
  fokusSeit?: number;
  /** Month of the last purchase from the partners. */
  raised?: number;
  /** The company at closing, to show where the value came from. */
  start?: { ebitda: number; debt: number; klima: number; value: number };
  history?: { month: number; value: number }[];
  /** Fees you earned as lead. */
  fees?: number;
  exit?: { month: number; kind: ClubExitKind; ev: number; equity: number; mine: number; fund: number; moic: number };
  log: string[];
}

export interface ClubState {
  /** No new teaser before this month. */
  next: number;
  deals: ClubDeal[];
}

export type ConsortiumAction =
  | { type: "consortium"; dealId: string; move: "join"; role: ClubRole; share: number; fund?: boolean; payer?: string }
  | { type: "consortium"; dealId: string; move: "dd"; modules: DdModule[] }
  | { type: "consortium"; dealId: string; move: "offer"; price?: number; tone?: ClubTone }
  | { type: "consortium"; dealId: string; move: "accept" | "leave" | "decline" | "sell" }
  /** `payer`: who pays after all ("p" or a holding), instead of the one named at the pledge. */
  | { type: "consortium"; dealId: string; move: "sign"; payer?: string }
  | { type: "consortium"; dealId: string; move: "raise"; pct: number }
  | { type: "consortium"; dealId: string; move: "fokus"; fokus: ClubFokus }
  | { type: "consortium"; dealId: string; move: "decide"; choice: string }
  | { type: "consortium"; dealId: string; move: "conflict"; choice: "tag" | "buy" | "block" }
  | { type: "consortium"; dealId: string; move: "exit"; kind: "sale" | "ipo" };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const p0 = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

// ---------------------------------------------------------------------------
// Reine Regeln
// ---------------------------------------------------------------------------

/** Equity value of the whole company: EBITDA × multiple (with the market climate) minus net debt. */
export function clubEquity(ebitda: number, multiple: number, debt: number, regime: Regime): number {
  return Math.max(0, ebitda * multiple * CLUB_REGIME[regime].multiple - debt);
}

/**
 * Who gets what at the exit: the sale price minus debt and exit costs is
 * shared by stakes. You, your fund and the partners get the same price per
 * percent; the lead earned his extra with the fees before.
 */
export function exitSplit(input: { ev: number; debt: number; costShare: number; share: number; fundShare: number }): { equity: number; mine: number; fund: number; partners: number } {
  const equity = Math.max(0, input.ev * (1 - input.costShare) - input.debt);
  const mine = Math.round((equity * input.share) / 100);
  const fund = Math.round((equity * input.fundShare) / 100);
  return { equity: Math.round(equity), mine, fund, partners: Math.round(equity) - mine - fund };
}

/** The lead's fees: once at closing on the price, then every month on the price. */
export function leadFees(price: number, months: number): { closing: number; monthly: number; total: number } {
  const closing = Math.round(price * CONSORTIUM.leadFee);
  const monthly = Math.round((price * CONSORTIUM.monitoring) / 12);
  return { closing, monthly, total: closing + monthly * months };
}

/** Your new share when the others pay a capital call and you do not (dilution). */
export function diluted(share: number, equityBefore: number, call: number): number {
  if (equityBefore + call <= 0) return share;
  return Math.round(((share * equityBefore) / (equityBefore + call)) * 100) / 100;
}

/** House share: you and your fund together (counts for the veto and the board seat). */
export function houseShare(d: Pick<ClubDeal, "share" | "fundShare">): number {
  return (d.share ?? 0) + (d.fundShare ?? 0);
}

/** Share the partners still hold. */
export function partnerPct(d: Pick<ClubDeal, "share" | "fundShare">): number {
  return Math.max(0, Math.round((100 - houseShare(d)) * 100) / 100);
}

/** Nobody left to ask. */
export const allein = (d: Pick<ClubDeal, "share" | "fundShare">) => partnerPct(d) < 0.5;

const launeVon = (d: ClubDeal) => d.laune ?? CONSORTIUM.laune;

/** What the lead steers for: your choice as lead, otherwise the sponsor's style. */
export function fokusVon(d: ClubDeal, regime: Regime): ClubFokus {
  if (d.role === "lead") return d.fokus ?? "ausgewogen";
  if (regime === "weak" || regime === "crash") return "schulden";
  return d.sponsorKind === "pe" ? "wachstum" : "ausgewogen";
}

/**
 * Premium on the value per percent when you buy from the partners: control costs extra,
 * a rising company costs extra, offended partners too; in a weak market they need the money.
 */
export function raisePremium(d: ClubDeal, pct: number, regime: Regime): { total: number; gruende: { text: string; pct: number }[] } {
  const g: { text: string; pct: number }[] = [{ text: "Üblicher Aufschlag", pct: 0.08 }];
  const vorher = houseShare(d);
  if (vorher < CONSORTIUM.control && vorher + pct >= CONSORTIUM.control) g.push({ text: "Kontrolle wechselt zu dir", pct: 0.15 });
  const h = d.history ?? [];
  const alt = h[Math.max(0, h.length - 13)]?.value ?? 0;
  const trend = alt > 0 ? clamp(((d.value ?? 0) / alt - 1) * 0.3, 0, 0.15) : 0;
  if (trend >= 0.01) g.push({ text: "Der Wert ist zuletzt gestiegen", pct: Math.round(trend * 100) / 100 });
  const laune = clamp((CONSORTIUM.laune - launeVon(d)) / 250, -0.08, 0.2);
  if (Math.abs(laune) >= 0.01) g.push({ text: laune > 0 ? "Die Partner sind verärgert" : "Die Partner vertrauen dir", pct: Math.round(laune * 100) / 100 });
  if (regime === "weak") g.push({ text: "Schwacher Markt: Partner brauchen Geld", pct: -0.08 });
  if (regime === "crash") g.push({ text: "Krise: Partner müssen verkaufen", pct: -0.15 });
  return { total: Math.round(g.reduce((s, x) => s + x.pct, 0) * 100) / 100, gruende: g };
}

export function raisePrice(d: ClubDeal, pct: number, regime: Regime): number {
  return Math.round((((d.value ?? 0) * pct) / 100) * (1 + raisePremium(d, pct, regime).total));
}

/** Why you cannot buy more right now, or null. */
export function raiseBlocker(state: GameState, d: ClubDeal): string | null {
  if (d.status !== "held") return "Diese Firma hältst du nicht.";
  if (allein(d)) return "Dir gehört schon alles.";
  if (d.conflict) return "Erst den Verkaufswunsch des Partners klären.";
  const ab = d.raised !== undefined ? d.raised + CONSORTIUM.raiseEvery : (d.since ?? state.month) + CONSORTIUM.raiseFrom;
  const noch = ab - state.month;
  if (noch > 0) return d.raised !== undefined ? `Die Partner verkaufen erst in ${noch} ${noch === 1 ? "Monat" : "Monaten"} wieder.` : `In den ersten ${CONSORTIUM.raiseFrom} Monaten verkauft kein Partner. Noch ${noch} ${noch === 1 ? "Monat" : "Monate"}.`;
  return null;
}

/** Asking price after the problems the review found. */
export function clubAsk(d: ClubDeal): number {
  return roundTo(priceAfterFindings(d.ask, d.findings), 100_000);
}

/** The seller's lowest price: after found problems, never below a rival's top bid. */
export function clubPain(d: ClubDeal): number {
  const cut = clubAsk(d) / Math.max(1, d.ask);
  return roundTo(Math.max(d.pain * cut, d.rival?.max ?? 0), 100_000);
}

/** EBITDA as far as the found problems are priced in. */
export function knownEbitda(d: ClubDeal): number {
  return d.ebitda * (clubAsk(d) / Math.max(1, d.ask));
}

export function ddModuleCost(module: DdModule, ev: number): number {
  return roundTo(DD_COST[module].share * ev * CONSORTIUM.ddScale, 1000);
}

/** The financing as signed: acquisition loan in the company, fees, the equity everyone pays in. */
export function clubStructure(price: number, ebitda: number, regime: Regime, role: ClubRole) {
  const st = structureDeal(price, ebitda, { bank: CONSORTIUM.bankShare, vendor: 0, earnout: 0 }, regime, 100, CONSORTIUM.bankLeverage * ebitda);
  const lead = leadFees(price, 0).closing;
  const equity = price - st.bank + st.fees + lead;
  return { bank: st.bank, rate: bankRate(st.bank / Math.max(1, ebitda), regime), fees: st.fees, leadFee: lead, equity, leverage: st.bank / Math.max(1, ebitda), role };
}

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export function clubOf(state: GameState): ClubState {
  if (!state.consortium) state.consortium = { next: 0, deals: [] };
  return state.consortium;
}

export function clubRead(state: GameState): ClubState {
  return state.consortium ?? { next: 0, deals: [] };
}

/** Value of your stakes in held consortium companies (whoever holds them). */
export function consortiumValue(state: GameState): number {
  return clubRead(state).deals.reduce((sum, d) => sum + (d.status === "held" ? ((d.value ?? 0) * (d.share ?? 0)) / 100 : 0), 0);
}

export function clubUnlocked(state: GameState, worth: number): boolean {
  return rang(state) >= CONSORTIUM.reputation && worth >= CONSORTIUM.worth;
}

const OPEN: ClubStatus[] = ["teaser", "dd", "table", "signing"];

const TARGETS: { name: string; sector: string }[] = [
  { name: "Hellweg Antriebstechnik", sector: "Antriebe für Windkraft und Industrie" },
  { name: "Sander Logistik Gruppe", sector: "Kontraktlogistik" },
  { name: "Medicus Laborgruppe", sector: "Labordiagnostik" },
  { name: "Rheinkrone Verpackung", sector: "Lebensmittelverpackungen" },
  { name: "Falkner Gebäudeservice", sector: "Facility Services" },
  { name: "Ostsee Feinkost", sector: "Markenlebensmittel" },
  { name: "Vectra Sicherheitstechnik", sector: "Brandschutz und Sicherheit" },
  { name: "Lindgrün Pflegeheime", sector: "Pflege" },
  { name: "Kranich Software", sector: "Branchensoftware" },
  { name: "Meridian Dentalgruppe", sector: "Zahnarztpraxen" },
];
const SPONSORS: { name: string; kind: "bank" | "pe" }[] = [
  { name: "Hohenstein Private Equity", kind: "pe" },
  { name: "Northbridge Equity", kind: "pe" },
  { name: "Cornerstone Partners", kind: "pe" },
  { name: "Bankhaus Lindqvist & Söhne", kind: "bank" },
  { name: "Hanseatische Merchant Bank", kind: "bank" },
];
const SELLERS: { kind: ClubDeal["sellerKind"]; seller: (n: string) => string; person: string; title: string }[] = [
  { kind: "konzern", seller: () => "Weidmann AG (Abspaltung einer Sparte)", person: "Dr. Carsten Vogt", title: "Finanzvorstand der Weidmann AG" },
  { kind: "familie", seller: (n) => `Familie ${n.split(" ")[0]}`, person: "Elisabeth Brandauer", title: "Sprecherin der Eigentümerfamilie" },
  { kind: "fonds", seller: () => "Atlas Mittelstand Fonds (Secondary Buyout)", person: "Philipp Rausch", title: "Partner bei Atlas" },
];

/** A new teaser: target, seller, sponsor, hidden problems and maybe a rival bidder. */
export function drawClubDeal(state: GameState, worth: number, id: string, month: number): ClubDeal {
  const r = mnaRandom(state, `club|deal|${id}`);
  const taken = new Set(clubRead(state).deals.map((d) => d.name));
  const free = TARGETS.filter((t) => !taken.has(t.name));
  const target = pickOf(r, free.length ? free : TARGETS);
  const top = clamp(worth * CONSORTIUM.evPerWorth, CONSORTIUM.ev[0], CONSORTIUM.ev[1]);
  const ask = roundTo(between(r, CONSORTIUM.ev[0], top), 5_000_000);
  const multiple = between(r, CONSORTIUM.multiple[0], CONSORTIUM.multiple[1]);
  const ebitda = roundTo(ask / multiple, 100_000);
  const margin = between(r, 0.1, 0.18);
  const sponsor = pickOf(r, SPONSORS);
  const seller = pickOf(r, SELLERS);
  const findings = generateFindings(r, { ev: ask, ebitda: ebitda / 12, topCustomer: between(r, 0.08, 0.25), revenue: ebitda / 12 / margin, grossMargin: between(r, 0.3, 0.5) });
  const pain = roundTo(ask * between(r, 0.88, 0.95), 100_000);
  const rivals = rivalsIn(state) ? rivalsOf(state) : [];
  const rival = rivals.length > 0 && r() < CONSORTIUM.rivalChance ? { id: pickOf(r, rivals).id, max: roundTo(ask * between(r, 0.9, 1.02), 100_000) } : undefined;
  return {
    id,
    name: target.name,
    sector: target.sector,
    seller: seller.seller(target.name),
    sellerKind: seller.kind,
    sellerPerson: seller.person,
    sellerTitle: seller.title,
    sponsor: sponsor.name,
    sponsorKind: sponsor.kind,
    offered: month,
    due: month + CONSORTIUM.teaserMonths,
    ask,
    ebitda,
    growth: Math.round(between(r, 0.02, 0.08) * 1000) / 1000,
    findings,
    pain,
    ...(rival ? { rival } : {}),
    status: "teaser",
    log: [],
  };
}

function dealOf(ctx: Ctx, id: string): ClubDeal {
  const d = clubOf(ctx.state).deals.find((x) => x.id === id);
  if (!d) ctx.fail("Dieses Konsortium gibt es nicht.");
  return d!;
}

function payerCashOf(state: GameState, payer: string): number {
  return payer === "p" ? state.cash : (holdingsOf(state).find((h) => h.id === payer)?.cash ?? 0);
}

function pay(state: GameState, payer: string, amount: number): void {
  const h = payer === "p" ? undefined : holdingsOf(state).find((x) => x.id === payer);
  if (h) h.cash -= amount;
  else state.cash -= amount;
}

/** The lead's fees go to whoever holds the stake: a holding taxes them as ordinary income. Returns what went to you privately. */
function feeIn(state: GameState, d: ClubDeal, amount: number): number {
  d.fees = (d.fees ?? 0) + amount;
  const h = d.payer && d.payer !== "p" ? holdingsOf(state).find((x) => x.id === d.payer) : undefined;
  if (h) {
    const tax = book(state, h.id, "hcost", amount);
    h.cash += amount;
    h.profit = Math.round(h.profit + amount - tax);
    return 0;
  }
  state.cash += amount;
  return amount;
}

/** Proceeds of a sale land with whoever paid: privately with § 17 EStG (assessed later), in a holding under § 8b KStG. */
function receive(state: GameState, d: ClubDeal, amount: number): void {
  const gain = amount - (d.cost ?? 0);
  const h = d.payer && d.payer !== "p" ? holdingsOf(state).find((x) => x.id === d.payer) : undefined;
  if (h) {
    const tax = book(state, h.id, "h8b", gain, gain > 0 ? TAX.taxable8b : 0);
    h.cash += amount;
    h.profit = Math.round(h.profit + gain - tax);
    return;
  }
  book(state, "p", "stake", gain, TAX.partial);
  state.cash += amount;
}

/** A payout during the holding period (dividend recap): withholding privately, § 8b in a holding. */
function receiveDividend(state: GameState, d: ClubDeal, amount: number): number {
  const h = d.payer && d.payer !== "p" ? holdingsOf(state).find((x) => x.id === d.payer) : undefined;
  if (h) {
    const tax = book(state, h.id, "hdiv", amount, (d.share ?? 0) >= 10 ? TAX.taxable8b : 1);
    h.cash += amount;
    h.profit = Math.round(h.profit + amount - tax);
    return amount - tax;
  }
  const tax = withhold(state, "dividend", amount);
  state.cash += amount - tax;
  return amount - tax;
}

function fundOfDeal(state: GameState, d: ClubDeal) {
  return d.fundId ? fundsOf(state).find((f) => fundId(f) === d.fundId) : undefined;
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

export function playConsortium(ctx: Ctx, a: ConsortiumAction): void {
  const state = ctx.state;
  const d = dealOf(ctx, a.dealId);
  switch (a.move) {
    case "decline": {
      if (d.status !== "teaser") ctx.fail("Du bist schon im Konsortium.");
      d.status = "declined";
      return;
    }
    case "join":
      return join(ctx, d, a.role, a.share, Boolean(a.fund), a.payer ?? "p");
    case "dd":
      return diligence(ctx, d, a.modules);
    case "offer":
      return offer(ctx, d, a.price, a.tone ?? "follow");
    case "accept": {
      const t = d.table;
      if (d.status !== "table" || !t || t.status !== "open") ctx.fail("Am Tisch liegt nichts zum Annehmen.");
      const last = t!.rounds[t!.rounds.length - 1];
      if (!last?.counter) ctx.fail("Es liegt noch kein Gegenangebot vor.");
      ctx.spend("consortium", `Handschlag ${d.name}`, CONSORTIUM.days.offer);
      agree(ctx, d, last!.counter!);
      return;
    }
    case "leave": {
      if (d.status !== "dd" && d.status !== "table" && d.status !== "signing") ctx.fail("Hier gibt es nichts zu verlassen.");
      d.status = "declined";
      if (d.table) d.table.status = "left";
      if (d.rival) loseToRival(ctx, d);
      d.log.push(`${state.month}: Ausgestiegen.`);
      return;
    }
    case "sign":
      return sign(ctx, d, a.payer);
    case "decide":
      return decide(ctx, d, a.choice);
    case "raise":
      return raise(ctx, d, a.pct);
    case "fokus": {
      if (d.status !== "held") ctx.fail("Diese Firma hältst du nicht.");
      if (d.role !== "lead") ctx.fail("Den Kurs bestimmt der Lead.");
      if (fokusVon(d, state.market.regime) === a.fokus) ctx.fail("Diesen Kurs fahrt ihr schon.");
      const noch = (d.fokusSeit ?? -99) + 12 - state.month;
      if (noch > 0) ctx.fail(`Ein Kurswechsel braucht Ruhe. Der nächste geht in ${noch} Monaten.`);
      ctx.spend("consortium", `Kurs von ${d.name}`, CONSORTIUM.days.fokus);
      d.fokus = a.fokus;
      d.fokusSeit = state.month;
      d.log.push(`${state.month}: Neuer Kurs: ${FOKUS[a.fokus].title}.`);
      return;
    }
    case "conflict":
      return conflict(ctx, d, a.choice);
    case "exit": {
      if (d.status !== "held") ctx.fail("Diese Firma hältst du nicht.");
      if (d.role !== "lead") ctx.fail("Über den Verkauf entscheidet der Lead. Als Co-Investor kannst du deinen Anteil an den Partner verkaufen.");
      if (!allein(d) && state.month - (d.since ?? 0) < CONSORTIUM.holdMin) ctx.fail(`Vor ${CONSORTIUM.holdMin} Monaten Haltedauer verkauft das Konsortium nicht; das haben die Partner so vereinbart.`);
      if (a.kind === "ipo" && !ipoOpen(state, d)) ctx.fail(`Ein Börsengang geht erst ab ${mio(CONSORTIUM.ipoMin)} Unternehmenswert und nicht in einem schwachen Markt.`);
      ctx.spend("consortium", `${a.kind === "ipo" ? "Börsengang" : "Verkauf"} ${d.name}`, CONSORTIUM.days.exit);
      const r = mnaRandom(state, `club|exit|${d.id}|${state.month}`);
      const ev = currentEv(state, d) * (a.kind === "ipo" ? 1.08 : 1 + between(r, 0, 0.08));
      settleExit(ctx, d, a.kind, ev, a.kind === "ipo" ? CONSORTIUM.ipoCost : CONSORTIUM.exitCost);
      return;
    }
    case "sell": {
      if (d.status !== "held") ctx.fail("Diese Firma hältst du nicht.");
      if (d.role === "lead") ctx.fail("Als Lead verkaufst du die ganze Firma, nicht deinen Anteil.");
      if (state.month - (d.since ?? 0) < CONSORTIUM.secondaryFrom) ctx.fail(`Der Partner kauft Anteile frühestens nach ${CONSORTIUM.secondaryFrom} Monaten zurück.`);
      ctx.spend("consortium", `Anteil an ${d.name} verkaufen`, CONSORTIUM.days.sell);
      settleExit(ctx, d, "secondary", currentEv(state, d), CONSORTIUM.exitCost + CONSORTIUM.secondaryDiscount);
      return;
    }
  }
}

function join(ctx: Ctx, d: ClubDeal, role: ClubRole, shareIn: number, fund: boolean, payer: string): void {
  const state = ctx.state;
  if (d.status !== "teaser") ctx.fail("Diese Einladung ist nicht mehr offen.");
  if (role === "lead" && rang(state) < CONSORTIUM.leadReputation) ctx.fail(`Die Führung eines Konsortiums trauen dir die Partner ab Ruf ${CONSORTIUM.leadReputation} zu.`);
  const [lo, hi] = role === "lead" ? CONSORTIUM.leadShare : CONSORTIUM.coShare;
  const share = Math.round(Number(shareIn));
  if (!Number.isFinite(share) || share < lo || share > hi) ctx.fail(`Als ${role === "lead" ? "Lead" : "Co-Investor"} nimmst du ${lo} bis ${hi} % des Eigenkapitals.`);
  if (payer !== "p" && !holdingsOf(state).some((h) => h.id === payer)) ctx.fail("Diese Holding gibt es nicht.");
  ctx.spend("consortium", `Konsortium ${d.name}: Zusage`, CONSORTIUM.days.join);
  d.role = role;
  d.share = share;
  d.withFund = fund;
  d.payer = payer;
  d.status = "dd";
  d.due = state.month + 3;
  ctx.lesson("club_deal");
  d.log.push(`${state.month}: Zusage als ${role === "lead" ? "Lead" : "Co-Investor"} mit ${share} %.`);
}

function diligence(ctx: Ctx, d: ClubDeal, modules: DdModule[]): void {
  const state = ctx.state;
  if (d.status !== "dd") ctx.fail("Die Prüfung ist vorbei.");
  const picks = [...new Set(modules)].filter((m) => DD_MODULES.includes(m));
  const total = picks.reduce((s, m) => s + ddModuleCost(m, d.ask), 0);
  const mine = roundTo((total * (d.share ?? 0)) / 100, 1000);
  if (picks.length > 0) {
    if (payerCashOf(state, d.payer ?? "p") < mine) ctx.fail(`Dein Anteil an den Beraterkosten: ${eur(mine)}. So viel ist nicht da.`);
    ctx.spend("consortium", `Due Diligence ${d.name}`, CONSORTIUM.days.dd);
    pay(state, d.payer ?? "p", mine);
  }
  const found: Finding[] = [];
  for (const f of d.findings) {
    if (picks.includes(f.module)) {
      f.found = true;
      found.push(f);
    }
  }
  d.dd = { modules: picks, cost: mine };
  d.status = "table";
  d.table = { mood: TAKEOVER.startMood, rounds: [], status: "open" };
  ctx.lesson("club_deal");
  ctx.mail({
    kind: "deal",
    from: CFO_NAME,
    subject: `${d.name}: Ergebnis der Prüfung`,
    body:
      picks.length === 0
        ? "Ohne Prüfung gehen wir an den Tisch. Was wir nicht kennen, zahlen wir später mit."
        : `Geprüft: ${picks.map((m) => DD_LABEL[m].title).join(", ")}. ${found.length ? `Gefunden: ${found.map((f) => f.title).join("; ")}. Der Preis, den wir vertreten können, sinkt auf ${mio(clubAsk(d))}.` : "Nichts Wesentliches gefunden."} Dein Anteil an den Kosten: ${eur(mine)}.`,
  });
}

function counterOf(d: ClubDeal): number {
  const t = d.table;
  const last = t?.rounds[t.rounds.length - 1];
  return last?.counter ?? Math.max(clubAsk(d), roundTo(clubPain(d) * 1.02, 100_000));
}

export function clubRounds(d: ClubDeal): number {
  return roundsFor(TAKEOVER.rounds, d.table?.mood);
}

/** What the lead sponsor would put on the table this round (when you are co-investor). */
export function sponsorProposal(d: ClubDeal): number {
  const t = d.table;
  const counter = counterOf(d);
  const last = t?.rounds[t.rounds.length - 1];
  const base = last ? Math.round((last.offer + counter) / 2) : clubAsk(d) * 0.9;
  return roundTo(Math.min(counter, base), 100_000);
}

const TONE: Record<ClubTone, number> = { follow: 1, harder: 0.97, softer: 1.03 };

function offer(ctx: Ctx, d: ClubDeal, priceIn: number | undefined, tone: ClubTone): void {
  const t = d.table;
  if (d.status !== "table" || !t || t.status !== "open") ctx.fail("Die Verhandlung ist beendet.");
  if (t!.rounds.length >= clubRounds(d)) ctx.fail("Alle Runden sind gespielt. Nimm das letzte Gegenangebot an oder steh auf.");
  const ask = clubAsk(d);
  const price =
    d.role === "lead" ? roundTo(clamp(Number(priceIn) || ask, ask * 0.6, ask * 1.2), 100_000) : roundTo(clamp(sponsorProposal(d) * TONE[tone], ask * 0.6, ask * 1.2), 100_000);
  ctx.spend("consortium", `Verhandlung ${d.name}, Runde ${t!.rounds.length + 1}`, CONSORTIUM.days.offer);
  const counter = counterOf(d);
  const previous = t!.rounds[t!.rounds.length - 1];
  const terms = (p: number): TakeoverTerms => ({ price: p, vendor: 0, earnout: 0, pledge: false });
  const answer = ownerAnswer({
    ask,
    pain: clubPain(d),
    mood: t!.mood,
    offer: terms(price),
    counter: terms(counter),
    previous: previous ? terms(previous.offer) : undefined,
    last: t!.rounds.length + 1 >= clubRounds(d),
    pledged: false,
  });
  t!.mood = answer.mood;
  // Ein Konsortium kauft ohne Verkäuferdarlehen und Earn-out: diese Teile der Antwort fallen weg.
  const plain = answer.say.replace(/, Verkäuferdarlehen [^,]*, Earn-out (höchstens [^.,]*|keiner)/, "");
  const say = d.rival && !answer.accept && !answer.walk ? `${plain} Ein anderer Bieter ist noch im Rennen.` : plain;
  t!.rounds.push({ offer: price, ...(answer.counter ? { counter: answer.counter.price } : {}), say });
  ctx.lesson("verhandlung_uebernahme");
  if (answer.accept) agree(ctx, d, price);
  else if (answer.walk) {
    t!.status = "walked";
    d.status = "lost";
    if (d.rival) loseToRival(ctx, d);
    ctx.reputation(-1);
    ctx.mail({ kind: "deal", from: d.sellerPerson, subject: `${d.name}: Gespräche beendet`, body: `${answer.say} Wir verkaufen an jemand anderen.`, consortiumId: d.id });
  }
}

function agree(ctx: Ctx, d: ClubDeal, price: number): void {
  d.table!.status = "agreed";
  d.table!.agreed = price;
  d.table!.mood = Math.min(100, d.table!.mood + 6);
  d.status = "signing";
  d.due = ctx.state.month + 1;
  if (d.rival) {
    rivalRecord(ctx.state, d.rival.id).won += 1;
    d.log.push(`${ctx.state.month}: ${rivalDef(d.rival.id)?.name ?? "Der Rivale"} ausgestochen.`);
  }
  d.log.push(`${ctx.state.month}: Einigung bei ${mio(price)}.`);
}

function loseToRival(ctx: Ctx, d: ClubDeal): void {
  const rival = d.rival && rivalDef(d.rival.id);
  if (!rival) return;
  rivalRecord(ctx.state, rival.id).lost += 1;
  ctx.mail({ kind: "deal", from: d.sellerPerson, subject: `${d.name}: Zuschlag an ${rival.name}`, body: `${rival.name} übernimmt ${d.name} für ${mio(d.rival!.max)}. Danke für Ihr Interesse.`, consortiumId: d.id });
}

/** What the fund would put in next to you for a given equity: up to your own ticket, within its limit. */
export function clubFundAmount(state: GameState, mine: number, read = false): { amount: number; name: string; id: string } | null {
  const f = read ? investingFundRead(state) : investingFund(state);
  if (!f || !investing(state, f)) return null;
  const amount = Math.floor(Math.min(f.cash, f.size * FUND_MAX_DEAL, mine * CONSORTIUM.fundRatio) / 1000) * 1000;
  return amount > 0 ? { amount, name: f.name, id: fundId(f) } : null;
}

function sign(ctx: Ctx, d: ClubDeal, payerIn?: string): void {
  const state = ctx.state;
  if (d.status !== "signing" || !d.table?.agreed) ctx.fail("Es gibt noch keine Einigung zum Unterschreiben.");
  const price = d.table!.agreed!;
  const ebitda = knownEbitda(d);
  const st = clubStructure(price, ebitda, state.market.regime, d.role ?? "co");
  const mine = Math.round((st.equity * (d.share ?? 0)) / 100);
  const payer = payerIn ?? d.payer ?? "p";
  if (payer !== "p" && !holdingsOf(state).some((h) => h.id === payer)) ctx.fail("Diese Holding gibt es nicht.");
  if (payerCashOf(state, payer) < mine) ctx.fail(`Dein Anteil am Eigenkapital: ${mio(mine)}. ${payer === "p" ? "Auf deinem Konto" : "Bei der Holding"} liegen ${mio(payerCashOf(state, payer))}.`);
  ctx.spend("consortium", `Signing ${d.name}`, CONSORTIUM.days.sign);
  d.payer = payer;
  pay(state, payer, mine);
  let fundShare = 0;
  if (d.withFund) {
    const fund = clubFundAmount(state, mine);
    const f = fund && fundsOf(state).find((x) => fundId(x) === fund.id);
    if (fund && f) {
      fundShare = Math.round((fund.amount / st.equity) * 10000) / 100;
      f.cash -= fund.amount;
      f.invested += fund.amount;
      logFundDeal(state, f, { id: d.id, name: d.name }, fund.amount, "club");
      d.fundId = fund.id;
      d.fundCost = fund.amount;
      ctx.lesson("co_invest");
    }
  }
  d.fundShare = fundShare;
  d.price = price;
  d.debt = st.bank;
  d.rate = st.rate;
  // The price already contains today's market climate: without this a deal signed in a boom would gain value over night.
  const klima = CLUB_REGIME[state.market.regime].multiple;
  d.multiple = Math.round((price / Math.max(1, ebitda) / klima) * 1000) / 1000;
  d.ebitdaNow = ebitda;
  d.since = state.month;
  d.cost = mine;
  d.status = "held";
  d.seat = d.role === "lead" || houseShare(d) >= CONSORTIUM.seatPct;
  d.value = clubEquity(ebitda, d.multiple, st.bank, state.market.regime);
  d.start = { ebitda, debt: st.bank, klima, value: Math.round(d.value) };
  d.history = [{ month: state.month, value: Math.round(d.value) }];
  if (d.role === "lead") feeIn(state, d, st.leadFee);
  ctx.reputation(d.role === "lead" ? 2 : 1);
  ctx.lesson("lbo");
  d.log.push(`${state.month}: Unterschrieben. Kredit ${mio(st.bank)} (${times(st.leverage)} EBITDA), Eigenkapital ${mio(st.equity)}, dein Anteil ${mio(mine)}${fundShare > 0 ? `, Fonds ${p0(fundShare)}` : ""}.`);
  ctx.mail({
    kind: "deal",
    from: d.sponsor,
    subject: `${d.name}: Signing und Closing`,
    body: `Die Verträge sind unterschrieben. Kaufpreis ${mio(price)}, Akquisitionskredit ${mio(st.bank)} zu ${p0(Math.round(st.rate * 1000) / 10)}, Eigenkapital ${mio(st.equity)}. ${d.role === "lead" ? `Als Lead erhältst du die Transaktionsgebühr von ${mio(st.leadFee)} und künftig ${eur(leadFees(price, 0).monthly)} im Monat für die Betreuung.` : `${d.sponsor} führt als Lead; dein Anteil: ${d.share} %${d.seat ? " mit Sitz im Beirat" : ""}.`}`,
    consortiumId: d.id,
  });
}

export function currentEv(state: GameState, d: ClubDeal): number {
  return (d.ebitdaNow ?? d.ebitda) * (d.multiple ?? d.ask / d.ebitda) * CLUB_REGIME[state.market.regime].multiple;
}

function ipoOpen(state: GameState, d: ClubDeal): boolean {
  return currentEv(state, d) >= CONSORTIUM.ipoMin && (state.market.regime === "boom" || state.market.regime === "normal");
}

function settleExit(ctx: Ctx, d: ClubDeal, kind: ClubExitKind, ev: number, costShare: number): void {
  const state = ctx.state;
  const split = exitSplit({ ev, debt: d.debt ?? 0, costShare, share: d.share ?? 0, fundShare: d.fundShare ?? 0 });
  receive(state, d, split.mine);
  const f = fundOfDeal(state, d);
  let carry = 0;
  if (f && split.fund > 0) carry = fundDistribute(state, f, split.fund);
  const paid = d.cost ?? 0;
  const moic = paid > 0 ? split.mine / paid : 0;
  d.exit = { month: state.month, kind, ev: Math.round(ev), equity: split.equity, mine: split.mine, fund: split.fund, moic: Math.round(moic * 100) / 100 };
  d.status = "exited";
  delete d.decision;
  delete d.conflict;
  if (moic >= 2) ctx.reputation(2);
  else if (moic < 1) ctx.reputation(-1);
  const label: Record<ClubExitKind, string> = {
    sale: "Verkauf an einen Strategen",
    ipo: "Börsengang",
    tag: "Mitverkauf mit dem Partner",
    drag: "Verkauf auf Verlangen des Partners (Drag-along)",
    secondary: "Verkauf deines Anteils an den Partner",
    sponsor: `Verkauf durch ${d.sponsor}`,
    insolvency: "Insolvenz",
  };
  const text = `${label[kind]}: Unternehmenswert ${mio(ev)}, nach Schulden und Kosten ${mio(split.equity)} Eigenkapital. Dein Anteil (${p0(d.share ?? 0)}): ${mio(split.mine)}, ${times(Math.round(moic * 10) / 10)} deines Einsatzes.${split.fund > 0 ? ` Dein Fonds bekommt ${mio(split.fund)}${carry > 0 ? `, dein Carry daraus ${eur(carry)}` : ""}.` : ""}`;
  d.log.push(`${state.month}: ${text}`);
  ctx.mail({ kind: "exit", from: d.role === "lead" ? "Assistenz" : d.sponsor, subject: `${d.name}: ${label[kind]}`, body: text, consortiumId: d.id });
}

// ---------------------------------------------------------------------------
// Entscheidungen im Beirat und Streit mit den Partnern
// ---------------------------------------------------------------------------

export interface DecisionOption {
  id: string;
  label: string;
  text: string;
}

export function decisionText(d: ClubDeal, dec: ClubDecision): { title: string; text: string; options: DecisionOption[] } {
  const share = d.share ?? 0;
  switch (dec.kind) {
    case "zukauf": {
      const call = Math.round(dec.amount * 0.5);
      return {
        title: `Zukauf eines Wettbewerbers für ${mio(dec.amount)}`,
        text: `Das Management will einen kleineren Wettbewerber kaufen (12 % mehr EBITDA, zu 7,5× statt ${times(d.multiple ?? 0)}). Die Hälfte zahlt die Bank, die andere Hälfte schießen die Gesellschafter nach: ${mio(call)}, dein Teil ${mio((call * share) / 100)}.`,
        options: [
          { id: "pay", label: "Zustimmen und mitzahlen", text: "Du zahlst deinen Anteil nach, dein Prozentsatz bleibt." },
          { id: "skip", label: "Zustimmen, nicht mitzahlen", text: "Die anderen zahlen allein, dein Anteil wird verwässert." },
          { id: "block", label: "Ablehnen", text: "Als Lead oder ab 25 % ist der Zukauf damit vom Tisch, sonst wirst du überstimmt und verwässert." },
        ],
      };
    }
    case "recap":
      return {
        title: `Dividende auf Kredit (Recap) über ${mio(dec.amount)}`,
        text: `Die Bank leiht der Firma ${mio(dec.amount)} zusätzlich, das Geld geht sofort an die Gesellschafter, dein Teil ${mio((dec.amount * share) / 100)}. Die Schulden steigen, ein schwaches Jahr wird gefährlicher.`,
        options: [
          { id: "yes", label: "Zustimmen", text: "Geld jetzt, mehr Schulden in der Firma." },
          { id: "no", label: "Ablehnen", text: "Als Lead oder ab 25 % bleibt es dabei." },
        ],
      };
    case "kosten":
      return {
        title: "Effizienzprogramm",
        text: `Berater versprechen 6 % mehr EBITDA durch Einkauf, Standorte und Verwaltung. Kosten einmalig ${mio(dec.amount)}, finanziert über den Kredit.`,
        options: [
          { id: "yes", label: "Zustimmen", text: "Mehr Marge, einmalige Kosten." },
          { id: "no", label: "Ablehnen", text: "Alles bleibt, wie es ist." },
        ],
      };
    case "ceo":
      return {
        title: "Die Geschäftsführung wechselt",
        text: `Der CEO geht in den Ruhestand. Ein externer Top-Manager kostet ${mio(dec.amount)} Antrittsprämie und Gehalt, bringt aber Tempo. Die interne Lösung ist billig, aber ungewiss.`,
        options: [
          { id: "extern", label: "Externen CEO holen", text: "Mehr Wachstum, sicher." },
          { id: "intern", label: "Interne Lösung", text: "Kostet nichts; es kann gut gehen oder schiefgehen." },
        ],
      };
  }
}

/** Whether your answer decides: as lead always; as co-investor a veto from 25 %, and on the CEO with a board seat. */
export function yourCall(d: ClubDeal, kind: ClubDecisionKind, choice: string): boolean {
  if (d.role === "lead") return true;
  if (kind === "ceo") return Boolean(d.seat);
  return (choice === "block" || choice === "no") && houseShare(d) >= CONSORTIUM.block;
}

function decide(ctx: Ctx, d: ClubDeal, choice: string): void {
  const dec = d.decision;
  if (d.status !== "held" || !dec) ctx.fail("Im Beirat liegt gerade nichts zur Entscheidung.");
  const options = decisionText(d, dec!).options.map((o) => o.id);
  if (!options.includes(choice)) ctx.fail("Diese Antwort gibt es nicht.");
  applyDecision(ctx, d, dec!, choice, false);
}

function applyDecision(ctx: Ctx, d: ClubDeal, dec: ClubDecision, choice: string, lapsed: boolean): void {
  const state = ctx.state;
  const decisive = !lapsed && yourCall(d, dec.kind, choice);
  const pick = decisive ? choice : dec.partner;
  const yes = pick === "pay" || pick === "skip" || pick === "yes" || pick === "extern";
  const r = mnaRandom(state, `club|decide|${dec.id}`);
  let text = "";
  delete d.decision;
  switch (dec.kind) {
    case "zukauf": {
      if (!yes) {
        text = "Der Zukauf ist abgelehnt.";
        break;
      }
      const call = Math.round(dec.amount * 0.5);
      const mine = Math.round((call * (d.share ?? 0)) / 100);
      const payer = d.payer ?? "p";
      const wantsToPay = choice === "pay" && payerCashOf(state, payer) >= mine;
      const before = d.value ?? 0;
      d.ebitdaNow = (d.ebitdaNow ?? d.ebitda) * 1.12;
      d.debt = (d.debt ?? 0) + call;
      // The fund pays its own part; when it cannot, its share shrinks like anyone's.
      const fund = fundOfDeal(state, d);
      const fundPart = Math.round((call * (d.fundShare ?? 0)) / 100);
      if (fund && fundPart > 0) {
        if (fund.cash >= fundPart) {
          fund.cash -= fundPart;
          fund.invested += fundPart;
          d.fundCost = (d.fundCost ?? 0) + fundPart;
        } else d.fundShare = diluted(d.fundShare ?? 0, before, call);
      }
      if (wantsToPay) {
        pay(state, payer, mine);
        d.cost = (d.cost ?? 0) + mine;
        text = `Zukauf beschlossen. Du zahlst ${mio(mine)} nach, dein Anteil bleibt bei ${p0(d.share ?? 0)}.`;
      } else {
        // The others pay your part too: your stake shrinks by the new money you did not put in.
        d.share = diluted(d.share ?? 0, before, call);
        text = `Zukauf beschlossen${choice === "block" ? " gegen deine Stimme" : ""}. Ohne deine Nachzahlung sinkt dein Anteil auf ${p0(d.share)}.${choice === "pay" ? " Für die Nachzahlung fehlte das Geld." : ""}`;
        ctx.lesson("verwaesserung");
      }
      break;
    }
    case "recap": {
      if (!yes) {
        text = "Keine Dividende auf Kredit.";
        break;
      }
      d.debt = (d.debt ?? 0) + dec.amount;
      const mine = Math.round((dec.amount * (d.share ?? 0)) / 100);
      const net = receiveDividend(state, d, mine);
      const f = fundOfDeal(state, d);
      const fund = Math.round((dec.amount * (d.fundShare ?? 0)) / 100);
      if (f && fund > 0) fundDistribute(state, f, fund);
      text = `Recap beschlossen: ${mio(dec.amount)} neue Schulden, an dich ${mio(mine)} (nach Steuer ${mio(net)}).`;
      break;
    }
    case "kosten": {
      if (!yes) {
        text = "Kein Effizienzprogramm.";
        break;
      }
      d.debt = (d.debt ?? 0) + dec.amount;
      d.ebitdaNow = (d.ebitdaNow ?? d.ebitda) * 1.06;
      text = `Effizienzprogramm beschlossen: ${mio(dec.amount)} Kosten, 6 % mehr EBITDA.`;
      break;
    }
    case "ceo": {
      if (yes) {
        d.debt = (d.debt ?? 0) + dec.amount;
        d.growth = Math.round((d.growth + 0.015) * 1000) / 1000;
        text = "Ein externer CEO übernimmt. Das Wachstum zieht an.";
      } else {
        const good = r() < 0.5;
        d.growth = Math.round((d.growth + (good ? 0.005 : -0.01)) * 1000) / 1000;
        text = good ? "Die interne Lösung trägt: ein ruhiger, guter Übergang." : "Die interne Lösung holpert: Kunden werden unruhig, das Wachstum lässt nach.";
      }
      break;
    }
  }
  if (decisive && !allein(d)) d.laune = clamp(launeVon(d) + (pick === dec.partner ? 4 : pick === "skip" ? -6 : -12), 0, 100);
  const who = decisive ? "" : ` Entschieden hat ${d.sponsor}${lapsed ? " ohne deine Antwort" : ""}.`;
  d.log.push(`${state.month}: ${decisionText(d, dec).title}: ${text}${who}`);
  ctx.mail({ kind: "deal", from: d.role === "lead" ? "Assistenz" : d.sponsor, subject: `${d.name}: Beiratsbeschluss`, body: `${text}${who}`, consortiumId: d.id });
}

function conflict(ctx: Ctx, d: ClubDeal, choice: "tag" | "buy" | "block"): void {
  const state = ctx.state;
  const c = d.conflict;
  if (d.status !== "held" || !c) ctx.fail("Es gibt keinen Streit mit dem Partner.");
  const canBlock = d.role === "lead" || houseShare(d) >= CONSORTIUM.block;
  delete d.conflict;
  d.conflictDone = true;
  if (choice === "tag") {
    settleExit(ctx, d, "tag", c!.offer, CONSORTIUM.exitCost);
    return;
  }
  if (choice === "block") {
    if (!canBlock) {
      settleExit(ctx, d, "drag", c!.offer, CONSORTIUM.exitCost);
      return;
    }
    ctx.reputation(-1);
    d.laune = clamp(launeVon(d) - 25, 0, 100);
    d.conflictDone = false;
    d.conflictBack = state.month + 24;
    d.log.push(`${state.month}: Verkaufswunsch von ${d.sponsor} blockiert.`);
    ctx.mail({ kind: "deal", from: d.sponsor, subject: `${d.name}: Verkauf blockiert`, body: "Wir sind enttäuscht, respektieren aber den Vertrag. In zwei Jahren sprechen wir wieder darüber, und bis dahin wird es teurer, uns Anteile abzukaufen.", consortiumId: d.id });
    return;
  }
  const rest = partnerPct(d);
  const equity = Math.max(0, c!.offer * (1 - CONSORTIUM.exitCost) - (d.debt ?? 0));
  const price = Math.round((equity * rest) / 100);
  const payer = d.payer ?? "p";
  if (payerCashOf(state, payer) < price) ctx.fail(`Die Anteile des Partners (${p0(rest)}) kosten ${mio(price)}. So viel ist nicht da.`);
  ctx.spend("consortium", `Partner bei ${d.name} auskaufen`, CONSORTIUM.days.exit);
  pay(state, payer, price);
  d.cost = (d.cost ?? 0) + price;
  d.share = Math.round(((d.share ?? 0) + rest) * 100) / 100;
  d.role = "lead";
  d.seat = true;
  d.log.push(`${state.month}: Partner ausgekauft für ${mio(price)}. Du hältst jetzt ${p0(d.share)}.`);
  ctx.mail({ kind: "deal", from: d.sponsor, subject: `${d.name}: Wir steigen aus`, body: `Wir verkaufen Ihnen unsere ${p0(rest)} für ${mio(price)}. Ab jetzt führen Sie allein.`, consortiumId: d.id });
}

/** Buys shares from the partners. What it opens: a board seat, a veto, the lead. */
function raise(ctx: Ctx, d: ClubDeal, pctIn: number): void {
  const state = ctx.state;
  const no = raiseBlocker(state, d);
  if (no) ctx.fail(no);
  const rest = partnerPct(d);
  const pct = Math.min(Number(pctIn), rest);
  if (!Number.isFinite(pct) || pct <= 0 || pct > CONSORTIUM.raiseMax) ctx.fail(`Auf einmal gehen höchstens ${CONSORTIUM.raiseMax} Prozentpunkte.`);
  const before = houseShare(d);
  const fuehrt = d.role !== "lead" && before + pct >= CONSORTIUM.control;
  if (fuehrt && rang(state) < CONSORTIUM.leadReputation) ctx.fail(`Die Mehrheit geben dir die Partner erst ab Ruf ${CONSORTIUM.leadReputation}.`);
  const price = raisePrice(d, pct, state.market.regime);
  const payer = d.payer ?? "p";
  if (payerCashOf(state, payer) < price) ctx.fail(`${p0(pct)} kosten ${mio(price)}. ${payer === "p" ? "Auf deinem Konto" : "Bei der Holding"} liegen ${mio(payerCashOf(state, payer))}.`);
  ctx.spend("consortium", `Nachlegen bei ${d.name}`, CONSORTIUM.days.raise);
  pay(state, payer, price);
  d.cost = (d.cost ?? 0) + price;
  d.share = Math.round(((d.share ?? 0) + pct) * 100) / 100;
  d.raised = state.month;
  const neu: string[] = [];
  if (fuehrt) {
    d.role = "lead";
    neu.push("Du führst ab jetzt: Kurs, Beirat, Zeitpunkt des Verkaufs und die Betreuungsgebühr liegen bei dir");
  }
  if (!d.seat && (d.role === "lead" || houseShare(d) >= CONSORTIUM.seatPct)) {
    d.seat = true;
    neu.push("Du sitzt jetzt im Beirat");
  }
  if (before < CONSORTIUM.block && houseShare(d) >= CONSORTIUM.block && !fuehrt) neu.push("Gegen dich geht kein großer Beschluss mehr durch");
  const text = `${p0(pct)} von den Partnern gekauft für ${mio(price)}. Du hältst jetzt ${p0(d.share)}.${neu.length ? ` ${neu.join(". ")}.` : ""}`;
  d.log.push(`${state.month}: ${text}`);
  ctx.mail({ kind: "deal", from: d.sponsor, subject: `${d.name}: Anteile übertragen`, body: text, consortiumId: d.id });
}

// ---------------------------------------------------------------------------
// Der Monat
// ---------------------------------------------------------------------------

/** Extra EBITDA growth per year from the course; a push for growth depends on the market. */
function fokusWachstum(d: ClubDeal, regime: Regime): number {
  const f = fokusVon(d, regime);
  return FOKUS[f].growth * (f === "wachstum" ? FOKUS_KLIMA[regime] : 1);
}

function gauss(r: () => number): number {
  const u = Math.max(1e-9, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

const DECISIONS: ClubDecisionKind[] = ["zukauf", "recap", "kosten", "ceo"];

function heldMonth(ctx: Ctx, d: ClubDeal, month: number, notes: string[], income?: IncomeLines): void {
  const state = ctx.state;
  const r = mnaRandom(state, `club|month|${d.id}|${month}`);
  const regime = state.market.regime;
  const age = month - (d.since ?? month);
  // Unfound problems surface after a few months.
  if (age === CONSORTIUM.surfaceAfter) {
    for (const f of d.findings.filter((x) => !x.found)) {
      f.found = true;
      // Unprepared it costs more than as a known, priced-in item; it hits the company, so each partner carries his share of the equity.
      const cost = f.surprise ?? f.cash;
      if (cost) d.debt = (d.debt ?? 0) - cost;
      else d.ebitdaNow = (d.ebitdaNow ?? d.ebitda) * (1 - f.priceCut);
      const line = `${d.name}: ${f.title}. ${cost ? `Kostet unvorbereitet ${mio(-cost)}, dein Anteil ${mio((-cost * (d.share ?? 0)) / 100)}.` : `Das EBITDA sinkt um ${p0(Math.round(f.priceCut * 100))}.`} Eine Prüfung hätte es gefunden.`;
      d.log.push(`${month}: ${line}`);
      notes.push(line);
    }
  }
  const ebitda = (d.ebitdaNow ?? d.ebitda) * (1 + (d.growth + CLUB_REGIME[regime].growth + fokusWachstum(d, regime)) / 12 + gauss(r) * 0.012);
  d.ebitdaNow = Math.round(ebitda);
  const fees = leadFees(d.price ?? 0, 0).monthly;
  const interest = ((d.debt ?? 0) * (d.rate ?? 0.06)) / 12;
  d.debt = Math.round((d.debt ?? 0) - (ebitda / 12) * CONSORTIUM.cashConversion * FOKUS[fokusVon(d, regime)].cash + interest + fees);
  if (d.role === "lead") {
    const privat = feeIn(state, d, fees);
    if (income) income.boardFees += privat;
  }
  d.value = Math.round(clubEquity(d.ebitdaNow, d.multiple ?? 9, d.debt, regime));
  d.history = [...(d.history ?? []), { month: month + 1, value: d.value }].slice(-60);
  if (d.value <= 0 && (d.debt ?? 0) > 0) {
    settleExit(ctx, d, "insolvency", currentEv(state, d), 0);
    return;
  }
  // Answers not given by the deadline: the partners decide without you.
  if (d.decision && d.decision.due <= month) applyDecision(ctx, d, d.decision, d.decision.kind === "zukauf" ? "skip" : "abstain", true);
  if (d.conflict && d.conflict.due <= month) {
    const c = d.conflict;
    delete d.conflict;
    d.conflictDone = true;
    if (d.role === "lead" || houseShare(d) >= CONSORTIUM.block) d.log.push(`${month}: Ohne deine Antwort bleibt der Partner an Bord.`);
    else {
      settleExit(ctx, d, "drag", c.offer, CONSORTIUM.exitCost);
      return;
    }
  }
  if (d.role !== "lead" && age >= CONSORTIUM.sponsorExit) {
    settleExit(ctx, d, "sponsor", currentEv(state, d) * 1.03, CONSORTIUM.exitCost);
    return;
  }
  if (!d.decision && age > 0 && age % CONSORTIUM.decisionEvery === 3) {
    const kind = DECISIONS[Math.floor(r() * DECISIONS.length) % DECISIONS.length]!;
    const e = d.ebitdaNow;
    const amount = roundTo(kind === "zukauf" ? e * 0.12 * 7.5 : kind === "recap" ? e : kind === "kosten" ? e * 0.4 : e * 0.05, 100_000);
    const partner = kind === "zukauf" ? "pay" : kind === "ceo" ? "extern" : r() < 0.7 ? "yes" : "no";
    d.decision = { id: ctx.id("bd"), kind, month: month + 1, due: month + 1, amount, partner };
    ctx.mail({ kind: "deal", from: d.role === "lead" ? "Assistenz" : d.sponsor, subject: `${d.name}: Beirat entscheidet`, body: `${decisionText(d, d.decision).title}. Antwort bis Monatsende auf der Seite des Konsortiums.`, consortiumId: d.id });
  }
  // Offended partners look for the exit sooner; a blocked one comes back for sure.
  const drang = d.conflictBack !== undefined ? month >= d.conflictBack : r() < CONSORTIUM.conflictChance * (launeVon(d) < 40 ? 2.5 : 1);
  if (!d.conflict && !d.conflictDone && !allein(d) && age >= CONSORTIUM.conflictFrom && drang) {
    delete d.conflictBack;
    const offer = Math.round(currentEv(state, d) * 1.08);
    d.conflict = { month: month + 1, due: month + 1, offer };
    ctx.mail({
      kind: "deal",
      from: d.role === "lead" ? `Partner im Konsortium ${d.name}` : d.sponsor,
      subject: `${d.name}: Der Partner will verkaufen`,
      body: `Ein Käufer bietet ${mio(offer)} für die ganze Firma. Der Partner will annehmen. Du kannst mitverkaufen, die Anteile des Partners übernehmen oder blockieren (als Lead oder ab 25 %).`,
      consortiumId: d.id,
    });
  }
}

/** Month end: teasers lapse, held companies earn, pay debt, decide; a new teaser may come. */
export function consortiumMonth(ctx: Ctx, month: number, notes: string[], income?: IncomeLines): void {
  const state = ctx.state;
  const worth = ctx.worth();
  if (!state.consortium && !clubUnlocked(state, worth)) return;
  const club = clubOf(state);
  for (const d of club.deals) {
    if (d.status === "held") heldMonth(ctx, d, month, notes, income);
    else if (OPEN.includes(d.status) && d.due <= month) {
      const was = d.status;
      d.status = was === "teaser" ? "expired" : was === "signing" ? "declined" : "lost";
      if (was === "signing") ctx.reputation(-1);
      if (was !== "teaser" && d.rival) loseToRival(ctx, d);
      notes.push(`${d.name}: ${was === "teaser" ? "Die Einladung ins Konsortium ist verfallen." : was === "signing" ? "Du hast nicht unterschrieben; das Konsortium zeichnet ohne dich." : "Der Verkäufer hat nicht länger gewartet."}`);
    }
  }
  club.deals = club.deals.filter((d) => d.status === "held" || OPEN.includes(d.status) || (d.exit?.month ?? d.offered) > month - 36);
  const open = club.deals.some((d) => OPEN.includes(d.status));
  const held = club.deals.filter((d) => d.status === "held").length;
  if (!clubUnlocked(state, worth) || open || held >= CONSORTIUM.maxHeld || month + 1 < club.next) return;
  const first = club.deals.length === 0;
  if (!first && mnaRandom(state, `club|teaser|${month}`)() >= CONSORTIUM.chance) return;
  const d = drawClubDeal(state, worth, ctx.id("club"), month + 1);
  club.deals.push(d);
  club.next = month + 1 + CONSORTIUM.cooldown;
  ctx.mail({
    kind: "deal",
    from: d.sponsor,
    subject: `Vertraulich: Platz im Konsortium für ${d.name}`,
    body: `${d.sponsor} stellt ein Konsortium für ${d.name} zusammen (${d.sector}). Verkäufer: ${d.seller}. Gefordert sind ${mio(d.ask)}, das ${times(Math.round((d.ask / d.ebitda) * 10) / 10)} EBITDA von ${mio(d.ebitda)}. Wir laden Sie ein, als Co-Investor oder als Lead mit mehr Einfluss einzusteigen. Antwort bis ${d.due - month === 2 ? "Ende nächsten Monats" : "Monatsende"}.`,
    consortiumId: d.id,
  });
}

/** After a large mandate the buyer lets you in: a seat in the consortium for the very division you sold. */
export function einsteigen(ctx: Ctx, md: { company: string; sector: string; client: string; ebitda: number; signed?: { buyer: string }; findings: ClubDeal["findings"] }, ev: number): void {
  const state = ctx.state;
  if (!clubUnlocked(state, ctx.worth())) return;
  const club = clubOf(state);
  if (club.deals.some((d) => OPEN.includes(d.status)) || club.deals.filter((d) => d.status === "held").length >= CONSORTIUM.maxHeld) return;
  const d: ClubDeal = {
    ...drawClubDeal(state, ctx.worth(), ctx.id("club"), state.month + 1),
    name: md.company,
    sector: md.sector,
    seller: md.client,
    sellerKind: "konzern",
    ask: roundTo(ev, 100_000),
    pain: roundTo(ev * 0.94, 100_000),
    ebitda: md.ebitda,
    findings: md.findings.map((f) => ({ ...f })),
  };
  delete d.rival;
  club.deals.push(d);
  ctx.mail({
    kind: "deal",
    from: d.sponsor,
    subject: `${md.company}: Steig mit ein`,
    body: `Du hast ${md.company} verkauft und kennst die Firma besser als jeder andere. ${md.signed?.buyer ?? "Der Käufer"} holt für den Kauf Partner dazu und bietet dir einen Platz im Konsortium an, zu ${mio(d.ask)} für die ganze Firma. Was du bei der Prüfung gefunden hast, weißt du schon.`,
    consortiumId: d.id,
  });
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface ClubView {
  deal: ClubDeal;
  ask: number;
  pain: { range?: [number, number] };
  multiple: number;
  rounds: number;
  played: number;
  counter: number;
  proposal: number;
  structure?: ReturnType<typeof clubStructure> & { mine: number; fund: { amount: number; name: string } | null };
  ev?: number;
  mine?: number;
  fees: { closing: number; monthly: number };
  decision?: ReturnType<typeof decisionText> & { decisive: Record<string, boolean>; partner: string; due: number };
  canBlock: boolean;
  canLead: boolean;
  exitIn: number;
  secondaryIn: number;
  ipo: boolean;
  ddCosts: { module: DdModule; title: string; text: string; cost: number; mine: number }[];
  fundOffer: { amount: number; name: string } | null;
  payers: { id: string; name: string; cash: number }[];
  rivalName?: string;
  /** Held: what a sale today would bring, where the value came from, and buying more. */
  held?: {
    exitNow: { mine: number; moic: number };
    bridge: { start: number; betrieb: number; schulden: number; markt: number; now: number } | null;
    laune: number;
    allein: boolean;
    fokus: ClubFokus;
    fokusIn: number;
    raise: { blocker: string | null; max: number; quotes: { pct: number; price: number; premium: number; gruende: { text: string; pct: number }[] }[] };
  };
}

function heldView(state: GameState, d: ClubDeal): NonNullable<ClubView["held"]> {
  const regime = state.market.regime;
  const ev = currentEv(state, d);
  const abzug = CONSORTIUM.exitCost + (d.role === "lead" ? 0 : CONSORTIUM.secondaryDiscount);
  const mine = exitSplit({ ev, debt: d.debt ?? 0, costShare: abzug, share: d.share ?? 0, fundShare: d.fundShare ?? 0 }).mine;
  const s = d.start;
  const m = d.multiple ?? 0;
  const e = d.ebitdaNow ?? d.ebitda;
  const max = Math.min(CONSORTIUM.raiseMax, partnerPct(d));
  const stufen = [...new Set([5, 10, 25, ...[CONSORTIUM.seatPct, CONSORTIUM.block, CONSORTIUM.control].map((x) => Math.ceil(x - houseShare(d))), max])].filter((x) => x > 0 && x <= max).sort((a, b) => a - b);
  return {
    exitNow: { mine, moic: (d.cost ?? 0) > 0 ? mine / d.cost! : 0 },
    bridge: s ? { start: s.value, betrieb: Math.round((e - s.ebitda) * m * s.klima), schulden: Math.round(s.debt - (d.debt ?? 0)), markt: Math.round(e * m * (CLUB_REGIME[regime].multiple - s.klima)), now: Math.round(d.value ?? 0) } : null,
    laune: launeVon(d),
    allein: allein(d),
    fokus: fokusVon(d, regime),
    fokusIn: Math.max(0, (d.fokusSeit ?? -99) + 12 - state.month),
    raise: { blocker: raiseBlocker(state, d), max, quotes: stufen.map((pct) => ({ pct, price: raisePrice(d, pct, regime), premium: raisePremium(d, pct, regime).total, gruende: raisePremium(d, pct, regime).gruende })) },
  };
}

/** The sober five-year plan behind the invitation: what your stake could be worth, and what if business shrinks. */
export function planRechnung(input: { price: number; ebitda: number; growth: number; regime: Regime; role: ClubRole }, years = 5): { gut: number; schlecht: number } {
  const st = clubStructure(input.price, input.ebitda, input.regime, input.role);
  const lauf = (growth: number) => {
    let e = input.ebitda;
    let debt = st.bank;
    for (let i = 0; i < years; i++) {
      e *= 1 + growth;
      debt = debt * (1 + st.rate) + input.price * CONSORTIUM.monitoring - e * CONSORTIUM.cashConversion;
    }
    return Math.max(0, e * (input.price / input.ebitda) * (1 - CONSORTIUM.exitCost) - debt) / st.equity;
  };
  return { gut: lauf(input.growth), schlecht: lauf(-0.04) };
}

export function clubView(state: GameState, id: string): ClubView | null {
  const deal = clubRead(state).deals.find((d) => d.id === id);
  if (!deal) return null;
  const ask = clubAsk(deal);
  const regime = state.market.regime;
  const agreed = deal.table?.agreed;
  const ebitda = knownEbitda(deal);
  let structure: ClubView["structure"];
  if (agreed || deal.status === "dd" || deal.status === "table" || deal.status === "teaser") {
    const st = clubStructure(agreed ?? ask, ebitda, regime, deal.role ?? "co");
    const mine = Math.round((st.equity * (deal.share ?? CONSORTIUM.coShare[0])) / 100);
    const fund = clubFundAmount(state, mine, true);
    structure = { ...st, mine, fund: fund ? { amount: fund.amount, name: fund.name } : null };
  }
  const t = deal.table;
  const pain = clubPain(deal);
  const knowsPain = (deal.dd?.modules.length ?? 0) >= 2;
  const dec = deal.decision;
  const since = deal.since ?? state.month;
  const fund = clubFundAmount(state, Math.round(((structure?.equity ?? 0) * CONSORTIUM.coShare[0]) / 100), true);
  return {
    deal,
    ask,
    pain: knowsPain ? { range: [roundTo(pain * 0.96, 100_000), roundTo(pain * 1.04, 100_000)] } : {},
    multiple: ask / Math.max(1, ebitda),
    rounds: clubRounds(deal),
    played: t?.rounds.length ?? 0,
    counter: counterOf(deal),
    proposal: sponsorProposal(deal),
    ...(structure ? { structure } : {}),
    ...(deal.status === "held" ? { ev: currentEv(state, deal), mine: ((deal.value ?? 0) * (deal.share ?? 0)) / 100 } : {}),
    fees: leadFees(agreed ?? deal.price ?? ask, 0),
    ...(dec ? { decision: { ...decisionText(deal, dec), decisive: Object.fromEntries(decisionText(deal, dec).options.map((o) => [o.id, yourCall(deal, dec.kind, o.id)])), partner: dec.partner, due: dec.due } } : {}),
    canBlock: deal.role === "lead" || houseShare(deal) >= CONSORTIUM.block,
    canLead: rang(state) >= CONSORTIUM.leadReputation,
    exitIn: allein(deal) ? 0 : Math.max(0, CONSORTIUM.holdMin - (state.month - since)),
    ...(deal.status === "held" ? { held: heldView(state, deal) } : {}),
    secondaryIn: Math.max(0, CONSORTIUM.secondaryFrom - (state.month - since)),
    ipo: deal.status === "held" && ipoOpen(state, deal),
    ddCosts: DD_MODULES.map((m) => ({ module: m, title: DD_LABEL[m].title, text: DD_LABEL[m].text, cost: ddModuleCost(m, deal.ask), mine: roundTo((ddModuleCost(m, deal.ask) * (deal.share ?? 0)) / 100, 1000) })),
    fundOffer: fund ? { amount: fund.amount, name: fund.name } : null,
    payers: [{ id: "p", name: "Privat", cash: Math.round(state.cash) }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash) }))],
    ...(deal.rival ? { rivalName: rivalDef(deal.rival.id)?.name } : {}),
  };
}

/** All consortium deals for the overview: open first, then held, then the rest. */
export function clubList(state: GameState): { id: string; name: string; sector: string; status: ClubStatus; role?: ClubRole; share?: number; ask: number; value: number; sponsor: string }[] {
  const order: Record<ClubStatus, number> = { teaser: 0, dd: 0, table: 0, signing: 0, held: 1, exited: 2, declined: 3, lost: 3, expired: 3 };
  return [...clubRead(state).deals]
    .sort((a, b) => order[a.status] - order[b.status] || b.offered - a.offered)
    .map((d) => ({
      id: d.id,
      name: d.name,
      sector: d.sector,
      status: d.status,
      ...(d.role ? { role: d.role } : {}),
      ...(d.share !== undefined ? { share: d.share } : {}),
      ask: d.ask,
      value: d.status === "held" ? ((d.value ?? 0) * (d.share ?? 0)) / 100 : (d.exit?.mine ?? 0),
      sponsor: d.sponsor,
    }));
}
