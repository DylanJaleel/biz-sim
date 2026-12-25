// Zahlen für Fondsfamilie (Fonds II und III, LPAC), Venture Studio und den
// Wachstumspfad bis zum Unicorn. Nur Konstanten, damit Menü und Seiten sie
// ohne Spiellogik laden können.

// ---------------------------------------------------------------------------
// Fondsfamilie
// ---------------------------------------------------------------------------

/** The next fund can be raised once the newest fund has invested this share of its commitments. */
export const FUND_NEXT_INVESTED = 0.7;
/** Funds after Fund I: II and III. */
export const FUND_FAMILY_MAX = 5;
/** Investment period and term of a fund, in months. */
export const FUND_INVEST_MONTHS = 60;
export const FUND_TERM_MONTHS = 120;
export const FUND_EXTENSION_MONTHS = 12;
export const FUND_HURDLE = 0.08;
/**
 * Target size of the next fund: previous size × a factor between FUND_TARGET_FACTOR[0] and [1].
 * A fair track record (TVPI 1, no money back yet, 85 reputation) gives FUND_TARGET_BASE; results, cash back and reputation add to it.
 */
export const FUND_TARGET_FACTOR: [number, number] = [1.5, 3];
export const FUND_TARGET_BASE = 2;
/** Bounds of the target; with the hard cap Fund III can reach about 250 Mio. €. */
export const FUND_TARGET_LIMITS: Record<number, [number, number]> = { 2: [10_000_000, 50_000_000], 3: [25_000_000, 200_000_000], 4: [50_000_000, 600_000_000], 5: [100_000_000, 1_500_000_000] };
/** Takeovers: the investing fund takes up to this share of the equity, at the same price as the player. */
export const FUND_BUYOUT_SHARE = 0.5;
/** The player keeps at least this stake after the fund came in (the majority stays with you). */
export const FUND_BUYOUT_KEEP = 51;
/** The fund buys the company itself: up to this share of the equity, up to this part of the fund, and you put in at least the rest. */
export const FUND_LEAD_SHARE = 0.9;
export const FUND_LEAD_MAX_DEAL = 0.4;
/** Below this amount the fund does not bother. */
export const FUND_COINVEST_MIN = 50_000;
/** How many of its investments a fund keeps in its log for the investment committee view. */
export const FUND_LOG_MAX = 30;
/** First close from this share of the target; hard cap at this share. */
export const FUND_FIRST_CLOSE = 0.5;
export const FUND_HARD_CAP = 1.25;
export const ROADSHOW_MONTHS = 12;
export const ROADSHOW_DAYS = { launch: 2, pitch: 1, close: 1 } as const;
/** Auditor, custodian bank and reporting of Fund II and III: share of the commitments per year, paid from the fee. */
export const FUND_ADMIN_COST = 0.004;
export const CONCESSION_COST = { esg: 40_000, keyPerson: 9_000 } as const;
/** Fee cut granted to an investor who asks for it (2 % → 1,75 %). */
export const FEE_CUT = 0.0025;
/** Days of an LPAC meeting each quarter once investors hold seats. */
export const LPAC_SEAT_DAYS = 2;
export const LPAC_DAYS = 1;
export const LP_TRUST_START = 60;
/** Fund I may sell a stake to a later fund (conflict for the LPAC) once it is this old. */
export const CROSS_FUND_AGE = 72;
/** Secondary buyers pay this share of the value when a fund sells what is left. */
export const SECONDARY_SALE = { offered: 0.85, forced: 0.75 } as const;
export const FAIRNESS_OPINION_COST = 15_000;

export const CONCESSION_LABEL: Record<"esg" | "fee" | "lpacSeat" | "keyPerson", { title: string; text: string }> = {
  esg: { title: "ESG-Bericht", text: "Jährlicher Bericht zu Umwelt, Sozialem und Unternehmensführung: 40.000 € im Jahr." },
  fee: { title: "Niedrigere Gebühr", text: "Verwaltungsgebühr 1,75 % statt 2 % im Jahr, für alle Investoren." },
  lpacSeat: { title: "Sitz im LPAC", text: "Der Investorenbeirat tagt jedes Quartal: 2 Tage im Quartal." },
  keyPerson: { title: "Zweiter Partner", text: "Schlüsselpersonen-Klausel: Ohne Operating Partner im Team kostet ein zweiter Partner 9.000 € im Monat." },
};

