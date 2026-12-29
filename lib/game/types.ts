// Shared types of the Boardroom game. Everything here is plain data so a game
// can be stored as one JSON document and replayed deterministically.

import type { AnteilStand, Rate } from "./anteile";
import type { Kaeufer, Nachlauf, Fund } from "./kaufangebot";

export type Axis = "management" | "product" | "market" | "edge" | "finance";
export type Axes = Record<Axis, number>;

/** What a board member cares about. Motions and arguments appeal to interests. */
export type Interest = "growth" | "cash" | "team" | "product" | "customer" | "control";

export type Personality = "visionary" | "numbers" | "doer" | "diplomat" | "loyal" | "practical";

/** Seats around the hemicycle; the player sits at the desk on the open side. */
export type SeatId = "ceo" | "cto" | "vc" | "indep" | "angel";
export type SpeakerId = SeatId | "you";

export type Vote = "go" | "conditions" | "no";
/** The six kinds of risk a condition can guard against; also the conditions of older games. */
export type CovenantRisk = "budget" | "stagegate" | "pilot" | "second" | "kpi" | "veto";
/** Conditions offered per topic area (covenants.ts): three per area. */
export type ThemedCovenantId =
  | "kreditdeckel"
  | "tranchen"
  | "geldgeberkennzahl"
  | "stellenplan"
  | "testphase"
  | "vertretung"
  | "testmarkt"
  | "meilenstein"
  | "projektdeckel"
  | "mindestkasse"
  | "haelfte"
  | "quartal"
  | "stufen"
  | "garantien"
  | "schluesselkunden"
  | "testkunden"
  | "zweiterweg"
  | "margenboden"
  | "zustimmungskatalog"
  | "zielstufen"
  | "monatsbericht"
  | "krisenbudget"
  | "ersatzquelle"
  | "krisenstab";
/** Kinds of conditions ("Auflagen") the player can attach to an approval. */
export type CovenantId = CovenantRisk | ThemedCovenantId;

/** The three conditions offered for a board item; exactly one fits the situation. */
export interface CovenantSetup {
  options: CovenantId[];
  fit: CovenantId;
  /** How far the fitting condition beats the better plain decision, as share of the spread (may be negative). */
  edge: number;
  /** How far each unfitting condition falls below a plain decision, as share of the spread. */
  miss: Partial<Record<CovenantId, number>>;
}
export type ShareOption = Vote | "abstain";
export type Shares = Record<ShareOption, number>;

export type StartupPhase = "beta" | "launch" | "scale" | "profit";

/** How much is going on at a company: calm months bring few items, busy ones several. */
export type PaceKind = "calm" | "normal" | "busy";
export interface Pace {
  kind: PaceKind;
  /** First month of the next phase. */
  until: number;
  /** Why it is busy, for the UI. */
  reason?: string;
}

export interface BoardMember {
  seat: SeatId;
  name: string;
  /** Short label on the name plate, e.g. "Lena". */
  short: string;
  title: string;
  personality: Personality;
  interests: Interest[];
  /** Sitz, der jemandem zugesagt wurde (Runde, Einigung mit einem Aktionär), auch unter 10 %. */
  zusage?: string;
  /** Nur am Tisch berechnet (beirat.ts): was die Person hier ist, warum sie sitzt, wie viele Stimmen sie hat. */
  rolle?: string;
  warum?: string;
  stimmen?: number;
  /** Rat einer berufenen Fachperson zu dieser Vorlage. */
  rat?: Vote;
}

/** Fachperson aus deinem Netzwerk, die du in den Beirat berufen hast. */
export interface Fachrat {
  id: string;
  seit: number;
  /** Euro im Monat, zahlt die Firma. */
  kosten: number;
  /** Wie oft in Folge anders entschieden wurde als geraten. */
  gegen: number;
}

/** The numbers of a company. Money in euros, growth as monthly fraction. */
export interface Metrics {
  cash: number;
  revenue: number;
  growth: number;
  grossMargin: number;
  opex: number;
  team: number;
  morale: number;
  trust: number;
  axes: Axes;
  /** Share of revenue with the largest customer (0..1). */
  topCustomer: number;
  /** Outstanding bank debt. */
  debt: number;
  /** Family businesses from the succession programme are valued by EBITDA × multiple (see ebitda.ts). */
  valuedOn?: "ebitda";
  /** Acquisition debt at company level: bank loan, vendor loans, open earn-outs (see LboState). */
  acqDebt?: number;
  /** Family businesses: EBITDA of about the last twelve months (smoothed), the basis of value and covenant. */
  ebitdaLtm?: number;
  /** Confidence premium on the value after results days and headlines (−0.25 … +0.25); fades month by month (results.ts). */
  mood?: number;
  /** Monatsumsatz der schnellen Sparte, die ein junges Talent leitet (talente.ts). */
  sparte?: number;
}

export interface StartupHistoryPoint {
  month: number;
  revenue: number;
  cash: number;
  valuation: number;
  stake: number;
  /** Family businesses: annual EBITDA, effective multiple and debt at month end (for the value trend). */
  ebitda?: number;
  multiple?: number;
  netDebt?: number;
  /** Operating profit of the month (EBITDA); missing before it was recorded. */
  profit?: number;
  /** Why the till moved in this month (kasse.ts); kept for a year. */
  buch?: import("./kasse").Buchung[];
}

/** A due diligence played with the CFO (diligence.ts). */
export interface DiligenceRun {
  step: number;
  log: { step: number; picks: string[]; missed: boolean; cost: number; /** Lücke, die dir vor Ort selbst aufgefallen ist. */ gesehen?: boolean }[];
  /** Zum Auftakt hingefahren: Eine Lücke fällt dir selbst auf. */
  vorOrt?: boolean;
  started: number;
  days: number;
  cost: number;
  done?: boolean;
  priceBefore: number;
  priceAfter?: number;
  /** What the review revealed of the other side's limit. */
  pain?: "range" | "exact";
}

export interface TakeoverTerms {
  /** Enterprise value offered. */
  price: number;
  /** Shares of the price as seller loan and earn-out. */
  vendor: number;
  earnout: number;
  /** Site and jobs guaranteed for five years. */
  pledge: boolean;
  /** The seller guarantees the books and contracts (reps and warranties). */
  warranty?: boolean;
}

/** Rounds at the table with the owner over price and terms (takeover.ts). */
export interface TakeoverState {
  mood: number;
  rounds: { offer: TakeoverTerms; counter?: TakeoverTerms; mood: number; say: string }[];
  status: "open" | "agreed" | "walked" | "left";
  agreed?: TakeoverTerms;
}

/** Usual margins of a Konzern's trade and its strength when the player joined (corporate-books.ts). */
export interface CorporateBase {
  grossMargin: number;
  margin: number;
  strength: number;
}

/** A seat on the supervisory board of a Konzern (see corporates.ts). */
export interface CorporateSeat {
  /** Id of the Konzern = id of its Startup. */
  id: string;
  /** Month the player first joined. */
  since: number;
  /** Current term: start, end (annual general meeting with the re-election) and number. */
  termStart: number;
  termEnd: number;
  terms: number;
  /** Revenue and trust at the start of the term: the board measures the term against them. */
  startRevenue: number;
  startTrust: number;
  ended?: { month: number; reason: "resigned" | "voted_out" };
}

export interface CorporateOffer {
  id: string;
  month: number;
  expires: number;
}

/** Konzern mandates over the career: pool of this game, seats, the open offer (missing in older games). */
export interface CorporatesState {
  pool: string[];
  seats: CorporateSeat[];
  offer?: CorporateOffer;
  declined: { id: string; month: number }[];
  lastOffer?: number;
}

export type StartupStatus = "offered" | "declined" | "active" | "dead" | "exited" | "sold" | "merged";

export type HolderKind = "founder" | "cofounder" | "vc" | "angel" | "esop" | "investor" | "advisor" | "syndicate" | "fund";

/** One line of the cap table. The player is not in the list: their share is Startup.stake. */
export interface Holder {
  id: string;
  name: string;
  kind: HolderKind;
  /** Percent of the company (0..100). */
  pct: number;
  /** Liquidation preference: paid back first in an exit (1× non-participating). */
  pref?: number;
  /** Money a syndicate put in; the player earns carry on its gains. */
  cost?: number;
}

