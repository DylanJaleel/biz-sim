import { ortVon, wegKm } from "./orte";
import { monthlyCashFlow } from "./sim";
import type { Startup } from "./types";

// Länder, Wege, Budgets und die Rechnung hinter einem Standort. Ohne Spieltexte, damit der Browser mitrechnen kann.

const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
const roundTo = (v: number, step: number) => Math.round(v / step) * step;
export const klemm = (v: number, von: number, bis: number) => Math.min(bis, Math.max(von, v));

export type LandId = "at" | "ch" | "nl" | "fr" | "it" | "es" | "pl" | "cz" | "dk" | "gb";
export type StandortWeg = "aufbau" | "kauf" | "partner";
export type StandortLeitung = "intern" | "lokal";
export type StandortBudget = 0 | 1 | 2;
export type AnlassArt = "eroeffnung" | "krise" | "wechsel";

export interface LandDef {
  id: LandId;
  name: string;
  /** Mit Artikel, wo das Deutsche einen verlangt: „in der Schweiz“, „in die Schweiz“, „aus der Schweiz“. */
  artikel?: { in: string; nach: string; aus: string };
  /** Orte zur Wahl: Id aus CITIES (travel.ts), Name und wofür die Stadt steht. */
  staedte: { id: string; name: string; text: string; huerde: number; markt: number }[];
  /** Wie viel Umsatz dort zu holen ist, 1 = normal. */
  markt: number;
  /** Kosten gegenüber Deutschland. */
  kosten: number;
  /** 0 bis 1: Sprache, Recht, Gewohnheiten. */
  huerde: number;
  dafuer: string;
  dagegen: string;
}

