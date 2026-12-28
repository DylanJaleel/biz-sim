import { BOARD_FEES, DAY_RATE_BASE, DAY_RATE_PER_REPUTATION } from "./config";
import { valuation } from "./sim";
import { GIG_CITY } from "./travel";
import type { Gig, Metrics } from "./types";

// Bezahlte Arbeit neben dem Portfolio: Beratung, Vorträge, Interim-Rollen.
// Jeder Auftrag kostet Tage, die im Beirat fehlen.

interface GigDef {
  kind: string;
  client: string;
  title: string;
  text: string;
  days: number;
  /** Multiplier on the day rate. */
  rate: number;
  minReputation: number;
  /** First month it can appear; early months stay simple. */
  fromMonth: number;
  reputation?: number;
  contactId?: string;
  warmth?: number;
}

export const GIGS: GigDef[] = [
  {
    kind: "workshop",
    client: "Metallbau Kröger",
    title: "Strategie-Workshop",
    text: "Ein Tag mit der Geschäftsführung: Wohin soll der Betrieb in fünf Jahren?",
    days: 1,
    rate: 1,
    minReputation: 0,
    fromMonth: 1,
  },
  {
    kind: "pitch",
    client: "Gründerzentrum Nord",
    title: "Pitch-Training",
    text: "Zehn Gründerteams üben ihren Auftritt vor Investoren.",
    days: 1,
    rate: 0.8,
    minReputation: 0,
    fromMonth: 1,
  },
  {
    kind: "expert",
    client: "Expertennetzwerk Atlas",
    title: "Expertengespräche",
    text: "Investoren zahlen für eine Stunde deiner Einschätzung zu Startups, gesammelt an einem Tag.",
    days: 1,
    rate: 1.2,
    minReputation: 0,
    fromMonth: 1,
  },
  {
    kind: "mentor",
    client: "Accelerator Hafenstart",
    title: "Mentoring-Tage",
    text: "Zwei Tage mit jungen Teams. Wenig Geld, aber Sophie Brandt vom Angel-Netzwerk ist auch da.",
    days: 2,
    rate: 0.6,
    minReputation: 0,
    fromMonth: 2,
    contactId: "angels",
    warmth: 15,
  },
  {
    kind: "dd",
    client: "Family Office Thalberg",
    title: "Gutachten zur Due Diligence",
    text: "Ein Family Office will vor einem Einstieg eine zweite Meinung.",
    days: 3,
    rate: 1.2,
    minReputation: 0,
    fromMonth: 2,
  },
  {
    kind: "bank",
    client: "Stadtsparkasse",
    title: "Kreditgutachten",
    text: "Die Sparkasse bittet um eine Einschätzung zu einem Firmenkunden. Ralf Becker leitet das Projekt.",
    days: 2,
    rate: 1.1,
    minReputation: 20,
    fromMonth: 3,
    contactId: "bank",
    warmth: 15,
  },
  {
    kind: "lecture",
    client: "Hochschule Rhein",
    title: "Gastdozentur",
    text: "Zwei Vorlesungstage zu Startup-Finanzierung. Bringt Ansehen, kaum Geld.",
    days: 2,
    rate: 0.5,
    minReputation: 20,
    fromMonth: 3,
    reputation: 1,
  },
  {
    kind: "talk",
    client: "Mittelstandstag",
    title: "Vortrag auf der Bühne",
    text: "Dreißig Minuten über Beiratsarbeit vor fünfhundert Unternehmern.",
    days: 1,
    rate: 1.4,
    minReputation: 30,
    fromMonth: 4,
    reputation: 1,
  },
  {
    kind: "interim",
    client: "Feinguss Weber",
    title: "Interim-CFO",
    text: "Ein Familienbetrieb braucht für einen Monat jemanden, der die Finanzen sortiert.",
    days: 6,
    rate: 1.3,
    minReputation: 30,
    fromMonth: 4,
  },
  {
    kind: "turnaround",
    client: "Insolvenzverwalter Dr. Haas",
    title: "Sanierungsgutachten",
    text: "Lohnt sich die Rettung eines insolventen Zulieferers? Viel Arbeit, gut bezahlt.",
    days: 5,
    rate: 1.5,
    minReputation: 45,
    fromMonth: 6,
  },
  {
    kind: "corporate",
    client: "Brenner Konzern",
    title: "Innovationsprojekt im Konzern",
    text: "Der Konzern sucht Startups für die Zusammenarbeit. Stefan Krämer aus dem Einkauf sitzt mit am Tisch.",
    days: 4,
    rate: 1.6,
    minReputation: 55,
    fromMonth: 6,
    contactId: "einkauf",
    warmth: 15,
  },
  {
    kind: "board",
    client: "Familienunternehmen Lorenz",
    title: "Beirat auf Zeit",
    text: "Drei Sitzungstage in einem Familienunternehmen, das die Nachfolge regelt.",
    days: 3,
    rate: 1.4,
    minReputation: 40,
    fromMonth: 5,
    reputation: 1,
  },
  {
    kind: "podcast",
    client: "Podcast „Gründerzeit“",
    title: "Gast im Podcast",
    text: "Eine Stunde über deine besten und schlechtesten Entscheidungen. Kein Honorar der Rede wert, aber viele Zuhörer.",
    days: 1,
    rate: 0.3,
    minReputation: 25,
    fromMonth: 5,
    reputation: 1,
  },
  {
    kind: "esg",
    client: "Kunststoffwerk Brandt",
    title: "Nachhaltigkeitsbericht",
    text: "Ein Mittelständler muss erstmals über Umwelt und Soziales berichten und braucht Struktur.",
    days: 3,
    rate: 1.3,
    minReputation: 35,
    fromMonth: 8,
  },
  {
    kind: "mna",
    client: "Kanzlei Vogt & Partner",
    title: "Beratung bei einem Firmenverkauf",
    text: "Ein Familienunternehmer will verkaufen. Du bewertest die Firma und sitzt bei den Verhandlungen dabei.",
    days: 4,
    rate: 1.7,
    minReputation: 50,
    fromMonth: 10,
  },
  {
    kind: "keynote",
    client: "Wirtschaftsgipfel Süd",
    title: "Hauptrede",
    text: "Die große Bühne: zwanzig Minuten vor zweitausend Gästen und der Presse.",
    days: 1,
    rate: 2.2,
    minReputation: 65,
    fromMonth: 12,
    reputation: 1,
  },
];

