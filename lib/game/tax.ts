import { fluss } from "./fluss";
import { MONTH_NAMES, START_MONTH_INDEX } from "./config";
import type { Ctx } from "./mna-core";
import type { AbroadCountry, HoldingCo, TaxDebt, TaxDebtKind, TaxKind, TaxLine, TaxState, TaxSubject, TaxYear } from "./tax-types";
import type { GameState, IncomeLines, Startup } from "./types";

// Steuern nach deutschem Vorbild, vereinfacht, aber mit echter Logik:
// Abgeltungsteuer und Teileinkünfteverfahren privat, Körperschaft- und
// Gewerbesteuer mit Holdingprivileg (§ 8b KStG) in der GmbH, Vorauszahlungen
// zu den vier Quartalsterminen, Erklärung bis 31.7. des Folgejahres, Bescheid
// mit Nachzahlung oder Erstattung, Säumnis- und Verspätungszuschläge.
// Besteuert wird nur, was ab Einführung passiert (`since`).

export const TAX = {
  /** Abgeltungsteuer 25 % plus Solidaritätszuschlag 5,5 % darauf. */
  flat: 0.26375,
  /** Spitzensteuersatz 45 % plus Soli (Reichensteuer; vereinfacht für alle Veranlagungen). */
  top: 0.47475,
  /** Teileinkünfteverfahren: 60 % steuerpflichtig. */
  partial: 0.6,
  /** Ab diesem Anteil (in %) ist eine Beteiligung wesentlich (§ 17 EStG). */
  material: 1,
  /** Körperschaftsteuer 15 % plus Soli plus Gewerbesteuer 14 % (Hebesatz 400). */
  corp: 0.29825,
  /** Nur Körperschaftsteuer 15 % plus Soli (erweiterte Kürzung: keine Gewerbesteuer). */
  kst: 0.15825,
  /** Luxemburg: Körperschaftsteuer, Solidaritätsfonds und Gewerbesteuer der Stadt Luxemburg. */
  lux: 0.2494,
  /** Dienstwagen: 1 % des Listenpreises je Monat als privater Vorteil. */
  carPerk: 0.01,
  /** Zinsen auf Nachzahlungen nach einer Betriebsprüfung, je Jahr. */
  auditInterest: 0.06,
  /** § 8b KStG: 5 % gelten als nicht abziehbare Betriebsausgaben. */
  taxable8b: 0.05,
  /** Aktienfonds in der GmbH: 80 % Teilfreistellung (§ 20 InvStG). */
  fundFree: 0.8,
  /** Dividenden sind in der GmbH erst ab diesem Anteil (in %) begünstigt. */
  minDividendStake: 10,
  /** Spekulationsfrist für private Immobilien (§ 23 EStG), in Monaten. */
  speculation: 120,
  /** Abschreibung im Jahr: 2 % auf den Gebäudeanteil (vereinfacht 80 % des Preises). */
  afa: 0.016,
  /** Sperrfrist nach dem Umhängen privater Anteile in eine Holding (§ 22 UmwStG), in Monaten. */
  lock: 84,
  /** Säumniszuschlag je angefangenem Monat auf den auf 50 € abgerundeten Rückstand. */
  late: 0.01,
  /** Verspätungszuschlag je angefangenem Monat: 0,25 % der Steuer, mindestens 25 €. */
  delay: 0.0025,
  delayMin: 25,
  /** Schätzung des Finanzamts: so viel wird zur Sicherheit aufgeschlagen. */
  estimate: 0.1,
  /** Vorauszahlungen am 10. März, Juni, September und Dezember (Monatsindex, Januar = 0). */
  dates: [2, 5, 8, 11] as readonly number[],
  /** Erklärung bis Ende Juli des Folgejahres. */
  deadline: 6,
  /** Ohne Erklärung schätzt das Finanzamt im Dezember des Folgejahres. */
  estimateAt: 11,
  /** Tage für die eigene Erklärung und für einen Antrag auf Herabsetzung. */
  fileDays: 2,
  reduceDays: 1,
} as const;

/** Die Steuerberatung aus dem Netzwerk. */
export const ADVISOR = {
  /** Honorar je Erklärung, dazu je Holding. */
  fee: 2_500,
  perHolding: 1_500,
  /** Gestaltung (Verluste verrechnen, Kosten absetzen, Zeitpunkte): so viel weniger Steuer. */
  cut: 0.06,
  /** Die Kanzlei gibt im Mai ab (Monatsindex). */
  files: 4,
} as const;

const WITHHELD: readonly TaxKind[] = ["depot", "yield", "dividend", "payout", "salary"];
export const isWithheld = (k: TaxKind) => WITHHELD.includes(k);

