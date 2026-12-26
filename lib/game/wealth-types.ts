// Datentypen für Vermögen und Vermächtnis: Immobilien, Stiftung, Dynastie und
// der Verlauf des Lebenswerk-Werts. Alles liegt optional unter GameState.wealth,
// ältere Spielstände haben das Feld nicht.

export type EstateKind = "wohnung" | "mfh" | "gewerbe" | "penthouse" | PremiumKind;
/** Große Objekte ab 20 Mio. €: ein Ankermieter trägt den Großteil der Miete. */
export type PremiumKind = "logistik" | "buero" | "hotel" | "center" | "quartier";
/** Bonität des Ankermieters: A (Konzern, Staat) bis C (wackelig). */
export type TenantGrade = "A" | "B" | "C";

/** Der Ankermieter eines großen Objekts: Mietvertrag mit Laufzeit und Indexierung. */
export interface Lease {
  tenant: string;
  grade: TenantGrade;
  /** Anteil der vollen Miete, den der Ankermieter zahlt; den Rest teilen sich kleine Mieter. */
  share: number;
  /** Letzter Monat des Vertrags. */
  until: number;
  /** Mietfrei bis Ende dieses Monats (Incentive bei Neuvermietung). */
  free?: number;
}
/** Fixed-rate period of a mortgage, in years. */
export type Binding = 5 | 10 | 15;

/** A property on the market this quarter. */
export interface EstateOffer {
  id: string;
  kind: EstateKind;
  name: string;
  city: string;
  district: string;
  price: number;
  /** Annual net cold rent at full occupancy (penthouse: rental value, never paid). */
  rent: number;
  /** 1 (run down) .. 5 (as new). */
  condition: number;
  /** Flats or tenants. */
  units: number;
  /** Floor area in m². */
  area: number;
  /** Last month the offer stands. */
  expires: number;
  /** Große Objekte: der Ankermieter, den du mitkaufst. */
  lease?: Lease;
  /** Was du bei der Besichtigung gefunden hast. */
  befund?: Befund;
}

/** Ergebnis eines Rundgangs: ein Mangel drückt den Preis, ungesehen gekauft wird er später zur Rechnung. */
export interface Befund {
  art: "mangel" | "plus" | "sauber";
  titel: string;
  text: string;
  /** Mangel: Kosten der Reparatur. Plus: mehr Miete im Jahr. */
  betrag: number;
}

export interface Mortgage {
  balance: number;
  /** Fixed rate per year, e.g. 0.037. */
  rate: number;
  /** Monthly annuity (interest and repayment) while the rate is fixed. */
  payment: number;
  binding: Binding;
  /** Last month of the fixed rate; the follow-up rate starts after it. */
  until: number;
  /** The bank warned about the end of the fixed rate. */
  warned?: boolean;
}

export interface Property {
  /** Selbst gebaut (bau.ts): was es dich gekostet hat und wer es entworfen hat. */
  basis?: number;
  gebaut?: { etagen: number; architekt: string };
  id: string;
  kind: EstateKind;
  name: string;
  city: string;
  district: string;
  /** Purchase price (without transaction costs). */
  price: number;
  /** Transaction costs paid at purchase. */
  costs: number;
  bought: number;
  /** Annual rent at full occupancy, today. */
  rent: number;
  condition: number;
  units: number;
  area: number;
  /** Market rate (10 years) in the month of purchase: the value moves against it. */
  rate0: number;
  /** Annual rent and condition at purchase: the value follows rent and condition from there. */
  rent0: number;
  condition0: number;
  loan?: Mortgage;
  /** Renovation under way until the end of this month. */
  renovating?: number;
  /** Last month the condition dropped by wear. */
  worn?: number;
  /** Last month's occupancy (0..1), for the page. */
  occupancy?: number;
  /** Ungesehen gekauft: Der Mangel kommt am Ende dieses Monats ans Licht. */
  mangel?: { month: number; titel: string; text: string; betrag: number };
  /** Own money put in: equity, costs, renovations, extra repayments. */
  invested: number;
  /** Gehört einer deiner Holdings (Id) statt dir privat. */
  owner?: string;
  /** Große Objekte: der Ankermieter; fehlt er, steht seine Fläche leer. */
  lease?: Lease;
  /** Anteil der Fläche, den der Ankermieter hatte (bleibt, wenn er auszieht). */
  anchorShare?: number;
  /** Makler sucht einen neuen Ankermieter bis Ende dieses Monats. */
  letting?: number;
  /** Hotels, die du selbst führst (hotel.ts), und die Gruppe, an die du verpachtet hast. */
  betrieb?: import("./hotel").Betrieb;
  gruppe?: string;
  /** Branchenkrise (Homeoffice, Einzelhandel): Abschlag auf Wert und Neuvermietung bis Ende dieses Monats. */
  shock?: { until: number; label: string };
  /** Die Bank hat den Bruch der Zinsdeckung (Covenant) in diesem Monat schon angemahnt. */
  breach?: number;
}