// ---------------------------------------------------------------------------
// Venture Studio
// ---------------------------------------------------------------------------

export const STUDIO_REPUTATION = 75;
/** The early-stage programme (scout.ts) opens before the studio itself. */
export const SCOUT_REPUTATION = 45;
export const STUDIO_EXITS = 2;
/** Studio companies in the building phase at the same time. */
export const STUDIO_MAX = 3;
/** Working days per month each company in the building phase takes. */
export const STUDIO_DAYS = 1;
export const STUDIO_FOUND_DAYS = 2;
/** The idea pool is drawn anew every six months. */
export const STUDIO_POOL_MONTHS = 6;
/** After this many months the company stands on its own: no more studio days. */
export const STUDIO_BUILD_MONTHS = 24;
/** Founding capital, then tranches at milestones (shares of the planned capital). */
export const STUDIO_TRANCHES = [
  { label: "Gründung", share: 0.15 },
  { label: "Prototyp", share: 0.2 },
  { label: "Erste Kunden", share: 0.3 },
  { label: "Trägt sich im Markt", share: 0.35 },
] as const;
/** Milestones: monthly revenue (or product strength for the prototype). */
export const STUDIO_MILESTONE = { prototypeProduct: 62, prototypeRevenue: 6_000, customers: 15_000, arr: 83_400 } as const;
/** Player's starting share: the more they keep, the more they put in. */
export const STUDIO_KEEP = [60, 70, 80] as const;
export const STUDIO_ESOP = 10;
/** Below this share for the whole founding team it gets restless from the start. */
export const STUDIO_TEAM_MIN = 15;
/** Size of the start: how much money, and from which wealth on. */
export const STUDIO_UMFANG = [
  { mal: 1, label: "Klein anfangen", text: "Wenige Leute, wenig Risiko.", ab: 0 },
  { mal: 3, label: "Mit Rückenwind", text: "Dreimal so viel Geld, Leute und Ziele.", ab: 20_000_000 },
  { mal: 8, label: "Im großen Stil", text: "Achtmal so viel. Scheitert es, ist auch achtmal so viel weg.", ab: 80_000_000 },
] as const;
/** Every so many months the team puts a question to you. */
export const STUDIO_FRAGE_MONATE = 4;

// ---------------------------------------------------------------------------
// Wachstumspfad bis zum Unicorn
// ---------------------------------------------------------------------------

export interface VentureStage {
  label: string;
  /** Valuation after the money of this stage's round. */
  post: number;
  /** Share of the company the round's new investors take. */
  dilution: number;
  /** Monthly growth investors want to see before this round (big companies grow slower). */
  growth: number;
}

export const VENTURE_STAGES: VentureStage[] = [
  { label: "Seed", post: 3_000_000, dilution: 0.2, growth: 0.03 },
  { label: "Serie A", post: 22_000_000, dilution: 0.22, growth: 0.04 },
  { label: "Serie B", post: 70_000_000, dilution: 0.18, growth: 0.035 },
  { label: "Serie C", post: 210_000_000, dilution: 0.15, growth: 0.024 },
  { label: "Serie D", post: 520_000_000, dilution: 0.12, growth: 0.018 },
  { label: "Unicorn", post: 1_050_000_000, dilution: 0.08, growth: 0.014 },
];
/** Early rounds (before the path) are named after their size: from this valuation after the money it is a Seed, below a Pre-Seed. A Serie A exists only on the path. */
export const SEED_POST = 2_500_000;
/** No early investor takes more than this share: too much, and the founders stop caring. */
export const EARLY_DILUTION_MAX = 0.35;
/** Money of an early round goes to work: growth potential per month (scaled by its size), for so many months, and the spending behind it. Without a board decision in the last `guided` months only the share `unguided` works. */
export const EARLY_PUSH = { growth: 0.02, months: 12, full: 600_000, min: 0.5, opex: 60, hire: 250_000, guided: 6, unguided: 0.25 } as const;
export const UNICORN_STAGE = VENTURE_STAGES.length - 1;
/** A venture company enters the path (Seed level) at this valuation and growth. */
export const VENTURE_ENTRY = { value: 6_000_000, growth: 0.04 } as const;
/**
 * Rule of 40: growth per year plus EBITDA margin, in percent. From Serie B on,
 * and for companies with at least minRevenue a month, it stands in for the
 * monthly growth target: a big, profitable company need not grow like a seed.
 */
