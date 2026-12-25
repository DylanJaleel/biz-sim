import type { ModellId } from "./modell";

// Die großen Häuser: Wer in welcher Größe einsteigt, was er mitbringt und was er verlangt. Regeln: haeuser.ts.
// Die Häuser gibt es wirklich, die Personen sind erfunden.

export type HausArt = "vc" | "wachstum" | "bank" | "index" | "staat";

export interface HausDef {
  id: string;
  name: string;
  art: HausArt;
  ort: string;
  /** Kürzel für das Zeichen. */
  kurz: string;
  farbe: string;
  /** Ein Satz über die eigene Art. */
  stil: string;
  /** Wer im Beirat sitzt oder anruft. */
  person: string;
}

/** Investoren in Runden: von der ersten Idee bis kurz vor die Börse. */
export interface Investor extends HausDef {
  art: "vc" | "wachstum";
  /** Firmenwert vor der Runde, in dem das Haus sucht. */
  von: number;
  bis: number;
  /** Mindestens so schnell muss die Firma im Monat wachsen. */
  tempo: number;
  /** Mindestens so gut muss das Produkt sein. */
  produkt: number;
  /** Für diese Geschäfte reißen sie sich. */
  liebt: ModellId[];
  /** Preis gegenüber einem normalen Investor, und wie viel mehr Geld sie geben. */
  preis: number;
  geld: number;
  sitz: boolean;
  pref: number;
  bringt: string;
  verlangt: string;
  /** Nach einem Jahr: So schnell soll die Firma dann im Monat noch wachsen. */
  ziel: number;
}

export const INVESTOREN: Investor[] = [
  { id: "yc", name: "Y Combinator", art: "vc", ort: "San Francisco", kurz: "Y", farbe: "#d9480f", person: "Dana Whitlock", stil: "Nimmt Firmen, wenn sie noch fast nichts sind, und drillt sie drei Monate lang.", von: 300_000, bis: 9_000_000, tempo: 0.04, produkt: 40, liebt: ["ki", "abo", "finanz", "markt"], preis: 1, geld: 0.7, sitz: false, pref: 1, bringt: "Ein Netz aus Tausenden Gründern. Das Produkt wird in drei Monaten deutlich besser.", verlangt: "Kleiner Anteil, kein Sitz. Am Ende steht eine Vorstellung vor hundert Investoren.", ziel: 0.05 },
  { id: "accel", name: "Accel", art: "vc", ort: "London", kurz: "A", farbe: "#2b4bd1", person: "Tomasz Belka", stil: "Hilft europäischen Firmen, ihr zweites und drittes Land zu öffnen.", von: 6_000_000, bis: 160_000_000, tempo: 0.03, produkt: 52, liebt: ["abo", "markt", "marke"], preis: 1.05, geld: 1, sitz: true, pref: 1, bringt: "Leute in zehn Ländern. Der erreichbare Markt wächst sofort.", verlangt: "Ein Sitz im Beirat und ein Plan für das nächste Land.", ziel: 0.03 },
  { id: "a16z", name: "Andreessen Horowitz", art: "vc", ort: "Menlo Park", kurz: "a16z", farbe: "#1c1c1c", person: "Marcus Hale", stil: "Laut, schnell und verliebt in KI. Wo sie einsteigen, schaut die Presse hin.", von: 12_000_000, bis: 900_000_000, tempo: 0.055, produkt: 58, liebt: ["ki", "finanz"], preis: 1.28, geld: 1.2, sitz: true, pref: 1, bringt: "Ein Team für Personal, Presse und Kunden mit zweihundert Leuten.", verlangt: "Einen Sitz und Tempo. Wer unter 5 % im Monat fällt, bekommt Anrufe.", ziel: 0.05 },
  { id: "sequoia", name: "Sequoia Capital", art: "vc", ort: "Menlo Park", kurz: "S", farbe: "#0f6b3a", person: "Priya Raman", stil: "Der Name, den alle im Gesellschafterkreis haben wollen. Prüft hart, bleibt lange.", von: 20_000_000, bis: 2_500_000_000, tempo: 0.035, produkt: 66, liebt: ["ki", "abo", "technik", "finanz", "markt"], preis: 1.12, geld: 1, sitz: true, pref: 1, bringt: "Ein Gütesiegel. Die nächste Runde kommt fast von allein zustande.", verlangt: "Einen Sitz und Geduld. Sie verkaufen nicht, wenn es einmal schlechter läuft.", ziel: 0.025 },
  { id: "founders", name: "Founders Fund", art: "vc", ort: "San Francisco", kurz: "FF", farbe: "#5b2a86", person: "Erik Sandvall", stil: "Sucht Ideen, die andere für verrückt halten, und lässt die Leute machen.", von: 15_000_000, bis: 1_500_000_000, tempo: 0.01, produkt: 60, liebt: ["technik", "ki"], preis: 1.1, geld: 1.1, sitz: false, pref: 1, bringt: "Ruhe zum Bauen. Der Vorsprung in der Technik wächst.", verlangt: "Nichts außer großen Zielen. Kein Sitz, keine Berichte.", ziel: 0.01 },
  { id: "catalyst", name: "General Catalyst", art: "wachstum", ort: "Boston", kurz: "GC", farbe: "#0b7285", person: "Helen Osei", stil: "Mag Firmen in schwierigen Branchen wie Gesundheit, Energie und Bildung.", von: 80_000_000, bis: 4_000_000_000, tempo: 0.025, produkt: 58, liebt: ["abo", "technik", "marke"], preis: 1.08, geld: 1.1, sitz: true, pref: 1, bringt: "Türen zu Behörden, Kliniken und Konzernen. Es hängt weniger an einem Kunden.", verlangt: "Einen Sitz und saubere Zahlen.", ziel: 0.02 },
  { id: "tiger", name: "Tiger Global", art: "wachstum", ort: "New York", kurz: "T", farbe: "#a86200", person: "Jason Whitfield", stil: "Entscheidet in drei Tagen, fragt wenig und zahlt viel. Hilft aber auch nicht.", von: 150_000_000, bis: 8_000_000_000, tempo: 0.045, produkt: 50, liebt: ["markt", "finanz", "abo"], preis: 1.3, geld: 1, sitz: false, pref: 1, bringt: "Nur Geld, das aber sofort.", verlangt: "Keinen Sitz. Kippt die Stimmung, verkaufen sie als Erste.", ziel: 0.04 },
  { id: "softbank", name: "SoftBank Vision Fund", art: "wachstum", ort: "Tokio", kurz: "SB", farbe: "#5f646d", person: "Kenji Moriyama", stil: "Gibt doppelt so viel, wie ihr haben wollt, und erwartet, dass ihr es ausgebt.", von: 400_000_000, bis: 30_000_000_000, tempo: 0.04, produkt: 50, liebt: ["ki", "markt", "finanz"], preis: 1.4, geld: 2, sitz: true, pref: 1.5, bringt: "Eine Kriegskasse, mit der ihr jeden Konkurrenten überholt.", verlangt: "Einen Sitz, das Anderthalbfache zuerst zurück und volles Tempo. Sparen gilt als Schwäche.", ziel: 0.06 },
];

