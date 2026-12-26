import { markenMiete } from "./marke";
import { hotelErtrag, jahresLauf } from "./hotel";
import { fluss } from "./fluss";
import { monthLabel } from "./config";
import { addEinlage, book, bookEstateSale, bookRent, holdingList, holdingsOf, TAX } from "./tax";
import { addPerk } from "./consumption";
import { eur, mio, pickOf, roundTo, type Ctx } from "./mna-core";
import { contactOf, netRandom, personOf } from "./network";
import { officeOf } from "./office";
import type { GameState, IncomeLines, Regime } from "./types";
import { reiseHin } from "./fahrt";
import { monthDays } from "./office";
import type { Befund, Binding, EstateKind, EstateOffer, EstateState, Lease, Mortgage, PremiumKind, Property, TenantGrade } from "./wealth-types";
import { rang } from "./ruf";

// Immobilien: eine Anlageklasse neben den Beteiligungen. Kaufen mit Hypothek,
// Miete nach Leerstand, Instandhaltung, Zinsbindung und Anschlusszins. Der
// Marktzins folgt einem festen Ablauf: etwa alle fünfeinhalb Jahre eine Wende,
// neun Monate vorher in den Wirtschaftsnachrichten angekündigt.

// ---------------------------------------------------------------------------
// Zinszyklus
// ---------------------------------------------------------------------------

/** Mortgage rate for ten years fixed at the start of the game. */
export const RATE_BASE = 0.034;
/** Month the first rate turn begins; every RATE_PERIOD months the next one, up and down in turn. */
export const RATE_FIRST_TURN = 58;
export const RATE_PERIOD = 66;
/** A turn moves the rate this far, in four quarterly steps. */
export const RATE_MOVE = 0.02;
/** The news announce a turn this many months ahead. */
export const RATE_ANNOUNCE = 9;
/** Shorter fixed periods are cheaper, longer ones cost a premium. */
export const BINDING_OFFSET: Record<Binding, number> = { 5: -0.004, 10: 0, 15: 0.003 };
export const BINDINGS: Binding[] = [5, 10, 15];
/** Initial repayment per year on top of the interest (German annuity loan). */
export const REPAYMENT = 0.02;
/** Surcharge per started 5 points of loan-to-value above 60 %. */
export const LTV_SURCHARGE = 0.001;
/** A warm bank contact gets a better rate. */
export const BANK_DISCOUNT = 0.002;
export const BANK_WARMTH = 50;

export interface RateTurn {
  month: number;
  up: boolean;
}

/** The k-th rate turn (0 = first). */
export function rateTurn(k: number): RateTurn {
  return { month: RATE_FIRST_TURN + k * RATE_PERIOD, up: k % 2 === 0 };
}

/** The next turn that has not started by `month`. */
export function nextTurn(month: number): RateTurn {
  let k = 0;
  while (rateTurn(k).month <= month) k++;
  return rateTurn(k);
}

/** Market rate for a new mortgage in a month, by fixed period. A turn moves it in four steps over twelve months. */
export function marketRate(month: number, binding: Binding = 10): number {
  let r = RATE_BASE;
  for (let k = 0; ; k++) {
    const t = rateTurn(k);
    if (t.month > month) break;
    const steps = Math.min(4, Math.floor((month - t.month) / 3) + 1);
    r += ((t.up ? 1 : -1) * RATE_MOVE * steps) / 4;
  }
  return Math.round((r + BINDING_OFFSET[binding]) * 10_000) / 10_000;
}

/** A turn is announced: from RATE_ANNOUNCE months before it begins. */
export function announcedTurn(month: number): RateTurn | null {
  const t = nextTurn(month);
  return t.month - month <= RATE_ANNOUNCE ? t : null;
}

// ---------------------------------------------------------------------------
// Objektarten und Städte
// ---------------------------------------------------------------------------

export interface KindDef {
  kind: EstateKind;
  label: string;
  price: [number, number];
  /** Gross rental yield: annual rent ÷ price. */
  yield: [number, number];
  maxLtv: number;
  spread: number;
  /** Maintenance per year, as share of the value. */
  upkeep: number;
  /** Rent growth per year (index clauses, market). */
  growth: number;
  /** Value change per percentage point of market rate since purchase. */
  rateSens: number;
  vacancy: Record<Regime, number>;
  /** Spread of the monthly vacancy around its level. */
  noise: number;
  units: [number, number];
  area: [number, number];
  /** Net worth the bank wants to see. */
  worth: number;
  reputation: number;
  text: string;
  /** Großes Objekt mit Ankermieter (ab PREMIUM_WORTH Vermögen oder mit Family Office). */
  premium?: boolean;
}

export const KINDS: Record<EstateKind, KindDef> = {
  wohnung: {
    kind: "wohnung",
    label: "Wohnung",
    price: [280_000, 620_000],
    yield: [0.041, 0.047],
    maxLtv: 0.8,
    spread: 0,
    upkeep: 0.006,
    growth: 0.03,
    rateSens: 0.045,
    vacancy: { boom: 0.01, normal: 0.02, weak: 0.03, crash: 0.04 },
    noise: 0.015,
    units: [1, 1],
    area: [55, 115],
    worth: 400_000,
    reputation: 0,
    text: "Eine vermietete Eigentumswohnung. Wenig Arbeit, wenig Leerstand, kleine Rendite.",
  },
  mfh: {
    kind: "mfh",
    label: "Mehrfamilienhaus",
    price: [1_400_000, 3_600_000],
    yield: [0.049, 0.056],
    maxLtv: 0.75,
    spread: 0.0015,
    upkeep: 0.009,
    growth: 0.027,
    rateSens: 0.05,
    vacancy: { boom: 0.02, normal: 0.03, weak: 0.05, crash: 0.07 },
    noise: 0.02,
    units: [6, 14],
    area: [480, 1_200],
    worth: 1_500_000,
    reputation: 0,
    text: "Ein ganzes Haus mit mehreren Wohnungen. Mehr Rendite, mehr Instandhaltung.",
  },
  gewerbe: {
    kind: "gewerbe",
    label: "Gewerbe",
    price: [3_500_000, 9_000_000],
    yield: [0.064, 0.074],
    maxLtv: 0.65,
    spread: 0.005,
    upkeep: 0.011,
    growth: 0.02,
    rateSens: 0.06,
    vacancy: { boom: 0.06, normal: 0.1, weak: 0.16, crash: 0.24 },
    noise: 0.06,
    units: [3, 8],
    area: [1_200, 3_800],
    worth: 4_000_000,
    reputation: 0,
    text: "Büros und Läden. Hohe Miete, aber der Leerstand schwankt stark mit der Konjunktur.",
  },
  penthouse: {
    kind: "penthouse",
    label: "Penthouse",
    price: [2_400_000, 4_500_000],
    yield: [0.021, 0.024],
    maxLtv: 0.6,
    spread: 0.003,
    upkeep: 0.01,
    growth: 0.03,
    rateSens: 0.045,
    vacancy: { boom: 0, normal: 0, weak: 0, crash: 0 },
    noise: 0,
    units: [1, 1],
    area: [180, 320],
    worth: 3_000_000,
    reputation: 60,
    text: "Wohnsitz und Büro zugleich: Du zahlst keine Büromiete mehr und lädst Gäste ein. Bringt Ruf, aber keine Miete.",
  },
  logistik: {
    kind: "logistik",
    label: "Logistikpark",
    price: [20_000_000, 150_000_000],
    yield: [0.05, 0.057],
    maxLtv: 0.6,
    spread: 0.004,
    upkeep: 0.004,
    growth: 0.024,
    rateSens: 0.065,
    vacancy: { boom: 0.01, normal: 0.02, weak: 0.04, crash: 0.06 },
    noise: 0.01,
    units: [2, 6],
    area: [40_000, 220_000],
    worth: 0,
    reputation: 0,
    text: "Hallen an der Autobahn, vermietet an Händler und Spediteure. Lange Verträge, wenig Instandhaltung, solide 5 bis 6 %.",
    premium: true,
  },
  buero: {
    kind: "buero",
    label: "Büroturm",
    price: [40_000_000, 250_000_000],
    yield: [0.054, 0.062],
    maxLtv: 0.6,
    spread: 0.006,
    upkeep: 0.006,
    growth: 0.022,
    rateSens: 0.07,
    vacancy: { boom: 0.03, normal: 0.06, weak: 0.1, crash: 0.15 },
    noise: 0.02,
    units: [8, 30],
    area: [18_000, 80_000],
    worth: 0,
    reputation: 0,
    text: "Ein Turm in der Innenstadt mit einem großen Ankermieter. Zieht er aus oder setzt sich das Homeoffice durch, stehen ganze Etagen leer.",
    premium: true,
  },
  hotel: {
    kind: "hotel",
    label: "Hotel",
    price: [30_000_000, 180_000_000],
    yield: [0.055, 0.063],
    maxLtv: 0.55,
    spread: 0.007,
    upkeep: 0.005,
    growth: 0.024,
    rateSens: 0.065,
    vacancy: { boom: 0, normal: 0.02, weak: 0.05, crash: 0.1 },
    noise: 0.01,
    units: [1, 3],
    area: [12_000, 45_000],
    worth: 0,
    reputation: 0,
    text: "Verpachtet an eine Hotelgruppe für 15 bis 25 Jahre. Die Pacht ist fest, solange der Betreiber durchhält; in einer Reiseflaute wird es eng.",
    premium: true,
  },
  center: {
    kind: "center",
    label: "Shoppingcenter",
    price: [60_000_000, 300_000_000],
    yield: [0.066, 0.076],
    maxLtv: 0.55,
    spread: 0.008,
    upkeep: 0.009,
    growth: 0.018,
    rateSens: 0.07,
    vacancy: { boom: 0.04, normal: 0.07, weak: 0.12, crash: 0.18 },
    noise: 0.03,
    units: [60, 180],
    area: [30_000, 110_000],
    worth: 0,
    reputation: 0,
    text: "Ein Einkaufszentrum mit Warenhaus als Anker und vielen Läden. Die höchste Rendite, aber der Onlinehandel nagt an jedem Mietvertrag.",
    premium: true,
  },
  quartier: {
    kind: "quartier",
    label: "Stadtquartier",
    price: [150_000_000, 300_000_000],
    yield: [0.045, 0.051],
    maxLtv: 0.6,
    spread: 0.003,
    upkeep: 0.007,
    growth: 0.027,
    rateSens: 0.055,
    vacancy: { boom: 0.01, normal: 0.02, weak: 0.03, crash: 0.04 },
    noise: 0.01,
    units: [400, 1_200],
    area: [60_000, 200_000],
    worth: 0,
    reputation: 0,
    text: "Hunderte Wohnungen, Läden, eine Kita und ein Nahversorger als Anker. Breit gestreut, kaum Leerstand, dafür die kleinste Rendite.",
    premium: true,
  },
};

