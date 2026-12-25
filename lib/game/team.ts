import { zahleLohn } from "./lohn";
import { mnaRandom } from "./lbo";
import { eur, type Ctx } from "./mna-core";
import { valuation } from "./sim";
import type { GameState, IncomeLines, OpMandate, Startup, TeamMember } from "./types";
import { rang } from "./ruf";

// Operating Partner: erfahrene Leute im Family Office, die Firmen für dich
// betreuen. Jede Person hat Stärken je Firmentyp, eine Kapazität und einen
// Vertrag aus Grundgehalt, einem kleinen laufenden Anteil am Wertzuwachs und
// Carry beim Verkauf. Bis drei Firmen je Person sind gesund, große zählen
// doppelt; darüber leidet die Arbeit. Wer lange dabei ist, wird besser, und wer
// dir nicht mehr traut, geht (siehe runde.ts). Sie ersetzen Associate und Partnerin älterer Spielstände.

export type OpType = "startup" | "mittelstand" | "plattform";
export type FitLevel = "good" | "mid" | "weak";

export const OP_TYPES: OpType[] = ["startup", "mittelstand", "plattform"];
export const OP_TYPE_LABEL: Record<OpType, string> = { startup: "Startups", mittelstand: "Mittelstand", plattform: "Plattform und Zukäufe" };
export const FIT_LABEL: Record<FitLevel, string> = { good: "passt gut", mid: "passt mittel", weak: "passt kaum" };

/** Führungsstellen: eine Leitung der Holding, darunter eine je Bereich. Jede gibt es genau einmal. */
export type Stelle = "holding" | OpType;
export const STELLEN: readonly Stelle[] = ["holding", "startup", "mittelstand", "plattform"];
export const STELLE_NAME: Record<Stelle, string> = { holding: "Leitung der Holding", startup: "Bereichsleitung Startups", mittelstand: "Bereichsleitung Mittelstand", plattform: "Bereichsleitung Plattformen" };
export const STELLE_WIRKT: Record<Stelle, string> = {
  holding: "Führt die Quartalsrunde, wenn du nicht kannst, und bringt dir einen Arbeitstag im Monat.",
  startup: "Alle, die Startups betreuen, arbeiten besser. Kleine Ausgaben dort entscheidet die Bereichsleitung selbst, du liest es in den Notizen der Runde.",
  mittelstand: "Alle, die Familienfirmen betreuen, arbeiten besser. Kleine Ausgaben dort entscheidet die Bereichsleitung selbst, du liest es in den Notizen der Runde.",
  plattform: "Alle, die Plattformen betreuen, arbeiten besser. Kleine Ausgaben dort entscheidet die Bereichsleitung selbst, du liest es in den Notizen der Runde.",
};

/** saniert spart hart, wachser gibt Geld für Tempo aus, zahlen ordnet, mensch hält die Leute zusammen. */
export type Stil = "sanierer" | "wachser" | "zahlen" | "mensch";

export interface OpProfile {
  id: string;
  name: string;
  age?: number;
  vita: string;
  style: string;
  strengths: Record<OpType, number>;
  salary: number;
  /** Share of the quarterly value gain (above the high-water mark) of the companies looked after. */
  running: number;
  /** Share of your gain at a sale of a company looked after (from the start of the mandate). */
  carry: number;
  /** Companies at the same time before the work suffers (big ones count double). */
  capacity: number;
  /** How this person works: colours the proposals in the Quartalsrunde. */
  stil: Stil;
  color: string;
  /** Works for this house in the ranking: has to be poached. */
  haus?: string;
  /** Reputation needed before the person listens to you. */
  ruf?: number;
  /** New on the market: the CV may promise more or less than the person delivers. */
  offen?: boolean;
  legacy?: boolean;
}