/** Banken, die eine Firma an die Börse bringen. */
export interface Bank extends HausDef {
  art: "bank";
  /** Ab diesem Firmenwert macht die Bank mit. */
  ab: number;
  gebuehr: number;
  chance: number;
  preis: number;
  bringt: string;
}
export const BANKEN: Bank[] = [
  { id: "berenberg", name: "Berenberg", art: "bank", ort: "Hamburg", kurz: "B", farbe: "#1f4e5f", person: "Konstantin Ahlers", stil: "Kennt jeden deutschen Mittelstandsfonds beim Vornamen.", ab: 0, gebuehr: 0.03, chance: 0.06, preis: 0.99, bringt: "Verlässliche Käufer aus Deutschland, die lange halten." },
  { id: "deutsche", name: "Deutsche Bank", art: "bank", ort: "Frankfurt", kurz: "DB", farbe: "#0018a8", person: "Dr. Annette Krieger", stil: "Bringt die Fonds und Tausende Privatanleger aus den Filialen.", ab: 150_000_000, gebuehr: 0.035, chance: 0.05, preis: 1.02, bringt: "Privatanleger zeichnen mit, der Kurs schwankt weniger." },
  { id: "jpmorgan", name: "JPMorgan", art: "bank", ort: "New York", kurz: "JPM", farbe: "#5a3a1e", person: "William Carver", stil: "Ruft jeden großen Fonds der Welt an, und jeder geht ran.", ab: 600_000_000, gebuehr: 0.045, chance: 0.04, preis: 1.07, bringt: "Fonds aus Amerika. Sie zahlen mehr und erwarten mehr." },
  { id: "goldman", name: "Goldman Sachs", art: "bank", ort: "New York", kurz: "GS", farbe: "#4a6c95", person: "Catherine Doyle", stil: "Holt den höchsten Preis heraus. Wer danach nicht liefert, fällt tief.", ab: 1_000_000_000, gebuehr: 0.055, chance: 0, preis: 1.13, bringt: "Der höchste Preis am ersten Tag." },
];