export const RULE_OF_40 = { target: 40, minRevenue: 200_000, fromStage: 2 } as const;
/** Die Stufe folgt auch der Größe: Wer nach Zahlen so viel wert ist wie nach einer Serie B, steht dort, auch ohne Runde. Höchstens Serie D, die Milliarde braucht einen Käufer. */
export const ENTRY_MAX_STAGE = 4;
/** Eine Runde trägt ihren Buchstaben nur ab diesem Anteil am üblichen Preis der Stufe. */
export const STUFE_AB = 0.45;
/** Bis zur Serie A zahlen Investoren auch für das Versprechen: höchstens so viel Mal den Wert nach Zahlen. */
export const FRUEH_MAL = 3;
/** Ohne vorherige Runde lohnt sich die Vorbereitung erst, wenn so viel der Ziele erfüllt ist. */
export const PREP_AB = 0.7;
/** Selbst angestoßen und alle Ziele erfüllt: Dann klappt es fast immer. */
export const BEREIT_CHANCE: Record<"boom" | "normal" | "weak" | "crash", number> = { boom: 0.95, normal: 0.92, weak: 0.85, crash: 0.65 };
/** Seed-Runde selbst anstoßen: So viel der Firma geht an die neuen Investoren. */
export const SEED_ANTEIL: [number, number] = [0.15, 0.25];
/** Months between two tries for the next round. */
export const VENTURE_GAP: [number, number] = [8, 13];
/** Chance of the next round: base + span × fulfilment (0..1), then times the market mood. */
export const VENTURE_CHANCE = { base: 0.1, span: 0.58, min: 0.05, max: 0.72 } as const;
/** The Pre-IPO round to the unicorn is the rarest: its chance counts only this much (the way there is the hard part: a market for 3.5 Mio. € a month has to be opened first). */
export const UNICORN_ROUND_FACTOR = 0.85;
export const VENTURE_MOOD: Record<"boom" | "normal" | "weak" | "crash", number> = { boom: 1.15, normal: 1, weak: 0.85, crash: 0.6 };
/** A failed try is a down round: the paper value falls by this share; most of them end the path. */
export const DOWN_ROUND_CUT = 0.35;
export const DOWN_ROUND_END = 0.75;
/** Trade buyers pay the numbers plus this share of the paper premium (a listing pays the full last round). */
export const SALE_PAPER_SHARE = 0.6;
/** Paper value of an ended path fades towards the fundamental value each month. */
export const PAPER_FADE = 0.97;
/** Until the exit this share of the paper gain counts towards net worth: the last round is a real price, but nobody buys the whole stake at once. */
export const PAPER_CREDIT = 0.8;
/** Outside a hype nobody pays more than this many times the yearly revenue, whatever the letter of the round. */
export const ROUND_MAL = 40;
/** After the billion the company goes on raising privately: price of the next round against the last, share for the new investors, and how much a year's revenue is worth at most. */
export const MEGA = { faktor: [1.3, 1.9] as [number, number], anteil: 0.05, mal: 30, wachstum: 0.012 };
/** Companies on the path list from Serie C on (or once the path is over). */
export const VENTURE_IPO_STAGE = 3;
export const GROWTH_INVESTORS = ["Atlas Growth", "Kranich Capital", "Elbtal Growth Partners", "Silberhorn Ventures", "Vierwald Capital", "Brückentor Partners"];

// ---------------------------------------------------------------------------
// Finanzierungsrunden vorbereiten und verhandeln (siehe rounds.ts)
// ---------------------------------------------------------------------------

/** From this reputation the player prepares Serie A and B and negotiates term sheets. */
export const ROUND_PREP_REPUTATION = 45;
/** Serie C, D and the Pre-IPO round: growth and crossover funds only talk to known names. */
export const LATE_ROUND_REPUTATION = 60;
/** Preparing the listing with the banks. */
export const IPO_PREP_REPUTATION = 72;
/** Up to this stage (Serie A) the player may lead a growth round; later the growth funds lead. */
export const VENTURE_LEAD_MAX_STAGE = 1;