/** Einladungen auf andere Kontinente: selten, gut bezahlt und gut für den Ruf. */
const FERN_GIGS: (Pick<GigDef, "kind" | "client" | "title" | "text" | "days" | "rate"> & { city: string })[] = [
  {
    kind: "dd",
    city: "newyork",
    client: "Hudson Pension Partners",
    title: "Zweitmeinung für einen Pensionsfonds",
    text: "Der Fonds will eine Milliarde in den deutschen Mittelstand stecken und vorher hören, was du davon hältst. Der Ausschuss tagt im 41. Stock.",
    days: 2,
    rate: 34,
  },
  {
    kind: "keynote",
    city: "dubai",
    client: "Gulf Investment Forum",
    title: "Eröffnungsrede am Golf",
    text: "Dreitausend Gäste, in der ersten Reihe die Staatsfonds. Zwanzig Minuten über Unternehmer, die ihre Firma nicht verkaufen wollen.",
    days: 1,
    rate: 58,
  },
  {
    kind: "board",
    city: "singapur",
    client: "Reederei Tan & Söhne",
    title: "Nachfolge in dritter Generation",
    text: "Vier Geschwister, eine Reederei, kein Testament. Die Familie will jemanden am Tisch, der in Asien niemandem etwas schuldet.",
    days: 2,
    rate: 38,
  },
  {
    kind: "talk",
    city: "tokio",
    client: "Wirtschaftsforum Marunouchi",
    title: "Vortrag vor den Handelshäusern",
    text: "Die großen Handelshäuser suchen Partner in Europa. Ein Vortrag, danach stehen alle mit Visitenkarten Schlange.",
    days: 1,
    rate: 50,
  },
];
export const FERN_RUF = 80;
export const FERN_MONAT = 24;
const FERN_CHANCE = 0.3;