export const KIND_LABEL: Record<TaxKind, string> = {
  depot: "Kursgewinne im Depot",
  yield: "Zinsen und Dividenden im Depot",
  dividend: "Ausschüttungen deiner Firmen",
  payout: "Ausschüttungen deiner Holdings",
  salary: "Dein Gehalt als Geschäftsführung",
  stake: "Verkauf von Beteiligungen ab 1 %",
  small: "Verkauf kleiner Beteiligungen",
  carry: "Carried Interest",
  estate: "Immobilienverkauf in der Spekulationsfrist",
  rent: "Vermietung",
  contrib: "Einbringungsgewinn (Sperrfrist)",
  h8b: "Veräußerungsgewinne (§ 8b)",
  hdiv: "Dividenden",
  hdepot: "Wertpapiere",
  hcost: "Laufende Kosten",
  marke: "Lizenzgebühren für deinen Namen",
  charter: "Vermietung deiner Flugzeuge",
  hrent: "Vermietung (mit Gewerbesteuer)",
  hrentk: "Vermietung (erweiterte Kürzung, ohne Gewerbesteuer)",
  hestate: "Immobilienverkauf (ohne Zehnjahresfrist)",
  perk: "Dienstwagen (1-%-Regel)",
  cfc: "Hinzurechnung Luxemburg (keine Substanz)",
  infra: "Infrastruktur-Beteiligungen (nach Abschreibung)",
  loan: "Zinsen aus Private Credit",
  hinfra: "Infrastruktur-Beteiligungen",
  hloan: "Zinsen aus Private Credit",
};

/** Debts as the pages name them. */
export const DEBT_LABEL: Record<TaxDebtKind, string> = {
  prepay: "Vorauszahlung",
  assessment: "Nachzahlung",
  late: "Verspätungszuschlag",
  exit: "Wegzugsteuer (Rate)",
  audit: "Nachzahlung Betriebsprüfung",
};

/** After moving abroad: what private income still costs (statt der deutschen Sätze). Vereinfacht. */
export const ABROAD: Record<AbroadCountry, { name: string; short: string; rates: Partial<Record<TaxKind, number>>; text: string }> = {
  ch: {
    name: "Schweiz (Zug)",
    short: "Zug",
    // DBA Deutschland–Schweiz: 15 % Quellensteuer auf Dividenden; private Kursgewinne sind in der Schweiz steuerfrei.
    rates: { payout: 0.15, dividend: 0.15, yield: 0.15, loan: 0.15, depot: 0, small: 0, stake: 0 },
    text: "Ausschüttungen deutscher Holdings kosten nach dem Doppelbesteuerungsabkommen nur noch 15 % Quellensteuer, private Kursgewinne sind steuerfrei.",
  },
  ae: {
    name: "Dubai",
    short: "Dubai",
    // Kein DBA mit Deutschland seit 2022: Deutschland behält die Kapitalertragsteuer auf deutsche Dividenden voll ein.
    rates: { yield: 0, loan: 0, depot: 0, small: 0 },
    text: "Keine Einkommensteuer, aber kein Doppelbesteuerungsabkommen mit Deutschland: Ausschüttungen deutscher Holdings kosten weiter die volle Kapitalertragsteuer. Steuerfrei sind sie nur aus einer Luxemburger Holding mit Substanz.",
  },
};

const CORP_KINDS: readonly TaxKind[] = ["h8b", "hdiv", "hdepot", "hcost", "hrent", "hestate", "hinfra", "hloan"];
/** Passive income of a holding: added to your own income if a foreign holding has no substance. */
const PASSIVE: readonly TaxKind[] = ["hdepot", "hrent", "hrentk", "hestate", "hloan"];

export function rateOf(kind: TaxKind): number {
  // Die Lohnsteuer folgt dem Tarif (privat-regeln.ts); gebucht wird sie als Anteil am Gehalt.
  if (kind === "salary") return 1;
  if (CORP_KINDS.includes(kind)) return TAX.corp;
  if (kind === "marke" || kind === "charter") return TAX.top;
  if (kind === "hrentk") return TAX.kst;
  if (kind === "cfc") return TAX.top - TAX.lux;
  if (kind === "stake" || kind === "carry" || kind === "contrib" || kind === "estate" || kind === "rent" || kind === "perk" || kind === "infra") return TAX.top;
  return TAX.flat;
}

/** Where you live for tax: Germany unless you moved abroad. */
export const abroadOf = (state: GameState): AbroadCountry | null => state.tax?.abroad?.country ?? null;

/** The rate a subject pays on a kind of income: abroad for you privately, Luxembourg for a holding there. */
export function rateIn(state: GameState, subject: TaxSubject, kind: TaxKind): number {
  if (subject === "p") {
    const c = abroadOf(state);
    const r = c ? ABROAD[c].rates[kind] : undefined;
    if (r === undefined) return rateOf(kind);
    // The kinds booked with the partial-income share keep that share: compare on the same base.
    return kind === "stake" ? r / TAX.partial : r;
  }
  const h = holdingsOf(state).find((x) => x.id === subject);
  if (h?.lux && (CORP_KINDS.includes(kind) || kind === "hrentk" || kind === "marke" || kind === "charter")) return TAX.lux;
  if (h && (kind === "marke" || kind === "charter")) return TAX.corp;
  return rateOf(kind);
}

// ---------------------------------------------------------------------------
// Kalender
// ---------------------------------------------------------------------------