export const ESTATE_KINDS: EstateKind[] = ["wohnung", "mfh", "gewerbe", "penthouse", "logistik", "buero", "hotel", "center", "quartier"];
export const PREMIUM_KINDS: PremiumKind[] = ["logistik", "buero", "hotel", "center", "quartier"];
export const isPremium = (kind: EstateKind): kind is PremiumKind => KINDS[kind].premium === true;

export interface EstateCity {
  id: string;
  name: string;
  /** Transfer tax, notary and agent as share of the price. */
  costs: number;
  /** Price level and yield level against the average. */
  price: number;
  yield: number;
  districts: string[];
}

export const ESTATE_CITIES: EstateCity[] = [
  {
    id: "berlin",
    name: "Berlin",
    costs: 0.09,
    price: 1,
    yield: 1,
    districts: ["Prenzlauer Berg", "Friedrichshain", "Charlottenburg", "Schöneberg", "Mitte"],
  },
  { id: "hamburg", name: "Hamburg", costs: 0.085, price: 1.1, yield: 0.95, districts: ["HafenCity", "Eimsbüttel", "Ottensen", "Winterhude", "Altona"] },
  {
    id: "muenchen",
    name: "München",
    costs: 0.07,
    price: 1.3,
    yield: 0.85,
    districts: ["Glockenbach", "Schwabing", "Haidhausen", "Bogenhausen", "Maxvorstadt"],
  },
  {
    id: "frankfurt",
    name: "Frankfurt",
    costs: 0.095,
    price: 1.05,
    yield: 1.05,
    districts: ["Westend", "Sachsenhausen", "Nordend", "Bockenheim", "Niederrad"],
  },
  { id: "wien", name: "Wien", costs: 0.08, price: 0.95, yield: 0.95, districts: ["Josefstadt", "Neubau", "Wieden", "Leopoldstadt", "Döbling"] },
  { id: "luzern", name: "Luzern", costs: 0.045, price: 1.25, yield: 0.9, districts: ["Altstadt", "Tribschen", "Würzenbach", "Seeburg", "Hirschmatt"] },
];

/** Hier gibt es nichts zu kaufen, aber du kannst selbst bauen (bau.ts). */
const AUSLAND: EstateCity[] = [
  { id: "lissabon", name: "Lissabon", costs: 0.08, price: 0.85, yield: 1.1, districts: [] },
  { id: "palma", name: "Palma", costs: 0.1, price: 1.25, yield: 1, districts: [] },
  { id: "newyork", name: "New York", costs: 0.04, price: 2, yield: 1, districts: [] },
];

/** Bild der Objektart, selbst modelliert: public/boardroom/immo-<art>.webp. */
export const estateImage = (kind: EstateKind) => `immo-${kind}`;

export function estateCity(id: string): EstateCity {
  return ESTATE_CITIES.find((c) => c.id === id) ?? AUSLAND.find((c) => c.id === id) ?? ESTATE_CITIES[0]!;
}

const NAMES: Record<EstateKind, string[]> = {
  wohnung: ["2-Zimmer-Wohnung", "3-Zimmer-Wohnung", "Altbauwohnung", "Dachgeschosswohnung", "Gartenwohnung"],
  mfh: ["Gründerzeithaus", "Zinshaus", "Stadthaus", "Wohnhaus", "Eckhaus"],
  gewerbe: ["Bürohaus", "Geschäftshaus", "Ärztehaus", "Büro- und Ladenhaus", "Gewerbehof"],
  penthouse: ["Penthouse", "Penthouse mit Dachterrasse", "Penthouse am Park", "Penthouse mit Weitblick", "Penthouse über den Dächern"],
  logistik: ["Logistikpark", "Verteilzentrum", "Logistikhub"],
  buero: ["Büroturm", "Bürocampus", "Office Tower"],
  hotel: ["Grandhotel", "Kongresshotel", "Hotel am Ring"],
  center: ["Shoppingcenter", "Einkaufsgalerie", "Stadtgalerie"],
  quartier: ["Stadtquartier", "Neues Quartier", "Wohn- und Geschäftsquartier"],
};

// ---------------------------------------------------------------------------
// Große Objekte: Ankermieter, Branchenkrisen, Covenant
// ---------------------------------------------------------------------------

/** Vermögen, ab dem die Bank große Objekte anbietet (oder ein Family Office). */
export const PREMIUM_WORTH = 20_000_000;
/** Große Objekte wechseln oft als Share Deal den Besitzer (weniger Grunderwerbsteuer), Makler verhandeln die Provision: Anteil der üblichen Nebenkosten. */
export const PREMIUM_COSTS = { buy: 0.6, sale: 0.5 } as const;
/** Mindest-Zinsdeckung (Interest Cover): Mieteinnahmen nach Kosten ÷ Zinsen im Jahr. Darunter verlangt die Bank Geld. */
export const COVENANT_ICR = 1.3;
/** Höchstens so viel des Darlehens fordert die Bank bei einem Covenant-Bruch auf einmal zurück. */
export const COVENANT_SWEEP = 0.25;
/** Neuvermietung über einen Makler: Provision in Monatsmieten des Ankers, mietfreie Monate für den neuen Mieter. */
export const RELET = { fee: 3, free: 6, days: 1 } as const;
/** Monate, bis der Makler einen Ankermieter findet, je Marktlage (Branchenkrise: drei mehr). */
export const LETTING_MONTHS: Record<Regime, number> = { boom: 3, normal: 4, weak: 6, crash: 9 };
/** Repositionierung (Umbau) großer Objekte: Kosten als Anteil am Wert, Monate. */
export const REPOSITION = { cost: 0.07, months: 6, days: 2 } as const;
/** Ohne Makler findet die Verwaltung pro Monat mit dieser Chance selbst einen Mieter, zu schlechteren Bedingungen. */
export const SELF_LET = 0.03;
/** Ausfall des Ankermieters (Insolvenz) pro Monat je Bonität, mal Marktlage. */
export const DEFAULT_CHANCE: Record<TenantGrade, number> = { A: 0.0005, B: 0.0015, C: 0.005 };
export const DEFAULT_REGIME: Record<Regime, number> = { boom: 0.6, normal: 1, weak: 1.8, crash: 3 };
/** Verlängerung bei Vertragsende je Bonität, plus Marktlage. */
export const RENEW_CHANCE: Record<TenantGrade, number> = { A: 0.75, B: 0.65, C: 0.5 };
export const RENEW_REGIME: Record<Regime, number> = { boom: 0.1, normal: 0, weak: -0.1, crash: -0.2 };
/** Neue Miete bei Verlängerung oder Neuvermietung gegenüber der alten, je Marktlage. */
export const MARKET_RENT: Record<Regime, number> = { boom: 1.05, normal: 1, weak: 0.95, crash: 0.9 };
export const GRADE_LABEL: Record<TenantGrade, string> = { A: "A (sehr gut)", B: "B (gut)", C: "C (schwach)" };

interface PremiumDef {
  /** Anteil des Ankermieters an der Miete. */
  share: [number, number];
  /** Vertragslaufzeit in Jahren beim Kauf. */
  years: [number, number];
  tenants: Record<TenantGrade, string[]>;
  /** Branchenkrise: Chance im Jahr, Dauer 24 Monate. */
  shock: { label: string; chance: number; text: string } | null;
}

export const PREMIUM: Record<PremiumKind, PremiumDef> = {
  logistik: {
    share: [0.8, 1],
    years: [5, 12],
    tenants: { A: ["Nordpaket Logistik AG", "Handelshaus Rhein"], B: ["Spedition Kessler", "Frischewelt Großhandel"], C: ["QuickShip24", "Lagerprofi GmbH"] },
    shock: { label: "Überangebot an Hallen", chance: 0.03, text: "Überall werden neue Hallen gebaut. Mieter verhandeln hart, Bewerter rechnen mit weniger." },
  },
  buero: {
    share: [0.5, 0.7],
    years: [5, 10],
    tenants: { A: ["Landesbank Mitte", "Versicherungsgruppe Hanse"], B: ["Kanzlei Berger & Partner", "Softwarehaus Vektor"], C: ["Coworking Plus", "Campus Nord GmbH"] },
    shock: { label: "Homeoffice-Welle", chance: 0.06, text: "Große Arbeitgeber geben Flächen zurück, weil die Leute zu Hause arbeiten. Büros verlieren an Wert, neue Mieter wollen Rabatte." },
  },
  hotel: {
    share: [0.9, 0.95],
    years: [15, 25],
    tenants: { A: ["Grand Hotels Europa", "Hotelgruppe Alpenrose"], B: ["Citystay Hotels", "Urban Rooms"], C: ["Boutique Hotel Kranich"] },
    shock: { label: "Reiseflaute", chance: 0.05, text: "Messen fallen aus, Geschäftsreisen werden gestrichen. Hotelbetreiber kämpfen, Pächter bitten um Stundung." },
  },
  center: {
    share: [0.35, 0.5],
    years: [5, 10],
    tenants: { A: ["Warenhaus Merkur", "Frischmarkt AG"], B: ["Modehaus Lenz", "Elektronikmarkt Volt"], C: ["Discount-Welt", "Sportwelt Outlet"] },
    shock: { label: "Krise im Einzelhandel", chance: 0.08, text: "Der Onlinehandel wächst, Ketten schließen Filialen. Einkaufszentren verlieren Mieter und Wert." },
  },
  quartier: {
    share: [0.2, 0.3],
    years: [5, 10],
    tenants: { A: ["Frischmarkt AG", "Städtische Kitas"], B: ["Ärztezentrum Mitte"], C: ["Fitnesskette Pulse"] },
    shock: null,
  },
};

