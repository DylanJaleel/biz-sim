import type { FindingKind } from "./types";
import type { DdModule } from "./mna-config";

// Texte der eigenen KI (ki.ts): Ausbaustufen, Fragen und was sie als Verdacht nennt.

export interface KiStufe {
  name: string;
  text: string;
  kauf: number;
  monat: number;
  /** Monate, bis die Stufe läuft. */
  dauer: number;
}

export const KI_STUFEN: KiStufe[] = [
  { name: "Ein Rechner im Arbeitszimmer", text: "Sie liest, was du hast, und lernt deine Art zu fragen.", kauf: 400_000, monat: 15_000, dauer: 0 },
  { name: "Eigene Server", text: "Ein Raum im Keller deines Büros. Sie liest jetzt auch Verträge und Protokolle.", kauf: 2_000_000, monat: 45_000, dauer: 2 },
  { name: "Zwei Forscher", text: "Zwei Leute von der Universität arbeiten nur an ihr.", kauf: 8_000_000, monat: 140_000, dauer: 3 },
  { name: "Ein eigenes Team", text: "Zwölf Leute, eigene Daten, eigene Modelle.", kauf: 25_000_000, monat: 400_000, dauer: 4 },
  { name: "Ein Großrechner", text: "Mehr Rechenleistung hat in Europa kaum ein Fonds.", kauf: 70_000_000, monat: 1_100_000, dauer: 6 },
];

export type Gebiet = "aktie" | "firma" | "eigene" | "nacht";

export const GEBIETE: Record<Gebiet, { name: string; frage: string; liest: string[]; urteil: string }> = {
  aktie: { name: "Börse", frage: "Welche Aktie ist zu billig?", liest: ["Bilanzen aller Aktien an deiner Börse", "Umsatz und Marge der letzten Quartale", "Kurse und Nachrichten", "Vergleich mit dem übrigen Markt"], urteil: "Nach sechs Monaten zählt, ob sie besser lief als der Markt." },
  firma: { name: "Übernahmen", frage: "Was stimmt an dieser Firma nicht?", liest: ["Jahresabschlüsse", "Verträge mit Kunden und Lieferanten", "Steuerbescheide", "Register und Gerichtsakten"], urteil: "Eine Prüfung oder die Zeit nach dem Kauf zeigt, ob der Verdacht stimmt." },
  eigene: { name: "Deine Firmen", frage: "Wo knallt es als Nächstes?", liest: ["Kassenbücher deiner Firmen", "Kreditverträge und Bankgrenzen", "Kaufverträge der letzten Jahre", "Zahlen je Kunde"], urteil: "Nach vier Monaten zeigt sich, ob es so kam." },
  nacht: { name: "Nachtbörse", frage: "Welcher Hinweis ist eine falsche Spur?", liest: ["Frühere Zahlennächte", "Kartendaten und Suchanfragen", "Meldungen der Zulieferer", "Stellenanzeigen"], urteil: "Nach der Nacht stehen die Zahlen fest." },
};
export const GEBIET_IDS = Object.keys(GEBIETE) as Gebiet[];

/** Was sie bei einem Mangel gesehen haben will; bei einem Fehlalarm klingt es genauso. */
export const VERDACHT: Record<FindingKind, { modul: DdModule; titel: string; text: string }> = {
  ebitda: { modul: "financial", titel: "Der Gewinn ist geschönt", text: "Für die Arbeit des Inhabers steht kein Gehalt in den Kosten, und ein Ertrag taucht nur in einem Jahr auf." },
  pension: { modul: "financial", titel: "Betriebsrenten ohne Geld dahinter", text: "In alten Arbeitsverträgen steht eine Betriebsrente, in der Bilanz finde ich dafür nichts." },
  fraud: { modul: "financial", titel: "Die Bilanz ist gefälscht", text: "Umsätze häufen sich an den letzten zwei Tagen jedes Quartals, und das Lager wächst schneller als der Verkauf." },
  changeOfControl: { modul: "legal", titel: "Der größte Kunde darf gehen", text: "Im Vertrag mit dem größten Kunden steht ein Recht zur Kündigung, wenn der Eigentümer wechselt." },
  lawsuit: { modul: "legal", titel: "Ein Rechtsstreit läuft", text: "Der Name der Firma steht in einer Gerichtsliste, im Verkaufsprospekt steht davon nichts." },
  taxAudit: { modul: "tax", titel: "Das Finanzamt prüft", text: "Private Rechnungen des Inhabers liefen über die Firma, und die letzten vier Steuerjahre sind noch offen." },
  market: { modul: "commercial", titel: "Der Markt schrumpft", text: "Zwei große Kunden bestellen seit Monaten weniger, und ein billigerer Anbieter wirbt in der Region." },
};

export const MODUL_NAME: Record<DdModule, string> = { financial: "die Zahlen", legal: "die Verträge", tax: "die Steuern", commercial: "Markt und Kunden" };
