import type { ListedDef } from "./market";

// Neunzehn weitere ausgedachte Aktien und die Geschäftszahlen aller Firmen am
// Spielbeginn. `kgv` ist das übliche Verhältnis von Börsenwert zu Gewinn,
// `marge` der Gewinn je Euro Umsatz, `wachstum` der Umsatz im Jahr.

type Neu = Omit<ListedDef, "kgv" | "marge" | "wachstum" | "produkt">;

export interface Grund {
  kgv: number;
  marge: number;
  wachstum: number;
  produkt: string;
}

export const GRUND: Record<string, Grund> = {
  alpenblick: { kgv: 15, marge: 0.09, wachstum: 0.04, produkt: "Hotels" },
  weserstahl: { kgv: 9, marge: 0.05, wachstum: 0.01, produkt: "Stahl" },
  brenner: { kgv: 14, marge: 0.09, wachstum: 0.05, produkt: "Werkzeugmaschinen" },
  datavia: { kgv: 28, marge: 0.2, wachstum: 0.13, produkt: "Buchhaltungssoftware" },
  nordlicht: { kgv: 13, marge: 0.12, wachstum: 0.03, produkt: "Strom und Netze" },
  kessler: { kgv: 17, marge: 0.19, wachstum: 0.05, produkt: "Medikamente" },
  havelbau: { kgv: 11, marge: 0.045, wachstum: 0.04, produkt: "Brücken und Schulen" },
  isarchip: { kgv: 27, marge: 0.22, wachstum: 0.12, produkt: "Leistungschips" },
  rheinbank: { kgv: 8, marge: 0.24, wachstum: 0.02, produkt: "Firmenkredite" },
  nordstern: { kgv: 11, marge: 0.09, wachstum: 0.04, produkt: "Sachversicherungen" },
  linden: { kgv: 13, marge: 0.025, wachstum: 0.03, produkt: "Supermärkte" },
  velomo: { kgv: 30, marge: 0.06, wachstum: 0.14, produkt: "Elektroräder" },
  autarka: { kgv: 22, marge: 0.08, wachstum: 0.13, produkt: "Heimspeicher" },
  falkenberg: { kgv: 9, marge: 0.05, wachstum: 0.01, produkt: "Bremssysteme" },
  medivia: { kgv: 16, marge: 0.06, wachstum: 0.05, produkt: "Kliniken" },
  helixa: { kgv: 34, marge: 0.18, wachstum: 0.13, produkt: "Krebsmedikamente" },
  hansekai: { kgv: 10, marge: 0.055, wachstum: 0.03, produkt: "Containerumschlag" },
  aerowerk: { kgv: 19, marge: 0.09, wachstum: 0.08, produkt: "Triebwerksteile" },
  chemarit: { kgv: 10, marge: 0.08, wachstum: 0.01, produkt: "Spezialkunststoffe" },
  wohnwert: { kgv: 14, marge: 0.36, wachstum: 0.02, produkt: "Mietwohnungen" },
  glasfaser: { kgv: 15, marge: 0.12, wachstum: 0.05, produkt: "Glasfaseranschlüsse" },
  bergland: { kgv: 15, marge: 0.05, wachstum: 0.03, produkt: "Käse und Joghurt" },
  lumera: { kgv: 20, marge: 0.14, wachstum: 0.07, produkt: "Taschen und Mäntel" },
  spielhof: { kgv: 24, marge: 0.17, wachstum: 0.11, produkt: "Videospiele" },
  kryon: { kgv: 32, marge: 0.16, wachstum: 0.13, produkt: "Schutz für Firmennetze" },
};