export type GoalId = "revenue" | "value" | "growth" | "product" | "customers" | "margin" | "market" | "management" | "burn" | "finance" | "board";

export interface StageGoals {
  /** What investors of this round want to see, in two words. */
  theme: string;
  text: string;
  /** Targets: revenue per month and value in €, growth and margins as shares, axes 0..100, burn as cash flow ÷ revenue, customers as largest share. */
  goals: [GoalId, number][];
}

/**
 * Milestones per round (index = stage the round leads to, 0 is the Seed;
 * the last entry is the listing). The later rounds ask for
 * revenue no home market carries alone: the company has to open new markets first (markt.ts).
 */
export const STAGE_GOALS: StageGoals[] = [
  {
    theme: "Erste Zugkraft",
    text: "Bewertung und Wachstum zeigen, dass Kunden das Produkt wollen. Große Firmen dürfen langsamer wachsen, wenn die Marge stimmt (Rule of 40).",
    goals: [
      ["value", 1_500_000],
      ["growth", 0.03],
    ],
  },
  {
    theme: "Product-Market-Fit",
    text: "Kunden bleiben und empfehlen weiter, der Umsatz hängt nicht an einem Großkunden.",
    goals: [
      ["revenue", 100_000],
      ["growth", 0.04],
      ["product", 65],
      ["customers", 0.3],
      ["board", 0.7],
    ],
  },
  {
    theme: "Wiederholbarer Vertrieb",
    text: "Neue Kunden kommen planbar, jeder Kunde verdient genug Rohertrag (Unit Economics).",
    goals: [
      ["revenue", 200_000],
      ["growth", 0.035],
      ["margin", 0.55],
      ["market", 65],
      ["board", 0.7],
    ],
  },
  {
    theme: "Skalierung",
    text: "Die Firma wächst über Länder und Produkte, die Marge hält, die Führung trägt die Größe.",
    goals: [
      ["revenue", 600_000],
      ["growth", 0.024],
      ["margin", 0.6],
      ["management", 65],
      ["board", 0.7],
    ],
  },
  {
    theme: "Weg zur Profitabilität",
    text: "Der Verlust schrumpft im Verhältnis zum Umsatz, die Zahlen sind prüfbar wie bei einer AG.",
    goals: [
      ["revenue", 1_500_000],
      ["growth", 0.018],
      ["burn", -0.2],
      ["finance", 65],
      ["board", 0.7],
    ],
  },
  {
    theme: "Größe und Gewinn",
    text: "Fast profitabel, groß genug für die Börse: Crossover-Fonds kaufen vor dem Börsengang.",
    goals: [
      ["revenue", 3_500_000],
      ["growth", 0.014],
      ["burn", -0.05],
      ["management", 70],
      ["board", 0.7],
    ],
  },
  {
    theme: "Börsenreife",
    text: "Prüfbare Zahlen, eine Geschichte für Fondsmanager und ein Gewinn in Sichtweite.",
    goals: [
      ["revenue", 1_200_000],
      ["growth", 0.012],
      ["burn", -0.1],
      ["finance", 70],
      ["board", 0.7],
    ],
  },
];
export const IPO_GOALS = STAGE_GOALS.length - 1;

/** Timetable choices in months; a round goes out at the earliest PREP_MIN_GAP months after the last one. */
export const PREP_MONTHS = [1, 2, 3, 6, 9] as const;
export const PREP_MIN_GAP = 6;
export const PREP_DAYS = 1;
export const PITCH_DAYS = 1;
export const NEGOTIATE_DAYS = 1;
export const PITCH_MAX = 3;
/** Chance bonus per pitched investor and for a warm introduction; warmth the introduction costs. */
export const PITCH_BONUS = 0.03;
export const INTRO_BONUS = 0.06;
export const INTRO_WARMTH = 15;
export const INTRO_WARMTH_MIN = 40;
/** With a prepared round the chance may climb this high. */
export const PREP_CHANCE_MAX = 0.85;

export const AMBITION: Record<"cautious" | "market" | "bold", { label: string; text: string; price: number; chance: number; pref: number }> = {
  cautious: { label: "Vorsichtig", text: "Etwas unter Markt: mehr Investoren sagen zu.", price: 0.9, chance: 0.08, pref: 1 },
  market: { label: "Marktpreis", text: "Was vergleichbare Firmen bekommen.", price: 1, chance: 0, pref: 1 },
  bold: { label: "Ambitioniert", text: "Hoher Preis: weniger Zusagen, der Lead verlangt meist 1,5× Präferenz.", price: 1.2, chance: -0.08, pref: 1.5 },
};