export interface EstateRecord {
  bought: number;
  sold: number;
  refinanced: number;
  /** Times the bank asked for an extra repayment at refinancing. */
  topUps: number;
  /** Sum of gains (sale proceeds minus own money) of all sales. */
  gains: number;
}

export interface EstateState {
  /** 2: nach den Regeln vom März 2027 gerechnet (bestandNachrechnen). */
  markt?: 2;
  offers: EstateOffer[];
  /** Month the offers were drawn. */
  offersMonth: number;
  owned: Property[];
  record: EstateRecord;
  /** The one-time reputation for the penthouse was granted. */
  prestige?: boolean;
  /** Announcements of rate turns already published (month of the turn). */
  announced?: number[];
}

export type FoundationPurpose = "bildung" | "gruenderinnen" | "nachfolge";

export interface FoundationGift {
  month: number;
  amount: number;
  /** Part of the gift counted for the tax rule (endowment allowance). */
  deductible: number;
}

export interface FoundationState {
  purpose: FoundationPurpose;
  founded: number;
  /** Endowment: stays forever, only the yield is spent. */
  capital: number;
  gifts: FoundationGift[];
  /** People supported so far. */
  people: number;
  /** Money paid out to the programme so far. */
  granted: number;
  /** Tax refund paid with the next month's close. */
  refundDue?: number;
}

export type HeirKind = "kind" | "schuetzling";
export type CharterId = "ausschuettung" | "eintritt" | "streit" | "werte" | "nachfolge";
export type WealthStrategy = "bewahren" | "ausgewogen" | "wachstum";

export interface Heir {
  kind: HeirKind;
  chosen: number;
  /** 0..100; ready to take over from 80. */
  maturity: number;
  /** Mentoring days in the current month. */
  days: number;
  /** All mentoring days so far. */
  totalDays: number;
  /** Maturity stagnates until the end of this month. */
  stalled?: number;
  /** Mentoring days during the current stagnation. */
  stallDays?: number;
}

export interface Council {
  month: number;
  /** Question id (see dynasty.ts). */
  question: string;
  choice?: number;
}

export interface DynastyState {
  heir?: Heir;
  /** Candidates who dropped out. */
  lost: HeirKind[];
  /** Family cohesion 0..100. */
  cohesion: number;
  charter: CharterId[];
  council?: Council;
  councils: number;
  generation: 1 | 2;
  handedOver?: number;
  strategy?: WealthStrategy;
}

export interface LegacyPoint {
  month: number;
  value: number;
}

export interface WealthState {
  estate?: EstateState;
  foundation?: FoundationState;
  dynasty?: DynastyState;
  /** Lebenswerk-Wert, one point per quarter. */
  legacy?: LegacyPoint[];
  /** Highest assets under management at a month end (career step "Fondsfamilie"). */
  aumPeak?: number;
  /** Infrastruktur und Private Credit (siehe alternatives.ts). */
  alt?: AltState;
}

// ---------------------------------------------------------------------------
// Infrastruktur und Private Credit
// ---------------------------------------------------------------------------