const premiumKind = (kind: EstateKind): PremiumKind | null => (isPremium(kind) ? kind : null);

/** Share of the full rent that is paid this month: the anchor (unless gone or rent-free) and the small tenants. */
export function payingShare(p: Pick<Property, "kind" | "lease" | "anchorShare" | "occupancy">, month: number): number {
  if (!isPremium(p.kind)) return p.occupancy ?? 1;
  const share = p.anchorShare ?? 0;
  const rest = (p.occupancy ?? 1) - (p.lease ? share : 0);
  const anchor = p.lease && !(p.lease.free !== undefined && p.lease.free >= month) ? share : 0;
  return Math.max(0, anchor + rest);
}

function drawGrade(r: () => number, good = false): TenantGrade {
  const x = r();
  if (good) return x < 0.55 ? "A" : "B";
  return x < 0.45 ? "A" : x < 0.85 ? "B" : "C";
}

export function newLease(r: () => number, kind: PremiumKind, month: number, share: number, years: [number, number], good = false, free = 0): Lease {
  const grade = drawGrade(r, good);
  const lease: Lease = { tenant: pickOf(r, PREMIUM[kind].tenants[grade]), grade, share, until: month + 12 * (years[0] + Math.floor(r() * (years[1] - years[0] + 1))) - 1 };
  if (free > 0) lease.free = month + free;
  return lease;
}

/** Ein Sektor-Schock für alle Objekte einer Art: aus dem Seed, also für alle Spieler gleich. */
export function sectorShock(seed: number, kind: PremiumKind, month: number): boolean {
  const shock = PREMIUM[kind].shock;
  return !!shock && netRandom(seed, `estate|shock|${kind}|${month}`)() < shock.chance / 12;
}

/** Condition 1..5: vacancy, value and wear. */
const COND_VACANCY = [2, 2, 1.4, 1, 0.85, 0.7];
const COND_VALUE = [0.9, 0.9, 0.95, 1, 1.02, 1.04];
export const CONDITION_LABEL = ["", "sanierungsbedürftig", "einfach", "ordentlich", "gut", "neuwertig"];
/** The condition drops one step after this many months. */
export const WEAR_MONTHS = 96;
/** Renovation: cost as share of the value, months of building with lower rent, rent increase after. */
export const RENOVATION = { cost: 0.08, months: 3, vacancy: 0.2, rent: 0.06 } as const;
/** Selling: agent and notary as share of the value. */
export const SALE_COSTS = 0.03;
/** Early repayment fee per year of fixed rate left, at most PREPAY_MAX. */
export const PREPAY_PER_YEAR = 0.01;
export const PREPAY_MAX = 0.05;
export const ESTATE_DAYS = { buy: 2, sell: 1, renovate: 1 } as const;
/** Net worth from which the bank talks about property at all. */
export const ESTATE_WORTH = 400_000;
/** Career side goal: market value of investment property (penthouse excluded). */
export const MAGNATE_TIERS = [
  { name: "Bronze", value: 2_000_000 },
  { name: "Silber", value: 8_000_000 },
  { name: "Gold", value: 20_000_000 },
  { name: "Platin", value: 75_000_000 },
  { name: "Diamant", value: 250_000_000 },
  { name: "Imperium", value: 1_000_000_000 },
] as const;

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

function emptyEstate(): EstateState {
  return { offers: [], offersMonth: 0, owned: [], markt: 2, record: { bought: 0, sold: 0, refinanced: 0, topUps: 0, gains: 0 } };
}

export function estateOf(state: GameState): EstateState {
  state.wealth = state.wealth ?? {};
  if (!state.wealth.estate) state.wealth.estate = emptyEstate();
  return state.wealth.estate;
}

export function estateRead(state: GameState): EstateState {
  return state.wealth?.estate ?? emptyEstate();
}

export function ownsPenthouse(state: GameState): boolean {
  return estateRead(state).owned.some((p) => p.kind === "penthouse");
}

/** Office rent this month: nothing while the player works from the penthouse. */
export function officeRent(state: GameState): number {
  return ownsPenthouse(state) ? 0 : officeOf(state).rent;
}

// ---------------------------------------------------------------------------
// Bewertung und Kredit
// ---------------------------------------------------------------------------

/**
 * Käufer rechnen gegen den Zins: Ist er hoch, zahlen sie für dieselbe Miete weniger. 1 beim Zins vom Spielbeginn.
 * Gilt für neue Angebote und für den Bestand, sonst wäre ein gekauftes Haus weniger wert als dasselbe nebenan.
 */
export const zinsNiveau = (kind: EstateKind, month: number): number => Math.max(0.5, 1 - KINDS[kind].rateSens * (marketRate(month) - RATE_BASE) * 100);

/** Market value: the rent moves it, the market rate since purchase and the condition. */
export function propertyValue(p: Property, month: number): number {
  const def = KINDS[p.kind];
  const rateFactor = zinsNiveau(p.kind, month) / Math.max(0.5, 1 - def.rateSens * (p.rate0 - RATE_BASE) * 100);
  const cond = COND_VALUE[p.condition]! / COND_VALUE[p.condition0]!;
  // Offices with many empty floors are worth less.
  const empty = p.kind === "gewerbe" ? Math.max(0, 1 - (p.occupancy ?? 1) - def.vacancy.normal) : 0;
  return Math.round(p.price * (p.rent / p.rent0) * rateFactor * cond * (1 - empty) * premiumFactor(p, month));
}

/**
 * Große Objekte: Ein Käufer rechnet die leere Ankerfläche (Neuvermietung kostet Zeit und Geld),
 * eine kurze Restlaufzeit des Ankervertrags (WALT) und eine Branchenkrise vom Wert ab.
 */
export function premiumFactor(p: Pick<Property, "kind" | "lease" | "anchorShare" | "shock" | "betrieb">, month: number): number {
  if (!isPremium(p.kind)) return 1;
  // Selbst geführt: Der Käufer übernimmt das Geschäft mit und zahlt für das, was es verdient.
  if (p.betrieb) return Math.max(0.55, Math.min(1.7, 0.68 + p.betrieb.guete * 0.42)) * (p.shock && p.shock.until >= month ? 0.9 : 1);
  const share = p.anchorShare ?? 0;
  let f = 1;
  if (!p.lease) f -= share * 0.6;
  else f -= share * 0.1 * Math.max(0, 1 - (p.lease.until - month + 1) / 36);
  if (p.shock && p.shock.until >= month) f *= 0.9;
  return f;
}

export function rateFor(state: GameState, kind: EstateKind, ltv: number, binding: Binding, month = state.month): number {
  const def = KINDS[kind];
  const over = Math.max(0, Math.ceil((ltv - 0.6 - 1e-9) / 0.05));
  const bank = contactOf(state, "bank");
  const discount = bank?.met && bank.warmth >= BANK_WARMTH ? BANK_DISCOUNT : 0;
  return Math.round((marketRate(month, binding) + def.spread + over * LTV_SURCHARGE - discount) * 10_000) / 10_000;
}

export function bankDiscount(state: GameState): { name: string; active: boolean } {
  const bank = contactOf(state, "bank");
  return { name: bank ? personOf(state, bank).name : "Deine Bank", active: !!bank?.met && bank.warmth >= BANK_WARMTH };
}

export function paymentOf(balance: number, rate: number): number {
  return Math.round((balance * (rate + REPAYMENT)) / 12);
}

/** Balance left after `months` of an annuity loan. */
export function balanceAfter(balance: number, rate: number, payment: number, months: number): number {
  let b = balance;
  for (let i = 0; i < months && b > 0; i++) b = Math.max(0, b + (b * rate) / 12 - payment);
  return Math.round(b);
}

export interface Financing {
  price: number;
  costs: number;
  loan: number;
  equity: number;
  /** Own money needed in total: equity plus costs. */
  cash: number;
  rate: number;
  payment: number;
  /** Monthly rent after typical vacancy, minus maintenance and the loan. */
  rentMonth: number;
  upkeepMonth: number;
  cashflow: number;
  /** Debt service coverage: net rent ÷ loan payment. */
  dscr: number | null;
  /** Große Objekte: Zinsdeckung (Miete nach Kosten ÷ Zinsen), die Bank verlangt mindestens COVENANT_ICR. */
  icr: number | null;
  /** Im Jahr auf dein eigenes Geld: Miete nach Kosten und Zinsen plus üblicher Wertzuwachs. */
  aufEigen: number | null;
  /** Rent ÷ price (gross yield) and price ÷ rent (multiplier). */
  grossYield: number;
  factor: number;
  /** Balance when the fixed rate ends and the cash flow if the rate is then two points higher. */
  rest: number;
  stressRate: number;
  stressCashflow: number;
}

export function maxLtv(kind: EstateKind): number {
  return KINDS[kind].maxLtv;
}