/** A round that misses but comes close: insiders bridge with this many months of burn, the next try follows soon. */
export const BRIDGE_FULFIL = 0.75;
export const BRIDGE_MONTHS = 6;

/** Negotiation of a term sheet: base chance per lever plus this much per competing term sheet. */
export const NEGOTIATE_CHANCE = { price: 0.3, pref: 0.4, seat: 0.35, rival: 0.2, max: 0.85 } as const;
export const NEGOTIATE_PRICE_STEP = 0.1;
/** Giving up the 1,5× preference costs a little price. */
export const PREF_TRADE = 0.05;
/** Without the lead's board seat the price falls a little. */
export const SEAT_TRADE = 0.03;

/** Who leads which round: venture funds early, growth funds in the middle, crossover funds before the listing. */
export const ROUND_INVESTORS: { kind: "vc" | "growth" | "crossover"; label: string; names: string[] }[] = [
  { kind: "vc", label: "Venture-Fonds", names: ["Isar Capital", "Hafenwerk Ventures", "Elbe Growth", "Westpark Partners"] },
  { kind: "growth", label: "Growth-Fonds", names: GROWTH_INVESTORS },
  {
    kind: "crossover",
    label: "Crossover-Investoren",
    names: ["Meridian Crossover", "Nordkap Public Equity", "Helvetia Global Growth", "Atlantik Asset Management", "Rheingold Tech Opportunities"],
  },
];
/** Index into ROUND_INVESTORS for the round that leads to a stage. */
export function investorGroup(stage: number | "ipo"): number {
  if (stage === "ipo" || stage >= 4) return 2;
  return stage >= 2 ? 1 : 0;
}
/** Board partners of the leads who take a seat. */
export const LEAD_PARTNERS = ["Dr. Carola Wendt", "Maximilian Sauer", "Ayşe Korkmaz", "Henrik Lund", "Sophie Albers", "Jakob Reiter"];

/** During a prepared round buyers hold back: exit offers for the company come this much less often. */
export const PREP_EXIT_FACTOR = 0.25;
/** A failed round ends the path only when fewer than this share of the goals were met; a company that earns money and met at least this share keeps its price. */
export const DOWN_ROUND_END_BELOW = 0.75;
/** An ended path opens again after this many months once the goals of the next round are met this well. */
export const PATH_REOPEN = { months: 12, fulfil: 0.9 } as const;

// ---------------------------------------------------------------------------
// Wachstumshebel für junge Firmen (siehe growth-levers.ts)
// ---------------------------------------------------------------------------

export interface GrowthLeverDef {
  title: string;
  text: string;
  /** Player days. */
  days: number;
  /** One-off cost from the company's cash: share of monthly revenue, at least min. */
  cost: { revenue: number; min: number };
  /** Extra costs per month while it works (share of monthly revenue); reversed at the end unless kept. */
  opex: number;
  /** Extra costs stay (a new hire is paid on). */
  keepOpex?: boolean;
  /** Months of extra growth potential and how much (per month). */
  months: number;
  growth: number;
  /** Base chance that it works; the axis adds (axis − 50) / 400. */
  chance: number;
  axis: "market" | "product" | "management" | "edge";
  /** What happens to the growth push when it goes wrong (share kept). */
  badShare: number;
  /** Months before the same lever can be pulled again. */
  cooldown: number;
  /** Revealed after GROWTH_LEVER_REVEAL months: text and change to the company. */
  good: { text: string; delta: import("./types").Delta };
  bad: { text: string; delta: import("./types").Delta };
}

/** At most this many growth levers work at the same time in one company. */
export const GROWTH_LEVER_MAX = 2;
/** The company must keep this many months of cash after paying (unless it earns money). */
export const GROWTH_LEVER_RUNWAY = 6;
/** Months until the outcome of a lever shows. */
export const GROWTH_LEVER_REVEAL = 2;