/** Etwa alle drei Monate ruft jemand von einem anderen Kontinent an, sobald man dich dort kennt. */
export function drawFernGig(month: number, reputation: number, random: () => number, nextId: () => string, vermoegen = 0): Gig[] {
  if (month < FERN_MONAT || reputation < FERN_RUF || random() >= FERN_CHANCE) return [];
  const g = FERN_GIGS[Math.floor(random() * FERN_GIGS.length) % FERN_GIGS.length]!;
  const { rate, ...rest } = g;
  return [{ ...rest, id: nextId(), month, fee: Math.round((g.days * dayRate(reputation) * rate * Math.max(1, honorarStufe(vermoegen).faktor / 10) * (0.9 + random() * 0.25)) / 500) * 500, reputation: 2, status: "offered" }];
}

/** Wer viel besitzt, wird für wenige große Termine gerufen, nicht für Pitch-Trainings: höheres Honorar, weniger Anfragen, keine kleinen Formate. */
export const HONORAR = [
  { ab: 0, faktor: 1, hoechstens: 9, satz: 0 },
  { ab: 5_000_000, faktor: 3, hoechstens: 3, satz: 1.1 },
  { ab: 25_000_000, faktor: 10, hoechstens: 2, satz: 1.4 },
  { ab: 100_000_000, faktor: 20, hoechstens: 2, satz: 1.4 },
  { ab: 500_000_000, faktor: 35, hoechstens: 2, satz: 1.4 },
] as const;
export const honorarStufe = (vermoegen: number) => HONORAR.findLast((h) => vermoegen >= h.ab) ?? HONORAR[0];

export function dayRate(reputation: number): number {
  return Math.round((DAY_RATE_BASE + reputation * DAY_RATE_PER_REPUTATION) / 10) * 10;
}

/** This month's offers: two simple ones at the start, three later, drawn from what fits the reputation. */
export function drawGigs(month: number, reputation: number, random: () => number, nextId: () => string, extra = 0, zugang = reputation, vermoegen = 0): Gig[] {
  const stufe = honorarStufe(vermoegen);
  // Was angeboten wird, richtet sich nach dem erreichten Rang, was gezahlt wird nach dem Ruf von heute.
  const offen = GIGS.filter((g) => g.fromMonth <= month && g.minReputation <= zugang);
  const gross = offen.filter((g) => g.rate >= stufe.satz);
  const pool = gross.length > 0 ? gross : offen;
  // Early months stay simple; later the offers vary in number and size.
  const count = Math.min(stufe.hoechstens, (month <= 2 ? 2 : random() < 0.35 ? 3 : 2) + extra);
  const picked: GigDef[] = [];
  while (picked.length < count && picked.length < pool.length) {
    const g = pool[Math.floor(random() * pool.length) % pool.length]!;
    if (!picked.includes(g)) picked.push(g);
  }
  const rate = dayRate(reputation) * stufe.faktor;
  const schritt = stufe.faktor >= 10 ? 1_000 : 50;
  return picked.map((g) => ({
    id: nextId(),
    month,
    kind: g.kind,
    client: g.client,
    title: g.title,
    text: g.text,
    days: g.days,
    // Some months pay better than others.
    fee: Math.round((g.days * rate * g.rate * (0.9 + random() * 0.25)) / schritt) * schritt,
    reputation: g.reputation,
    contactId: g.contactId,
    warmth: g.warmth,
    status: "offered" as const,
    city: GIG_CITY[g.kind],
  }));
}

export function boardFee(m: Metrics): number {
  const value = valuation(m);
  return BOARD_FEES.find((t) => value <= t.upTo)!.fee;
}

export const GIG_KINDS = [...new Set(GIGS.map((g) => g.kind))];
export const FERN_STAEDTE = FERN_GIGS.map((g) => g.city);
/** Wer in welcher Stadt auf dich wartet, für die Weltkarte. */
export const fernGastgeber = (city: string) => FERN_GIGS.find((g) => g.city === city)?.client ?? "";