/** What a purchase would look like with this loan; also used by the page. */
export function financing(state: GameState, offer: Pick<EstateOffer, "kind" | "price" | "rent" | "city" | "condition" | "lease">, ltvIn: number, binding: Binding): Financing {
  const def = KINDS[offer.kind];
  const ltv = Math.max(0, Math.min(def.maxLtv, ltvIn));
  const costs = Math.round(offer.price * estateCity(offer.city).costs * (isPremium(offer.kind) ? PREMIUM_COSTS.buy : 1));
  const loan = roundTo(offer.price * ltv, 1_000);
  const equity = offer.price - loan;
  const rate = rateFor(state, offer.kind, ltv, binding);
  const payment = loan > 0 ? paymentOf(loan, rate) : 0;
  const occupancy = offer.lease ? offer.lease.share + (1 - offer.lease.share) * (1 - def.vacancy.normal) : 1 - def.vacancy.normal * COND_VACANCY[offer.condition]!;
  const rentMonth = offer.kind === "penthouse" ? 0 : Math.round((offer.rent / 12) * occupancy);
  const upkeepMonth = Math.round((offer.price * def.upkeep) / 12);
  const cashflow = rentMonth - upkeepMonth - payment;
  const rest = loan > 0 ? balanceAfter(loan, rate, payment, binding * 12) : 0;
  const stressRate = rate + 0.02;
  const stressCashflow = rentMonth - upkeepMonth - (rest > 0 ? paymentOf(rest, stressRate) : 0);
  return {
    price: offer.price,
    costs,
    loan,
    equity,
    cash: equity + costs,
    rate,
    payment,
    rentMonth,
    upkeepMonth,
    cashflow,
    dscr: payment > 0 ? (rentMonth - upkeepMonth) / payment : null,
    icr: isPremium(offer.kind) && loan > 0 ? (rentMonth - upkeepMonth) / ((loan * rate) / 12) : null,
    aufEigen: offer.kind === "penthouse" ? null : ((rentMonth - upkeepMonth) * 12 - loan * rate + offer.price * def.growth) / (equity + costs),
    grossYield: offer.rent / offer.price,
    factor: offer.price / offer.rent,
    rest,
    stressRate,
    stressCashflow,
  };
}

/** Große Objekte, Infrastruktur und Private Credit: ab PREMIUM_WORTH Vermögen oder mit Family Office. */
export function premiumUnlocked(state: GameState, worth: number): boolean {
  return worth >= PREMIUM_WORTH || state.familyOffice !== undefined;
}

/** Why the player cannot buy this kind of property now, or null. */
export function kindBlocker(state: GameState, kind: EstateKind, worth: number): string | null {
  const def = KINDS[kind];
  if (def.premium && !premiumUnlocked(state, worth)) return `Große Objekte bietet dir die Bank ab ${mio(PREMIUM_WORTH)} Vermögen oder mit Family Office an.`;
  if (worth < def.worth) return `Die Bank finanziert ${ARTICLE[kind]} erst ab ${mio(def.worth)} Vermögen.`;
  if (rang(state) < def.reputation) return `Ein Penthouse dieser Lage verkauft man dir ab ${def.reputation} Ruf.`;
  if (kind === "penthouse" && ownsPenthouse(state)) return "Ein Penthouse hast du schon.";
  return null;
}

// ---------------------------------------------------------------------------
// Angebote
// ---------------------------------------------------------------------------

const ARTICLE: Record<EstateKind, string> = {
  wohnung: "eine Wohnung",
  mfh: "ein Mehrfamilienhaus",
  gewerbe: "Gewerbe",
  penthouse: "ein Penthouse",
  logistik: "einen Logistikpark",
  buero: "einen Büroturm",
  hotel: "ein Hotel",
  center: "ein Shoppingcenter",
  quartier: "ein Stadtquartier",
};

const OFFER_KINDS: EstateKind[] = ["wohnung", "wohnung", "mfh", "gewerbe", "penthouse"];

/** New listings each quarter, drawn from the seed: the same game shows the same houses. */
export function drawOffers(state: GameState, month: number): EstateOffer[] {
  const r = netRandom(state.seed, `estate|offers|${month}`);
  return OFFER_KINDS.map((kind, i) => {
    const def = KINDS[kind];
    const city = pickOf(r, ESTATE_CITIES);
    const district = pickOf(r, city.districts);
    const base = def.price[0] + r() * (def.price[1] - def.price[0]);
    const price = roundTo(base * city.price, kind === "wohnung" ? 5_000 : 25_000);
    const condition = 2 + Math.floor(r() * 4);
    const yieldBase = def.yield[0] + r() * (def.yield[1] - def.yield[0]);
    // Run-down houses are cheaper per euro of rent, new ones dearer.
    const gross = (yieldBase * city.yield * (1 + (3 - condition) * 0.03)) / zinsNiveau(kind, month);
    const units = def.units[0] + Math.floor(r() * (def.units[1] - def.units[0] + 1));
    const area = roundTo(def.area[0] + r() * (def.area[1] - def.area[0]), 5);
    return {
      id: `im${month}-${i}`,
      kind,
      name: `${pickOf(r, NAMES[kind])} ${district}`,
      city: city.id,
      district,
      price,
      rent: roundTo(price * gross, 100),
      condition,
      units,
      area,
      expires: month + 2,
    };
  }).sort((a, b) => a.price - b.price);
}