export const NEUE_FIRMEN: Neu[] = [
  { id: "havelbau", name: "Havelbau AG", sector: "Bau", shares: 18_000_000, price0: 42, yield: 0.03, beta: 1.2, drift: 0, vol: 0.036, hvMonth: 5, ceo: "Martina Vogt", note: "Baut für Städte und Länder. Volle Auftragsbücher, dünne Marge." },
  { id: "isarchip", name: "Isarchip SE", sector: "Halbleiter", shares: 50_000_000, price0: 96, yield: 0.006, beta: 1.6, drift: 0.001, vol: 0.05, hvMonth: 4, ceo: "Dr. Kenji Albers", note: "Chips für Autos und Ladesäulen. Wächst schnell, schwankt stark." },
  { id: "rheinbank", name: "Rheinische Handelsbank AG", sector: "Bank", shares: 60_000_000, price0: 28, yield: 0.05, beta: 1.2, drift: 0, vol: 0.032, hvMonth: 4, ceo: "Claudia Merz", note: "Bank des Mittelstands. Hohe Dividende, leidet in jeder Krise." },
  { id: "nordstern", name: "Nordstern Versicherung AG", sector: "Versicherung", shares: 35_000_000, price0: 110, yield: 0.042, beta: 0.7, drift: 0, vol: 0.02, hvMonth: 4, ceo: "Hinrich Paulsen", note: "Ruhiges Geschäft, solange kein Sturmjahr kommt." },
  { id: "linden", name: "Linden Markt AG", sector: "Handel", shares: 40_000_000, price0: 24, yield: 0.028, beta: 0.6, drift: 0, vol: 0.025, hvMonth: 6, ceo: "Petra Lindner", note: "1.100 Märkte. Kleine Marge, treue Kundschaft." },
  { id: "velomo", name: "Velomo SE", sector: "Mobilität", shares: 22_000_000, price0: 38, yield: 0, beta: 1.5, drift: 0.001, vol: 0.055, hvMonth: 6, ceo: "Jannik Roth", note: "Elektroräder im Abo. Viel Wachstum, wenig Gewinn." },
  { id: "autarka", name: "Autarka Systems AG", sector: "Solar & Speicher", shares: 30_000_000, price0: 31, yield: 0, beta: 1.5, drift: 0, vol: 0.055, hvMonth: 5, ceo: "Lea Sommer", note: "Speicher und Wechselrichter. Hängt an Förderung und Zinsen." },
  { id: "falkenberg", name: "Falkenberg Automotive AG", sector: "Autozulieferer", shares: 26_000_000, price0: 55, yield: 0.035, beta: 1.4, drift: -0.0005, vol: 0.042, hvMonth: 5, ceo: "Ralf Decker", note: "Bremsen für fast jede Marke. Der Umstieg auf Elektro kostet." },
  { id: "medivia", name: "Medivia Kliniken AG", sector: "Gesundheit", shares: 28_000_000, price0: 47, yield: 0.022, beta: 0.5, drift: 0.0005, vol: 0.022, hvMonth: 5, ceo: "Dr. Ines Falk", note: "42 Kliniken. Verlässlich, aber Personal ist knapp." },
  { id: "helixa", name: "Helixa Biotech SE", sector: "Biotechnologie", shares: 16_000_000, price0: 64, yield: 0, beta: 1.1, drift: 0.001, vol: 0.075, hvMonth: 6, ceo: "Dr. Amara Blum", note: "Drei Wirkstoffe in der Prüfung. Eine Zulassung ändert alles." },
  { id: "hansekai", name: "Hansekai Logistik AG", sector: "Logistik", shares: 24_000_000, price0: 36, yield: 0.03, beta: 1.2, drift: 0, vol: 0.035, hvMonth: 5, ceo: "Ole Hinrichs", note: "Terminals in Hamburg, Bremerhaven und Triest." },
  { id: "aerowerk", name: "Aerowerk SE", sector: "Luftfahrt", shares: 32_000_000, price0: 88, yield: 0.015, beta: 1.3, drift: 0.0005, vol: 0.038, hvMonth: 4, ceo: "Corinna Hayn", note: "Teile und Wartung für Flugzeuge. Volle Bücher bis zum nächsten Jahrzehnt." },
  { id: "chemarit", name: "Chemarit AG", sector: "Chemie", shares: 45_000_000, price0: 49, yield: 0.045, beta: 1.1, drift: -0.0005, vol: 0.034, hvMonth: 4, ceo: "Dr. Bernd Stolz", note: "Leidet unter teurem Strom, zahlt trotzdem gut aus." },
  { id: "wohnwert", name: "Wohnwert Deutschland SE", sector: "Immobilien", shares: 55_000_000, price0: 27, yield: 0.04, beta: 0.8, drift: 0, vol: 0.03, hvMonth: 5, ceo: "Gero Lindemann", note: "118.000 Wohnungen. Steigen die Zinsen, fällt der Kurs." },
  { id: "glasfaser", name: "Teranet Glasfaser AG", sector: "Telekommunikation", shares: 38_000_000, price0: 33, yield: 0.032, beta: 0.6, drift: 0, vol: 0.022, hvMonth: 5, ceo: "Sven Oltmann", note: "Baut Netze auf dem Land. Teuer am Anfang, dann stetig." },
  { id: "bergland", name: "Bergland Molkerei AG", sector: "Lebensmittel", shares: 20_000_000, price0: 40, yield: 0.027, beta: 0.4, drift: 0, vol: 0.018, hvMonth: 5, ceo: "Theresa Wimmer", note: "Langweilig im besten Sinn. Fällt auch im Crash wenig." },
  { id: "lumera", name: "Lumera Mode AG", sector: "Mode & Luxus", shares: 14_000_000, price0: 120, yield: 0.018, beta: 1.2, drift: 0, vol: 0.042, hvMonth: 6, ceo: "Valentina Cors", note: "Starke Marke. Lebt von Käufern in Asien." },
  { id: "spielhof", name: "Spielhof Interactive AG", sector: "Medien & Spiele", shares: 18_000_000, price0: 52, yield: 0, beta: 1.3, drift: 0.001, vol: 0.06, hvMonth: 6, ceo: "Nico Brandstätter", note: "Ein Hit macht das Jahr, ein Flop auch." },
  { id: "kryon", name: "Kryon Sicherheit SE", sector: "IT-Sicherheit", shares: 25_000_000, price0: 71, yield: 0.004, beta: 1.3, drift: 0.001, vol: 0.045, hvMonth: 6, ceo: "Yasmin Adler", note: "Jeder Hackerangriff ist Werbung. Hoch bewertet." },
];