export interface Startup {
  /** Money moved this month, with the reason (kasse.ts). */
  buch?: import("./kasse").Buchung[];
  id: string;
  status: StartupStatus;
  name: string;
  tagline: string;
  sector: string;
  /** Die Leute rund um die Firma. Wer wirklich im Beirat sitzt, rechnet beirat.ts aus den Anteilen aus. */
  board: BoardMember[];
  /** Nur am Tisch: alle Leute der Firma, damit Texte ihre Namen kennen, und deine Stimmen. */
  leute?: BoardMember[];
  meineStimmen?: number;
  fachleute?: Fachrat[];
  anteile?: AnteilStand;
  metrics: Metrics;
  phase: StartupPhase;
  /** Player's stake in percent (0..100). */
  stake: number;
  /** Everyone else; together with stake it adds up to 100. */
  capTable: Holder[];
  /** Preference the player holds from money put into rounds. */
  playerPref?: number;
  /** A corporate supervisory board seat: no shares, a fee, quarterly meetings. */
  corporate?: boolean;
  /** Konzern only: version of its books (see corporate-books.ts); missing = old startup path. */
  corporateModel?: number;
  /** Konzern only: the trade's usual margins and the strength at the start (missing = Nordhafen AG, see corporate-books.ts). */
  corporateBase?: CorporateBase;
  /** Konzern only: the player chairs the supervisory board (more pay, more weight in votes). */
  corporateChair?: boolean;
  /** Month the player joined; 0 while only offered. */
  joined: number;
  offer?: {
    ticket: number;
    stake: number;
    expires: number;
    ddDone: boolean;
    buyout?: boolean;
    /** Enterprise value asked for the whole company (EBITDA deals). */
    ev?: number;
    /** Asked multiple of EBITDA. */
    multiple?: number;
    /** Found by a searcher of the succession programme. */
    searchId?: string;
    /** Where the target came from: open market (adviser), searcher, referral. */
    source?: "market" | "search" | "referral" | "team" | "fonds" | "sparte";
    /** Weg, auf dem das Angebot kam, wenn ihn die Quelle nicht verrät (herkunft.ts). */
    weg?: import("./herkunft").Weg;
    /** Wer dich empfohlen hat, und dessen Kontakt, dem du nach dem Kauf etwas schuldest. */
    von?: string;
    kontakt?: string;
    /** Von dir selbst angestoßen: zählt nicht zu den drei Angeboten im Monat. */
    gerufen?: boolean;
    /** Verkauft ein Fonds (pe-texte.ts), und hast du gefragt, was gestrichen wurde? */
    haus?: string;
    gefragt?: boolean;
    /** Sparte eines Konzerns, die nach dem Kauf eigenständig werden muss. */
    sparte?: string;
    /** The owner pushes for a quick close (a red flag for the review). */
    rush?: boolean;
    /** Modules of the due diligence already done. */
    dd?: import("./mna-config").DdModule[];
    /** Du hast geprüft, und Mitbieter hatten ihre Chance. */
    gesehen?: boolean;
    /** A contact bids for the same company (see network-life.ts). */
    rival?: Rival;
    /** A rival house bids in rounds against you (see rivals.ts). */
    duel?: Duel;
    /** Specialists from the network already working on this deal (contact ids). */
    spec?: string[];
  };
  /** Stage label of a generated deal (Pre-Seed, Seed, Wachstum, Nachfolge). */
  stage?: string;
  flags: string[];
  /** Months a long contract with the largest customer still runs: until then it can't be lost. */
  bindung?: number;
  /** Months in a row with negative cash. */
  crisisMonths: number;
  history: StartupHistoryPoint[];
  exitValue?: number;
  /** Everything the player paid for the stake (ticket, rounds, bought shares). */
  playerCost?: number;
  /** Names used in the texts of board items. */
  names: StartupNames;
  /** Current rhythm of the board; missing in older games (= normal). */
  pace?: Pace;
  /** How often each network contact has already helped this company. */
  helped?: Record<string, number>;
  /** Shares granted to the player for board work so far, in percent. */
  advisorShares?: number;
  /** Hidden problems a due diligence can find (EBITDA deals). */
  findings?: Finding[];
  /** The review with the CFO (diligence.ts): steps played, fees, what it revealed. */
  diligence?: DiligenceRun;
  /** Negotiation of a purchase at the table (takeover.ts). */
  takeover?: TakeoverState;
  /** Bought with acquisition debt: terms, covenant, earn-outs. */
  lbo?: LboState;
  /** The company is the platform of a buy-and-build. */
  platform?: PlatformState;
  /** Your own sale process for a company that is no platform (grossdeals.ts). */
  verkauf?: { process: ProcessKind; buyers: "strategic" | "financial"; started: number; due: number };
  /** The road to the stock exchange in four steps (boersengang.ts). */
  gang?: IpoPlan;
  /** Help from one of your own firms: pilot customer or people on loan (konzernhilfe.ts). */
  hilfe?: GroupHelp;
  /** Month the last help of each kind ended. */
  hilfeWar?: Partial<Record<HelpKind, number>>;
  /** A merger with another own company still growing together (fusion.ts). */
  fusion?: { id: string; name: string; modus: FusionModus; due: number; umsatz: number; spart: number; chance: number };
  /** Own companies this one took in; `ev`: what they once cost. */
  fusionen?: { id: string; name: string; month: number; ev: number }[];
  /** Family business bought without a loan: last month's revenue, which its costs follow. */
  refRevenue?: number;
  /** Merged into this company (status "merged"). */
  mergedInto?: string;
  /** Competitors this startup bought (rivalen.ts). */
  kaeufe?: { id: string; name: string; art: "kunden" | "technik" | "not" | "vorstand"; month: number; ev: number }[];
  /** Venture growth path towards a unicorn: stage, paper value, rounds (see venture.ts). */
  venture?: VenturePath;
  /** Founded by the player's venture studio: tranches and milestones (see studio.ts). */
  studio?: StudioCompany;
  /** Growth levers pulled by the player (growth-levers.ts): the latest pull of each lever. */
  push?: GrowthPush[];
  /** How big its market is, as a multiple of the home market it started with (1). Opening markets lifts the ceiling for good (markt.ts). */
  raum?: number;
  notiert?: Notierung;
  vorstand?: Vorstand;
  /** Trifft einen Trend und wächst überhitzt (hyper.ts). */
  hyper?: HypeStand;
  /** Aufgabe, an der das Wachstum gerade hängt (engpass.ts), und der Monat der letzten. */
  engpass?: import("./engpass").EngpassStand;
  engpassWar?: number;
  /** Was Kunden denken und welche Antwort offen ist (kunden.ts). */
  kunden?: import("./kunden").KundenStand;
  /** Die großen Häuser im Gesellschafterkreis (haeuser.ts). */
  haeuser?: import("./haeuser").Haeuser;
  /** Eigene Anteile, die du vor dem Verkauf der ganzen Firma abgegeben hast (teilverkauf.ts). */
  teile?: Teilverkauf[];
  /** Month the management last said that the market is getting tight. */
  engRuf?: number;
}

export type HypeWahl = "vermitteln" | "profi" | "laufen" | "umbau" | "durchhalten" | "verkaufen";

export interface HypeStand {
  /** Id in TRENDS. */
  trend: string;
  since: number;
  /** Monat, in dem der Hype endete. */
  vorbei?: number;
  /** Die Gründung hat sich schon einmal zerstritten. */
  streit?: number;
  /** Wartet auf deine Entscheidung bis zu diesem Monat. */
  frage?: { art: "streit" | "platzt"; bis: number };
}

export interface Teilverkauf {
  month: number;
  /** Prozentpunkte der ganzen Firma. */
  pct: number;
  erloes: number;
  /** Anteilige Anschaffungskosten. */
  basis: number;
  an: string;
}

export type GrowthLeverId = "sales" | "international" | "launch" | "hire" | "acquihire";

/** A growth lever at work: extra growth potential for the months left. */
export interface GrowthPush {
  /** A growth lever, or the money of an early round at work. */
  id: GrowthLeverId | "schwung" | "runde" | "hyper" | "boerse" | "vorstand" | "auftrag" | "ruhm" | "reise" | "startgeld" | "sparte" | "krise" | "kunden" | "gipfel" | "marke" | "wand" | `haus-${string}`;
  /** Month it was pulled (for the cooldown). */
  month: number;
  /** Months of extra growth potential still to come; counted down each month. */
  left: number;
  /** Extra monthly growth potential while it works (smaller when it went wrong). */
  growth: number;
}

export interface StartupNames {
  city: string;
  competitor: string;
  partner: string;
  acquirer: string;
  customer: string;
}

/** A change to a company or to the player. Every field is optional and additive. */
export type IpoStep = "bank" | "pruefer" | "fuehrung" | "story" | "umfang" | "preis";

export type Ausblick = "vorsichtig" | "realistisch" | "ehrgeizig";

export type VorstandArt = "wachstum" | "ertrag" | "zukauf";

/** Führt eine große Firma selbst (vorstand.ts). */
export interface Vorstand {
  name: string;
  art: VorstandArt;
  seit: number;
  gehalt: number;
  /** Was seit dem letzten Jahresbericht geschah. */
  taten: string[];
  vorher: { umsatz: number; leute: number };
  /** Ziel, Vorhaben und Vertrauen (vorstand-arbeit.ts). */
  arbeit?: import("./vorstand-arbeit").VorstandArbeit;
}

/** An der Börse, aber weiter in deinem Portfolio (notiert.ts). */
export interface Notierung {
  seit: number;
  /** Ausgabepreis und heutiger Kurs, jeweils für die ganze Firma. */
  start: number;
  kurs: number;
  /** Was die Börse über dem Wert nach Zahlen zahlt (1 = nichts). */
  aufschlag: number;
  /** Kurse der letzten zwei Jahre, älteste zuerst. */
  verlauf: number[];
  ausblick: Ausblick;
  /** Umsatz und Tempo am Anfang des Quartals: Daraus folgt, was die Börse erwartet. */
  basis: number;
  tempo: number;
  /** Monat der nächsten Zahlen. */
  zahlen: number;
  verfehlt: number;
  geliefert: number;
  /** In diesem Quartal schon festgelegt. */
  gewaehlt?: number;
  letzte?: { month: number; soll: number; ist: number; gut: boolean; effekt: number };
  /** Letzte Kapitalerhöhung. */
  kapital?: number;
  aktivist?: { bis: number };
  /** Die Bank, die den Börsengang geführt hat, und die großen Fonds, die dabei sind. */
  bank?: string;
  fonds?: string[];
  /** Mitglied in diesem Index, Sitz in den USA und die Pausen der Aktionen dazu (indizes.ts). */
  index?: import("./indizes").IndexStand;
  sitz?: "usa";
  tag?: number;
  rueckkauf?: number;
}
export interface IpoPlan {
  started: number;
  /** Decisions so far, in the order of the steps. */
  wahl: Partial<Record<IpoStep, string>>;
  /** From this month on the next step can be decided (after the last step: the listing itself). */
  ab: number;
  /** The listing was put off once already. */
  verschoben?: boolean;
}

export type FusionModus = "voll" | "dach";
/** Whose boss leads the merged company: the larger one's (a) or the smaller one's (b). */
export type FusionLeitung = "a" | "b";
/** How a startup pays for a competitor: its own cash, new shares, or fresh money from you. */
export type RivalPay = "kasse" | "anteile" | "du";

export type HelpKind = "kunde" | "leute";
export interface GroupHelp {
  art: HelpKind;
  /** The own firm that helps. */
  von: string;
  started: number;
  due: number;
  /** Pilot customer: revenue per month if the test works. */
  umsatz?: number;
}