/** Große Objekte für dieses Quartal: drei Angebote mit Ankermieter, eigener Zufall (die kleinen Angebote bleiben gleich). */
export function drawPremiumOffers(state: GameState, month: number): EstateOffer[] {
  const r = netRandom(state.seed, `estate|premium|${month}`);
  const out: EstateOffer[] = [];
  for (let i = 0; i < 3; i++) {
    const kind = pickOf(r, PREMIUM_KINDS);
    const def = KINDS[kind];
    const city = pickOf(r, ESTATE_CITIES);
    const district = pickOf(r, city.districts);
    const price = roundTo((def.price[0] + r() * (def.price[1] - def.price[0])) * city.price, 500_000);
    const pd = PREMIUM[kind];
    const share = Math.round((pd.share[0] + r() * (pd.share[1] - pd.share[0])) * 100) / 100;
    const lease = newLease(r, kind, month, share, pd.years);
    // A strong tenant costs more per euro of rent, a weak one less.
    const gross = (def.yield[0] + r() * (def.yield[1] - def.yield[0])) * city.yield * ((lease.grade === "A" ? 0.97 : lease.grade === "C" ? 1.06 : 1) / zinsNiveau(kind, month));
    out.push({
      id: `ip${month}-${i}`,
      kind,
      name: `${pickOf(r, NAMES[kind])} ${district}`,
      city: city.id,
      district,
      price,
      rent: roundTo(price * gross, 1_000),
      condition: 3 + Math.floor(r() * 3),
      units: def.units[0] + Math.floor(r() * (def.units[1] - def.units[0] + 1)),
      area: roundTo(def.area[0] + r() * (def.area[1] - def.area[0]), 500),
      expires: month + 2,
      lease,
    });
  }
  return out.sort((a, b) => a.price - b.price);
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

/** A holding that owns property: rents and sales are taxed there. */
function ownerHolding(state: GameState, p: Pick<Property, "owner">) {
  return p.owner ? holdingList(state).find((h) => h.id === p.owner) : undefined;
}

/**
 * Erweiterte Kürzung (§ 9 Nr. 1 S. 2 GewStG): a holding that only manages property and capital
 * (no companies of its own, nothing for your private use) pays no trade tax on its rents.
 */
export function extendedCut(state: GameState, holdingId: string): boolean {
  const h = holdingsOf(state).find((x) => x.id === holdingId);
  if (!h || h.companies.length > 0 || (h.perks ?? []).length > 0) return false;
  // A stake in a trading partnership (wind farm, data centre) is harmful for the extended cut.
  if ((state.wealth?.alt?.infra ?? []).some((x) => x.owner === holdingId)) return false;
  // Ein Hotel zu führen ist ein Gewerbe: Die Kürzung geht für die ganze Holding verloren.
  return !estateRead(state).owned.some((p) => p.owner === holdingId && (p.kind === "penthouse" || p.betrieb));
}

/** Was der Eigentümer gerade auf dem Konto hat. */
export const ownerCash = (state: GameState, p: Pick<Property, "owner">): number => (ownerHolding(state, p) ?? state).cash;
export const hatHotel = (p: Property): p is Property & { betrieb: NonNullable<Property["betrieb"]> } => p.kind === "hotel" && p.betrieb !== undefined;

/** Pays from the owner of a property: your account or the holding's (you put in what it lacks). */
export function payFor(state: GameState, p: Pick<Property, "owner">, amount: number): void {
  const h = ownerHolding(state, p);
  if (!h) {
    state.cash -= amount;
    return;
  }
  const own = Math.min(Math.max(0, h.cash), amount);
  h.cash -= own;
  if (amount > own) {
    state.cash -= amount - own;
    addEinlage(state, h, amount - own);
    fluss(state, "p", h.id, amount - own, "Zuschuss für Immobilien");
  }
}

const MAENGEL: readonly { titel: string; text: string }[] = [
  { titel: "Feuchter Keller", text: "Hinter dem Regal im Keller steht die Wand bis zur halben Höhe nass. Die Abdichtung fehlt auf der ganzen Nordseite." },
  { titel: "Alte Leitungen", text: "Die Steigleitungen stammen aus der Bauzeit. In zwei Einheiten tropft es schon, die nächste ist eine Frage der Zeit." },
  { titel: "Undichtes Dach", text: "Unter dem Dach stehen Eimer. Der Hausmeister leert sie seit dem Frühjahr, im Exposé steht davon nichts." },
  { titel: "Aufzug ohne Zulassung", text: "Der Prüfbericht des Aufzugs ist abgelaufen, die Steuerung gibt es nicht mehr. Er muss ersetzt werden." },
  { titel: "Heizung am Ende", text: "Der Kessel läuft nur noch, weil jemand jeden Morgen draufschlägt. Eine neue Anlage steht im ersten Winter an." },
];

/** Was in einem Objekt steckt. Steht mit dem Angebot fest, zu sehen ist es nur vor Ort. */
export function befundVon(state: Pick<GameState, "seed">, o: EstateOffer): Befund {
  const r = netRandom(state.seed, `befund|${o.id}`);
  const wurf = r();
  // Je schlechter der Zustand, desto eher steckt etwas dahinter.
  const mangel = 0.5 - o.condition * 0.06;
  if (wurf < mangel) {
    const m = MAENGEL[Math.floor(r() * MAENGEL.length)]!;
    return { art: "mangel", ...m, betrag: Math.round((o.price * (0.025 + r() * 0.045)) / 1000) * 1000 };
  }
  if (wurf < mangel + 0.2 && o.kind !== "penthouse")
    return { art: "plus", titel: "Ungenutzte Fläche", text: "Die Verwaltung zeigt dir trockene Kellerräume und Stellplätze im Hof, die niemand vermietet. Das geht ohne Umbau.", betrag: Math.round((o.rent * 0.03) / 100) * 100 };
  return { art: "sauber", titel: "Alles wie beschrieben", text: "Du gehst vom Keller bis unters Dach. Nichts, was nicht im Exposé stünde.", betrag: 0 };
}

/** Schon angesehen? Dann steht das Ergebnis am Angebot. */
export const besichtigt = (state: GameState, offerId: string) => !!state.wealth?.estate?.offers.find((o) => o.id === offerId)?.befund;

/** Hinfahren und durchgehen: Der Befund ändert Preis oder Miete, bevor du kaufst. */
export function visitProperty(ctx: Ctx, offerId: string): void {
  const { state } = ctx;
  const offer = estateOf(state).offers.find((o) => o.id === offerId);
  if (!offer || offer.expires < state.month) return ctx.fail("Dieses Objekt ist nicht mehr auf dem Markt.");
  if (offer.befund) return ctx.fail("Dieses Objekt hast du schon besichtigt.");
  const ort = estateCity(offer.city).name;
  reiseHin(ctx, `objekt|${offer.id}`, ort, `Besichtigung ${offer.name}`, "estate", 1, monthDays(state) - state.daysUsed);
  ctx.spend("estate", `Besichtigung ${offer.name}`, 1);
  offer.befund = befundVon(state, offer);
  if (offer.befund.art === "mangel") offer.price -= offer.befund.betrag;
  if (offer.befund.art === "plus") offer.rent += offer.befund.betrag;
}

export function buyProperty(ctx: Ctx, offerId: string, ltvIn: number, binding: Binding, payer = "p", ungesehen = false): void {
  const { state } = ctx;
  const holding = payer === "p" ? undefined : holdingList(state).find((h) => h.id === payer);
  if (payer !== "p" && !holding) ctx.fail("Diese Holding gibt es nicht.");
  const estate = estateOf(state);
  const offer = estate.offers.find((o) => o.id === offerId);
  if (!offer || offer.expires < state.month) ctx.fail("Dieses Objekt ist nicht mehr auf dem Markt.");
  if (!BINDINGS.includes(binding)) ctx.fail("Diese Zinsbindung bietet die Bank nicht an.");
  const blocker = kindBlocker(state, offer.kind, ctx.worth());
  if (blocker) ctx.fail(blocker);
  const def = KINDS[offer.kind];
  if (ltvIn > def.maxLtv + 1e-9) ctx.fail(`Die Bank beleiht ein Objekt dieser Art höchstens zu ${Math.round(def.maxLtv * 100)} %.`);
  const f = financing(state, offer, ltvIn, binding);
  if (f.icr !== null && f.icr < COVENANT_ICR) ctx.fail(`Die Miete trägt diesen Kredit nicht: Die Bank verlangt, dass sie die Zinsen ${COVENANT_ICR.toLocaleString("de-DE")}-fach deckt. Möglich sind höchstens ${eur(Math.floor((f.loan * f.icr) / COVENANT_ICR / 100_000) * 100_000)}.`);
  if (holding) {
    if (holding.cash < f.cash) ctx.fail(`Dafür fehlt der ${holding.name} Eigenkapital: ${eur(f.cash)} nötig (Kaufpreis minus Darlehen plus Nebenkosten).`);
  } else if (state.cash < f.cash) ctx.fail(`Dafür fehlt dir Eigenkapital: ${eur(f.cash)} nötig (Kaufpreis minus Darlehen plus Nebenkosten).`);
  ctx.spend("estate", `Kauf ${offer.name}`, ESTATE_DAYS.buy);
  if (holding) holding.cash -= f.cash;
  else state.cash -= f.cash;
  const loan: Mortgage | undefined = f.loan > 0 ? { balance: f.loan, rate: f.rate, payment: f.payment, binding, until: state.month + binding * 12 - 1 } : undefined;
  const p: Property = {
    id: ctx.id("im"),
    kind: offer.kind,
    name: offer.name,
    city: offer.city,
    district: offer.district,
    price: offer.price,
    costs: f.costs,
    bought: state.month,
    rent: offer.rent,
    rent0: offer.rent,
    condition: offer.condition,
    condition0: offer.condition,
    units: offer.units,
    area: offer.area,
    rate0: marketRate(state.month),
    loan,
    worn: state.month,
    occupancy: offer.lease ? offer.lease.share + (1 - offer.lease.share) * (1 - def.vacancy.normal) : 1 - def.vacancy.normal,
    invested: f.cash,
    ...(ungesehen && !offer.befund ? spaeterMangel(state, offer) : {}),
    ...(holding ? { owner: holding.id } : {}),
    ...(offer.lease ? { lease: { ...offer.lease }, anchorShare: offer.lease.share } : {}),
  };
  estate.owned.push(p);
  // Living there yourself while the holding owns it: private use, a hidden distribution unless it is the office.
  if (holding && p.kind === "penthouse") addPerk(state, holding.id, "penthouse", p.price, p.name, p.id);
  if (holding) ctx.lesson("familienholding");
  estate.offers = estate.offers.filter((o) => o.id !== offer.id);
  estate.record.bought += 1;
  ctx.lesson("mietrendite");
  if (p.lease) ctx.lesson("ankermieter");
  if (loan) {
    ctx.lesson("zinsbindung");
    ctx.lesson("beleihungsauslauf");
  }
  if (p.kind === "penthouse" && !estate.prestige) {
    estate.prestige = true;
    ctx.reputation(3);
  }
  ctx.mail({
    kind: "system",
    from: "Notariat",
    subject: `Gekauft: ${p.name}`,
    body:
      `${p.name} in ${estateCity(p.city).name} gehört ${holding ? `der ${holding.name}` : "dir"}. Kaufpreis ${eur(p.price)}, Nebenkosten ${eur(f.costs)}.` +
      (holding
        ? p.kind === "penthouse"
          ? " Du wohnst selbst darin: Nur der Büroteil ist betrieblich, der Rest ist eine verdeckte Gewinnausschüttung, die bei einer Betriebsprüfung nachversteuert wird."
          : ` Die Miete versteuert die Holding mit rund ${extendedCut(state, holding.id) ? "16 % (erweiterte Kürzung, keine Gewerbesteuer)" : "30 %"}; einen Gewinn beim Verkauf auch, ohne Zehnjahresfrist.`
        : "") +
      (loan ? ` Die Bank leiht ${eur(loan.balance)} zu ${pct(loan.rate)} fest bis ${monthLabel(loan.until)}, Rate ${eur(loan.payment)} im Monat.` : " Ganz ohne Kredit bezahlt.") +
      (p.lease
        ? ` Ankermieter ist ${p.lease.tenant} (Bonität ${p.lease.grade}) mit ${Math.round(p.lease.share * 100)} % der Miete bis ${monthLabel(p.lease.until)}.${loan ? ` Die Bank verlangt eine Zinsdeckung von mindestens ${COVENANT_ICR.toLocaleString("de-DE")}: Miete nach Kosten mindestens das ${COVENANT_ICR.toLocaleString("de-DE")}-Fache der Zinsen.` : ""}`
        : "") +
      (p.kind === "penthouse" ? " Ab jetzt arbeitest du von hier aus: keine Büromiete mehr." : ""),
  });
}

function spaeterMangel(state: GameState, offer: EstateOffer): Pick<Property, "mangel"> {
  const b = befundVon(state, offer);
  if (b.art !== "mangel") return {};
  const monate = 3 + Math.floor(netRandom(state.seed, `mangel|${offer.id}`)() * 6);
  // Wer erst nach dem Kauf davon erfährt, zahlt den Notdienst mit.
  return { mangel: { month: state.month + monate, titel: b.titel, text: b.text, betrag: Math.round((b.betrag * 1.25) / 1000) * 1000 } };
}

/** Ein Mangel, den vor dem Kauf niemand gesehen hat. */
function mangelZeigt(ctx: Ctx, p: Property, month: number, notes: string[]): void {
  const m = p.mangel;
  if (!m || month < m.month) return;
  const { state } = ctx;
  delete p.mangel;
  const h = ownerHolding(state, p);
  if (h) h.cash -= m.betrag;
  else state.cash -= m.betrag;
  p.invested += m.betrag;
  notes.push(`${p.name}: ${m.titel}. Die Reparatur kostet ${eur(m.betrag)}.`);
  ctx.mail({
    kind: "system",
    from: "Hausverwaltung",
    subject: `${p.name}: ${m.titel}`,
    body: `${m.text} Bezahlt hat ${h ? `die ${h.name}` : "dein Privatkonto"}: ${eur(m.betrag)}. Du hast das Objekt gekauft, ohne es gesehen zu haben. Bei einer Besichtigung wäre es aufgefallen, und der Verkäufer hätte den Preis gesenkt.`,
  });
}

/** Early repayment fee for selling while the rate is still fixed. */
export function prepaymentFee(p: Property, month: number): number {
  if (!p.loan || p.loan.until < month) return 0;
  const years = Math.ceil((p.loan.until - month + 1) / 12);
  return Math.round(p.loan.balance * Math.min(PREPAY_MAX, years * PREPAY_PER_YEAR));
}

export interface SaleView {
  value: number;
  costs: number;
  fee: number;
  debt: number;
  proceeds: number;
  gain: number;
}

/** Anschaffung: Kaufpreis und Nebenkosten, bei selbst gebauten Häusern die Baukosten. */
const einstand = (p: Property): number => p.basis ?? p.price + p.costs;

/** Mieten, Zuwachs und Abnutzung vor der Neuberechnung des Markts: So wird der alte Bestand umgerechnet. */
const ALT_MARKT: Record<EstateKind, { yield: number; growth: number }> = {
  wohnung: { yield: 0.039, growth: 0.02 },
  mfh: { yield: 0.0465, growth: 0.018 },
  gewerbe: { yield: 0.061, growth: 0.01 },
  penthouse: { yield: 0.0225, growth: 0.02 },
  logistik: { yield: 0.049, growth: 0.02 },
  buero: { yield: 0.052, growth: 0.02 },
  hotel: { yield: 0.056, growth: 0.02 },
  center: { yield: 0.063, growth: 0.015 },
  quartier: { yield: 0.043, growth: 0.02 },
};

/**
 * Der Markt wurde neu gerechnet. Bestand und offene Angebote ziehen einmal nach: Miete wie bei einem heutigen Kauf zum
 * damaligen Zins, Zuwachs und Abnutzung nach den neuen Regeln seit dem Kauf. Gibt Wert und Miete vorher und nachher zurück.
 */
export function bestandNachrechnen(state: GameState): { zahl: number; wert: [number, number]; miete: [number, number] } | null {
  const e = state.wealth?.estate;
  if (!e || e.markt === 2) return null;
  e.markt = 2;
  const mitte = (k: EstateKind) => (KINDS[k].yield[0] + KINDS[k].yield[1]) / 2 / ALT_MARKT[k].yield;
  for (const o of e.offers) o.rent = Math.round((o.rent * mitte(o.kind)) / zinsNiveau(o.kind, state.month));
  const summe = { zahl: 0, wert: [0, 0] as [number, number], miete: [0, 0] as [number, number] };
  for (const p of e.owned) {
    if (p.basis !== undefined) continue;
    const alt = altWert(p, state.month);
    const jahre = Math.max(0, state.month - p.bought) / 12;
    const niveau = mitte(p.kind) / Math.max(0.5, 1 - KINDS[p.kind].rateSens * (p.rate0 - RATE_BASE) * 100);
    summe.miete[0] += p.kind === "penthouse" ? 0 : p.rent / 12;
    p.rent *= niveau * Math.pow((1 + KINDS[p.kind].growth) / (1 + ALT_MARKT[p.kind].growth), jahre);
    p.rent0 *= niveau;
    p.condition = Math.max(p.condition, p.condition0 - Math.floor((state.month - p.bought) / WEAR_MONTHS));
    summe.zahl += 1;
    summe.wert[0] += alt;
    summe.wert[1] += propertyValue(p, state.month);
    summe.miete[1] += p.kind === "penthouse" ? 0 : p.rent / 12;
  }
  return summe;
}

/** Marktwert nach den alten Regeln (Zinswirkung stärker), nur für den Vergleich im Brief. */
const ALT_ZINS: Record<EstateKind, number> = { wohnung: 0.06, mfh: 0.07, gewerbe: 0.08, penthouse: 0.06, logistik: 0.09, buero: 0.1, hotel: 0.09, center: 0.1, quartier: 0.08 };
function altWert(p: Property, month: number): number {
  const heute = propertyValue(p, month);
  const neu = zinsNiveau(p.kind, month) / Math.max(0.5, 1 - KINDS[p.kind].rateSens * (p.rate0 - RATE_BASE) * 100);
  return Math.round((heute / neu) * Math.max(0.5, 1 - ALT_ZINS[p.kind] * (marketRate(month) - p.rate0) * 100));
}

export function saleOf(p: Property, month: number): SaleView {
  const value = propertyValue(p, month);
  const costs = Math.round(value * SALE_COSTS * (isPremium(p.kind) ? PREMIUM_COSTS.sale : 1));
  const fee = prepaymentFee(p, month);
  const debt = p.loan?.balance ?? 0;
  const proceeds = value - costs - fee - debt;
  return { value, costs, fee, debt, proceeds, gain: proceeds - p.invested };
}

export function sellProperty(ctx: Ctx, propertyId: string): void {
  const { state } = ctx;
  const estate = estateOf(state);
  const p = estate.owned.find((x) => x.id === propertyId);
  if (!p) ctx.fail("Dieses Objekt gehört dir nicht.");
  if (p.renovating !== undefined && p.renovating >= state.month)
    ctx.fail("Während der Sanierung findest du keinen Käufer zum vollen Preis. Warte, bis die Bauarbeiten fertig sind.");
  ctx.spend("estate", `Verkauf ${p.name}`, ESTATE_DAYS.sell);
  const sale = saleOf(p, state.month);
  const held = state.month - p.bought;
  const holding = ownerHolding(state, p);
  let tax: number;
  if (holding) {
    // In a company every sale is taxable, and the depreciation taken comes back as gain.
    holding.cash += sale.proceeds;
    const gain = sale.value - sale.costs - einstand(p) + (p.price * TAX.afa * held) / 12;
    tax = book(state, holding.id, "hestate", gain);
    holding.profit = Math.round(holding.profit + gain - tax);
    if (holding.perks) holding.perks = holding.perks.filter((x) => x.id !== p.id || x.vga > 0).map((x) => (x.id === p.id ? { ...x, price: 0 } : x));
  } else {
    state.cash += sale.proceeds;
    // § 23 EStG: within ten years the gain is taxed at your personal rate, unless you lived there.
    tax = bookEstateSale(state, sale.value - sale.costs - einstand(p), held, p.kind === "penthouse");
  }
  estate.owned = estate.owned.filter((x) => x.id !== p.id);
  estate.record.sold += 1;
  estate.record.gains += sale.gain;
  ctx.mail({
    kind: "system",
    from: "Notariat",
    subject: `Verkauft: ${p.name}`,
    body:
      `Verkauft für ${eur(sale.value)}. Makler und Notar ${eur(sale.costs)}${sale.debt > 0 ? `, Restschuld ${eur(sale.debt)}` : ""}${sale.fee > 0 ? `, Vorfälligkeitsentschädigung ${eur(sale.fee)} (die Zinsbindung lief noch)` : ""}. ` +
      `${holding ? `Der ${holding.name} bleiben` : "Dir bleiben"} ${eur(sale.proceeds)}, ${sale.gain >= 0 ? `${eur(sale.gain)} mehr` : `${eur(-sale.gain)} weniger`} als das eingesetzte Geld.` +
      (holding
        ? tax > 0
          ? ` In der Holding ist der Gewinn immer steuerpflichtig: rund ${eur(tax)}, fällig mit dem Bescheid.`
          : ""
        : p.kind === "penthouse"
        ? " Selbst bewohnt: Der Gewinn ist steuerfrei."
        : held >= TAX.speculation
          ? " Nach zehn Jahren ist der Gewinn steuerfrei (Spekulationsfrist)."
          : tax > 0
            ? ` Innerhalb von zehn Jahren verkauft: rund ${eur(tax)} Steuer auf den Gewinn, fällig mit dem Bescheid.`
            : ""),
  });
}

export function renovationCost(p: Property, month: number): number {
  return roundTo(propertyValue(p, month) * (isPremium(p.kind) ? REPOSITION.cost : RENOVATION.cost), 1_000);
}

/** Große Objekte lassen sich auch neuwertig repositionieren, wenn eine Krise drückt oder der Anker fehlt. */
export function canRenovate(p: Property, month: number): boolean {
  if (p.renovating !== undefined && p.renovating >= month) return false;
  return p.condition < 5 || (isPremium(p.kind) && ((!p.lease && !p.betrieb) || (p.shock !== undefined && p.shock.until >= month)));
}

export function renovateProperty(ctx: Ctx, propertyId: string): void {
  const { state } = ctx;
  const p = estateOf(state).owned.find((x) => x.id === propertyId);
  if (!p) ctx.fail("Dieses Objekt gehört dir nicht.");
  if (p.renovating !== undefined && p.renovating >= state.month) ctx.fail("Hier wird schon gebaut.");
  const premium = isPremium(p.kind);
  if (!canRenovate(p, state.month)) ctx.fail(premium ? "Das Objekt ist neuwertig und voll vermietet. Ein Umbau bringt nichts." : "Das Objekt ist neuwertig. Eine Sanierung bringt nichts.");
  if (premium && p.letting !== undefined) ctx.fail("Der Makler sucht gerade einen Mieter. Warte, bis er fertig ist.");
  const cost = renovationCost(p, state.month);
  const h = ownerHolding(state, p);
  const have = h ? h.cash + state.cash : state.cash;
  if (have < cost) ctx.fail(`Für ${premium ? "den Umbau" : "die Sanierung"} fehlen ${eur(cost - have)}.`);
  ctx.spend("estate", `${premium ? "Repositionierung" : "Sanierung"} ${p.name}`, premium ? REPOSITION.days : ESTATE_DAYS.renovate);
  payFor(state, p, cost);
  p.invested += cost;
  p.renovating = state.month + (premium ? REPOSITION.months : RENOVATION.months) - 1;
  if (premium) ctx.lesson("ankermieter");
}

/** What the broker wants for finding a new anchor: a few months of the anchor's rent. */
export function reletFee(p: Property): number {
  return roundTo(((p.rent * (p.anchorShare ?? 0)) / 12) * RELET.fee, 1_000);
}

/** Months until the broker signs a new anchor, from this month on. */
export function lettingMonths(state: GameState, p: Property): number {
  return LETTING_MONTHS[state.market.regime] + (p.shock && p.shock.until >= state.month ? 3 : 0);
}

/** Neuvermietung der leeren Ankerfläche über einen Makler: Provision jetzt, Mieter nach ein paar Monaten, mit mietfreier Zeit. */
export function reletProperty(ctx: Ctx, propertyId: string): void {
  const { state } = ctx;
  const p = estateOf(state).owned.find((x) => x.id === propertyId);
  if (!p) ctx.fail("Dieses Objekt gehört dir nicht.");
  if (!isPremium(p.kind)) ctx.fail("Einen Makler für den Ankermieter brauchen nur große Objekte.");
  if (p.betrieb) ctx.fail("Dieses Hotel führst du selbst.");
  if (p.lease) ctx.fail(`Die Fläche ist an ${p.lease.tenant} vermietet.`);
  if (p.letting !== undefined) ctx.fail("Der Makler sucht schon.");
  if (p.renovating !== undefined && p.renovating >= state.month) ctx.fail("Während des Umbaus vermietet der Makler nicht. Nach dem Umbau kommt ein neuer Anker von selbst.");
  const fee = reletFee(p);
  const h = ownerHolding(state, p);
  const have = h ? h.cash + state.cash : state.cash;
  if (have < fee) ctx.fail(`Für die Provision fehlen ${eur(fee - have)}.`);
  ctx.spend("estate", `Neuvermietung ${p.name}`, RELET.days);
  payFor(state, p, fee);
  p.invested += fee;
  p.letting = state.month + lettingMonths(state, p) - 1;
  ctx.lesson("ankermieter");
}

// ---------------------------------------------------------------------------
// Monat
// ---------------------------------------------------------------------------

/** One month of property: rent, vacancy, maintenance, loans, refinancing, wear, offers, rate news. */
export function estateMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const { state } = ctx;
  announceRates(ctx, month, notes);
  const current = state.wealth?.estate;
  if (!current && ctx.worth() < ESTATE_WORTH) return;
  const estate = estateOf(state);
  // New listings at the start of each quarter, and whenever the list ran out.
  const next = month + 1;
  const worth = ctx.worth();
  if (worth >= ESTATE_WORTH && (next % 3 === 1 || estate.offers.length === 0 || estate.offersMonth === 0)) {
    if (estate.offersMonth !== next) {
      estate.offers = [...drawOffers(state, next), ...(premiumUnlocked(state, worth) ? drawPremiumOffers(state, next) : [])];
      estate.offersMonth = next;
    }
  }
  estate.offers = estate.offers.filter((o) => o.expires >= next);
  if (estate.owned.some((p) => isPremium(p.kind))) sectorShocks(ctx, month, notes);
  let flow = 0;
  let taxable = 0;
  const held = new Map<string, { flow: number; taxable: number }>();
  for (const p of estate.owned) {
    mangelZeigt(ctx, p, month, notes);
    const def = KINDS[p.kind];
    const r = netRandom(state.seed, `estate|${p.id}|${month}`);
    const building = p.renovating !== undefined && p.renovating >= month;
    const premium = premiumKind(p.kind);
    const hotel = hatHotel(p) ? hotelErtrag(state, p, month) : null;
    if (premium && hotel === null) leaseMonth(ctx, p, premium, month, building, notes);
    const vacancy = Math.max(0, Math.min(0.6, def.vacancy[state.market.regime] * COND_VACANCY[p.condition]! + (r() - 0.5) * def.noise + (building ? RENOVATION.vacancy : 0)));
    // Large objects: the anchor's floor is let or empty as a whole, only the small tenants follow the market.
    const share = p.anchorShare ?? 0;
    if (hotel === null) p.occupancy = p.kind === "penthouse" ? 1 : premium ? (p.lease ? share : 0) + (1 - share) * (1 - vacancy) : 1 - vacancy;
    const rent = hotel !== null ? hotel : p.kind === "penthouse" ? 0 : (p.rent / 12) * payingShare(p, month) * (1 + markenMiete(state, p));
    const value = propertyValue(p, month);
    const upkeep = ((value * def.upkeep) / 12) * (p.condition <= 2 ? 1.3 : 1);
    let pay = 0;
    let interest = 0;
    if (p.loan) {
      interest = (p.loan.balance * p.loan.rate) / 12;
      pay = Math.min(p.loan.payment, p.loan.balance + interest);
      p.loan.balance = Math.max(0, Math.round(p.loan.balance + interest - pay));
    }
    // Rental income for the tax return: rent minus interest, upkeep and depreciation (the home you live in does not count).
    const net = p.kind !== "penthouse" ? rent - upkeep - interest - (p.price * TAX.afa) / 12 : 0;
    if (p.owner && ownerHolding(state, p)) {
      const sum = held.get(p.owner) ?? { flow: 0, taxable: 0 };
      sum.flow += rent - upkeep - pay;
      sum.taxable += net;
      held.set(p.owner, sum);
    } else {
      flow += rent - upkeep - pay;
      taxable += net;
    }
    p.rent = p.rent * Math.pow(1 + def.growth, 1 / 12);
    if (building && p.renovating === month) {
      p.condition = Math.min(5, p.condition + 1);
      p.rent *= 1 + RENOVATION.rent;
      p.worn = month;
      delete p.renovating;
      if (premium) {
        // Repositioned: the crisis no longer weighs on this building, and an empty anchor floor finds a good tenant.
        delete p.shock;
        if (!p.lease && !p.betrieb) {
          delete p.letting;
          p.lease = newLease(netRandom(state.seed, `estate|repo|${p.id}|${month}`), premium, month + 1, share, [8, 12], true, 3);
        }
        notes.push(
          `${p.name}: Der Umbau ist fertig. Zustand jetzt ${CONDITION_LABEL[p.condition]}, Miete plus ${Math.round(RENOVATION.rent * 100)} %${p.lease ? `, Ankermieter ${p.lease.tenant} bis ${monthLabel(p.lease.until)}` : ""}.`,
        );
      } else notes.push(`${p.name}: Die Sanierung ist fertig. Zustand jetzt ${CONDITION_LABEL[p.condition]}, die Miete steigt um ${Math.round(RENOVATION.rent * 100)} %.`);
    } else if (month - (p.worn ?? p.bought) >= WEAR_MONTHS && p.condition > 1) {
      p.condition -= 1;
      p.worn = month;
      notes.push(`${p.name}: Die Jahre zeigen Spuren. Zustand jetzt ${CONDITION_LABEL[p.condition]}, Leerstand und Instandhaltung steigen.`);
    }
    if (p.loan) refinance(ctx, p, month, notes);
    if (premium && p.loan && month % 3 === 0) covenantCheck(ctx, p, month, (hatHotel(p) ? jahresLauf(state, p, p.betrieb.ruf).ergebnis / 12 - upkeep : (p.rent / 12) * (p.occupancy ?? 1) - upkeep) * 12, notes);
  }
  if (taxable !== 0) bookRent(state, taxable);
  // In a holding: the rent stays there, taxed with corporate tax (and trade tax unless the extended cut applies).
  for (const [id, sum] of held) {
    const h = holdingList(state).find((x) => x.id === id)!;
    h.cash += sum.flow;
    const tax = sum.taxable !== 0 ? book(state, id, extendedCut(state, id) ? "hrentk" : "hrent", sum.taxable) : 0;
    h.profit = Math.round(h.profit + sum.taxable - tax);
  }
  if (estate.owned.some((p) => !p.owner) || flow !== 0) {
    state.cash += flow;
    income.estate = Math.round((income.estate ?? 0) + flow);
  }
  hostEvening(ctx, month, notes);
}