export type InfraKind = "wind" | "solar" | "rechenzentrum";
export type CreditKind = "mittelstand" | "projekt";
/** Bonität eines Kreditnehmers: A (solide) bis D (riskant, hoher Zins). */
export type CreditGrade = "A" | "B" | "C" | "D";

export interface InfraOffer {
  id: string;
  kind: InfraKind;
  name: string;
  region: string;
  /** Preis der Beteiligung. */
  price: number;
  /** Ausschüttung im Jahr bei normalem Wind-/Sonnenjahr, Anteil am Preis (nach Betriebskosten). */
  yield: number;
  /** Leistung in Megawatt. */
  mw: number;
  /** Rechenzentrum: der große Kunde, Anteil am Ertrag und letzter Vertragsmonat. */
  customer?: { name: string; share: number; until: number };
  expires: number;
}

export interface InfraStake {
  id: string;
  kind: InfraKind;
  name: string;
  region: string;
  price: number;
  costs: number;
  bought: number;
  yield: number;
  mw: number;
  /** Marktzins (10 Jahre) beim Kauf: der Wert bewegt sich gegen ihn. */
  rate0: number;
  /** Strompreis-Index beim Kauf: der Wert folgt dem Strompreis von dort aus. */
  power0: number;
  customer?: { name: string; share: number; until: number };
  /** Kunde weg: Fläche leer bis Ende dieses Monats. */
  vacantUntil?: number;
  /** Technikausfall bis Ende dieses Monats. */
  outage?: number;
  /** Letzte Monatsausschüttung, für die Seite. */
  last?: number;
  /** Alle Ausschüttungen seit dem Kauf. */
  received: number;
  owner?: string;
}

export interface CreditOffer {
  id: string;
  kind: CreditKind;
  borrower: string;
  purpose: string;
  amount: number;
  /** Zins im Jahr. */
  rate: number;
  months: number;
  grade: CreditGrade;
  collateral: string;
  /** Wert der Sicherheit im Verhältnis zum Darlehen. */
  cover: number;
  /** Was bei einer Verwertung von der Sicherheit ankommt (Quote). */
  quote: number;
  expires: number;
}

export interface CreditLoan {
  id: string;
  kind: CreditKind;
  borrower: string;
  purpose: string;
  amount: number;
  rate: number;
  grade: CreditGrade;
  collateral: string;
  cover: number;
  quote: number;
  start: number;
  /** Letzter Monat: dann zahlt der Kreditnehmer zurück. */
  until: number;
  /** Ausgefallen: Verwertung der Sicherheit bis Ende dieses Monats. */
  workout?: number;
  /** Bisher erhaltene Zinsen. */
  received: number;
  owner?: string;
}

export interface AltRecord {
  infraBought: number;
  infraSold: number;
  loans: number;
  repaid: number;
  defaults: number;
  /** Summe der Verluste aus Verwertungen. */
  losses: number;
}

export interface AltState {
  infraOffers: InfraOffer[];
  creditOffers: CreditOffer[];
  offersMonth: number;
  infra: InfraStake[];
  credits: CreditLoan[];
  record: AltRecord;
}

export type WealthAction =
  | { type: "estate"; move: "buy"; offerId: string; ltv: number; binding: Binding; /** "p" oder die Id einer Holding, die kauft. */ payer?: string; /** Gekauft, ohne das Objekt gesehen zu haben. */ ungesehen?: boolean }
  | { type: "estate"; move: "visit"; offerId: string }
  | { type: "estate"; move: "sell" | "renovate" | "relet"; propertyId: string }
  | { type: "alt"; move: "infra" | "credit"; offerId: string; payer?: string }
  | { type: "alt"; move: "sellInfra"; stakeId: string }
  | { type: "foundation"; move: "found"; amount: number; purpose: FoundationPurpose }
  | { type: "foundation"; move: "give"; amount: number }
  | { type: "dynasty"; move: "choose"; heir: HeirKind }
  | { type: "dynasty"; move: "mentor" | "handover" }
  | { type: "dynasty"; move: "charter"; article: CharterId }
  | { type: "dynasty"; move: "council"; choice: number }
  | { type: "dynasty"; move: "strategy"; strategy: WealthStrategy | "none" };