/** Monat im Kalenderjahr, Januar = 0. */
export const calIndex = (month: number) => (START_MONTH_INDEX + month - 1) % 12;
/** Kalenderjahr des Spiels (Jahr 1 beginnt im Oktober). */
export const taxYearOf = (month: number) => Math.floor((START_MONTH_INDEX + month - 1) / 12) + 1;
/** Spielmonat eines Kalendermonats. */
export const monthOf = (year: number, cal: number) => (year - 1) * 12 + cal - START_MONTH_INDEX + 1;
export const dateText = (month: number, day?: number) => `${day ? `${day}. ` : ""}${MONTH_NAMES[calIndex(month)]} Jahr ${taxYearOf(month)}`;
export const deadlineOf = (year: number) => monthOf(year + 1, TAX.deadline);

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export function taxOf(state: GameState): TaxState {
  if (!state.tax) state.tax = { since: state.month, years: [], debts: [] };
  return state.tax;
}

export function taxRead(state: GameState): TaxState {
  return state.tax ?? { since: state.month, years: [], debts: [] };
}

/** Read-only: older games with an intermediate holding show it as the first holding. */
export function holdingsOf(state: GameState): HoldingCo[] {
  if (state.holdings) return state.holdings;
  if (!state.holdco) return [];
  const lbo = state.startups.filter((s) => s.status === "active" && s.lbo).map((s) => s.id);
  return [{ id: "zh", name: state.holdco.name, since: state.holdco.since, cash: 0, capital: 0, einlage: 0, profit: 0, companies: lbo, zwischen: true }];
}

/** The list to write to (materialises the derived intermediate holding). */
export function holdingList(state: GameState): HoldingCo[] {
  if (!state.holdings) state.holdings = holdingsOf(state).map((h) => ({ ...h, companies: [...h.companies] }));
  return state.holdings;
}

export function holdingOf(state: GameState, startupId: string): HoldingCo | undefined {
  return holdingsOf(state).find((h) => h.companies.includes(startupId));
}

function writableHolding(state: GameState, startupId: string): HoldingCo | undefined {
  if (!holdingOf(state, startupId)) return undefined;
  return holdingList(state).find((h) => h.companies.includes(startupId));
}

export function subjectName(state: GameState, subject: TaxSubject): string {
  return subject === "p" ? "Du privat" : (holdingsOf(state).find((h) => h.id === subject)?.name ?? "Holding");
}

function yearEntry(t: TaxState, year: number): TaxYear {
  let y = t.years.find((x) => x.year === year);
  if (!y) {
    y = { year, lines: [] };
    t.years.push(y);
    t.years.sort((a, b) => a.year - b.year);
  }
  return y;
}

function cashOf(state: GameState, subject: TaxSubject): number {
  return subject === "p" ? state.cash : (holdingsOf(state).find((h) => h.id === subject)?.cash ?? 0);
}

function addCash(state: GameState, subject: TaxSubject, delta: number): void {
  if (subject === "p") state.cash += delta;
  else {
    const h = holdingList(state).find((x) => x.id === subject);
    if (h) h.cash += delta;
  }
}

// ---------------------------------------------------------------------------
// Buchen
// ---------------------------------------------------------------------------

/** Records income of the current year; returns the tax on it (negative for a loss). */
export function book(state: GameState, subject: TaxSubject, kind: TaxKind, gross: number, share = 1): number {
  if (!Number.isFinite(gross) || gross === 0) return 0;
  const y = yearEntry(taxOf(state), taxYearOf(state.month));
  const base = gross * share;
  const tax = base * rateIn(state, subject, kind);
  // Hinzurechnungsbesteuerung (§§ 7 ff. AStG): passive income of a foreign holding without substance counts as yours, the tax there is credited.
  const lux = subject !== "p" && PASSIVE.includes(kind) && !abroadOf(state) ? holdingsOf(state).find((h) => h.id === subject)?.lux : undefined;
  if (lux?.substance === false) book(state, "p", "cfc", base);
  // With substance the difference stays yours, until an auditor asks for the proof (luxemburg.ts).
  else if (lux) lux.gespart = Math.max(0, Math.round((lux.gespart ?? 0) + base * rateIn(state, "p", "cfc")));
  let line: TaxLine | undefined = y.lines.find((l) => l.subject === subject && l.kind === kind);
  if (!line) {
    line = { subject, kind, gross: 0, base: 0, tax: 0 };
    y.lines.push(line);
  }
  line.gross = Math.round(line.gross + gross);
  line.base = Math.round(line.base + base);
  line.tax = Math.round(line.tax + tax);
  return Math.round(tax);
}

/**
 * Abgeltungsteuer, von der Bank oder der Firma gleich einbehalten. Kursverluste
 * gehen in den Verlusttopf und mindern spätere Kursgewinne. Returns the tax withheld.
 */
export function withhold(state: GameState, kind: "depot" | "yield" | "dividend" | "payout", gain: number): number {
  if (!Number.isFinite(gain) || Math.abs(gain) < 1) return 0;
  const t = taxOf(state);
  if (kind === "depot" && gain < 0) {
    t.lossPot = Math.round((t.lossPot ?? 0) - gain);
    book(state, "p", kind, gain, 0);
    return 0;
  }
  let base = Math.max(0, gain);
  if (kind === "depot") {
    const use = Math.min(t.lossPot ?? 0, base);
    if (use > 0) t.lossPot = Math.round((t.lossPot ?? 0) - use);
    base -= use;
  }
  return Math.max(0, book(state, "p", kind, gain, gain > 0 ? base / gain : 0));
}