/** Branchenkrisen: aus dem Seed, für alle Objekte einer Art gleichzeitig, 24 Monate lang. */
function sectorShocks(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  const owned = estateOf(state).owned;
  for (const kind of PREMIUM_KINDS) {
    const hit = owned.filter((p) => p.kind === kind && !(p.shock && p.shock.until >= month));
    if (hit.length === 0 || !sectorShock(state.seed, kind, month)) continue;
    const shock = PREMIUM[kind].shock!;
    for (const p of hit) p.shock = { until: month + 24, label: shock.label };
    notes.push(`${shock.label}: ${hit.map((p) => p.name).join(", ")} verlieren an Wert.`);
    ctx.mail({
      kind: "news",
      from: "Wirtschaftsblatt",
      subject: shock.label,
      body: `${shock.text} Für ${hit.map((p) => p.name).join(" und ")} heißt das: etwa 10 % weniger Wert, Verlängerungen werden unsicherer, neue Mieter zahlen weniger, zwei Jahre lang. Ein Umbau (Repositionierung) macht das Objekt unabhängig davon.`,
    });
    ctx.lesson("ankermieter");
  }
}

/** Ankermieter: Insolvenz, Vertragsende mit Verlängerung oder Auszug, Neuvermietung über den Makler oder von selbst. */
function leaseMonth(ctx: Ctx, p: Property, kind: PremiumKind, month: number, building: boolean, notes: string[]): void {
  const { state } = ctx;
  const regime = state.market.regime;
  const r = netRandom(state.seed, `estate|lease|${p.id}|${month}`);
  if (p.shock && p.shock.until < month) {
    notes.push(`${p.name}: Die ${p.shock.label} ist vorbei.`);
    delete p.shock;
  }
  const shocked = p.shock !== undefined;
  const share = p.anchorShare ?? 0;
  const market = MARKET_RENT[regime] * (shocked ? 0.9 : 1);
  const sign = (lease: Lease, factor: number) => {
    p.rent *= 1 + share * (factor - 1);
    p.lease = lease;
  };
  const anchorRent = (p.rent * share) / 12;
  const who = (h?: string) => (h ? `der ${h}` : "dir");
  const ownerName = who(p.owner ? ownerHolding(state, p)?.name : undefined);
  if (p.lease) {
    const lease = p.lease;
    if (r() < DEFAULT_CHANCE[lease.grade] * DEFAULT_REGIME[regime] * (shocked ? 1.5 : 1)) {
      delete p.lease;
      notes.push(`${p.name}: ${lease.tenant} ist insolvent. ${Math.round(share * 100)} % der Fläche stehen leer.`);
      ctx.mail({
        kind: "system",
        from: "Hausverwaltung",
        subject: `Mietausfall: ${lease.tenant} ist insolvent`,
        body: `${lease.tenant}, Ankermieter in ${p.name}, hat Insolvenz angemeldet. Ab sofort fehlen ${ownerName} etwa ${eur(anchorRent)} Miete im Monat, und ein Käufer würde wegen der leeren Fläche deutlich weniger zahlen. Gegenmittel: ein Makler für die Neuvermietung (Provision ${eur(reletFee(p))}, etwa ${lettingMonths(state, p)} Monate, ${RELET.free} Monate mietfrei für den Neuen) oder ein Umbau mit besserem Mieter danach.`,
      });
      ctx.lesson("ankermieter");
      return;
    }
    if (lease.until - month === 12) notes.push(`${p.name}: Der Vertrag mit ${lease.tenant} läuft in zwölf Monaten aus.`);
    if (lease.until > month) return;
    const chance = RENEW_CHANCE[lease.grade] + RENEW_REGIME[regime] - (shocked ? 0.2 : 0);
    if (r() < chance) {
      const years = 5 + Math.floor(r() * 6);
      sign({ tenant: lease.tenant, grade: lease.grade, share: lease.share, until: month + years * 12 }, market);
      ctx.mail({
        kind: "system",
        from: "Hausverwaltung",
        subject: `Verlängert: ${lease.tenant} bleibt`,
        body: `${lease.tenant} verlängert in ${p.name} um ${years} Jahre${market !== 1 ? `, zu ${market > 1 ? "höherer" : "niedrigerer"} Miete (${market > 1 ? "+" : "−"}${Math.round(Math.abs(market - 1) * 100)} % für die Ankerfläche)` : " zur bisherigen Miete"}.`,
      });
    } else {
      delete p.lease;
      ctx.mail({
        kind: "system",
        from: "Hausverwaltung",
        subject: `${lease.tenant} zieht aus`,
        body: `${lease.tenant} verlängert in ${p.name} nicht. ${Math.round(share * 100)} % der Fläche stehen leer, ${ownerName} fehlen etwa ${eur(anchorRent)} im Monat. Ein Makler findet einen neuen Anker (Provision ${eur(reletFee(p))}, etwa ${lettingMonths(state, p)} Monate), oder du baust um.`,
      });
    }
    ctx.lesson("ankermieter");
    return;
  }
  if (building) return;
  const pd = PREMIUM[kind];
  if (p.letting !== undefined) {
    if (p.letting > month) return;
    delete p.letting;
    sign(newLease(r, kind, month + 1, share, [5, 10], false, RELET.free), market);
    ctx.mail({
      kind: "system",
      from: "Makler",
      subject: `Neuer Ankermieter für ${p.name}`,
      body: `${p.lease!.tenant} (Bonität ${p.lease!.grade}) mietet ${Math.round(share * 100)} % der Fläche bis ${monthLabel(p.lease!.until)}. Die ersten ${RELET.free} Monate sind mietfrei, das war der Preis für den Abschluss.`,
    });
    return;
  }
  if (r() < SELF_LET) {
    sign(newLease(r, kind, month + 1, share, [pd.years[0], Math.max(pd.years[0], pd.years[0] + 3)], false, RELET.free + 3), market * 0.9);
    notes.push(`${p.name}: Die Verwaltung hat selbst einen Ankermieter gefunden, ${p.lease!.tenant}, zu 10 % weniger Miete und ${RELET.free + 3} Monaten mietfrei.`);
  }
}