export const OP_PROFILES: OpProfile[] = [
  {
    id: "voss",
    name: "Marlene Voss",
    age: 47,
    vita: "Restrukturierungsberaterin, 14 Jahre Sanierung im Mittelstand.",
    style: "„Cash zuerst. Wer keinen Rückfluss zeigt, bekommt kein Budget.“",
    strengths: { startup: 35, mittelstand: 92, plattform: 70 },
    salary: 9_500,
    running: 0.01,
    carry: 0.06,
    capacity: 3,
    stil: "sanierer",
    color: "#7a5af8",
  },
  {
    id: "reiter",
    name: "Jonas Reiter",
    age: 38,
    vita: "Früher Vertriebsleiter eines IT-Mittelständlers, baute zwei Standorte auf.",
    style: "„Wer nicht wächst, wird gekauft.“",
    strengths: { startup: 88, mittelstand: 55, plattform: 62 },
    salary: 8_500,
    running: 0.01,
    carry: 0.05,
    capacity: 3,
    stil: "wachser",
    color: "#0a9bb5",
  },
  {
    id: "kaya",
    name: "Dr. Ines Kaya",
    age: 44,
    vita: "Ehemalige Finanzchefin eines Familienunternehmens, kennt Banken, Covenants und Zukäufe.",
    style: "„Zahlen, die eine Bank versteht, öffnen jede Tür.“",
    strengths: { startup: 50, mittelstand: 78, plattform: 88 },
    salary: 9_000,
    running: 0.0075,
    carry: 0.05,
    capacity: 3,
    stil: "zahlen",
    color: "#e0663a",
  },
  {
    id: "brandt",
    name: "Tim Brandt",
    age: 33,
    vita: "Key-Account-Manager, Quereinsteiger aus dem Startup-Vertrieb.",
    style: "„Ich will Verantwortung. Sonst bin ich in einem Jahr weg.“",
    strengths: { startup: 76, mittelstand: 48, plattform: 40 },
    salary: 6_500,
    running: 0.005,
    carry: 0.03,
    capacity: 3,
    stil: "wachser",
    color: "#1c9a5a",
  },
  {
    id: "dreyer",
    name: "Heiko Dreyer",
    age: 58,
    vita: "Interim-Manager mit 30 Jahren Erfahrung in Übergaben und Integrationen.",
    style: "„Ich brauche keine Beteiligung. Ich brauche klare Ziele.“",
    strengths: { startup: 30, mittelstand: 84, plattform: 80 },
    salary: 12_000,
    running: 0,
    carry: 0,
    capacity: 3,
    stil: "mensch",
    color: "#6b7180",
  },
  {
    id: "albrecht",
    name: "Sina Albrecht",
    age: 41,
    vita: "Werksleiterin, führte 300 Leute im Dreischichtbetrieb.",
    style: "„Wer die Leute nicht grüßt, erfährt nichts.“",
    strengths: { startup: 28, mittelstand: 86, plattform: 58 },
    salary: 8_000,
    running: 0.0075,
    carry: 0.04,
    capacity: 3,
    stil: "mensch",
    color: "#b4552d",
    offen: true,
  },
  {
    id: "osei",
    name: "Daniel Osei",
    age: 36,
    vita: "Hat selbst gegründet und verkauft, kennt jede Runde von der anderen Seite.",
    style: "„Erst der Kunde, dann die Folie.“",
    strengths: { startup: 90, mittelstand: 38, plattform: 52 },
    salary: 9_000,
    running: 0.01,
    carry: 0.06,
    capacity: 3,
    stil: "wachser",
    color: "#2f6fde",
    offen: true,
  },
  {
    id: "lorenz",
    name: "Petra Lorenz",
    age: 52,
    vita: "Einkaufschefin bei einem Autozulieferer, verhandelt seit 25 Jahren.",
    style: "„Der erste Preis ist nie der Preis.“",
    strengths: { startup: 25, mittelstand: 80, plattform: 84 },
    salary: 9_500,
    running: 0.0075,
    carry: 0.045,
    capacity: 3,
    stil: "sanierer",
    color: "#8a5a9e",
    offen: true,
  },
  {
    id: "haddad",
    name: "Leyla Haddad",
    age: 45,
    vita: "Brachte zwei Softwarefirmen ins Ausland, spricht fünf Sprachen.",
    style: "„Ein Markt ist erst offen, wenn jemand bezahlt.“",
    strengths: { startup: 82, mittelstand: 60, plattform: 66 },
    salary: 10_500,
    running: 0.01,
    carry: 0.05,
    capacity: 3,
    stil: "wachser",
    color: "#c2497a",
    offen: true,
  },
  {
    id: "seidel",
    name: "Bernd Seidel",
    age: 61,
    vita: "War Vorstand einer Sparkasse und kennt jeden zweiten Betrieb der Region.",
    style: "„Vertrauen steht in keiner Bilanz, aber jede Bilanz braucht es.“",
    strengths: { startup: 30, mittelstand: 76, plattform: 62 },
    salary: 7_500,
    running: 0.005,
    carry: 0.03,
    capacity: 3,
    stil: "zahlen",
    color: "#5d6b3a",
    offen: true,
  },
  {
    id: "nowak",
    name: "Karolina Nowak",
    age: 39,
    vita: "Beraterin für Familienbetriebe und Startups, kann beides ein bisschen.",
    style: "„Zeig mir die Kasse und dann die Kantine.“",
    strengths: { startup: 70, mittelstand: 70, plattform: 70 },
    salary: 9_800,
    running: 0.0075,
    carry: 0.045,
    capacity: 3,
    stil: "mensch",
    color: "#2b8a8a",
    offen: true,
  },
  {
    id: "thies",
    name: "Malte Thies",
    age: 34,
    vita: "Hat bei einem Finanzinvestor 19 Zukäufe eingegliedert.",
    style: "„Tag eins wird vorher geübt.“",
    strengths: { startup: 48, mittelstand: 66, plattform: 78 },
    salary: 7_200,
    running: 0.0075,
    carry: 0.04,
    capacity: 3,
    stil: "zahlen",
    color: "#94702a",
    offen: true,
  },
  {
    id: "wirth",
    name: "Felix Wirth",
    age: 31,
    vita: "Jüngster im Feld, bisher Referent einer Geschäftsführung.",
    style: "„Gebt mir die schwierigste. Ich habe Zeit.“",
    strengths: { startup: 62, mittelstand: 56, plattform: 48 },
    salary: 4_800,
    running: 0.005,
    carry: 0.02,
    capacity: 3,
    stil: "wachser",
    color: "#4d7fb8",
    offen: true,
  },
  {
    id: "thal",
    name: "Constanze von Thal",
    age: 49,
    vita: "Die Nummer zwei bei Rheinhold Kapital, hat neun Gruppen aufgebaut.",
    style: "„Kleine Schritte sind auch nur Verspätung.“",
    strengths: { startup: 60, mittelstand: 95, plattform: 96 },
    salary: 19_500,
    running: 0.0125,
    carry: 0.07,
    capacity: 3,
    stil: "zahlen",
    color: "#3a2f6b",
    offen: true,
    haus: "Rheinhold Kapital",
    ruf: 60,
  },
  {
    id: "zellweger",
    name: "Urs Zellweger",
    age: 54,
    vita: "Leitet das Mittelstandsteam von Alpen M&A in Zürich.",
    style: "„Ich rede mit dem Inhaber. Danach mit den Zahlen.“",
    strengths: { startup: 55, mittelstand: 90, plattform: 92 },
    salary: 18_000,
    running: 0.01,
    carry: 0.065,
    capacity: 3,
    stil: "mensch",
    color: "#7d2f3f",
    offen: true,
    haus: "Alpen M&A",
    ruf: 55,
  },
  {
    id: "claasen",
    name: "Henning Claasen",
    age: 51,
    vita: "Saniert für Hanseatic Capital, was andere aufgegeben haben.",
    style: "„Ich komme, wenn es wehtut.“",
    strengths: { startup: 40, mittelstand: 93, plattform: 85 },
    salary: 15_500,
    running: 0.01,
    carry: 0.06,
    capacity: 3,
    stil: "sanierer",
    color: "#23495c",
    offen: true,
    haus: "Hanseatic Capital Advisors",
    ruf: 50,
  },
  {
    id: "lechner",
    name: "Viktoria Lechner",
    age: 43,
    vita: "Machte für Isartal aus drei Startups große Namen.",
    style: "„Wer den Markt fragt, ist zu spät.“",
    strengths: { startup: 94, mittelstand: 62, plattform: 78 },
    salary: 16_500,
    running: 0.0125,
    carry: 0.07,
    capacity: 3,
    stil: "wachser",
    color: "#d0702f",
    offen: true,
    haus: "Isartal Corporate Finance",
    ruf: 50,
  },
  {
    id: "aydin",
    name: "Samir Aydin",
    age: 37,
    vita: "Der Aufsteiger bei Mainfeld, von allen Seiten umworben.",
    style: "„Ich gehe dahin, wo ich entscheiden darf.“",
    strengths: { startup: 90, mittelstand: 58, plattform: 80 },
    salary: 14_000,
    running: 0.01,
    carry: 0.06,
    capacity: 3,
    stil: "wachser",
    color: "#1f7a55",
    offen: true,
    haus: "Mainfeld & Co.",
    ruf: 45,
  },
];