export const LAENDER: LandDef[] = [
  { id: "at", name: "Österreich", markt: 0.8, kosten: 1, huerde: 0.1, dafuer: "Gleiche Sprache, ähnliches Recht, kurze Wege", dagegen: "Kleiner Markt, viele kennen sich und lassen Neue warten", staedte: [
    { id: "wien", name: "Wien", text: "Zentralen und Behörden, Tor nach Osteuropa", huerde: 0.03, markt: 0.05 },
    { id: "graz", name: "Graz", text: "Technische Universität, Autozulieferer, günstige Flächen", huerde: 0, markt: -0.05 },
  ] },
  { id: "ch", name: "Schweiz", artikel: { in: "in der Schweiz", nach: "in die Schweiz", aus: "aus der Schweiz" }, markt: 1.1, kosten: 1.55, huerde: 0.3, dafuer: "Hohe Preise, treue Kunden, starke Währung", dagegen: "Teuerste Löhne Europas, Zoll an der Grenze", staedte: [
    { id: "zuerich", name: "Zürich", text: "Banken, Versicherungen, die besten Leute", huerde: 0.05, markt: 0.1 },
    { id: "basel", name: "Basel", text: "Chemie und Pharma, Pendler aus drei Ländern", huerde: -0.05, markt: 0 },
  ] },
  { id: "nl", name: "Niederlande", artikel: { in: "in den Niederlanden", nach: "in die Niederlande", aus: "aus den Niederlanden" }, markt: 1, kosten: 1.12, huerde: 0.2, dafuer: "Alle sprechen Englisch, Verträge sind schnell unterschrieben", dagegen: "Kunden wechseln genauso schnell wieder", staedte: [
    { id: "amsterdam", name: "Amsterdam", text: "Junge Fachleute, internationale Zentralen", huerde: 0.03, markt: 0.06 },
    { id: "rotterdam", name: "Rotterdam", text: "Der größte Hafen Europas vor der Tür", huerde: 0, markt: 0.02 },
  ] },
  { id: "fr", name: "Frankreich", markt: 1.3, kosten: 1.1, huerde: 0.5, dafuer: "Großer Markt, wer drin ist, bleibt drin", dagegen: "Ohne Französisch und lokale Leitung geht nichts, Kündigungen sind teuer", staedte: [
    { id: "paris", name: "Paris", text: "Hier sitzen die Entscheider", huerde: 0.05, markt: 0.12 },
    { id: "lyon", name: "Lyon", text: "Industrie, halb so teuer wie Paris", huerde: -0.03, markt: -0.02 },
  ] },
  { id: "it", name: "Italien", markt: 1.05, kosten: 0.95, huerde: 0.42, dafuer: "Tausende Familienbetriebe, Geschäfte unter Leuten, die sich vertrauen", dagegen: "Rechnungen werden spät bezahlt, Genehmigungen dauern", staedte: [
    { id: "mailand", name: "Mailand", text: "Messen, Mode, Geld", huerde: 0.02, markt: 0.1 },
    { id: "bologna", name: "Bologna", text: "Verpackung und Maschinenbau auf engstem Raum", huerde: 0, markt: 0 },
  ] },
  { id: "es", name: "Spanien", markt: 1, kosten: 0.85, huerde: 0.35, dafuer: "Junge, gut ausgebildete Leute zu fairen Löhnen", dagegen: "Regionen mit eigenen Regeln, lange Zahlungsziele", staedte: [
    { id: "madrid", name: "Madrid", text: "Ministerien und Konzernzentralen", huerde: 0.02, markt: 0.05 },
    { id: "barcelona", name: "Barcelona", text: "Start-ups, Häfen, Fachkräfte aus aller Welt", huerde: 0, markt: 0.05 },
  ] },
  { id: "pl", name: "Polen", markt: 0.9, kosten: 0.65, huerde: 0.3, dafuer: "Wächst schneller als der Westen, Löhne bei zwei Dritteln", dagegen: "Gute Leute werden abgeworben, Preise sind niedrig", staedte: [
    { id: "warschau", name: "Warschau", text: "Hauptstadt, Banken, IT-Dienstleister", huerde: 0, markt: 0.1 },
    { id: "breslau", name: "Breslau", text: "Vier Stunden bis Berlin, viele sprechen Deutsch", huerde: -0.08, markt: -0.02 },
  ] },
  { id: "cz", name: "Tschechien", markt: 0.75, kosten: 0.72, huerde: 0.25, dafuer: "Lange Industrietradition, zwei Stunden bis Dresden", dagegen: "Kaum freie Fachkräfte, kleiner Heimatmarkt", staedte: [
    { id: "prag", name: "Prag", text: "Verwaltung und Vertrieb für ganz Mitteleuropa", huerde: 0, markt: 0.08 },
    { id: "bruenn", name: "Brünn", text: "Ingenieure und Software, niedrige Mieten", huerde: 0, markt: 0 },
  ] },
  { id: "dk", name: "Dänemark", markt: 0.85, kosten: 1.3, huerde: 0.2, dafuer: "Kunden zahlen für Qualität und pünktlich", dagegen: "Hohe Löhne, sehr kleiner Kreis von Einkäufern", staedte: [
    { id: "kopenhagen", name: "Kopenhagen", text: "Zentralen für ganz Skandinavien", huerde: 0.02, markt: 0.1 },
    { id: "aarhus", name: "Aarhus", text: "Windkraft, Lebensmittel, bodenständig", huerde: -0.02, markt: 0 },
  ] },
  { id: "gb", name: "Großbritannien", markt: 1.3, kosten: 1.2, huerde: 0.45, dafuer: "Zweitgrößter Markt Europas, Verträge auf Englisch", dagegen: "Zoll, Visa und eigene Zulassungen seit dem Brexit", staedte: [
    { id: "london", name: "London", text: "Geld und Zentralen, dafür Mieten zum Weinen", huerde: 0.05, markt: 0.12 },
    { id: "manchester", name: "Manchester", text: "Industrie im Umbruch, Unis, faire Kosten", huerde: -0.02, markt: 0 },
  ] },
];

export const WEGE: Record<StandortWeg, { name: string; text: string; monate: number; preis: number; ziel: number; guete: number }> = {
  aufbau: { name: "Selbst aufbauen", text: "Eigenes Büro, eigene Leute. Dauert am längsten, gehört dafür ganz euch.", monate: 11, preis: 1, ziel: 1, guete: 4 },
  kauf: { name: "Eine Firma kaufen", text: "Kunden und Team sind sofort da. Teuer, und zwei Kulturen müssen zusammenfinden.", monate: 6, preis: 1.9, ziel: 1.25, guete: -4 },
  partner: { name: "Mit einem Partner", text: "Ein Händler vor Ort verkauft für euch. Billig und schnell, aber er behält mehr als die Hälfte.", monate: 7, preis: 0.4, ziel: 0.45, guete: 6 },
};

export const BUDGETS = [
  { name: "Schlank", anteil: 0.04, ziel: 0.06, guete: -10, monate: 2 },
  { name: "Solide", anteil: 0.07, ziel: 0.11, guete: 0, monate: 0 },
  { name: "Groß", anteil: 0.11, ziel: 0.17, guete: 6, monate: -1 },
] as const;