/** Rent after interest, upkeep and depreciation, booked each month. */
export function bookRent(state: GameState, net: number): void {
  book(state, "p", "rent", net);
}

/** Carried interest from a fund: personal rate, 60 % taxable. */
export function bookCarry(state: GameState, amount: number): void {
  if (amount > 0) book(state, "p", "carry", amount, TAX.partial);
}

/** Private property sold: taxable only within ten years and not for the home you live in. Returns the tax. */
export function bookEstateSale(state: GameState, gain: number, heldMonths: number, ownUse: boolean): number {
  if (ownUse || heldMonths >= TAX.speculation) return 0;
  return book(state, "p", "estate", gain);
}

export interface SaleTax {
  proceeds: number;
  /** Anschaffungskosten (bei der Holding: Buchwert). */
  basis: number;
  gain: number;
  kind: TaxKind;
  subject: TaxSubject;
  holding?: string;
  /** Steuer des Verkäufers (veranlagt mit dem nächsten Bescheid). */
  tax: number;
  /** Einbringungsgewinn bei einem Verkauf in der Sperrfrist und die private Steuer darauf. */
  lockGain: number;
  lockTax: number;
  /** Was nach allen Steuern bleibt. */
  net: number;
  /** Zum Vergleich: die Steuer, wenn du privat verkauft hättest. */
  privateTax: number;
}

function privateSaleTax(state: GameState, s: Startup, gain: number): { kind: TaxKind; tax: number } {
  const kind: TaxKind = s.stake >= TAX.material ? "stake" : "small";
  return { kind, tax: Math.round(gain * (kind === "stake" ? TAX.partial : 1) * rateIn(state, "p", kind)) };
}

/** What a sale of your stake costs in tax, without booking it (for the sale pages). */
export function saleTax(state: GameState, s: Startup, proceeds: number, teil = 1): SaleTax {
  const basis = Math.max(0, Math.round((s.playerCost ?? 0) * teil));
  const priv = privateSaleTax(state, s, proceeds - basis);
  const h = holdingOf(state, s.id);
  if (!h) return { proceeds, basis, gain: proceeds - basis, kind: priv.kind, subject: "p", tax: priv.tax, lockGain: 0, lockTax: 0, net: proceeds - priv.tax, privateTax: priv.tax };
  const c = h.contributed?.[s.id];
  const age = c ? state.month - c.month : Infinity;
  const lockGain = c && age < TAX.lock ? Math.round(Math.max(0, c.value - c.basis) * teil * (1 - Math.floor(age / 12) / 7)) : 0;
  const lockTax = Math.round(lockGain * TAX.partial * TAX.top);
  // The taxed contribution gain counts as later acquisition cost of the holding.
  const gain = proceeds - basis - lockGain;
  // § 8b Abs. 3 KStG: losses on shares do not count either.
  const tax = gain > 0 ? Math.round(gain * TAX.taxable8b * rateIn(state, h.id, "h8b")) : 0;
  return { proceeds, basis, gain, kind: "h8b", subject: h.id, holding: h.name, tax, lockGain, lockTax, net: proceeds - tax - lockTax, privateTax: priv.tax };
}

/**
 * Books the sale of your stake and routes the money: privately you get it on
 * your account (the tax comes with the assessment), in a holding it stays in
 * the holding. Returns what lands on your private account now.
 * `teil` below 1 sells only that part of your stake; the company stays where it is.
 */
export function settleSale(state: GameState, s: Startup, proceeds: number, paidNow = proceeds, teil = 1): number {
  const st = saleTax(state, s, proceeds, teil);
  const h = writableHolding(state, s.id);
  fluss(state, "firmen", h?.id ?? "p", paidNow, `Verkauf ${s.name}`);
  if (!h) {
    book(state, "p", st.kind, st.gain, st.kind === "stake" ? TAX.partial : 1);
    return paidNow;
  }
  if (st.lockGain > 0) book(state, "p", "contrib", st.lockGain, TAX.partial);
  book(state, h.id, "h8b", st.gain, st.gain > 0 ? TAX.taxable8b : 0);
  h.cash += paidNow;
  h.profit = Math.round(h.profit + st.gain - st.tax);
  if (teil < 1) {
    const c = h.contributed?.[s.id];
    if (c) h.contributed = { ...h.contributed, [s.id]: { ...c, value: Math.round(c.value * (1 - teil)), basis: Math.round(c.basis * (1 - teil)) } };
    return 0;
  }
  h.companies = h.companies.filter((id) => id !== s.id);
  if (h.contributed) delete h.contributed[s.id];
  return 0;
}

/** A company pays a dividend on your stake: privately with withholding tax, in a holding under § 8b. Returns what reaches your account. */
export function settleDividend(state: GameState, s: Startup, amount: number): number {
  const h = writableHolding(state, s.id);
  if (!h) {
    const einbehalten = withhold(state, "dividend", amount);
    fluss(state, "firmen", "p", amount, "Ausschüttungen deiner Firmen", einbehalten);
    return amount - einbehalten;
  }
  fluss(state, "firmen", h.id, amount, "Ausschüttungen deiner Firmen");
  const tax = book(state, h.id, "hdiv", amount, s.stake >= TAX.minDividendStake ? TAX.taxable8b : 1);
  h.cash += amount;
  h.profit = Math.round(h.profit + amount - tax);
  return 0;
}