/** Team members of older games keep name and salary; their old contract has no share in the gains. */
const LEGACY: Record<"associate" | "partner", OpProfile> = {
  associate: {
    id: "associate",
    name: "",
    vita: "Kam als Associate ins Family Office. Alter Vertrag: festes Gehalt, keine Beteiligung.",
    style: "„Ich kenne die Beiratsvorlagen auswendig.“",
    strengths: { startup: 70, mittelstand: 58, plattform: 45 },
    salary: 5_000,
    running: 0,
    carry: 0,
    capacity: 3,
    stil: "zahlen",
    color: "#0e9f8e",
    legacy: true,
  },
  partner: {
    id: "partner",
    name: "",
    vita: "Kam als Partnerin ins Family Office. Alter Vertrag: festes Gehalt, keine Beteiligung.",
    style: "„Deals entstehen beim zweiten Kaffee.“",
    strengths: { startup: 60, mittelstand: 72, plattform: 78 },
    salary: 9_000,
    running: 0,
    carry: 0,
    capacity: 3,
    stil: "mensch",
    color: "#7b4dff",
    legacy: true,
  },
};

export const OP = {
  /** Recruiter fee: share of a year's salary; twice that to poach someone from a house in the ranking. */
  recruiter: 0.25,
  poach: 0.5,
  /** This many people from the open market apply at the same time. */
  market: 5,
  /** Monthly revenue from which a company counts double. */
  big: 2_500_000,
  /** Points of strength lost when someone looks after too much: a little over, far over. */
  strain: [12, 25],
  /** Points gained per month with a mandate of that kind, and the most there is to gain. */
  learn: 0.4,
  learnMax: 18,
  /** Months until you know how good a new person really is. */
  known: 6,
  trustStart: 55,
  /** Below this the person leaves after a Quartalsrunde. */
  trustLeave: 25,
  hireDays: 2,
  /** Working days a mandate saves you per month, by fit; the team saves at most daysMax, two more people one day more, up to daysTop. */
  days: { good: 1.5, mid: 1, weak: 0.5 },
  daysMax: 4,
  daysTop: 7,
  /** How often the partner finds the best option in a board item you leave to them. */
  skill: { good: 0.85, mid: 0.7, weak: 0.5 },
  /** Handover risks of a bought company are multiplied by this. */
  handover: { good: 0.6, mid: 0.8, weak: 1 },
  /** Integrations of a platform: more synergies, fewer customers lost. */
  synergy: { good: 0.1, mid: 0.05, weak: 0 },
  churn: { good: -0.1, mid: -0.05, weak: 0 },
  /** Preparing add-ons: more candidates per month. */
  addonChance: { good: 0.15, mid: 0.1, weak: 0.05 },
  /** Leading positions: months with you and trust they take, companies an area needs, what the area gains in strength, how much more its lead can carry. */
  stelle: { monate: 12, vertrauen: 60, team: 3, firmen: 2, staerke: 6, traegt: 2, gehalt: { holding: 1.3, bereich: 1.15 }, gewinn: 8, verlust: -12, entzug: -15 },
  /** A mandate ended after this many months keeps its carry claim. */
  vestMonths: 6,
} as const;