/** Wer nach dem Börsengang kauft, ab welchem Börsenwert, und wie viel der handelbaren Aktien. */
export interface Fondshaus extends HausDef {
  art: "index" | "staat";
  ab: number;
  teil: number;
  /** Stimmt bei Streit mit der Führung, solange die Zahlen stimmen. */
  treu: boolean;
}
export const FONDSHAEUSER: Fondshaus[] = [
  { id: "dws", name: "DWS", art: "index", ort: "Frankfurt", kurz: "DWS", farbe: "#0018a8", person: "Birgit Lohse", stil: "Der größte deutsche Fondsanbieter. Kauft früh und kommt zu jeder Hauptversammlung.", ab: 0, teil: 0.07, treu: true },
  { id: "allianzgi", name: "Allianz Global Investors", art: "index", ort: "Frankfurt", kurz: "AGI", farbe: "#003781", person: "Rolf Hennig", stil: "Legt das Geld von Versicherten an und will jedes Jahr etwas mehr Gewinn sehen.", ab: 400_000_000, teil: 0.06, treu: true },
  { id: "blackrock", name: "BlackRock", art: "index", ort: "New York", kurz: "BLK", farbe: "#111111", person: "Laura Whitman", stil: "Der größte Vermögensverwalter der Welt. Hält fast überall ein paar Prozent.", ab: 1_000_000_000, teil: 0.11, treu: true },
  { id: "norges", name: "Norges Bank", art: "staat", ort: "Oslo", kurz: "NBIM", farbe: "#0b3d2e", person: "Ingrid Solberg", stil: "Der norwegische Staatsfonds. Rechnet in Jahrzehnten und fragt nach Löhnen und Umwelt.", ab: 2_000_000_000, teil: 0.06, treu: true },
  { id: "vanguard", name: "Vanguard", art: "index", ort: "Malvern", kurz: "V", farbe: "#96151d", person: "Peter Lang", stil: "Kauft, was im Index steht, und verkauft es erst, wenn es herausfällt.", ab: 4_000_000_000, teil: 0.09, treu: true },
  { id: "gic", name: "GIC", art: "staat", ort: "Singapur", kurz: "GIC", farbe: "#c1121f", person: "Tan Wei Ling", stil: "Der Staatsfonds von Singapur. Kauft große Pakete und redet leise mit.", ab: 10_000_000_000, teil: 0.05, treu: false },
];

/** Jede Bank bringt ihr eigenes Fondshaus als Ankeraktionär mit. */
export const ANKER: Record<string, { id: string; name: string; kurz: string; farbe: string; stil: string; teil: number }> = {
  berenberg: { id: "berenbergfonds", name: "Berenberg Fonds", kurz: "B", farbe: "#1f4e5f", stil: "Die Fonds der eigenen Bank. Halten lange.", teil: 0.07 },
  deutsche: { id: "dws", name: "DWS", kurz: "DWS", farbe: "#0018a8", stil: "Die Fondstochter der Deutschen Bank.", teil: 0.06 },
  jpmorgan: { id: "jpmam", name: "JPMorgan Asset Management", kurz: "JPM", farbe: "#5a3a1e", stil: "Die Fonds der eigenen Bank, vor allem Geld aus Amerika.", teil: 0.07 },
  goldman: { id: "gsam", name: "Goldman Sachs Asset Management", kurz: "GS", farbe: "#4a6c95", stil: "Die Fonds der eigenen Bank. Rechnen jedes Quartal neu.", teil: 0.06 },
};

const ART: Record<HausArt, string> = { vc: "Venture-Fonds", wachstum: "Wachstumsfonds", bank: "Bank", index: "Fondsgesellschaft", staat: "Staatsfonds" };

/** Zeichen und Art eines Gesellschafters, wenn es einer der bekannten Namen ist. */
export function zeichen(holderId: string): { kurz: string; farbe: string; art: string } | undefined {
  if (holderId === "zweitmarkt") return { kurz: "LP", farbe: "#4b5563", art: "Zweitmarkt-Fonds" };
  const haus = holderId.startsWith("haus-") ? INVESTOREN.find((h) => h.id === holderId.slice(5)) : undefined;
  if (haus) return { kurz: haus.kurz, farbe: haus.farbe, art: ART[haus.art] };
  if (!holderId.startsWith("fonds-")) return undefined;
  const id = holderId.slice(6);
  const f = FONDSHAEUSER.find((x) => x.id === id);
  if (f) return { kurz: f.kurz, farbe: f.farbe, art: ART[f.art] };
  const a = Object.values(ANKER).find((x) => x.id === id);
  return a && { kurz: a.kurz, farbe: a.farbe, art: "Ankeraktionär" };
}