/** Most a holding can pay out: retained profit plus what you put in (the share capital stays). */
export function distributable(h: HoldingCo): number {
  return Math.max(0, Math.min(h.cash, Math.max(0, h.profit) + h.einlage));
}

/** Adds a contribution to a holding and to the holdings above it (the money came from you through them). */
export function addEinlage(state: GameState, h: HoldingCo, amount: number): void {
  let cur: HoldingCo | undefined = h;
  const list = holdingList(state);
  for (let guard = 0; cur && guard < 5; guard++) {
    cur.einlage += amount;
    cur = cur.parent ? list.find((x) => x.id === cur!.parent) : undefined;
  }
}

/** Who receives a holding's payout: its parent holding, or you. */
export function ownerOf(state: GameState, h: HoldingCo): HoldingCo | undefined {
  return h.parent ? holdingsOf(state).find((x) => x.id === h.parent) : undefined;
}

/**
 * Holding pays out to its owner: from retained profit first, then contributions back tax-free.
 * To you privately with withholding tax; to the family holding above it 95 % tax-free (§ 8b KStG).
 */
export function distribute(state: GameState, holdingId: string, amount: number): { tax: number; net: number; taxable: number; to?: string } {
  const h = holdingList(state).find((x) => x.id === holdingId)!;
  const pay = Math.min(Math.round(amount), distributable(h));
  const taxable = Math.min(pay, Math.max(0, h.profit));
  h.profit -= taxable;
  h.einlage -= pay - taxable;
  h.cash -= pay;
  const parent = h.parent ? holdingList(state).find((x) => x.id === h.parent) : undefined;
  if (parent) {
    // Its contributions are already in the parent's account (they came from you through it).
    const tax = book(state, parent.id, "hdiv", taxable, TAX.taxable8b);
    parent.cash += pay;
    fluss(state, h.id, parent.id, pay, "Ausschüttung");
    parent.profit = Math.round(parent.profit + taxable - tax);
    return { tax, net: pay, taxable, to: parent.name };
  }
  // Living in Dubai: a Luxembourg holding with substance pays out without withholding tax (DBA Luxemburg–VAE).
  const tax = abroadOf(state) === "ae" && h.lux?.substance ? (book(state, "p", "payout", taxable, 0), 0) : withhold(state, "payout", taxable);
  state.cash += pay - tax;
  fluss(state, h.id, "p", pay, "Ausschüttung", tax);
  return { tax, net: pay - tax, taxable };
}

// ---------------------------------------------------------------------------
// Bescheide, Termine, Zuschläge
// ---------------------------------------------------------------------------

const assessedLines = (y: TaxYear, subject: TaxSubject) => y.lines.filter((l) => l.subject === subject && !isWithheld(l.kind));

/** Tax the assessment would set today, before any advice or estimate. */
export function rawTax(y: TaxYear, subject: TaxSubject): number {
  return Math.max(0, assessedLines(y, subject).reduce((sum, l) => sum + l.tax, 0));
}

export function prepaid(t: TaxState, year: number, subject: TaxSubject): number {
  return t.debts.filter((d) => d.kind === "prepay" && d.year === year && d.subject === subject).reduce((sum, d) => sum + (d.amount - d.open), 0);
}

function subjectsOf(t: TaxState, y: TaxYear): TaxSubject[] {
  const set = new Set<TaxSubject>(y.lines.filter((l) => !isWithheld(l.kind)).map((l) => l.subject));
  for (const d of t.debts) if (d.kind === "prepay" && d.year === y.year && d.amount > d.open) set.add(d.subject);
  return [...set];
}

/** A declaration is needed for income that was not taxed at source, or to get prepayments back. */
export function needsFiling(t: TaxState, y: TaxYear): boolean {
  return subjectsOf(t, y).length > 0;
}

export const owed = (d: TaxDebt) => (d.paid === undefined ? d.open + d.surcharge : 0);

/** Open tax debts plus what the years not yet assessed will cost (a provision): counts against your net worth. */
export function taxLiability(state: GameState): number {
  const t = state.tax;
  if (!t) return 0;
  // Open prepayments are part of the year's expected tax below (only their surcharges count on top).
  let sum = t.debts.reduce((a, d) => a + (d.kind === "prepay" && d.paid === undefined ? d.surcharge : owed(d)), 0);
  for (const y of t.years.filter((x) => x.assessed === undefined)) {
    for (const s of subjectsOf(t, y)) sum += Math.max(0, rawTax(y, s) - prepaid(t, y.year, s));
    sum += y.late ?? 0;
  }
  return Math.round(sum);
}

/** Years that can be declared now: over, not yet filed, with something to declare. */
export function fileable(state: GameState): TaxYear[] {
  const t = taxRead(state);
  const now = taxYearOf(state.month);
  return t.years.filter((y) => y.year < now && y.filed === undefined && needsFiling(t, y));
}

export function advisorFee(state: GameState): number {
  return ADVISOR.fee + ADVISOR.perHolding * holdingsOf(state).filter((h) => !h.zwischen || h.cash > 0).length;
}