export interface Delta {
  cash?: number;
  /** Relative change of monthly revenue, e.g. 0.1 = +10 %. */
  revenuePct?: number;
  growth?: number;
  grossMargin?: number;
  opex?: number;
  team?: number;
  morale?: number;
  trust?: number;
  topCustomer?: number;
  debt?: number;
  axes?: Partial<Axes>;
  /** Player stake is multiplied by (1 - dilution). */
  dilution?: number;
  /** Who receives the new shares of a dilution (default: new investors). */
  dilutionTo?: { id: string; name: string; kind: HolderKind };
  playerCash?: number;
  reputation?: number;
  flag?: string;
  /** The company is sold for this price; the player receives the stake share. */
  exit?: number;
  /** The market of the company gets bigger by this factor (new product, new country): see `raum` on Startup. */
  raum?: number;
}

export interface Effect {
  /** Months after the decision; 0 = immediately. */
  delay: number;
  text: string;
  delta: Delta;
  /** The benefit of a condition: only fully there when the player followed it up. */
  review?: boolean;
}

export interface PendingEffect extends Effect {
  startupId: string;
  due: number;
  itemId: string;
  /** Risky effects are rolled when they are due; good/bad replace delta. */
  risk?: { chance: number; good: Delta; bad: Delta; goodText: string; badText: string };
  /** A letter that comes with the effect (e.g. a fraud found after closing). */
  mail?: { from: string; subject: string; body: string };
}

export interface MeetingDecision {
  argument: string | null;
  vote: Vote;
  outcome: Vote;
  shares: Shares;
  /** Each member's vote and conviction shares, for the hemicycle in the review. */
  ballots?: { member: SpeakerId; vote: Vote; shares: Shares }[];
  judgment: Judgment;
  best: Vote;
  values: Record<Vote, number>;
  reputationDelta: number;
  /** Wer damals am Tisch saß. */
  tisch?: BoardMember[];
  trustDelta: number;
  month: number;
  /** Set when the board never met and the founder decided alone. */
  lapsed?: boolean;
  /** An associate of the family office decided in the player's place. */
  delegated?: boolean;
  /** The condition the player voted for (with vote "conditions"). */
  covenant?: CovenantId;
  /** The condition that applies when the outcome is "conditions": the player's, or the board's standard. */
  applied?: CovenantId | "standard";
  /** The condition that fitted the situation. */
  fit?: CovenantId;
  /** Planned value of each offered condition and of the board's standard condition. */
  covenantValues?: Partial<Record<CovenantId | "standard", number>>;
  /** The best option overall: "go", "no" or a condition. */
  bestOption?: string;
  /** How much the decision mattered for the reputation (0..1). */
  weight?: number;
  /** A close call: the chosen option lay only a little below the best (neutral note, little reputation or trust at stake). */
  close?: boolean;
}

export type Judgment = "strong" | "fair" | "weak";

export type ItemStatus = "open" | "decided" | "lapsed";

export interface BoardItem {
  id: string;
  startupId: string;
  templateId: string;
  month: number;
  status: ItemStatus;
  asked: string[];
  pretalks: SeatId[];
  cfo: boolean;
  /** Not decided in its month and carried over once (non-urgent items only). */
  postponed?: boolean;
  /** A contact gave a hint on the fitting condition (contact id). */
  tip?: string;
  decision?: MeetingDecision;
  /** Filled when the risky part of the outcome has been rolled. */
  result?: { good: boolean; text: string; month: number };
  /** The conditions on offer; missing in older games (then derived from the template). */
  covenants?: CovenantSetup;
  /** After a decision with conditions: one follow-up meeting until the end of month `until`. */
  followUp?: { until: number; done: boolean; missed?: boolean };
}

export interface CalendarEntry {
  day: number;
  days: number;
  kind: ActionKind;
  label: string;
}

export type MailKind = "deal" | "news" | "founder" | "system" | "round" | "shares" | "network" | "exit" | "gray";

export interface Mail {
  id: string;
  month: number;
  kind: MailKind;
  from: string;
  subject: string;
  body: string;
  startupId?: string;
  roundId?: string;
  offerId?: string;
  exitId?: string;
  /** The mail carries a decision (the corporate seat, a favour asked, an invitation). */
  action?: "maulwurf" | "villa" | "hotel" | "bau" | "corporate" | "favor" | "event" | "hype" | "aktivist" | "vorstellung" | "studio" | "kreis" | "engpass" | "talent" | "haus" | "indizes" | "krise" | "kunden" | "pe" | "gipfel" | "mond" | "ehemalig" | "marke";
  favorId?: string;
  eventId?: string;
  /** Person aus einem Kreis, die auf eine Antwort wartet. */
  kreisPerson?: string;
  /** Konzern offer this mail carries (corporates.ts). */
  corporateOfferId?: string;
  /** Consortium deal the mail is about (consortium.ts). */
  consortiumId?: string;
  /** Listed company the mail is about (stakes.ts): links to the stake on the exchange page. */
  listedId?: string;
  /** Standort oder Vorschlag auf der Europakarte (standorte.ts). */
  standortId?: string;
  /** Leads to the Quartalsrunde. */
  runde?: boolean;
  read: boolean;
}

export type RoundTake = "none" | "half" | "prorata" | "lead" | "syndicate";
export type GvVote = "go" | "no";

export interface GvBallot {
  id: string;
  name: string;
  kind: HolderKind | "you";
  pct: number;
  vote: GvVote | "abstain";
  reason: string;
}

/** A financing round. It needs the shareholders' meeting (votes by shares). */
export interface Round {
  id: string;
  startupId: string;
  month: number;
  label: string;
  amount: number;
  preMoney: number;
  leadId: string;
  lead: string;
  /** Priced below the last value: early holders lose more. */
  down: boolean;
  status: "open" | "closed" | "failed";
  take?: RoundTake;
  playerAmount?: number;
  ballots?: GvBallot[];
  stakeBefore?: number;
  stakeAfter?: number;
  /** A round of the venture growth path: index of the stage it leads to (see venture.ts). */
  venture?: number;
  /** Negotiable conditions of a growth round (see rounds.ts). */
  terms?: RoundTermSheet;
  /** Im Hype bieten mehrere Investoren gegeneinander (hyper.ts); gewaehlt ist der, der gerade führt. */
  bieter?: import("./hyper").Bieter[];
  gewaehlt?: number;
}

/** Someone wants to sell shares to the player. */
export interface ShareOffer {
  id: string;
  startupId: string;
  sellerId: string;
  sellerName: string;
  pct: number;
  price: number;
  expires: number;
  status: "open" | "bought" | "expired";
}

/** A paid job outside the portfolio: consulting, talks, interim roles. */
export interface Gig {
  id: string;
  month: number;
  kind: string;
  client: string;
  title: string;
  text: string;
  days: number;
  fee: number;
  /** Was der Kunde für deine Anreise zahlt: fest vereinbart, egal wie du kommst. Per Video entfällt sie. */
  pauschale?: number;
  reputation?: number;
  contactId?: string;
  warmth?: number;
  status: "offered" | "booked" | "expired";
  /** Where the job takes place (missing in older games: derived from the kind). */
  city?: string;
  /** Ein Besuch am eigenen Standort (standorte.ts): kein Honorar, dafür ändert er dort etwas. */
  standort?: string;
  /** Ein Termin bei der eigenen Holding in Luxemburg (luxemburg.ts). */
  lux?: string;
  /** How you got there and how it went; set when booked with a trip. */
  trip?: GigTrip;
}

export type GigApproach = "safe" | "thorough" | "bold";

export interface GigTrip {
  travel: string;
  travelName: string;
  /** Wer dabei war (begleitung.ts), mit Namen. */
  mit?: string;
  mitName?: string;
  /** Mit der Kolonne: wer außerdem dabei war. */
  dazu?: string[];
  approach: GigApproach;
  travelDays: number;
  travelCost: number;
  /** Fee before the outcome; the gig's fee is the final one. */
  offeredFee: number;
  reputation: number;
  success: boolean;
  head: string;
  text: string;
  /** Der gespielte Fall (faelle.ts); ohne bei Aufträgen, die jemand ohne Gespräch erledigt hat. */
  fall?: string;
  /** Wie viele Folgen noch kommen. */
  spaeter?: number;
}

/** Was von einem Termin später zurückkommt. */
export interface Nachspiel {
  month: number;
  von: string;
  betreff: string;
  text: string;
  geld?: number;
  ruf?: number;
  startupId?: string;
  delta?: Delta;
  /** Titel des Folgeauftrags, den dein Team erledigt hat. */
  auftrag?: string;
}

/** A tombstone in the display cabinet. */
export interface TrophyRecord {
  id: string;
  month: number;
  /** The player saw the announcement. */
  seen: boolean;
  /** A detail engraved on it, e.g. the sale price. */
  detail?: string;
}

export type AssetId = "tagesgeld" | "anleihen" | "dividenden" | "tech";
export type Regime = "boom" | "normal" | "weak" | "crash";

