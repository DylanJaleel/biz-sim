// Fünf feste Journalisten verschiedener Häuser. Sie stellen auch auf der
// Bühne Fragen, deshalb stehen sie in einer eigenen Datei ohne Abhängigkeiten.

export type JournalistId = "wirtschaft" | "investigativ" | "boulevard" | "fach" | "tv";

export interface JournalistDef {
  id: JournalistId;
  name: string;
  house: string;
  desk: string;
  /** What moves this person, in one sentence. */
  drive: string;
  /** Attitude towards an unknown investor. */
  start: number;
  /** How far a quote or a story travels (1 = normal). */
  reach: number;
}

export const JOURNALISTS: JournalistDef[] = [
  { id: "wirtschaft", name: "Hendrik Thole", house: "Wirtschaftsblatt", desk: "Unternehmen", drive: "Will Zahlen vor allen anderen. Druckt, was belegt ist, und nichts sonst.", start: 5, reach: 1 },
  { id: "investigativ", name: "Lea Brandt", house: "Prüfstand", desk: "Investigativ-Ressort", drive: "Ruft erst an, wenn sie die Unterlagen schon hat. Vergisst keine Lüge.", start: -10, reach: 1.15 },
  { id: "boulevard", name: "Jenny Kolb", house: "Blitz am Morgen", desk: "Leute & Geld", drive: "Sucht Menschen, Häuser und Fallhöhe. Kürzt jedes Zitat auf sechs Wörter.", start: 0, reach: 1.1 },
  { id: "fach", name: "Anselm Rieck", house: "Mittelstand Report", desk: "Industrie", drive: "Kennt jede zweite Werkshalle im Land. Fair, solange du ihn nicht für dumm verkaufst.", start: 10, reach: 0.8 },
  { id: "tv", name: "Miriam Sasse", house: "Kanal Eins Wirtschaft", desk: "Abendsendung", drive: "Braucht einen Satz, der in zwanzig Sekunden passt. Wer ihn liefert, kommt gut weg.", start: 0, reach: 1.2 },
];

export function journalistDef(id: string): JournalistDef | undefined {
  return JOURNALISTS.find((j) => j.id === id);
}