function eur(n: number): string {
  return `${Math.round(n).toLocaleString("de-DE")} €`;
}

/** Hands in the declarations of all finished years: yourself (two days) or through the adviser (a fee). */
export function fileTaxes(ctx: Ctx, by: "self" | "advisor"): void {
  const state = ctx.state;
  const years = fileable(state);
  if (years.length === 0) ctx.fail("Gerade ist keine Steuererklärung fällig. Abgeben kannst du ab Januar für das Vorjahr.");
  if (by === "self") ctx.spend("tax", "Steuererklärung", TAX.fileDays);
  else {
    const fee = advisorFee(state) * years.length;
    if (state.cash < fee) ctx.fail(`Die Kanzlei möchte ${eur(fee)} Honorar.`);
    state.cash -= fee;
  }
  for (const y of years) {
    y.filed = state.month;
    y.by = by;
  }
  ctx.lesson("steuertermine");
}

/** The tax office's assessment: sets the tax, nets the prepayments, sets the next prepayments. */
function assess(ctx: Ctx, y: TaxYear, month: number, income: IncomeLines, notes: string[]): void {
  const state = ctx.state;
  const t = taxOf(state);
  const result: Record<TaxSubject, number> = {};
  const parts: string[] = [];
  let saved = 0;
  for (const subject of subjectsOf(t, y)) {
    const raw = rawTax(y, subject);
    const cut = y.by === "advisor" ? Math.round(raw * ADVISOR.cut) : 0;
    const extra = y.by === "estimate" ? Math.round(raw * TAX.estimate) : 0;
    const tax = raw - cut + extra;
    saved += cut;
    result[subject] = tax;
    const paid = prepaid(t, y.year, subject);
    // Open prepayments of the year are settled by the assessment; their surcharges stay.
    for (const d of t.debts.filter((x) => x.kind === "prepay" && x.year === y.year && x.subject === subject && x.paid === undefined)) {
      d.open = 0;
      if (d.surcharge <= 0) d.paid = month;
    }
    const diff = tax - paid;
    const who = subjectName(state, subject);
    if (diff > 0) {
      t.debts.push({ id: ctx.id("st"), subject, kind: "assessment", year: y.year, amount: diff, open: diff, surcharge: 0, due: month + 1 });
      parts.push(`${who}: Steuer ${eur(tax)}, vorausgezahlt ${eur(paid)}, Nachzahlung ${eur(diff)} fällig am ${dateText(month + 1, 10)}.`);
    } else if (diff < 0) {
      addCash(state, subject, -diff);
      if (subject === "p") income.taxes = (income.taxes ?? 0) - diff;
      parts.push(`${who}: Steuer ${eur(tax)}, vorausgezahlt ${eur(paid)}, Erstattung ${eur(-diff)} ist überwiesen.`);
    } else parts.push(`${who}: Steuer ${eur(tax)}, genau so vorausgezahlt.`);
    // Prepayments for the coming quarters follow this assessment (§ 37 EStG).
    t.prepay = { ...(t.prepay ?? {}), [subject]: Math.round(tax / 4) };
  }
  if (y.late && y.late > 0) {
    t.debts.push({ id: ctx.id("st"), subject: "p", kind: "late", year: y.year, amount: y.late, open: y.late, surcharge: 0, due: month + 1 });
    parts.push(`Verspätungszuschlag: ${eur(y.late)}, weil die Erklärung nach dem 31. Juli kam.`);
  }
  y.assessed = month;
  y.result = result;
  if (saved > 0) y.saved = saved;
  const quarter = Object.entries(t.prepay ?? {}).reduce((a, [, v]) => a + v, 0);
  const how = y.by === "estimate" ? " Ohne Erklärung hat das Finanzamt geschätzt und 10 % aufgeschlagen." : y.by === "advisor" ? ` Die Steuerberatung hat durch Gestaltung ${eur(saved)} gespart.` : "";
  ctx.mail({
    kind: "system",
    from: "Finanzamt",
    subject: `Steuerbescheid für Jahr ${y.year}`,
    body: `${parts.join(" ")}${how} Vorauszahlungen ab jetzt: ${eur(quarter)} je Quartal, fällig am 10. März, Juni, September und Dezember. Mehr unter Steuern.`,
  });
  notes.push(`Steuerbescheid für Jahr ${y.year} ist da.`);
  ctx.lesson("steuertermine");
}

/** What the coming prepayment should be to match this year's tax so far (the adviser's request, or yours). */
function fittingPrepay(t: TaxState, subject: TaxSubject, month: number): number {
  const year = taxYearOf(month);
  const y = t.years.find((x) => x.year === year);
  const expected = y ? rawTax(y, subject) : 0;
  const left = TAX.dates.filter((c) => c >= calIndex(month)).length;
  return Math.max(0, Math.round((expected - prepaid(t, year, subject)) / Math.max(1, left)));
}

/** Request to lower (or raise) the prepayments to this year's actual income. */
export function reducePrepay(ctx: Ctx): void {
  const state = ctx.state;
  const t = taxOf(state);
  if (!t.prepay || Object.values(t.prepay).every((v) => v <= 0)) ctx.fail("Du leistest keine Vorauszahlungen.");
  ctx.spend("tax", "Antrag Vorauszahlungen", TAX.reduceDays);
  for (const subject of Object.keys(t.prepay)) t.prepay[subject] = fittingPrepay(t, subject, state.month);
  ctx.lesson("steuertermine");
}