export interface MarketState {
  regime: Regime;
  headline: string;
  prices: Record<AssetId, number>;
  /** Units held per asset. */
  holdings: Record<AssetId, number>;
  /** Money put in per asset, for the gain shown to the player. */
  invested: Record<AssetId, number>;
  /** `listed`: share prices of the listed companies; `depot`: value of your private depot at that month (missing in older games). */
  history: { month: number; prices: Record<AssetId, number>; regime: Regime; listed?: Record<string, number>; depot?: number }[];
  /** Share prices of the listed companies (market.ts; missing in older games). */
  listed?: Record<string, number>;
  /** Strategic stakes in listed companies (stakes.ts). */
  stakes?: Record<string, import("./stakes").ListedStake>;
  /** Listed companies on the watchlist. */
  watch?: string[];
  /** Annual general meetings you are invited to, per listed company. */
  hv?: Record<string, import("./stakes").HvMeeting>;
  /** An open takeover offer to all shareholders (WpÜG). */
  tender?: import("./stakes").TenderOffer;
  /** Dividend changes decided at past general meetings (share of the price per year). */
  yieldAdj?: Record<string, number>;
  /** Your own companies after their IPO (boersengang). */
  eigene?: import("./market").ListedDef[];
  /** Revenue, margin and quarterly figures per company (boerse.ts). */
  buecher?: Record<string, import("./boerse").Buch>;
  /** What the companies reported lately, newest first. */
  meldungen?: import("./boerse").Meldung[];
  /** Why you bought: judged after a year. */
  thesen?: import("./boerse").These[];
  /** Theses that were right and wrong. */
  bilanz?: { richtig: number; falsch: number };
  /** Insurance against a falling market, per owner (depotbank.ts). */
  schutz?: Record<string, import("./depotbank").Schutz>;
  /** Loans on the depot, per owner. */
  kredit?: Record<string, import("./depotbank").Depotkredit>;
  /** A stranger bids for a listed company (uebernahme.ts). */
  gebot?: import("./uebernahme").Gebot;
  /** Who took over a listed company since, with the share they hold. */
  anker?: Record<string, { name: string; pct: number }>;
  /** Von dir von der Börse genommen: wird dort nicht mehr gehandelt (pe.ts). */
  weg?: string[];
}

export interface IncomeLines {
  consulting: number;
  boardFees: number;
  payouts: number;
  living: number;
  interest: number;
  /** Office rent (from Phase 3). */
  rent?: number;
  /** Dein Gehalt aus einer Holding, nach Lohnsteuer. */
  gehalt?: number;
  /** Gehälter deines Teams, die eine Holding bezahlt hat. */
  teamHolding?: number;
  /** Phase 4: team salaries, fund fee, dividends, loan payments. */
  salaries?: number;
  fundFee?: number;
  dividends?: number;
  loans?: number;
  lockups?: number;
  /** Phase 5: upkeep of cars, driver and jet. */
  vehicles?: number;
  /** M&A mandates: retainers and success fees. */
  mandates?: number;
  /** Search capital paid to searchers of the succession programme. */
  search?: number;
  /** Property: rent after vacancy minus maintenance and mortgage payments. */
  estate?: number;
  /** Foundation: tax refund on endowment gifts; family council payouts. */
  foundation?: number;
  /** Taxes paid (prepayments, back payments, surcharges, adviser) or refunded. */
  taxes?: number;
  /** Lebensstil: upkeep of yacht, art, club, winery and racing team minus prizes and the harvest. */
  lifestyle?: number;
  /** Infrastruktur und Private Credit (privat): Ausschüttungen und Zinsen. */
  anlagen?: number;
  /** Grauzone: Compliance-Abteilung, Offshore-Gesellschaft, Bußgelder und Anwälte (grauzone.ts). */
  gray?: number;
}

export type ExitChoice = "accept" | "negotiate" | "reject";

export interface Payout {
  id: string;
  name: string;
  kind: HolderKind | "you";
  pct: number;
  pref: number;
  amount: number;
}

/** A buyer wants the whole company; the shareholders decide. */
export interface ExitOffer {
  id: string;
  startupId: string;
  month: number;
  buyer: string;
  price: number;
  status: "open" | "accepted" | "rejected" | "negotiating" | "withdrawn";
  choice?: ExitChoice;
  ballots?: GvBallot[];
  payouts?: Payout[];
  carry?: number;
  /** A listing on the stock exchange instead of a sale. */
  ipo?: boolean;
  /** Sale of a buy-and-build platform from a sale process; ev is the enterprise value offered. */
  platform?: boolean;
  ev?: number;
  /** Carry paid to operating partners out of your proceeds. */
  teamCarry?: { name: string; amount: number }[];
  /** Why this buyer comes, in their words (grossdeals.ts). */
  reason?: string;
  /** All bids of your own sale process, best first. */
  bids?: { name: string; price: number; reason: string }[];
  /** Wer kaufen will, mit Grund und Bedingungen (kaufangebot.ts). */
  kaeufer?: Kaeufer[];
  /** Mit wem du gerade sprichst. */
  wahl?: string;
  phase?: "gespraech" | "pruefung" | "vertrag";
  /** Was die Prüfung der Käufer finden kann. */
  funde?: Fund[];
  /** Schon einmal über das Monatsende verlängert. */
  verlaengert?: boolean;
  /** Price cut because co-owners could not be dragged along (no drag-along). */
  holdout?: number;
}

/** "associate" and "partner" only in older games; they become operating partners when loaded (see team.ts). */
export type TeamRole = "associate" | "partner" | "operating";

/** A company an operating partner looks after; values are your stake's value minus your money in. */
export interface OpMandate {
  id: string;
  since: number;
  /** Value created at the start: the carry counts from here. */
  base: number;
  /** High-water mark for the running share. */
  mark: number;
  /** Mandate ended in this month; the carry claim stays (vested). */
  until?: number;
}

export interface TeamMember {
  /** Das Gesicht, seit dem ersten Tag dasselbe (siehe gesichter.ts). */
  gesicht?: string;
  id: string;
  role: TeamRole;
  name: string;
  salary: number;
  hired: number;
  /** Older games: the mandate an associate looked after. */
  mandate?: string;
  /** Operating partner: profile from the candidate pool (team.ts). */
  profile?: string;
  /** Operating partner: companies looked after, current and vested. */
  mandates?: OpMandate[];
  /** Running share and carry paid so far. */
  paid?: number;
  /** Hidden difference between the CV and what the person can do. */
  talent?: number;
  /** Points of strength learned with you, per kind of company. */
  xp?: Partial<Record<import("./team").OpType, number>>;
  /** Trust in you, 0 to 100 (missing = OP.trustStart). */
  trust?: number;
  /** Share granted on top of the contract. */
  extra?: { running: number; carry: number };
  /** Runs the holding in your place and can chair the Quartalsrunde. */
  chair?: boolean;
  /** Leads one kind of company across the whole team (one person per area). */
  bereich?: import("./team").OpType;
}

export interface FundState {
  name: string;
  /** Money the investors (LPs) committed. */
  size: number;
  /** Not invested yet. */
  cash: number;
  invested: number;
  returned: number;
  raised: number;
  /** Id in the cap tables: "fonds" (Fund I), "fonds2", "fonds3". Missing = Fund I. */
  id?: string;
  /** Number in the fund family; missing = 1. */
  no?: number;
  /** Management fees charged so far: they count as paid-in capital in the waterfall. */
  fees?: number;
  /** Hurdle accrued so far (8 % a year on the capital not yet paid back). */
  pref?: number;
  /** Carry paid to the player through the fund waterfall. */
  carryPaid?: number;
  /** Set once the fund runs on the whole-fund (European) waterfall. */
  wf?: boolean;
  /** Terms agreed with the investors (missing = standard terms). */
  terms?: FundTerms;
  /** Month the fund term ends (missing = raised + 120); the LPAC can extend it. */
  ends?: number;
  /** Month the fund sold what was left and was wound up. */
  closed?: number;
  /** Recent investments, newest last (investment committee view). */
  log?: FundDeal[];
}

export interface FundDeal {
  month: number;
  startupId: string;
  name: string;
  amount: number;
  kind: "startup" | "takeover" | "addon" | "followon" | "secondary" | "club";
}

export type LpConcession = "esg" | "fee" | "lpacSeat" | "keyPerson";

export interface FundTerms {
  /** Management fee per year on commitments. */
  fee: number;
  hurdle: number;
  carry: number;
  /** Concessions granted to investors; they apply to everyone. */
  esg?: boolean;
  lpacSeat?: boolean;
  keyPerson?: boolean;
  /** After the investment period the fee is charged on invested capital only. */
  stepDown?: boolean;
  /** No fee while the term is extended (granted to the LPAC). */
  waived?: boolean;
}

export type LpKind = "pension" | "insurer" | "familyoffice" | "fof" | "foundation" | "bank" | "private";

/** A possible investor (Limited Partner) on the roadshow. */
export interface LpProspect {
  id: string;
  name: string;
  kind: LpKind;
  amount: number;
  /** What the investor wants to see in the track record. */
  minTvpi?: number;
  minDpi?: number;
  wish?: LpConcession;
  status: "open" | "wants" | "committed" | "declined";
  note?: string;
}

export interface FundRaising {
  no: number;
  started: number;
  expires: number;
  target: number;
  lps: LpProspect[];
  terms: FundTerms;
}

export type LpacKind = "studio" | "crossfund" | "extension" | "fee";

/** A question for the investors' advisory committee (LPAC). */
export interface LpacVote {
  id: string;
  kind: LpacKind;
  month: number;
  /** Unanswered votes fall back to the default at the end of this month. */
  due: number;
  fundId: string;
  /** For conflicts: the company and the second fund involved. */
  startupId?: string;
  otherFundId?: string;
  amount?: number;
  status: "open" | "approved" | "rejected" | "done";
  choice?: string;
  result?: string;
}

/** Fund II and III, the roadshow and the LPAC (missing in older games). */
export interface FundFamily {
  later: FundState[];
  raising?: FundRaising;
  votes: LpacVote[];
  /** 0..100: how much the investors trust the player as fund manager. */
  trust: number;
  /** One-time triggers already used (e.g. "fee|fonds", "cross|fonds"). */
  done: string[];
}

export interface VentureRoundRecord {
  stage: number;
  month: number;
  lead: string;
  amount: number;
  post: number;
  down?: boolean;
  /** Insiders bridged the gap to the next try (no new price). */
  bridge?: boolean;
}

export type RoundAmbition = "cautious" | "market" | "bold";

/** A round the player prepares on purpose (see rounds.ts): goal, timetable, price idea, investors pitched. */
export interface RoundPrep {
  /** Stage the round leads to (index into VENTURE_STAGES), or "ipo" for the listing. */
  target: number | "ipo";
  started: number;
  /** Month the round goes out to investors. */
  due: number;
  ambition: RoundAmbition;
  /** Indexes of the investors pitched (list of the stage, see rounds.ts). */
  pitched: number[];
  /** Warm introduction through the VC partner of the network. */
  intro?: boolean;
}

