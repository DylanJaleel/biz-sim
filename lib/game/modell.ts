import type { Startup } from "./types";

// Das Geschäftsmodell einer Firma: Es bestimmt, wie schnell sie wachsen kann, wie groß ihr Markt ist und
// woran sie scheitert. Folgt aus Branche und Firma, nichts wird gespeichert.

export type ModellId = "ki" | "finanz" | "abo" | "markt" | "technik" | "marke" | "betrieb";

export interface Modell {
  id: ModellId;
  name: string;
  /** So schnell wächst sie, wenn es richtig läuft. */
  tempo: string;
  /** Was sie bremst oder umbringt. */
  gefahr: string;
  /** Zusätzliches Wachstum im Monat im normalen Geschäft. */
  plus: number;
  /** Größe des Heimatmarkts gegenüber dem Durchschnitt. */
  raum: number;
  /** Zusätzliches Wachstum im Monat, wenn die Firma durchstartet, und wie viel größer ihr Markt dann wird. */
  schub: number;
  sprung: number;
  /** Chance im Monat, ohne Trend durchzustarten. */
  funke: number;
}

export const MODELLE: Record<ModellId, Modell> = {
  ki: { id: "ki", name: "KI-Software", tempo: "20 % im Monat und mehr", gefahr: "Rechenleistung frisst das Geld, und morgen kann es jemand besser.", plus: 0.012, raum: 5, schub: 0.17, sprung: 140, funke: 0.014 },
  finanz: { id: "finanz", name: "Finanz-App", tempo: "8 bis 12 % im Monat", gefahr: "Die Aufsicht, und Kunden, die für einen Bonus wieder gehen.", plus: 0.005, raum: 4, schub: 0.1, sprung: 90, funke: 0.009 },
  abo: { id: "abo", name: "Abo-Software", tempo: "4 bis 9 % im Monat", gefahr: "Kündigungen. Wer jeden Monat 3 % verliert, läuft im Kreis.", plus: 0.002, raum: 2.5, schub: 0.075, sprung: 45, funke: 0.006 },
  markt: { id: "markt", name: "Marktplatz", tempo: "5 bis 14 % im Monat", gefahr: "Einer gewinnt alles. Platz zwei verbrennt nur Geld.", plus: 0.004, raum: 3, schub: 0.105, sprung: 65, funke: 0.009 },
  technik: { id: "technik", name: "Neue Technik", tempo: "erst drei Jahre fast nichts, dann steil", gefahr: "Das Geld ist weg, bevor die Technik fertig ist.", plus: -0.008, raum: 4, schub: 0.12, sprung: 75, funke: 0.004 },
  marke: { id: "marke", name: "Junge Marke", tempo: "3 bis 7 % im Monat", gefahr: "Mode. Was heute alle wollen, liegt morgen im Regal.", plus: 0, raum: 2, schub: 0.065, sprung: 25, funke: 0.004 },
  betrieb: { id: "betrieb", name: "Betrieb mit Kundenstamm", tempo: "10 bis 25 % im Jahr, mit Zukäufen mehr", gefahr: "Es fehlen gute Leute, und die Chefs gehen in Rente.", plus: 0, raum: 1, schub: 0, sprung: 1, funke: 0 },
};

const NACH_BRANCHE: Record<string, ModellId[]> = {
  "Software für Firmen": ["ki", "abo", "abo"],
  Software: ["abo", "ki"],
  Bildung: ["abo", "ki"],
  Gesundheit: ["abo", "technik", "ki"],
  Finanzen: ["finanz"],
  Energie: ["technik"],
  Mobilität: ["markt", "technik"],
  Logistik: ["markt", "abo", "technik"],
  Tourismus: ["markt"],
  Lebensmittel: ["marke", "markt"],
  Handel: ["marke", "markt"],
  "Bau und Handwerk": ["technik", "markt"],
};

/** Neue Technik braucht so viele Monate, bis sie fertig ist. */
export const REIFE = 36;

export function modellId(s: Pick<Startup, "id" | "sector" | "corporate" | "lbo" | "platform" | "metrics" | "flags">): ModellId {
  if (s.corporate || s.lbo || s.platform || s.metrics.valuedOn === "ebitda" || s.flags.includes("mittelstand")) return "betrieb";
  if (s.flags.includes("eigene-ki")) return "ki";
  const l = NACH_BRANCHE[s.sector] ?? ["abo", "marke"];
  let h = 7;
  for (const c of s.id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return l[h % l.length]!;
}
export const modellVon = (s: Parameters<typeof modellId>[0]): Modell => MODELLE[modellId(s)];

/** Größe des Markts: was die Firma sich erschlossen hat, mal die Größe ihres Heimatmarkts. */
export const raumVon = (s: Startup): number => (s.raum ?? 1) * modellVon(s).raum;

/** Was das Modell im normalen Geschäft zum Wachstum beiträgt. Neue Technik lohnt sich erst, wenn sie fertig ist. */
export function modellPlus(s: Startup): number {
  const m = modellVon(s);
  return m.id === "technik" && s.history.length >= REIFE ? 0.014 : m.plus;
}