/** Pays what is due now, as far as the money goes (each debt in full). */
export function payTaxes(ctx: Ctx): number {
  const state = ctx.state;
  const t = taxOf(state);
  const open = t.debts.filter((x) => owed(x) > 0);
  if (open.length === 0) ctx.fail("Es ist nichts offen.");
  let paid = 0;
  let count = 0;
  for (const d of open) {
    const total = owed(d);
    if (cashOf(state, d.subject) < total) continue;
    addCash(state, d.subject, -total);
    d.open = 0;
    d.surcharge = 0;
    d.paid = state.month;
    count += 1;
    if (d.subject === "p") paid += total;
  }
  if (count === 0) ctx.fail("Dafür reicht das Geld auf dem Konto nicht.");
  return paid;
}

export function setAdvisor(ctx: Ctx, on: boolean, met: boolean): void {
  const t = taxOf(ctx.state);
  if (on) {
    if (!met) ctx.fail("Lerne die Steuerberatung erst im Netzwerk kennen.");
    if (t.advisor !== undefined) ctx.fail("Die Kanzlei arbeitet schon für dich.");
    t.advisor = ctx.state.month;
    ctx.lesson("steuertermine");
  } else {
    if (t.advisor === undefined) ctx.fail("Du hast keine Steuerberatung beauftragt.");
    delete t.advisor;
  }
}

/** Closing the month: prepayments, assessments, deadlines, surcharges. */
export function taxMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const state = ctx.state;
  if (!state.tax) return;
  const t = state.tax;
  // Due debts: paid by direct debit if the money is there, otherwise surcharges run.
  for (const d of t.debts.filter((x) => owed(x) > 0 && x.due <= month)) {
    const total = owed(d);
    if (cashOf(state, d.subject) >= total) {
      addCash(state, d.subject, -total);
      if (d.subject === "p") income.taxes = (income.taxes ?? 0) - total;
      d.open = 0;
      d.surcharge = 0;
      d.paid = month;
      continue;
    }
    // § 240 AO: 1 % per month begun on the arrears rounded down to 50 €; none on surcharges themselves.
    if (d.kind !== "late") d.surcharge += Math.floor(d.open / 50) * 50 * TAX.late;
    if (!d.warned) {
      d.warned = true;
      const who = d.subject === "p" ? "Dein Konto" : `Das Konto der ${subjectName(state, d.subject)}`;
      ctx.mail({
        kind: "system",
        from: "Finanzamt",
        subject: "Mahnung: Steuer nicht bezahlt",
        body: `${who} reicht nicht für ${eur(d.open)} (${DEBT_LABEL[d.kind]} für Jahr ${d.year}, fällig seit ${dateText(d.due, 10)}). Für jeden angefangenen Monat kommt 1 % Säumniszuschlag dazu. Bezahle unter Steuern, sobald das Geld da ist.`,
      });
      notes.push(`Steuer offen: ${eur(d.open)}. Säumniszuschläge laufen.`);
    }
  }
  // Declarations: the adviser hands in in May; after July the delay surcharge runs; in December the office estimates.
  const now = taxYearOf(month);
  for (const y of t.years.filter((x) => x.year < now && x.filed === undefined && needsFiling(t, x))) {
    if (t.advisor !== undefined && month >= monthOf(y.year + 1, ADVISOR.files)) {
      const fee = advisorFee(state);
      state.cash -= fee;
      income.taxes = (income.taxes ?? 0) - fee;
      y.filed = month;
      y.by = "advisor";
      notes.push(`Die Steuerberatung hat deine Erklärung für Jahr ${y.year} abgegeben (${eur(fee)} Honorar).`);
      continue;
    }
    if (month > deadlineOf(y.year)) {
      const tax = subjectsOf(t, y).reduce((a, s) => a + rawTax(y, s), 0);
      y.late = Math.round((y.late ?? 0) + Math.max(TAX.delayMin, tax * TAX.delay));
    }
    if (month === deadlineOf(y.year))
      ctx.mail({
        kind: "system",
        from: "Finanzamt",
        subject: `Erinnerung: Steuererklärung für Jahr ${y.year}`,
        body: `Die Erklärung für Jahr ${y.year} war bis 31. Juli fällig. Ab August kostet jeder angefangene Monat einen Verspätungszuschlag (0,25 % der Steuer, mindestens 25 €). Im Dezember schätzt das Finanzamt und schlägt 10 % auf.`,
      });
    if (month >= monthOf(y.year + 1, TAX.estimateAt)) {
      y.filed = month;
      y.by = "estimate";
    }
  }
  // Assessments a month after the declaration.
  for (const y of t.years.filter((x) => x.filed !== undefined && x.assessed === undefined && x.filed < month)) assess(ctx, y, month, income, notes);
  // Next month is a prepayment date: the amounts are set now (the adviser fits them to this year).
  if (TAX.dates.includes(calIndex(month + 1))) {
    const year = taxYearOf(month + 1);
    for (const [subject, base] of Object.entries(t.prepay ?? {})) {
      if (subject !== "p" && !holdingsOf(state).some((h) => h.id === subject)) continue;
      const amount = t.advisor !== undefined ? fittingPrepay(t, subject, month + 1) : base;
      if (amount > 0) t.debts.push({ id: ctx.id("st"), subject, kind: "prepay", year, amount, open: amount, surcharge: 0, due: month + 1 });
    }
  }
  // Old settled debts are dropped after two years.
  t.debts = t.debts.filter((d) => d.paid === undefined || d.paid > month - 24);
}