/** Conditions of a growth round's term sheet that can be negotiated. */
export interface RoundTermSheet {
  /** Liquidation preference of the new money: 1 = money back first, 1.5 = one and a half times. */
  pref: number;
  /** The lead wants a seat in the board. */
  seat: boolean;
  /** Competing term sheets from investors the player pitched. */
  rivals: number;
  /** Levers already pulled (each once). */
  asked: ("price" | "pref" | "seat")[];
  /** What happened in the negotiation, newest last. */
  log?: string[];
}

export interface VenturePath {
  /** Index into VENTURE_STAGES of the stage reached (0 = Seed). */
  stage: number;
  /** Valuation of the last venture round: the paper value of the whole company. */
  paper: number;
  since: number;
  /** Month of the next try for a round. */
  next: number;
  /** No growth investor followed: the path is over, the paper value fades. */
  ended?: number;
  /** Month the company became a unicorn. */
  unicorn?: number;
  /** The player still held shares when it became one. */
  unicornStake?: number;
  log: VentureRoundRecord[];
  /** The next round (or the listing) the player prepares. */
  prep?: RoundPrep;
}

export type CeoFit = "sales" | "product" | "lead";

/** Somebody you can put into a founding team. */
export interface StudioPerson {
  id: string;
  name: string;
  short: string;
  /** 0..100 each. */
  verkauf: number;
  produkt: number;
  fuehrung: number;
  macke: import("./studio-team").Macke;
  /** Share this person expects, in percent. */
  will: number;
  /** Where they come from, in one sentence. */
  woher: string;
  /** Works at one of your companies today: is missed there. */
  ausFirma?: string;
}

export interface StudioIdea {
  id: string;
  name: string;
  tagline: string;
  pitch: string;
  sector: string;
  /** 0..100: size and pull of the market. */
  market: number;
  risk: "low" | "mid" | "high";
  /** Capital a small start needs in total (founding capital plus all steps). */
  need: number;
  /** A problem of one of your companies: that company becomes the first customer. */
  problem?: { firma: string; name: string; kostet: number };
}

export interface StudioTranche {
  label: string;
  share: number;
  /** Month it was released, with the money that went in. */
  released?: number;
  amount?: number;
  size?: "lean" | "plan" | "big";
}

export interface StudioCompany {
  idea: string;
  founded: number;
  /** Total planned capital. */
  need: number;
  tranches: StudioTranche[];
  /** Building ends with the last tranche or after two years: no more studio days. */
  built?: number;
  /** The own fund was asked for money (LPAC vote id). */
  fundVote?: string;
  /** The founding team (missing in companies founded before teams existed). */
  team?: StudioPerson[];
  /** Size of the start: 1, 3 or 8 times the small one. */
  umfang?: number;
  /** The company whose problem it solves; `spart` once the solution works there. */
  pilot?: { firma: string; kostet: number; spart?: number };
  /** You turned the tap off: no further money at milestones. */
  stopp?: boolean;
  /** The next step is reached but the money is missing (month it was reported). */
  wartet?: number;
  /** The question the team waits on. */
  frage?: { id: string; bis: number };
  /** What you decided so far, oldest first. */
  verlauf?: { id: string; month: number; text: string }[];
  /** What will show itself later. */
  folgen?: { month: number; text: string; delta: import("./types").Delta }[];
}

export interface StudioState {
  pool: StudioIdea[];
  /** People you could win this half-year (missing in older games: drawn anew). */
  leute?: StudioPerson[];
  /** Pool period the ideas were drawn for (month ÷ 6). */
  period: number;
  founded: number;
}

/** Shares from an IPO that may only be sold after the lockup. */
export interface Lockup {
  id: string;
  name: string;
  amount: number;
  /** Tech index when the lockup started: the payout follows the market. */
  index: number;
  due: number;
  /** The shares belong to this holding: the payout goes to its account. */
  holding?: string;
}

/** A loan the player took to buy a company. */
export interface Loan {
  id: string;
  startupId: string;
  label: string;
  balance: number;
  payment: number;
  rate: number;
}

export interface NewsItem {
  month: number;
  title: string;
  text: string;
  startupIds: string[];
}

export interface ContactState {
  id: string;
  /** 0..100: how much a favour is still possible. */
  warmth: number;
  met: boolean;
  lastIntro?: number;
  /** Trust account: favours given minus favours taken (see network.ts). Missing = 0. */
  bal?: number;
  /** Who holds the role: a person drawn from the pool; missing = the classic cast of older games. */
  p?: number;
  /** Organisation (index in the role's list); missing = the first one. */
  org?: number;
  /** Career level 0..2 (title and strength of help). */
  lv?: number;
  /** Month the current person took the role. */
  since?: number;
  /** Month the contact last asked the player for a favour. */
  lastAsk?: number;
  /** The last career step, for the network page. */
  ev?: { month: number; kind: CareerKind };
}

export type CareerKind = "up" | "move" | "new";

/** A contact bidding for the same company: the price is higher until the relationship is warm enough. */
export interface Rival {
  contactId: string;
  /** Price before the rival pushed it up (EV of a deal, multiple of an add-on). */
  base: number;
  premium: number;
  defused?: boolean;
}

export type FavorKind = "mandant" | "vortrag" | "neffe" | "buergschaft" | "treffen" | "praktikum" | "spende" | "zweitmeinung" | "jury";

/** A contact asks the player for something; it expires at the end of `expires`. */
export interface Favor {
  id: string;
  contactId: string;
  kind: FavorKind;
  month: number;
  expires: number;
  /** For "treffen": whom to introduce. For "praktikum": which company. */
  via?: string;
}

export interface NetEvent {
  id: string;
  /** Id of the event in the yearly calendar (network-events.ts). */
  def: string;
  month: number;
  status: "invited" | "accepted" | "declined" | "attended";
  talk?: boolean;
}

/** Network beyond the contact list: open favours, invitations, ties and running counters (missing in older games). */
export interface NetworkState {
  favors: Favor[];
  events: NetEvent[];
  /** Pairs of contacts introduced by the player ("a~b"); at most a few dozen. */
  ties: string[];
  log: { given: number; declined: number; lapsed: number; events: number; talks: number; refusals: number; specialists: number; hints: number };
  /** Kreise an festen Orten mit eigenen Leuten (kreise.ts). */
  kreise?: import("./kreise").KreiseState;
}

/** What the majority owner of a family business can do when things go badly (see family.ts). */
export type LeverId = "interim" | "costs" | "pricing" | "workingCapital" | "refinance" | "ausbau" | "kunden";

export interface ReportLine {
  startupId: string;
  name: string;
  revenue: number;
  revenueBefore: number;
  cash: number;
  cashBefore: number;
  valuation: number;
  valuationBefore: number;
  stake: number;
  status: StartupStatus;
  events: string[];
  /** Supervisory board seat: no stake. */
  corporate?: boolean;
  /** Family businesses: why the value moved (EBITDA, multiple, debt, cash). */
  valueWhy?: string;
}

export interface MonthReport {
  month: number;
  lines: ReportLine[];
  playerCash: number;
  playerCashBefore: number;
  reputation: number;
  reputationBefore: number;
  portfolioValue: number;
  portfolioValueBefore: number;
  /** Net worth at month end (from Phase 5). */
  worth?: number;
  /** Net worth before the month closed (for the change in the overview). */
  worthBefore?: number;
  /** Vermögen nach dem letzten Abschluss: Auch deine Züge im Monat zählen (abschluss.ts). */
  start?: number;
  /** Was das Vermögen bewegt hat; zusammen genau `worth` minus `start`. */
  gruende?: import("./abschluss").Grund[];
  /** Privat, Holdings und Fonds nebeneinander. */
  konten?: import("./abschluss").KontoZeile[];
  /** Was zwischen den Konten geflossen ist. */
  fluesse?: import("./fluss").Fluss[];
  /** Am Quartalsende: die Ziele der letzten Runde. */
  ziele?: import("./abschluss").Zielstand[];
  /** Im Dezember: der Jahresrückblick. */
  jahr?: import("./abschluss").Jahresblick;
  notes: string[];
  income?: IncomeLines;
  /** What came of the month's moments: calls, crisis, pitch day, talks, market (moments.ts). */
  moments?: string[];
}