export const GROWTH_LEVERS: Record<import("./types").GrowthLeverId, GrowthLeverDef> = {
  sales: {
    title: "Vertriebsoffensive",
    text: "Mehr Vertriebler, Messen, bezahlte Kampagnen: neue Kunden kommen schneller.",
    days: 1,
    cost: { revenue: 0.6, min: 50_000 },
    opex: 0.08,
    months: 6,
    growth: 0.008,
    chance: 0.75,
    axis: "market",
    badShare: 0.4,
    cooldown: 12,
    good: { text: "Die Vertriebsoffensive zieht: Die Pipeline ist voll, der Markt kennt den Namen.", delta: { axes: { market: 6 }, topCustomer: -0.03 } },
    bad: { text: "Die Vertriebsoffensive verpufft zum Teil: teure Kampagnen, wenige Abschlüsse, das Team ist frustriert.", delta: { morale: -5 } },
  },
  international: {
    title: "Internationalisierung",
    text: "Ein zweites Land mit eigenem Team: großer neuer Markt, aber neue Sprache, Recht und Kunden.",
    days: 2,
    cost: { revenue: 1, min: 120_000 },
    opex: 0.1,
    months: 12,
    growth: 0.008,
    chance: 0.6,
    axis: "management",
    badShare: 0.3,
    cooldown: 24,
    good: { text: "Der Markteintritt gelingt: Erste große Kunden im neuen Land, die Kundschaft wird breiter.", delta: { axes: { market: 5, edge: 3 }, topCustomer: -0.05, raum: 2.4 } },
    bad: { text: "Der Markteintritt holpert: Das Team vor Ort findet kaum Kunden, die Zentrale ist abgelenkt.", delta: { axes: { management: -4 }, morale: -3, raum: 1.25 } },
  },
  launch: {
    title: "Produktlaunch",
    text: "Ein neues Modul oder eine neue Produktlinie für bestehende und neue Kunden.",
    days: 1,
    cost: { revenue: 0.6, min: 60_000 },
    opex: 0.04,
    months: 6,
    growth: 0.007,
    chance: 0.65,
    axis: "product",
    badShare: 0.3,
    cooldown: 12,
    good: { text: "Der Launch kommt an: Kunden kaufen das Neue dazu, das Produkt wird stärker.", delta: { axes: { product: 8 }, raum: 1.8 } },
    bad: { text: "Der Launch floppt halb: Fehler zum Start, Kunden warten ab, das Team muss nachbessern.", delta: { axes: { product: -2 }, morale: -4, raum: 1.15 } },
  },
  hire: {
    title: "Top-Hire (C-Level)",
    text: "Eine erfahrene Vertriebs- oder Technikchefin über einen Headhunter. Teuer, wirkt langsam, aber lange.",
    days: 1,
    cost: { revenue: 0.2, min: 60_000 },
    opex: 0.03,
    keepOpex: true,
    months: 12,
    growth: 0.004,
    chance: 0.7,
    axis: "management",
    badShare: 0,
    cooldown: 18,
    good: { text: "Die neue Führungskraft passt: Strukturen, Tempo und Stimmung werden besser.", delta: { axes: { management: 10 }, morale: 4 } },
    bad: { text: "Die neue Führungskraft passt nicht ins Team. Reibung in der Führung, ein paar gute Leute gehen.", delta: { axes: { management: -3 }, morale: -5 } },
  },
  acquihire: {
    title: "Kleiner Zukauf (Acqui-Hire)",
    text: "Ein kleines Team mit passendem Produkt übernehmen: Leute, Technik und ein paar Kunden auf einmal.",
    days: 2,
    cost: { revenue: 2, min: 300_000 },
    opex: 0.02,
    keepOpex: true,
    months: 9,
    growth: 0.007,
    chance: 0.6,
    axis: "edge",
    badShare: 0.3,
    cooldown: 24,
    good: { text: "Der Zukauf passt: Das neue Team liefert, Technik und Kunden ergänzen sich.", delta: { axes: { product: 5, edge: 5 }, raum: 1.6 } },
    bad: { text: "Der Zukauf knirscht: Zwei Kulturen, doppelte Systeme, die Hälfte des Teams geht wieder.", delta: { axes: { management: -3 }, morale: -6, raum: 1.1 } },
  },
};

/** Each closed growth round brings contacts and trust: the reachable market grows by this factor. */
export const ROUND_RAUM = 1.3;