/** Große Objekte mit Kredit: Fällt die Zinsdeckung unter den Covenant, verlangt die Bank eine Sondertilgung. */
function covenantCheck(ctx: Ctx, p: Property, month: number, noi: number, notes: string[]): void {
  const { state } = ctx;
  const loan = p.loan!;
  const interest = loan.balance * loan.rate;
  if (interest <= 0 || noi >= interest * COVENANT_ICR) return;
  const target = noi > 0 ? noi / (loan.rate * COVENANT_ICR) : 0;
  const sweep = Math.round(Math.min(loan.balance - target, loan.balance * COVENANT_SWEEP));
  if (sweep <= 0) return;
  payFor(state, p, sweep);
  p.invested += sweep;
  loan.balance -= sweep;
  loan.payment = paymentOf(loan.balance, loan.rate);
  p.breach = month;
  estateOf(state).record.topUps += 1;
  const icr = noi / interest;
  notes.push(`${p.name}: Zinsdeckung ${icr.toLocaleString("de-DE", { maximumFractionDigits: 2 })} unter ${COVENANT_ICR.toLocaleString("de-DE")}. Die Bank verlangt ${eur(sweep)} Sondertilgung.`);
  ctx.mail({
    kind: "system",
    from: bankDiscount(state).name,
    subject: `Covenant gebrochen: ${p.name}`,
    body: `Die Mieten von ${p.name} decken die Zinsen nur noch ${icr.toLocaleString("de-DE", { maximumFractionDigits: 2 })}-fach, vereinbart sind mindestens ${COVENANT_ICR.toLocaleString("de-DE")}. Wir ziehen ${eur(sweep)} als Sondertilgung ein${p.owner ? " (was der Holding fehlt, legst du ein)" : ""}. Neue Rate ${eur(loan.payment)}. Solange die Deckung fehlt, prüfen wir jedes Quartal neu.`,
  });
  ctx.lesson("covenant");
}