export interface GameState {
  version: 6;
  seed: number;
  month: number;
  daysUsed: number;
  cash: number;
  reputation: number;
  startups: Startup[];
  items: BoardItem[];
  effects: PendingEffect[];
  calendar: CalendarEntry[];
  mails: Mail[];
  lessons: string[];
  reports: MonthReport[];
  counter: number;
  rounds: Round[];
  shareOffers: ShareOffer[];
  contacts: ContactState[];
  /** Rounds the player led (career). */
  ledRounds: number;
  gigs: Gig[];
  market: MarketState;
  /** Office level, 0 = kitchen table. */
  office: number;
  exits: ExitOffer[];
  news: NewsItem[];
  /** The supervisory board seat in the corporation. */
  corporateSeat: "none" | "offered" | "joined" | "declined";
  /** Phase 4: generated deals (definitions of companies not in the fixed list). */
  deals: import("./startups").StartupDefinition[];
  /** Month the family office was founded. */
  familyOffice?: number;
  team: TeamMember[];
  fund?: FundState;
  lockups: Lockup[];
  /** Was nach einem Verkauf noch kommt: spätere Zahlungen, behaltene Anteile, Haftung. */
  nachlauf?: Nachlauf[];
  /** Käufer, die nach einer hingehaltenen Anfrage nicht wiederkommen. */
  verprellt?: string[];
  /** Offene Raten für gekaufte Anteile. */
  raten?: Rate[];
  loans: Loan[];
  /** Net worth at the start of the current game year. */
  yearWorth: number;
  /** Tombstones earned so far. */
  trophies: TrophyRecord[];
  /** Ids of owned vehicles (see travel.ts). */
  garage: string[];
  /** Der Wagen, mit dem du unterwegs bist; `driven`: Dein Fahrer sitzt am Steuer. */
  ride?: { id: string; driven: boolean; /** Nur für die nächste Fahrt gewählt; danach gilt wieder das hier. */ davor?: { id: string; driven: boolean } | null };
  /** Standort, Wert und Kilometer je Fahrzeug, Vermietung, Bestellungen (fuhrpark.ts). */
  fuhrpark?: import("./wagen-regeln").FuhrparkState;
  /** Month the corporate seat was turned down; it is offered again a year later. */
  corporateDeclined?: number;
  /** Reviews played with the CFO so far (diligence.ts): the CFO hands over step by step. */
  diligenceRuns?: number;
  /** Reviews the operating partners took over this month (lbo.ts examine): month and count. */
  teamDd?: { month: number; used: number };
  /** Konzern mandates: pool, seats, terms, the open offer (corporates.ts; missing in older games). */
  corporates?: CorporatesState;
  /** One-time hints already sent (e.g. "familyOffice", "fund"). */
  notices?: string[];
  /** M&A mandates, succession programme, buy-and-build (missing in older games). */
  mna?: MnaState;
  /** Paid jobs done so far and the cities they took place in (for tombstones; the gig list itself is cleared after six months). */
  gigLog?: { done: number; cities: string[] };
  /** Favours, invitations and counters of the network (missing in older games). */
  network?: NetworkState;
  /** Fund II and III, roadshow and LPAC (missing in older games). */
  funds?: FundFamily;
  /** The venture studio (missing in older games). */
  studio?: StudioState;
  /** Early-stage programme run by an operating partner (scout.ts; missing until started). */
  scout?: import("./scout").ScoutState;
  /** What your deal team is looking for (suchauftrag.ts). */
  suchauftrag?: import("./suchauftrag").Suchauftrag;
  /** Auf welchen Wegen dich Angebote erreicht haben (herkunft.ts). */
  herkunft?: { log: { month: number; weg: import("./herkunft").Weg; name: string }[] };
  /** Your standing rule for how much the fund puts into new companies (funds.ts). */
  fondsregel?: import("./funds").Fondsregel;
  /** Intermediate holding for the bought companies (holdco.ts); missing = none. */
  holdco?: { since: number; name: string };
  /** Holdings (GmbH) of the player and the companies under them (tax.ts, holdco.ts); missing = none or only `holdco`. */
  holdings?: import("./tax-types").HoldingCo[];
  /** Taxes: years, prepayments, assessments, debts (tax.ts); missing until the first taxable event. */
  tax?: import("./tax-types").TaxState;
  /** Property, foundation, dynasty and the legacy score (missing in older games). */
  wealth?: import("./wealth-types").WealthState;
  /** Yacht, art, club, winery, racing team and the press about them (lifestyle.ts; missing in older games). */
  lifestyle?: import("./lifestyle").LifestyleState;
  /** Abende, Form, Personal und Weinkeller zuhause (home-life.ts; fehlt, solange du dort nichts tust). */
  home?: import("./home-life").HomeState;
  /** Nights at the US exchange (nachtboerse.ts). */
  nachtboerse?: import("./nachtboerse").NachtState;
  /** Deine eigene KI (ki.ts). */
  ki?: import("./ki").KiState;
  /** Wochenenden auf der Yacht (toern.ts). */
  toern?: import("./toern").ToernState;
  /** Große Reisen auf andere Kontinente (grossreise.ts). */
  grossreise?: import("./grossreise").GrossreiseState;
  /** Große Startups, die über Jahre im Spiel leben (szene.ts). */
  szene?: import("./szene").SzeneState;
  /** Junge Leute, die man im Blick haben sollte (talente.ts). */
  /** Die ganz Großen (gipfel.ts), das Mondprojekt (mond.ts) und Leute aus dem Team, die gründen (ehemalige.ts). */
  gipfel?: import("./gipfel").GipfelState;
  mond?: import("./mond").MondState;
  /** Grundstücke und Bauprojekte (bau.ts). */
  bau?: import("./bau").BauState;
  /** Dein selbst gebautes Haus (villa.ts). */
  villa?: import("./villa").VillaState;
  /** Dein Name als Marke auf Firmen, Häusern und Jet (marke.ts). */
  marke?: import("./marke").MarkeState;
  ehemalige?: import("./ehemalige").EhemaligeState;
  /** Private Equity: Fonds, ihre Firmen, Miteigentümer und Sparten (pe.ts). */
  pe?: import("./pe").PeState;
  /** Krisensitzungen und die große Krise (krise.ts). */
  krise?: import("./krise").KriseState;
  /** Undichte Stellen im eigenen Haus (maulwurf.ts). */
  maulwurf?: import("./maulwurf").MaulwurfState;
  /** Einsätze der Kolonne (kolonne.ts). */
  kolonne?: import("./kolonne").KolonneState;
  talente?: import("./talente").TalenteState;
  /** Die letzten Engpass-Aufgaben, neueste zuerst: Sie kommen so schnell nicht wieder. */
  engpaesse?: string[];
  /** Quartalsrunde: Berichte, Ziele, Versprechen (runde.ts). */
  runde?: import("./runde").RundeState;
  /** Deine persönliche Assistenz (assistenz.ts). */
  assistenz?: import("./assistenz").Assistenz;
  /** Lebensstil und Gehalt aus einer Holding (privat.ts). */
  privat?: import("./privat").PrivatState;
  /** Die Reisen dieses Monats: was geplant ist und was schon gefahren wurde. */
  route?: import("./route-regeln").RouteState;
  /** Der Stand nach dem letzten Abschluss (abschluss.ts). */
  stand?: import("./abschluss").Stand;
  /** Kontoauszug des laufenden Monats je Konto, und die letzten sechs Monate (konto.ts). */
  auszug?: Record<string, import("./kasse").Buchung[]>;
  auszuege?: import("./konto").Auszug[];
  /** Geld zwischen deinen Konten in diesem Monat (fluss.ts). */
  fluesse?: import("./fluss").Fluss[];
  /** Reisekosten vom Privatkonto je Monat, zwölf Monate zurück. */
  reisen?: { m: number; a: number }[];
  /** Standorte der Firmen im Ausland (standorte.ts). */
  standorte?: import("./standorte").StandortState;
  /** Termine vor Ort: gespielte Fälle und was davon noch zurückkommt. */
  faelle?: { log: { id: string; month: number }[]; nach: Nachspiel[] };
  /** Höchster je erreichter Ruf. Er schaltet frei, und zwar für immer; `reputation` ist der Ruf von heute (siehe ruf.ts). */
  rang?: number;
  /** Fraction of a reputation gain carried over to the next one (see reputationGain). */
  reputationRest?: number;
  /** Reputation won in this month so far (the monthly cap of reputationGain). */
  reputationMonth?: { month: number; gained: number };
  /** Rival houses: appear from reputation 50, bid against you, stand in the league table (see rivals.ts). */
  rivals?: RivalState;
  /** Introduction for new players and the unlock hints already shown (missing in older games). */
  onboarding?: OnboardingState;
  /** The "what's new" popup: the newest release the player has seen (missing in older games; see lib/changelog.ts). */
  whatsNew?: WhatsNewState;
  /** Consortium buyouts (club deals) with banks and large funds (consortium.ts; missing in older games). */
  consortium?: import("./consortium").ClubState;
  /** The grey zone: offers, traces, cases, bans, compliance (grauzone.ts; missing in older games and for players who never touched it). */
  gray?: import("./grauzone").GrayState;
  /** Calls, crises, pitch days, talks and market moments within the month (moments.ts; missing in older games). */
  moments?: import("./moments").MomentState;
  /** Quarterly results, annual accounts and your credibility (results.ts; missing in older games). */
  results?: import("./results").ResultsState;
  /** Journalists, running stories, big entrances and the head of press (press.ts; missing in older games). */
  press?: import("./press").PressState;
  /** Bekanntheit, Einfluss und was daraus wird (ruhm.ts; fehlt in älteren Spielen). */
  ruhm?: import("./ruhm").RuhmState;
}

/** `seen` is the id of the newest release the player has acknowledged. */
export interface WhatsNewState {
  seen?: string;
}

/** Progress of the introduction. `seen` holds the ids of unlock hints already acknowledged. */
export interface OnboardingState {
  done?: boolean;
  step?: number;
  seen?: string[];
}

/** The rivals of this game: drawn from a pool by seed; only their record with you is stored. */
export interface RivalState {
  /** Month they first showed up. */
  since: number;
  /** Bidding wars per rival id: won by you, lost to them. */
  duels: Record<string, { won: number; lost: number }>;
}

/** A bidding war for a family business: you against one rival, in up to three rounds. */
export interface Duel {
  rivalId: string;
  /** Your bid and the rival's (enterprise value). */
  you: number;
  rival: number;
  /** Hidden: the most the rival will pay. */
  max: number;
  /** Your succession concept: what it is worth to the owner, as a share of the price (hidden until offered). */
  conceptValue: number;
  concept?: boolean;
  /** Moves you have made. */
  round: number;
  status: "open" | "won" | "lost" | "left";
  /** The seller decides at the end of this month. */
  due: number;
  log: string[];
}

export type FundMove = "launch" | "pitch" | "concede" | "refuse" | "close";
export type StudioMove = "found" | "antwort" | "hahn" | "fundAsk";
export type VentureRoundMove = "prepare" | "pitch" | "intro" | "cancel" | "negotiate" | "bieter";

export type ActionKind =
  | "runde"
  | "pe"
  | "dd"
  | "invest"
  | "decline"
  | "question"
  | "cfo"
  | "pretalk"
  | "meeting"
  | "founderCall"
  | "learn"
  | "readMail"
  | "closeMonth"
  | "round"
  | "buyShares"
  | "meetContact"
  | "introContact"
  | "gig"
  | "trade"
  | "exit"
  | "negotiate"
  | "moveOffice"
  | "joinCorporate"
  | "foundFamilyOffice"
  | "hire"
  | "buyout"
  | "raiseFund"
  | "followUp"
  | "mandate"
  | "search"
  | "acquire"
  | "platform"
  | "favor"
  | "event"
  | "specialist"
  | "fund"
  | "lpac"
  | "studio"
  | "ventureRound"
  | "holdco"
  | "holding"
  | "tax"
  | "estate"
  | "alt"
  | "foundation"
  | "dynasty"
  | "lifestyle"
  | "stake"
  | "consortium"
  | "gray"
  | "moment"
  | "results"
  | "press";