export const STANDORT = {
  /** Monatsumsatz, ab dem eine Firma an ein anderes Land denken kann. */
  umsatz: 600_000,
  /** So viel musst du halten, damit man dich fragt. */
  anteil: 20,
  hoechstens: 3,
  chance: 0.12,
  pause: 10,
  gilt: 3,
  /** Sofort fällig, der Rest verteilt sich auf den Aufbau. */
  anzahlung: 0.4,
  /** So viele Monate dauert es bis zum vollen Umsatz. */
  anlauf: 8,
  /** Darunter trägt sich ein Standort nicht. */
  wackelt: 32,
} as const;

export const landOf = (id: LandId): LandDef => LAENDER.find((l) => l.id === id)!;
export const landWort = (id: LandId, wort: "in" | "nach" | "aus") => landOf(id).artikel?.[wort] ?? `${wort} ${landOf(id).name}`;
export const stadtOf = (land: LandId, id: string) => landOf(land).staedte.find((s) => s.id === id);

export interface Plan {
  land: LandId;
  stadt: string;
  weg: StandortWeg;
  budget: StandortBudget;
  leitung: StandortLeitung;
}

export interface Aussicht {
  kosten: number;
  sofort: number;
  rate: number;
  dauer: number;
  /** Mehr Umsatz im Monat, wenn alles gut geht. */
  ziel: number;
  guete: number;
  /** Was die Güte hebt und drückt, in Punkten. */
  gruende: { text: string; punkte: number }[];
  blocker: string | null;
}

/** Die ganze Rechnung hinter der Entscheidung. Browser und Spiel zeigen und nutzen dieselben Zahlen. */
export function aussicht(s: Pick<Startup, "metrics" | "names">, p: Plan): Aussicht {
  const land = landOf(p.land);
  const stadt = stadtOf(p.land, p.stadt)!;
  const weg = WEGE[p.weg];
  const b = BUDGETS[p.budget];
  const m = s.metrics;
  const huerde = klemm(land.huerde + stadt.huerde, 0, 1);
  const kosten = roundTo(m.revenue * 12 * b.anteil * weg.preis * land.kosten, 10_000);
  const sofort = roundTo(kosten * STANDORT.anzahlung, 1_000);
  const dauer = Math.round(klemm(weg.monate + b.monate + huerde * 6, 5, 18));
  const nah = wegKm(ortVon(s.names.city), ortVon(stadt.name)) < 700;
  const gruende = [
    { text: `Führung der Firma (${Math.round(m.axes.management)} von 100)`, punkte: Math.round((m.axes.management - 50) / 3) },
    { text: `Stimmung im Team (${Math.round(m.morale)} von 100)`, punkte: Math.round((m.morale - 60) / 6) },
    { text: `Sprache, Recht und Gewohnheiten ${landWort(p.land, "in")}`, punkte: -Math.round(huerde * (p.weg === "partner" ? 14 : 28)) },
    { text: p.leitung === "lokal" ? "Leitung kommt von dort und kennt den Markt" : "Leitung kommt aus der Firma und kennt das Produkt", punkte: p.leitung === "lokal" ? Math.round(2 + huerde * 18) : Math.round(9 - huerde * 10) },
    { text: `Budget: ${b.name}`, punkte: b.guete },
    { text: weg.name, punkte: weg.guete },
    ...(nah ? [{ text: "Nah an der Zentrale, Hilfe ist am selben Tag da", punkte: 4 }] : []),
  ].filter((g) => g.punkte !== 0);
  const guete = klemm(50 + gruende.reduce((a, g) => a + g.punkte, 0), 5, 95);
  const flow = monthlyCashFlow(m);
  const rate = roundTo((kosten - sofort) / dauer, 500);
  const blocker =
    m.cash < sofort ? `Die Kasse der Firma reicht nicht für die Anzahlung (${eur(sofort)}).` : m.cash - sofort + Math.min(0, (flow - rate) * dauer) < 0 ? "Damit ginge der Firma mitten im Aufbau das Geld aus." : null;
  return { kosten, sofort, rate, dauer, ziel: roundTo(m.revenue * b.ziel * weg.ziel * (land.markt + stadt.markt), 1_000), guete, gruende, blocker };
}

/** Die Güte in Worten. */
export const gueteWort = (g: number) => (g >= 70 ? "läuft stark" : g >= 52 ? "läuft ordentlich" : g >= STANDORT.wackelt ? "kämpft" : "wackelt");
/** Die Aussicht in Worten, vor der Entscheidung. */
export const chanceWort = (g: number) => (g >= 66 ? "Gute Chancen" : g >= 50 ? "Machbar" : g >= 38 ? "Riskant" : "Sehr riskant");