/** All taxes of the game so far: withheld, assessed (or still to assess), delay surcharges. */
export function taxTotal(state: GameState): number {
  const t = state.tax;
  if (!t) return 0;
  let sum = 0;
  for (const y of t.years) {
    sum += y.lines.filter((l) => isWithheld(l.kind)).reduce((a, l) => a + Math.max(0, l.tax), 0);
    for (const s of subjectsOf(t, y)) sum += y.result?.[s] ?? rawTax(y, s);
    sum += y.late ?? 0;
  }
  return Math.round(sum);
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface TaxDate {
  month: number;
  day: number;
  text: string;
  amount?: number;
  tone: "due" | "soon" | "info";
}

/** Coming tax dates: open debts, prepayments, the declaration deadline. */
export function taxDates(state: GameState, ahead = 12): TaxDate[] {
  const t = taxRead(state);
  const out: TaxDate[] = [];
  const m = state.month;
  for (const d of t.debts.filter((x) => owed(x) > 0)) {
    const label = d.kind === "prepay" ? `Vorauszahlung ${subjectName(state, d.subject)}` : d.kind === "late" ? "Verspätungszuschlag" : d.kind === "assessment" ? `Nachzahlung ${subjectName(state, d.subject)} (Jahr ${d.year})` : `${DEBT_LABEL[d.kind]} ${subjectName(state, d.subject)}`;
    out.push({ month: d.due, day: 10, text: d.surcharge > 0 ? `${label}, überfällig, mit Säumniszuschlag` : label, amount: owed(d), tone: d.due <= m ? "due" : "soon" });
  }
  const until = m + ahead;
  for (let k = m; k <= until; k++) {
    if (!TAX.dates.includes(calIndex(k))) continue;
    if (t.debts.some((d) => d.kind === "prepay" && d.due === k)) continue;
    const sum = Object.values(t.prepay ?? {}).reduce((a, v) => a + v, 0);
    if (sum > 0 && k > m) out.push({ month: k, day: 10, text: "Vorauszahlung (voraussichtlich)", amount: sum, tone: "info" });
  }
  for (const y of t.years.filter((x) => x.filed === undefined)) {
    const dl = deadlineOf(y.year);
    if (dl > until && y.year >= taxYearOf(m)) continue;
    if (!needsFiling(t, y) && y.year < taxYearOf(m)) continue;
    if (y.year >= taxYearOf(m) && y.lines.every((l) => isWithheld(l.kind))) continue;
    out.push({ month: dl, day: 31, text: `Steuererklärung für Jahr ${y.year}${t.advisor !== undefined ? " (macht die Kanzlei)" : ""}`, tone: dl <= m ? "due" : "info" });
  }
  for (const y of t.years.filter((x) => x.filed !== undefined && x.assessed === undefined))
    out.push({ month: y.filed! + 1, day: 28, text: `Bescheid für Jahr ${y.year} erwartet`, tone: "info" });
  return out.sort((a, b) => a.month - b.month || a.day - b.day);
}

/** One sentence for the sale mail: what the tax office will want. */
export function saleTaxText(st: SaleTax): string {
  if (st.holding) {
    const lock = st.lockTax > 0 ? ` Weil die Sperrfrist noch lief, versteuerst du privat einen Einbringungsgewinn: rund ${eur(st.lockTax)}.` : "";
    return ` Steuer: Die ${st.holding} zahlt nach § 8b KStG rund ${eur(st.tax)} (privat wären es rund ${eur(Math.max(0, st.privateTax))} gewesen). Das Geld bleibt in der Holding.${lock}`;
  }
  if (st.tax <= 0) return st.gain < 0 ? ` Steuerlich ein Verlust von ${eur(-st.gain)}: Er mindert deine Steuer im Bescheid.` : "";
  return ` Steuer: rund ${eur(st.tax)} (${st.kind === "stake" ? "60 % des Gewinns zum persönlichen Satz, Teileinkünfteverfahren" : "Abgeltungsteuer"}), fällig mit dem Steuerbescheid. Leg das Geld zurück.`;
}

/** What you owe privately and must pay within `months` (for the account planning of bots and the overview). */
export function taxDue(state: GameState, months = 0): number {
  return (state.tax?.debts ?? []).filter((d) => d.subject === "p" && d.due <= state.month + months).reduce((a, d) => a + owed(d), 0);
}

/** For the menu badge: due or overdue amounts, plus declarations you have to hand in yourself. */
export function taxTasks(state: GameState): number {
  const t = state.tax;
  if (!t) return 0;
  const due = t.debts.filter((d) => owed(d) > 0 && d.due <= state.month).length;
  return due + (t.advisor === undefined ? fileable(state).length : 0);
}