export type GameAction =
  | { type: "dd"; startupId: string }
  | { type: "invest"; startupId: string; size?: "full" | "half"; /** "p" or the holding that buys; without it the holding marked as buyer. */ payer?: string }
  | { type: "decline"; startupId: string }
  | { type: "question"; itemId: string; questionId: string }
  | { type: "cfo"; itemId: string }
  | { type: "pretalk"; itemId: string; seat: SeatId }
  | { type: "meeting"; itemId: string; argument: string | null; vote: Vote; covenant?: CovenantId }
  | { type: "followUp"; itemId: string }
  | { type: "founderCall"; startupId: string }
  | { type: "learn" }
  | { type: "readMail"; mailId: string }
  | { type: "readMails"; mailIds: string[] }
  | { type: "closeMonth" }
  | { type: "round"; roundId: string; take: RoundTake; vote: GvVote; /** Hingefahren statt per Video. */ vorOrt?: boolean; /** "p" or the holding that pays; a private stake moves under it. */ payer?: string }
  | { type: "buyShares"; offerId: string; payer?: string }
  | { type: "anteile"; startupId: string; holderId: string; pct: number; raten: boolean; payer?: string }
  | { type: "kauf"; exitId: string; move: "waehlen"; kaeufer: string }
  | { type: "kauf"; exitId: string; move: "hebel"; hebel: "preis" | "sofort" | "behalten" | "jobs"; vorOrt?: boolean }
  | { type: "kauf"; exitId: string; move: "pruefung"; offen: string[] }
  | { type: "abfinden"; startupId: string; wie: "knapp" | "fair"; payer?: string }
  | { type: "beirat"; startupId: string; move: "berufen" | "abberufen"; kontakt: string }
  | { type: "meetContact"; contactId: string }
  | { type: "introContact"; contactId: string; startupId: string }
  | { type: "favor"; favorId: string; accept: boolean }
  | import("./kreise").KreisAction
  | { type: "event"; eventId: string; move: "accept" | "decline"; talk?: boolean }
  | { type: "specialist"; contactId: string; targetId?: string }
  | { type: "contactHint"; contactId: string; itemId: string }
  | { type: "gig"; gigId: string; travel?: string; approach?: GigApproach; /** Züge im Gespräch vor Ort (faelle.ts) und bei dem, was unterwegs kam (unterwegs.ts). */ zuege?: number[]; unterwegs?: number[]; /** Wer mitkommt (begleitung.ts), mit der Kolonne auch mehrere. */ mit?: string; dazu?: string[]; /** Kolonne am Flughafen und am Ziel, wenn du fliegst. */ kolonne?: import("./kolonne").KolonnenGroesse; /** Weitere eigene Wagen, die mit zum Flugzeug fahren (begleitwagen.ts). */ wagen?: string[] }
  | { type: "buyVehicle"; vehicleId: string; /** "p" oder die Id einer Holding (Konsum über die Holding). */ payer?: string }
  | { type: "sellVehicle"; vehicleId: string }
  | { type: "chooseRide"; vehicleId: string; driven: boolean; /** Nur für den nächsten Termin. */ einmal?: boolean }
  | { type: "seenTrophies" }
  | { type: "trade"; assetId: AssetId; amount: number }
  | { type: "exit"; exitId: string; choice: ExitChoice; vorOrt?: boolean }
  | { type: "moveOffice"; level: number }
  | { type: "joinCorporate"; accept: boolean }
  | { type: "corporateResign"; startupId: string }
  | { type: "diligence"; startupId: string; picks?: string[]; restart?: boolean; vorOrt?: boolean }
  | { type: "takeover"; startupId: string; move: "offer" | "accept" | "leave"; price?: number; vendor?: number; earnout?: number; pledge?: boolean; warranty?: boolean }
  | { type: "foundFamilyOffice" }
  | { type: "hire"; role: TeamRole; profile?: string }
  | { type: "fire"; memberId: string }
  | { type: "assign"; memberId: string; startupId: string | null; from?: string }
  | { type: "stelle"; memberId: string; stelle: import("./team").Stelle | null }
  | { type: "holdco" }
  | {
      type: "holding";
      move: "found" | "assign" | "buyer" | "deposit" | "distribute" | "trade" | "family" | "attach" | "substance" | "transfer";
      holdingId?: string;
      /** Beim Überweisen: die Holding, die das Geld bekommt. */
      toId?: string;
      startupId?: string;
      amount?: number;
      assetId?: AssetId;
      /** Beim Gründen: als Familienholding oder mit Sitz in Luxemburg. */
      variant?: "family" | "lu";
    }
  | { type: "tax"; move: "file" | "fileAdvisor" | "pay" | "reduce" | "advisor" | "dismiss" | "moveCH" | "moveAE" }
  | { type: "buyout"; startupId: string; leverage: boolean; payer?: string }
  | { type: "raiseFund" }
  | { type: "fund"; move: FundMove; lpId?: string }
  | { type: "lpac"; voteId: string; choice: string }
  | {
      type: "ventureRound";
      startupId: string;
      move: VentureRoundMove;
      months?: number;
      ambition?: RoundAmbition;
      ipo?: boolean;
      investor?: number;
      lever?: "price" | "pref" | "seat";
    }
  | import("./notiert").NotiertMove
  | { type: "vorstand"; startupId: string; art: VorstandArt }
  | import("./vorstand-arbeit").VorstandZug
  | { type: "hype"; startupId: string; wahl: HypeWahl }
  | { type: "teilverkauf"; startupId: string; teil: number }
  | import("./standorte").StandortAction
  | import("./luxemburg").LuxAction
  | import("./runde").RundeAction
  | import("./assistenz").AssistenzAction
  | { type: "studio"; move: StudioMove; ideaId?: string; leute?: string[]; umfang?: number; keep?: number; zahlt?: string; startupId?: string; wahl?: string }
  | {
      type: "mandate";
      mandateId: string;
      move: MandateMove;
      multiple?: number;
      buyers?: BuyerFocus;
      process?: ProcessKind;
      dd?: import("./mna-config").DdModule[];
      /** Teaser of a large mandate: ids of the facts sent to buyers. */
      facts?: string[];
      /** Negotiation round of a large mandate: which bidder, which lever. */
      bidder?: string;
      lever?: MandateLever;
    }
  | { type: "duel"; targetId: string; move: "raise" | "concept" | "hold" | "leave"; size?: "small" | "big" }
  | { type: "search"; move: "start" | "stop"; candidate?: number }
  | { type: "examine"; targetId: string; modules: import("./mna-config").DdModule[]; payer?: string }
  | {
      type: "acquire";
      targetId: string;
      bid: "ask" | "low";
      bank: number;
      vendor: number;
      earnout: number;
      integration?: IntegrationKind;
      noFund?: boolean;
      /** The fund buys the majority itself. */
      fundLead?: boolean;
      /** What the fund puts in, in euros; at most what it may. */
      fundAmount?: number;
      cover?: import("./mna-config").CoverKind;
      payer?: string;
      /** Beim Notar nachgefragte Absätze (urkunde.ts); fehlt, wenn der Vertrag per Post kam. */
      gefragt?: import("./urkunde-regeln").KlauselId[];
    }
  | { type: "platform"; startupId: string; move: "sell" | "cure" | "stopSale"; process?: ProcessKind; buyers?: "strategic" | "financial" }
  | { type: "zielsuche"; startupId: string; art: AddonArt; groesse: AddonSize }
  | { type: "boersengang"; startupId: string; move: "start" | "wahl" | "stop" | "teil"; wahl?: string }
  | { type: "konzernhilfe"; startupId: string; art: HelpKind; von: string }
  | import("./scout").ScoutAction
  | import("./suchauftrag").SuchauftragAction
  | { type: "fondsregel"; familie: number; startup: number }
  | { type: "fusion"; startupId: string; mit: string; modus: FusionModus; leitung: FusionLeitung }
  | { type: "rivale"; startupId: string; rivalId: string; pay: RivalPay; payer?: string }
  | { type: "verkauf"; startupId: string; move: "start" | "stop"; process?: ProcessKind; buyers?: "strategic" | "financial" }
  | { type: "lever"; startupId: string; lever: LeverId }
  | { type: "growthLever"; startupId: string; lever: GrowthLeverId }
  | import("./wealth-types").WealthAction
  | import("./lifestyle").LifestyleAction
  | import("./privat").PrivatAction
  | import("./ruhm").RuhmAction
  | import("./route").RouteAction
  | import("./home-life").HomeAction
  | import("./nachtboerse").NachtAction
  | import("./ki").KiAction
  | import("./toern").ToernAction
  | import("./grossreise").GrossreiseAction
  | import("./szene").SzeneAction
  | import("./talente").TalentAction
  | import("./engpass").EngpassAction
  | import("./haeuser").HausAction
  | import("./indizes").IndexAction
  | import("./krise").KriseAction
  | import("./maulwurf").MaulwurfAction
  | import("./kunden").KundenAction
  | import("./gipfel").GipfelAction
  | import("./mond").MondAction
  | import("./bau").BauAction
  | import("./villa").VillaAction
  | import("./hotel").HotelAction
  | import("./hotel-gruppe").GruppeAction
  | import("./marke").MarkeAction
  | import("./fuhrpark").FuhrparkAction
  | import("./ehemalige").EhemaligAction
  | import("./pe").PeAction
  | import("./stakes").StakeAction
  | import("./depotbank").DepotAction
  | import("./uebernahme").GebotAction
  | import("./consortium").ConsortiumAction
  | import("./grauzone").GrayAction
  | import("./moments").MomentAction
  | import("./results").ResultsAction
  | import("./press").PressAction;