export function profileOf(m: TeamMember): OpProfile {
  const own = OP_PROFILES.find((p) => p.id === m.profile);
  if (own) return own;
  return LEGACY[m.profile === "partner" || m.role === "partner" ? "partner" : "associate"];
}

const FRAUEN = new Set(["voss", "kaya", "albrecht", "lorenz", "haddad", "nowak", "thal", "lechner", "associate", "partner"]);
export const istFrau = (p: Pick<OpProfile, "id">) => FRAUEN.has(p.id);

export function opTypeOf(s: Startup): OpType {
  if (s.platform) return "plattform";
  // A Konzern seat needs what a Mittelstand mandate needs: governance, numbers, people.
  if (s.corporate) return "mittelstand";
  return s.metrics.valuedOn === "ebitda" ? "mittelstand" : "startup";
}

export function fitLevel(strength: number): FitLevel {
  return strength >= 75 ? "good" : strength >= 55 ? "mid" : "weak";
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** What the person can really do: CV, what is behind it, and what they learned with you. */
export function strengthOf(m: TeamMember, t: OpType): number {
  return clamp(Math.round(profileOf(m).strengths[t] + (m.talent ?? 0) + (m.xp?.[t] ?? 0)), 5, 99);
}

export function fitOf(m: TeamMember, s: Startup): FitLevel {
  return fitLevel(strengthOf(m, opTypeOf(s)));
}

export const trustOf = (m: TeamMember) => m.trust ?? OP.trustStart;
export const isBig = (s: Startup) => !s.corporate && s.metrics.revenue >= OP.big;

/** How much someone looks after: big companies count double. */
export function loadOf(state: Pick<GameState, "startups">, m: TeamMember): number {
  return currentMandates(m).reduce((sum, x) => {
    const s = state.startups.find((c) => c.id === x.id && c.status === "active");
    return sum + (s ? (isBig(s) ? 2 : 1) : 0);
  }, 0);
}

export const capacityOf = (m: TeamMember): number => profileOf(m).capacity + (m.bereich ? OP.stelle.traegt : 0);

export const stelleVon = (m: TeamMember): Stelle | null => (m.chair ? "holding" : (m.bereich ?? null));
export const inStelle = (team: TeamMember[] | undefined, stelle: Stelle): TeamMember | undefined => (team ?? []).find((m) => stelleVon(m) === stelle);
/** Wie jemand vorgestellt wird. */
export const rolleVon = (m: TeamMember): string => (m.chair ? "Leitet die Holding" : m.bereich ? `Leitet den Bereich ${OP_TYPE_LABEL[m.bereich]}` : "Operating Partner");

/** Points of strength lost through overload. */
export function strainOf(state: Pick<GameState, "startups">, m: TeamMember): number {
  const over = loadOf(state, m) - capacityOf(m);
  return over <= 0 ? 0 : over <= 2 ? OP.strain[0] : OP.strain[1];
}

/** The fit as it works today: with everything else this person looks after. */
export function fitNow(state: Pick<GameState, "startups"> & { team?: TeamMember[] }, m: TeamMember, s: Startup): FitLevel {
  const kopf = inStelle(state.team, opTypeOf(s));
  return fitLevel(strengthOf(m, opTypeOf(s)) - strainOf(state, m) + (kopf && kopf.id !== m.id ? OP.stelle.staerke : 0));
}

/** Running share and carry: the contract plus what was granted later. */
export function contractOf(m: TeamMember): { running: number; carry: number } {
  const p = profileOf(m);
  return { running: p.running + (m.extra?.running ?? 0), carry: p.carry + (m.extra?.carry ?? 0) };
}

export function initialsOf(name: string): string {
  return name
    .replace(/^Dr\. /, "")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
}

/** All mandates, also of older games (a single `mandate`). */
function allMandates(m: TeamMember): OpMandate[] {
  if (m.mandates) return m.mandates;
  return m.mandate ? [{ id: m.mandate, since: m.hired, base: 0, mark: 0 }] : [];
}

export function currentMandates(m: TeamMember): OpMandate[] {
  return allMandates(m).filter((x) => x.until === undefined);
}

/** The operating partner who looks after this company right now. */
export function leadOf(state: GameState, s: Startup | string): { member: TeamMember; fit: FitLevel } | undefined {
  const company = typeof s === "string" ? state.startups.find((x) => x.id === s) : s;
  if (!company || company.status !== "active") return undefined;
  const member = (state.team ?? []).find((m) => currentMandates(m).some((x) => x.id === company.id));
  return member ? { member, fit: fitNow(state, member, company) } : undefined;
}

/** Your stake's value minus everything you put in: the value created so far. */
function created(s: Startup): number {
  return (valuation(s.metrics) * s.stake) / 100 - (s.playerCost ?? 0);
}

// ---------------------------------------------------------------------------
// Wirkung
// ---------------------------------------------------------------------------

/** Extra working days per month: the team takes work off you. */
export function teamDays(state: GameState): number {
  let days = 0;
  for (const m of state.team ?? []) {
    for (const x of currentMandates(m)) {
      const s = state.startups.find((c) => c.id === x.id && c.status === "active");
      if (s) days += OP.days[fitNow(state, m, s)];
    }
  }
  // Die Leitung der Holding bringt ihren Tag immer, nicht erst wenn das Team am Limit ist.
  return Math.min(teamDaysMax(state), Math.floor(days) + (inStelle(state.team, "holding") ? 1 : 0));
}

/** A bigger team takes more off you, up to a point; someone who runs the holding for you adds a day. */
export function teamDaysMax(state: Pick<GameState, "team">): number {
  const team = state.team ?? [];
  return Math.min(OP.daysTop, OP.daysMax + Math.floor(Math.max(0, team.length - OP.daysMax) / 2) + (team.some((m) => m.chair) ? 1 : 0));
}

/** The partner who decides open board items of this company in your place, and how well. */
export function delegateFor(state: GameState, startupId: string): { member: TeamMember; skill: number } | undefined {
  const lead = leadOf(state, startupId);
  return lead ? { member: lead.member, skill: OP.skill[lead.fit] } : undefined;
}

/** Integrations a platform can run at once: you, the team, and a partner on site. */
export function integrationCapacity(state: GameState, s: Startup): number {
  const lead = leadOf(state, s);
  return 1 + ((state.team ?? []).length > 0 ? 1 : 0) + (lead && lead.fit !== "weak" ? 1 : 0);
}

/** A partner on the platform prepares add-ons: more candidates, a day saved, the fit checked beforehand. */
export function platformPrep(state: GameState, s: Startup): { chance: number; days: number; reveal: boolean; name?: string } {
  const lead = leadOf(state, s);
  if (!lead) return { chance: 0, days: 0, reveal: false };
  return { chance: OP.addonChance[lead.fit], days: lead.fit === "weak" ? 0 : 1, reveal: lead.fit !== "weak", name: lead.member.name };
}

/** Handover risks of a bought company: a partner on site makes them rarer. */
export function handoverFactor(state: GameState, s: Startup): number {
  const lead = leadOf(state, s);
  return lead ? OP.handover[lead.fit] : 1;
}

export function integrationBonus(state: GameState, s: Startup): { synergy: number; churn: number } {
  const lead = leadOf(state, s);
  return lead ? { synergy: OP.synergy[lead.fit], churn: OP.churn[lead.fit] } : { synergy: 0, churn: 0 };
}

/** An operating partner takes a due diligence off you (one per partner and month): the team's time instead of your days. */
export function teamReviewer(state: GameState): TeamMember | undefined {
  const team = state.team ?? [];
  const used = state.teamDd?.month === state.month ? state.teamDd.used : 0;
  return used < team.length ? team[used] : undefined;
}

export function takeTeamReview(state: GameState): void {
  const used = state.teamDd?.month === state.month ? state.teamDd.used : 0;
  state.teamDd = { month: state.month, used: used + 1 };
}

/** The team's network brings one more deal a month. */
export function teamDealFlow(state: GameState): number {
  return (state.team ?? []).length > 0 ? 1 : 0;
}

/** What a mandate does, in short sentences for the pages. */
export function effectsOf(state: GameState, m: TeamMember, s: Startup): string[] {
  const fit = fitNow(state, m, s);
  const out = [`spart ${OP.days[fit].toLocaleString("de-DE")} Tage im Monat`, `entscheidet Vorlagen zu ${Math.round(OP.skill[fit] * 100)} % richtig`];
  if (s.lbo && OP.handover[fit] < 1) out.push(`Übergaberisiko −${Math.round((1 - OP.handover[fit]) * 100)} %`);
  if (s.corporate) out.push("sitzt für dich im Aufsichtsrat, die Vergütung teilt ihr euch zur Hälfte");
  if (s.platform) {
    out.push(`+${Math.round(OP.addonChance[fit] * 100)} % Chance auf Zukaufkandidaten`);
    if (fit !== "weak") out.push("prüft die Passung vorab, Zukauf einen Tag schneller, eine Integration mehr");
    if (OP.synergy[fit] > 0) out.push(`Synergie-Chance +${Math.round(OP.synergy[fit] * 100)} Punkte`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Einstellen, zuweisen, entlassen
// ---------------------------------------------------------------------------

export function hireFee(p: OpProfile): number {
  return Math.round((p.salary * 12 * (p.haus ? OP.poach : OP.recruiter)) / 500) * 500;
}

export function hireBlocker(state: GameState, profileId: string): string | null {
  if (state.familyOffice === undefined) return "Ein Team stellst du im Family Office ein.";
  const p = OP_PROFILES.find((x) => x.id === profileId);
  if (!p) return "Diese Person gibt es nicht.";
  if (state.team.some((m) => m.profile === p.id)) return `${p.name} arbeitet schon für dich.`;
  if (p.ruf && rang(state) < p.ruf) return `${p.name} hört dir erst ab Ruf ${p.ruf} zu.`;
  if (state.cash < hireFee(p)) return p.haus ? `Ablöse und Antrittsgeld kosten ${eur(hireFee(p))}.` : `Der Personalberater kostet ${eur(hireFee(p))}.`;
  return null;
}

export function hireOp(ctx: Ctx, profileId: string): void {
  const state = ctx.state;
  const why = hireBlocker(state, profileId);
  if (why) ctx.fail(why);
  const p = OP_PROFILES.find((x) => x.id === profileId)!;
  ctx.spend("hire", `Gespräche mit ${p.name}`, OP.hireDays);
  state.cash -= hireFee(p);
  // Behind a CV there can be more or less; stars of other houses are praised more often than they earn it.
  const r = mnaRandom(state, `talent|${p.id}`)();
  const talent = p.offen ? Math.round(p.haus ? r * 24 - 17 : r * 22 - 11) : 0;
  state.team.push({ id: ctx.id("t"), role: "operating", profile: p.id, name: p.name, salary: p.salary, hired: state.month, mandates: [], ...(talent ? { talent } : {}) });
  ctx.lesson("operating_partner");
  ctx.mail({
    kind: "system",
    from: p.name,
    subject: "Ich fange am Montag an",
    body: `Danke für das Vertrauen. Gib mir eine oder mehrere Firmen. Bis ${p.capacity} mache ich ordentlich, große zählen doppelt. Einmal im Quartal berichte ich dir in der Runde. Mein Vertrag: ${eur(p.salary)} Gehalt im Monat${p.running > 0 ? `, ${pct(p.running)} vom Wertzuwachs jedes Quartal und ${pct(p.carry)} Carry beim Verkauf` : ", keine Beteiligung"}.`,
  });
}

function pct(n: number): string {
  return `${(n * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 })} %`;
}

export function fireOp(ctx: Ctx, memberId: string): void {
  const state = ctx.state;
  if (!state.team.some((m) => m.id === memberId)) ctx.fail("Diese Person arbeitet nicht bei dir.");
  // Leaving before a sale: the carry claims lapse (bad leaver).
  state.team = state.team.filter((m) => m.id !== memberId);
}

/** Gives a company to a partner (taking it from whoever had it), or ends one mandate (`from`) or all (`null`). */
export function assignOp(ctx: Ctx, memberId: string, startupId: string | null, from?: string): void {
  const state = ctx.state;
  const member = state.team.find((m) => m.id === memberId);
  if (!member) ctx.fail("Diese Person arbeitet nicht bei dir.");
  normalize(state, member!);
  if (startupId === null) {
    for (const x of currentMandates(member!)) if (from === undefined || x.id === from) end(state, member!, x);
    return;
  }
  const s = state.startups.find((x) => x.id === startupId);
  if (!s || s.status !== "active") ctx.fail("Das ist keine aktive Beteiligung.");
  if (s!.corporate) ctx.lesson("aufsichtsrat");
  if (currentMandates(member!).some((x) => x.id === s!.id)) return;
  for (const other of state.team) {
    normalize(state, other);
    for (const x of currentMandates(other)) if (x.id === s!.id) end(state, other, x);
  }
  const v = created(s!);
  member!.mandates = [...(member!.mandates ?? []).filter((x) => x.id !== s!.id), { id: s!.id, since: state.month, base: v, mark: v }];
  ctx.lesson("operating_partner");
}

/** Warum jemand diese Stelle nicht bekommen kann. */
export function stelleSperre(state: GameState, m: TeamMember, stelle: Stelle): string | null {
  const vorname = m.name.replace(/^Dr\. /, "").split(" ")[0]!;
  if (stelleVon(m) === stelle) return `${vorname} hat diese Stelle schon.`;
  const rest = OP.stelle.monate - (state.month - m.hired);
  if (rest > 0) return `${vorname} ist erst seit Kurzem bei dir, frühestens in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}.`;
  if (trustOf(m) < OP.stelle.vertrauen) return `Dafür braucht ihr Vertrauen ${OP.stelle.vertrauen}, heute sind es ${Math.round(trustOf(m))}.`;
  if (stelle === "holding" && state.team.length < OP.stelle.team) return `Eine Leitung lohnt sich ab ${OP.stelle.team} Leuten im Team.`;
  if (stelle !== "holding" && state.startups.filter((s) => s.status === "active" && opTypeOf(s) === stelle).length < OP.stelle.firmen) return `Der Bereich braucht mindestens ${OP.stelle.firmen} Firmen.`;
  return null;
}

/** Was das Gehalt nach der Beförderung ist. */
export function stelleGehalt(m: TeamMember, stelle: Stelle): number {
  const faktor = stelle === "holding" ? OP.stelle.gehalt.holding / (m.bereich ? OP.stelle.gehalt.bereich : 1) : stelleVon(m) ? 1 : OP.stelle.gehalt.bereich;
  return Math.round((m.salary * faktor) / 100) * 100;
}

/** Besetzt eine Führungsstelle neu oder nimmt sie jemandem ab. Wer sie bisher hatte, nimmt es übel. */
export function besetze(ctx: Ctx, memberId: string, stelle: Stelle | null): void {
  const { state } = ctx;
  const m = state.team.find((x) => x.id === memberId) ?? ctx.fail("Diese Person arbeitet nicht bei dir.");
  const stimmt = (x: TeamMember, d: number) => (x.trust = Math.min(100, Math.max(0, trustOf(x) + d)));
  if (stelle === null) {
    if (!stelleVon(m)) return ctx.fail(`${m.name} hat keine Führungsstelle.`);
    delete m.chair;
    delete m.bereich;
    stimmt(m, OP.stelle.entzug);
    return;
  }
  const why = stelleSperre(state, m, stelle);
  if (why) return ctx.fail(why);
  const bisher = inStelle(state.team, stelle);
  if (bisher) {
    delete bisher.chair;
    delete bisher.bereich;
    stimmt(bisher, OP.stelle.verlust);
  }
  m.salary = stelleGehalt(m, stelle);
  delete m.chair;
  delete m.bereich;
  if (stelle === "holding") m.chair = true;
  else m.bereich = stelle;
  stimmt(m, OP.stelle.gewinn);
}

/** Frühere Stände ließen mehrere Leitungen zu: Eine bleibt, die anderen bekommen einen freien Bereich. */
export function eineLeitung(state: GameState): GameState {
  if ((state.team ?? []).filter((m) => m.chair).length < 2) return state;
  const team = state.team.map((m) => ({ ...m }));
  const [erste, ...rest] = team.filter((m) => m.chair).sort((a, b) => trustOf(b) - trustOf(a));
  for (const m of rest) {
    delete m.chair;
    const frei = OP_TYPES.filter((t) => !inStelle(team, t)).sort((a, b) => strengthOf(m, b) - strengthOf(m, a))[0];
    if (frei && erste) m.bereich = frei;
  }
  return { ...state, team };
}

function end(state: GameState, m: TeamMember, x: OpMandate): void {
  const vested = state.month - x.since >= OP.vestMonths && contractOf(m).carry > 0;
  m.mandates = (m.mandates ?? []).flatMap((y) => (y !== x ? [y] : vested ? [{ ...y, until: state.month }] : []));
}

/** Older members (associate, partner, single `mandate`) become operating partners. */
function normalize(state: GameState, m: TeamMember): void {
  if (m.role !== "operating") {
    m.profile = m.profile ?? m.role;
    m.role = "operating";
  }
  if (!m.mandates) {
    const s = m.mandate ? state.startups.find((x) => x.id === m.mandate && x.status === "active") : undefined;
    const v = s ? created(s) : 0;
    m.mandates = s ? [{ id: s.id, since: state.month, base: v, mark: v }] : [];
  }
  delete m.mandate;
}

/** Called when a game is loaded: maps associates and partners onto operating partners (no version bump). */
export function migrateTeam(state: GameState): GameState {
  if (!(state.team ?? []).some((m) => m.role !== "operating" || !m.mandates || m.mandate !== undefined)) return state;
  const next = { ...state, team: state.team.map((m) => ({ ...m })) };
  for (const m of next.team) normalize(next, m);
  return next;
}

// ---------------------------------------------------------------------------
// Vergütung: laufender Anteil je Quartal, Carry beim Verkauf
// ---------------------------------------------------------------------------

export function learn(m: TeamMember, t: OpType, points: number): void {
  m.xp = { ...m.xp, [t]: clamp(Math.round(((m.xp?.[t] ?? 0) + points) * 10) / 10, 0, OP.learnMax) };
}

/** Month end: mandates of companies that are gone drop out; each quarter the running share is paid. */
export function teamMonth(state: GameState, month: number, income: IncomeLines, notes: string[]): void {
  let paid = 0;
  const lines: string[] = [];
  for (const m of state.team) {
    normalize(state, m);
    const p = contractOf(m);
    m.mandates = (m.mandates ?? []).filter((x) => state.startups.some((s) => s.id === x.id && s.status === "active"));
    // Experience: a month with a company of that kind teaches something.
    for (const t of new Set(currentMandates(m).map((x) => opTypeOf(state.startups.find((s) => s.id === x.id)!)))) learn(m, t, OP.learn);
    if (month % 3 !== 0) continue;
    let mine = 0;
    for (const x of currentMandates(m)) {
      const s = state.startups.find((c) => c.id === x.id)!;
      const v = created(s);
      if (v > x.mark) {
        mine += p.running * (v - x.mark);
        x.mark = v;
      }
    }
    mine = Math.round(mine);
    if (mine <= 0) continue;
    m.paid = (m.paid ?? 0) + mine;
    paid += mine;
    lines.push(`${m.name} ${eur(mine)}`);
  }
  if (paid <= 0) return;
  const privat = zahleLohn(state, paid, notes);
  income.salaries = (income.salaries ?? 0) - privat;
  if (paid > privat) income.teamHolding = (income.teamHolding ?? 0) - (paid - privat);
  notes.push(`Erfolgsbeteiligung des Teams für das Quartal: ${lines.join(", ")} (laufender Anteil am Wertzuwachs deiner Firmen).`);
}

/** At a sale: the carry of every partner with a claim on this company, taken from your proceeds. `apply` false only computes it. */
export function teamCarry(state: GameState, s: Startup, proceeds: number, apply = true): { amount: number; lines: { name: string; amount: number }[] } {
  const lines: { name: string; amount: number }[] = [];
  for (const m of state.team ?? []) {
    if (apply) normalize(state, m);
    const claims = allMandates(m).filter((x) => x.id === s.id);
    if (claims.length === 0) continue;
    const p = contractOf(m);
    const gain = proceeds - (s.playerCost ?? 0) - Math.min(...claims.map((x) => x.base));
    const amount = Math.round(Math.max(0, gain) * p.carry);
    if (apply) {
      m.mandates = (m.mandates ?? []).filter((x) => x.id !== s.id);
      m.paid = (m.paid ?? 0) + amount;
    }
    if (amount > 0) lines.push({ name: m.name, amount });
  }
  return { amount: lines.reduce((sum, l) => sum + l.amount, 0), lines };
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface OpCard {
  id?: string;
  profileId: string;
  name: string;
  initials: string;
  female: boolean;
  color: string;
  age?: number;
  vita: string;
  style: string;
  strengths: { type: OpType; label: string; value: number; fit: FitLevel }[];
  top: OpType;
  salary: number;
  running: number;
  carry: number;
  capacity: number;
  /** What the person looks after now, big companies double. */
  load: number;
  strain: number;
  /** Trust in you, 0 to 100 (only for your team). */
  trust?: number;
  /** Runs the holding in your place. */
  chair?: boolean;
  rolle?: string;
  stelle?: Stelle | null;
  /** The strengths are still only what the CV says. */
  unproven: boolean;
  /** Points gained since the start, all kinds together. */
  learned: number;
  haus?: string;
  legacy: boolean;
  hired?: number;
  paid: number;
  fee: number;
  blocker: string | null;
  mandates: { id: string; name: string; type: OpType; fit: FitLevel; big: boolean; since: number; effects: string[]; created: number }[];
  /** Ended mandates with a vested carry claim. */
  claims: { id: string; name: string }[];
}

export interface TeamCompany {
  id: string;
  name: string;
  type: OpType;
  /** A Konzern seat (the partner sits on the supervisory board for you). */
  corporate?: boolean;
  lead?: string;
  /** Fit per partner id. */
  fit: Record<string, FitLevel>;
}

export interface StelleView {
  stelle: Stelle;
  name: string;
  wirkt: string;
  wer?: { id: string; name: string };
  leute: { id: string; name: string; gehalt: number; mehr: number; sperre: string | null }[];
}

export interface TeamView {
  stellen: StelleView[];
  founded: boolean;
  team: OpCard[];
  candidates: OpCard[];
  /** People at the houses of the ranking you could poach. */
  stars: OpCard[];
  companies: TeamCompany[];
  days: number;
  daysMax: number;
  cost: number;
  hireDays: number;
  recruiter: number;
  vestMonths: number;
  daysLeft?: number;
}

function card(state: GameState, p: OpProfile, m?: TeamMember): OpCard {
  const unproven = Boolean(p.offen) && (!m || state.month - m.hired < OP.known);
  const strengths = OP_TYPES.map((t) => {
    const value = m && !unproven ? strengthOf(m, t) : p.strengths[t];
    return { type: t, label: OP_TYPE_LABEL[t], value, fit: fitLevel(value) };
  });
  const contract = m ? contractOf(m) : p;
  const top = [...strengths].sort((a, b) => b.value - a.value)[0]!.type;
  const company = (id: string) => state.startups.find((s) => s.id === id);
  return {
    id: m?.id,
    profileId: p.id,
    name: m?.name ?? p.name,
    initials: initialsOf(m?.name ?? p.name),
    female: istFrau(p),
    color: p.color,
    age: p.age,
    vita: p.vita,
    style: p.style,
    strengths,
    top,
    salary: m?.salary ?? p.salary,
    running: contract.running,
    carry: contract.carry,
    capacity: m ? capacityOf(m) : p.capacity,
    load: m ? loadOf(state, m) : 0,
    strain: m ? strainOf(state, m) : 0,
    ...(m ? { trust: Math.round(trustOf(m)), chair: Boolean(m.chair), rolle: rolleVon(m), stelle: stelleVon(m) } : {}),
    unproven,
    learned: Math.round(OP_TYPES.reduce((sum, t) => sum + (m?.xp?.[t] ?? 0), 0)),
    haus: p.haus,
    legacy: Boolean(p.legacy),
    hired: m?.hired,
    paid: m?.paid ?? 0,
    fee: hireFee(p),
    blocker: m ? null : hireBlocker(state, p.id),
    mandates: m
      ? currentMandates(m).flatMap((x) => {
          const s = company(x.id);
          if (!s || s.status !== "active") return [];
          return [{ id: s.id, name: s.name, type: opTypeOf(s), fit: fitNow(state, m, s), big: isBig(s), since: x.since, effects: effectsOf(state, m, s), created: created(s) - x.base }];
        })
      : [],
    claims: m ? allMandates(m).flatMap((x) => (x.until !== undefined && company(x.id)?.status === "active" ? [{ id: x.id, name: company(x.id)!.name }] : [])) : [],
  };
}

export function teamView(state: GameState): TeamView {
  const team = state.team ?? [];
  const companies = state.startups
    .filter((s) => s.status === "active")
    .map((s) => ({
      id: s.id,
      name: s.name,
      type: opTypeOf(s),
      corporate: Boolean(s.corporate),
      lead: leadOf(state, s)?.member.name,
      fit: Object.fromEntries(team.map((m) => [m.id, fitOf(m, s)])),
    }));
  const stellen: StelleView[] = STELLEN.map((stelle) => {
    const wer = inStelle(team, stelle);
    return {
      stelle,
      name: STELLE_NAME[stelle],
      wirkt: STELLE_WIRKT[stelle],
      ...(wer ? { wer: { id: wer.id, name: wer.name } } : {}),
      leute: team.filter((m) => m !== wer).sort((a, b) => trustOf(b) - trustOf(a)).map((m) => ({ id: m.id, name: m.name, gehalt: stelleGehalt(m, stelle), mehr: stelleGehalt(m, stelle) - m.salary, sperre: stelleSperre(state, m, stelle) })),
    };
  });
  return {
    stellen,
    founded: state.familyOffice !== undefined,
    team: team.map((m) => card(state, profileOf(m), m)),
    candidates: OP_PROFILES.filter((p) => !p.haus && !team.some((m) => m.profile === p.id))
      .slice(0, OP.market)
      .map((p) => card(state, p)),
    stars: OP_PROFILES.filter((p) => p.haus && !team.some((m) => m.profile === p.id)).map((p) => card(state, p)),
    companies,
    days: teamDays(state),
    daysMax: teamDaysMax(state),
    cost: team.reduce((sum, m) => sum + m.salary, 0),
    hireDays: OP.hireDays,
    recruiter: OP.recruiter,
    vestMonths: OP.vestMonths,
  };
}