/** Was der Vorstand auf der Hauptversammlung vorlegt. */
export const PLAENE: Record<string, [string, string]> = {
  havelbau: ["Einstieg in den Wohnungsbau", "Eigene Fertigteilwerke für Brücken"],
  isarchip: ["Neue Chipfabrik bei Dresden", "Zukauf eines Entwicklers für Funkchips"],
  rheinbank: ["Schließung von 80 Filialen", "Aufbau einer Direktbank"],
  nordstern: ["Einstieg in die Cyberversicherung", "Aktienrückkauf für zwei Jahre"],
  linden: ["Lieferdienst in 30 Städten", "Umbau zu kleineren Stadtmärkten"],
  velomo: ["Start in Italien und Spanien", "Eigene Akkufertigung"],
  autarka: ["Werk für Großspeicher", "Verkauf des Dachgeschäfts"],
  falkenberg: ["Umstellung auf elektrische Bremsen", "Verkauf des Ersatzteilgeschäfts"],
  medivia: ["Kauf von sechs Rehakliniken", "Digitale Patientenakte im ganzen Konzern"],
  helixa: ["Dritte Studie ohne Partner bezahlen", "Lizenz nach Japan verkaufen"],
  hansekai: ["Automatischer Terminal in Hamburg", "Beteiligung an einer Reederei"],
  aerowerk: ["Wartungszentrum in Portugal", "Neues Verfahren für leichtere Schaufeln"],
  chemarit: ["Verlagerung einer Anlage nach Antwerpen", "Verkauf der Lackesparte"],
  wohnwert: ["Verkauf von 9.000 Wohnungen", "Sanierung von 20.000 Wohnungen"],
  glasfaser: ["Ausbau in 400 Gemeinden", "Netz an einen Fonds verkaufen und zurückmieten"],
  bergland: ["Pflanzliche Linie", "Kauf einer Käserei in Frankreich"],
  lumera: ["Zwanzig eigene Läden in Asien", "Duftlinie mit einem Partner"],
  spielhof: ["Drei Studios zusammenlegen", "Eigene Serie zum größten Spiel"],
  kryon: ["Kauf eines Konkurrenten in Tschechien", "Umstieg auf Festpreise"],
};