// ---------------------------------------------------------------------------
// M&A-Mandate, Nachfolge-Programm (Search Fund) und Buy-and-Build
// ---------------------------------------------------------------------------

export type FindingKind = "ebitda" | "changeOfControl" | "lawsuit" | "taxAudit" | "market" | "pension" | "fraud";

/** A problem hidden in a company; the matching due diligence module finds it. */
export interface Finding {
  kind: FindingKind;
  module: import("./mna-config").DdModule;
  title: string;
  text: string;
  /** Share of the price a buyer knocks off once it is known. */
  priceCut: number;
  /** Effects when it surfaces: more monthly costs, one-off cash, lost revenue, slower growth. */
  opex?: number;
  cash?: number;
  revenuePct?: number;
  growth?: number;
  /** Cash it costs when it surfaces after closing unprepared (negative); missing: `cash`. */
  surprise?: number;
  found?: boolean;
}

export type BuyerFocus = "strategic" | "financial" | "mixed";
export type ProcessKind = "exclusive" | "auction";
export type MandateMove = "accept" | "decline" | "comps" | "launch" | "accept_bid" | "final" | "negotiate" | "teaser" | "round";
/** Levers in the three negotiation rounds of a large mandate. */
export type MandateLever = "bnf" | "exclusive" | "earnout" | "batna";
export type MandateStatus = "offered" | "prep" | "marketing" | "bids" | "signing" | "closed" | "failed" | "declined" | "expired";

export interface MandateBid {
  buyer: string;
  kind: "strategic" | "financial";
  ev: number;
  /** Large mandates: earn-out on top of the cash price (headline = ev + earnout). */
  earnout?: number;
  /** Large mandates: 0..100, below 30 the bidder walks away. */
  mood?: number;
  out?: boolean;
  /** Hidden: the most this bidder pays in cash (large mandates). */
  max?: number;
}

/** One line of a teaser: what it does for interest, price, confidentiality and credibility. */
export interface TeaserFact {
  id: string;
  title: string;
  text: string;
  interest: number;
  price: number;
  conf: number;
  cred: number;
  /** A known problem: left out, the buyers find it later in their due diligence. */
  finding?: FindingKind;
}

/** A large mandate (carve-out from a group): teaser, auction, three negotiation rounds. */
export interface BigMandate {
  /** The division that is sold. */
  unit: string;
  facts: TeaserFact[];
  /** Ids of the facts in the teaser once it went out. */
  teaser?: string[];
  effect?: { interest: number; price: number; conf: number; cred: number };
  /** Known problems left out of the teaser. */
  concealed?: FindingKind[];
  rounds: number;
  exclusive?: string;
  log: string[];
}

/** Sell-side or buy-side advice for a family business: the investment banking part of the game. */
export interface Mandate {
  id: string;
  month: number;
  side: "sell" | "buy";
  client: string;
  company: string;
  sector: string;
  city: string;
  text: string;
  /** Annual EBITDA as the books show it. */
  ebitda: number;
  /** What the market would really pay, as a multiple of EBITDA (hidden). */
  fair: number;
  /** The client's expectation: enterprise value (sell side) or highest price (buy side). */
  wish: number;
  retainer: number;
  /** Month the client signed; the retainer is invoiced at its end. */
  accepted?: number;
  status: MandateStatus;
  expires: number;
  findings: Finding[];
  /** Specialists from the network working on the mandate (contact ids). */
  spec?: string[];
  /** Range of comparable deals once analysed. */
  comps?: [number, number];
  multiple?: number;
  buyers?: BuyerFocus;
  process?: ProcessKind;
  dd?: import("./mna-config").DdModule[];
  bids?: MandateBid[];
  /** Month the current step resolves (at month end). */
  due?: number;
  leak?: boolean;
  /** Price agreed at signing, before the buyer's own review. */
  signed?: MandateBid;
  outcome?: { ev: number; fee: number; reputation: number; mood: "happy" | "ok" | "unhappy" | "failed"; text: string };
  /** A large mandate with teaser and negotiation rounds (missing for the usual ones). */
  big?: BigMandate;
}

export interface Searcher {
  name: string;
  background: string;
  /** 0..100: how well they will run a company. */
  operator: number;
  /** 0..100: how many owners they reach. */
  network: number;
  /** Hidden: how long they keep going. */
  grit: number;
  /** Salary and travel per month. */
  cost: number;
}

export interface SearchFund {
  id: string;
  started: number;
  searcher: Searcher;
  status: "searching" | "acquired" | "failed" | "stopped";
  spent: number;
  targets: number;
  startupId?: string;
  ended?: number;
}

export type IntegrationKind = "fast" | "careful";

export interface Integration {
  name: string;
  start: number;
  due: number;
  kind: IntegrationKind;
  /** Annual EBITDA and monthly revenue of the add-on at closing. */
  ebitda: number;
  revenue: number;
  /** Integration cost per month, paid by the platform. */
  cost: number;
  /** From your own search: decides what the integration brings. */
  art?: AddonArt;
  /** Fit of the add-on with the platform (holdco.ts); missing = average. */
  fit?: "good" | "ok" | "bad";
}

/** A smaller company the platform could buy. */
export interface AddonTarget {
  id: string;
  platformId: string;
  month: number;
  expires: number;
  name: string;
  city: string;
  owner: string;
  text: string;
  revenue: number;
  grossMargin: number;
  opex: number;
  team: number;
  growth: number;
  topCustomer: number;
  /** Asked multiple of EBITDA. */
  multiple: number;
  art?: AddonArt;
  findings: Finding[];
  dd: import("./mna-config").DdModule[];
  status: "open" | "review" | "bought" | "blocked" | "expired" | "lost";
  /** A contact bids too (see network-life.ts). */
  rival?: Rival;
  /** Specialists from the network working on this add-on (contact ids). */
  spec?: string[];
  /** Competition authority: closing waits until this month. */
  reviewDue?: number;
  /** Signed terms while the authority reviews; the player's money sits in escrow. */
  pending?: {
    ev: number;
    bank: number;
    vendor: number;
    earnout: number;
    fromPlatform: number;
    fromPlayer: number;
    integration: IntegrationKind;
    /** The fund's part of the equity, held in escrow with the player's (missing = none). */
    fromFund?: number;
    fundId?: string;
  };
}

export interface LboState {
  acquired: number;
  entryEv: number;
  entryEbitda: number;
  /** All own money the player put in (equity, fees, cures). */
  equity: number;
  bank: number;
  rate: number;
  payment: number;
  vendors: { amount: number; due: number; label: string }[];
  earnouts: { amount: number; due: number; target: number; label: string }[];
  /** Quarters in a row above the covenant. */
  breach: number;
  status: "ok" | "watch" | "cure";
  /** "cash": the company ran out of cash (lifted when the cash is back), otherwise the covenant. */
  cure?: { amount: number; due: number; reason?: "cash" | "covenant" };
  /** The searcher who runs the company, if any. */
  searchId?: string;
  /** Handover risks already happened (once each). */
  handover: string[];
  /** Revenue the running costs were last matched to: costs follow revenue in part. */
  refRevenue?: number;
  /** EBITDA margin the business can sustain (at purchase, plus realised synergies). */
  margin?: number;
  /** Gross margin of the business at purchase: price wars and windfalls fade back towards it. */
  grossMargin?: number;
  /** A leveraged-finance contact negotiated more room: added to the covenant limit (net debt / EBITDA). */
  headroom?: number;
  /** An interim manager from the network steadies handover and integrations until this month. */
  interim?: number;
  /** Levers of the owner (family.ts): month each was last pulled, plus `wcUses`. */
  levers?: Record<string, number>;
  /** Valuation model of this company: 2 after the fix of the startup growth path (old games are corrected once). */
  model?: number;
  /** Protection bought at closing against what the review missed (mna-config COVER). */
  cover?: import("./mna-config").CoverKind;
}

export interface PlatformState {
  since: number;
  addons: { name: string; month: number; ev: number; ebitda: number; multiple: number }[];
  integrations: Integration[];
  sale?: { process: ProcessKind; buyers: "strategic" | "financial"; started: number; due: number };
  /** Your own search for targets: advisers deliver when it is due. */
  suche?: { art: AddonArt; groesse: AddonSize; due: number };
}

/** What kind of company you look for, and how large against the platform (platform.ts). */
export type AddonArt = "wettbewerber" | "lieferant" | "region";
export type AddonSize = "klein" | "mittel" | "gross";

export interface PlatformExitRecord {
  name: string;
  month: number;
  ev: number;
  ebitda: number;
  multiple: number;
  entryMultiple: number;
  /** Player's proceeds ÷ player's own money in. */
  moic: number;
  addons: number;
  /** The bank sold it (covenant): a failure. */
  forced?: boolean;
}

/** Counters for career steps and tombstones. */
export interface MnaRecord {
  mandatesDone: number;
  mandatesFailed: number;
  mandateFees: number;
  happyClients: number;
  searchesStarted: number;
  searchesFailed: number;
  acquisitions: number;
  /** Bought companies that came through the first year with their EBITDA intact. */
  successions: number;
  troubledHandovers: number;
  addons: number;
  synergies: number;
  integrationFailures: number;
  antitrustBlocks: number;
  covenantBreaches: number;
  forcedSales: number;
  platformExits: PlatformExitRecord[];
  /** Sell-side auctions closed at or above the family's wish (missing in older games). */
  auctionWins?: number;
  /** Covenant breaches that ended without a forced sale: back under the limit, or cured with fresh equity. */
  covenantRecovered?: number;
  /** Month in which a platform with two add-ons was first worth twice the equity put in (career step, missing in older games). */
  platformDoubled?: number;
}

export interface MnaState {
  mandates: Mandate[];
  searches: SearchFund[];
  addons: AddonTarget[];
  record: MnaRecord;
  /** Your advised volume (EV) and deals per calendar year, for the league table (missing in older games). */
  league?: { year: number; volume: number; count: number }[];
}