function refinance(ctx: Ctx, p: Property, month: number, notes: string[]): void {
  const { state } = ctx;
  const loan = p.loan!;
  if (loan.balance <= 1) {
    delete p.loan;
    notes.push(`${p.name}: Das Darlehen ist abbezahlt.`);
    return;
  }
  if (!loan.warned && loan.until - month <= 6) {
    loan.warned = true;
    const expected = rateFor(state, p.kind, loan.balance / propertyValue(p, month), loan.binding, month);
    ctx.mail({
      kind: "system",
      from: bankDiscount(state).name,
      subject: `Zinsbindung endet: ${p.name}`,
      body: `Die Zinsbindung für ${p.name} endet ${monthLabel(loan.until)}. Heute läge der Anschlusszins bei ${pct(expected)} (bisher ${pct(loan.rate)}). Restschuld dann etwa ${eur(balanceAfter(loan.balance, loan.rate, loan.payment, loan.until - month))}. Steigt der Beleihungsauslauf über ${Math.round(KINDS[p.kind].maxLtv * 100)} %, verlangen wir eine Sondertilgung.`,
    });
  }
  if (month < loan.until) return;
  const value = propertyValue(p, month + 1);
  const limit = Math.round(value * KINDS[p.kind].maxLtv);
  const record = estateOf(state).record;
  if (loan.balance > limit) {
    const topUp = loan.balance - limit;
    payFor(state, p, topUp);
    p.invested += topUp;
    loan.balance = limit;
    record.topUps += 1;
    notes.push(`${p.name}: Der Wert reicht der Bank nicht mehr. Sondertilgung von ${eur(topUp)} vor der Anschlussfinanzierung.`);
  }
  const before = loan.rate;
  loan.rate = rateFor(state, p.kind, loan.balance / value, loan.binding, month + 1);
  loan.payment = paymentOf(loan.balance, loan.rate);
  loan.until = month + loan.binding * 12;
  loan.warned = false;
  record.refinanced += 1;
  ctx.lesson("zinsbindung");
  notes.push(`${p.name}: Anschlussfinanzierung zu ${pct(loan.rate)} (bisher ${pct(before)}), neue Rate ${eur(loan.payment)} im Monat, fest bis ${monthLabel(loan.until)}.`);
}

/** Rate news: the central bank hints at a turn months ahead, and the turn begins. */
function announceRates(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  const next = month + 1;
  const turn = nextTurn(month);
  const started = turn.month === next ? turn : null;
  const announce = turn.month - next === RATE_ANNOUNCE ? turn : null;
  const publish = (title: string, text: string) => {
    state.news.unshift({ month, title, text, startupIds: [] });
    if (state.news.length > 24) state.news.length = 24;
    notes.push(`Nachrichten: ${title}.`);
    ctx.mail({ kind: "news", from: "Wirtschaftsblatt", subject: title, body: text });
  };
  if (announce) {
    const target = marketRate(turn.month + 12);
    publish(
      announce.up ? "Notenbank deutet Zinswende an" : "Notenbank stellt Zinssenkungen in Aussicht",
      `Ab ${monthLabel(turn.month)} will die Notenbank die Zinsen ${announce.up ? "anheben" : "senken"}, in vier Schritten über ein Jahr. Hypotheken mit zehn Jahren Bindung kosten heute ${pct(marketRate(month))}, danach eher ${pct(target)}. ${announce.up ? "Wer jetzt lange festschreibt, sichert sich den alten Zins." : "Wer jetzt kurz festschreibt, profitiert früher von den Senkungen."}`,
    );
  } else if (started) {
    publish(
      started.up ? "Die Zinswende beginnt" : "Die Zinsen sinken wieder",
      `Die Notenbank ${started.up ? "erhöht" : "senkt"} den Leitzins. Neue Hypotheken mit zehn Jahren Bindung kosten jetzt ${pct(marketRate(next))}. Weitere Schritte folgen bis ${monthLabel(started.month + 9)}.`,
    );
  }
}

/** Once a year the penthouse hosts an evening: a little reputation, warmer contacts. */
function hostEvening(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  if (!ownsPenthouse(state) || (month + 1) % 12 !== 4) return;
  const guests = state.contacts
    .filter((c) => c.met && c.warmth < 95)
    .sort((a, b) => b.warmth - a.warmth)
    .slice(0, 3);
  for (const c of guests) c.warmth = Math.min(100, c.warmth + 5);
  ctx.reputation(1);
  notes.push(
    `Neujahrsempfang in deinem Penthouse: ${guests.length > 0 ? `${guests.map((c) => personOf(state, c).name).join(", ")} und andere kommen.` : "Gäste aus der Stadt kommen."} Etwas mehr Ruf.`,
  );
}

// ---------------------------------------------------------------------------
// Kennzahlen
// ---------------------------------------------------------------------------

export interface EstateTotals {
  value: number;
  debt: number;
  equity: number;
  rentMonth: number;
  investValue: number;
  units: number;
  count: number;
}

export function estateTotals(state: GameState): EstateTotals {
  const owned = estateRead(state).owned;
  let value = 0;
  let debt = 0;
  let rentMonth = 0;
  let investValue = 0;
  let units = 0;
  for (const p of owned) {
    const v = propertyValue(p, state.month);
    value += v;
    debt += p.loan?.balance ?? 0;
    if (p.kind !== "penthouse") {
      rentMonth += hatHotel(p) ? jahresLauf(state, p, p.betrieb.ruf).ergebnis / 12 : (p.rent / 12) * payingShare(p, state.month) * (1 + markenMiete(state, p));
      investValue += v;
      units += p.units;
    }
  }
  return { value, debt, equity: value - debt, rentMonth: Math.round(rentMonth), investValue, units, count: owned.length };
}

/** Value minus loans: what the property adds to the net worth. */
export function estateEquity(state: GameState): number {
  if (!state.wealth?.estate || state.wealth.estate.owned.length === 0) return 0;
  return estateTotals(state).equity;
}

/** Tier reached on the side goal "Immobilien-Magnat" (-1 = none). */
export function magnateTier(state: GameState): number {
  const value = estateTotals(state).investValue;
  let tier = -1;
  MAGNATE_TIERS.forEach((t, i) => {
    if (value >= t.value) tier = i;
  });
  return tier;
}

export const pct = (r: number) => `${(r * 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
