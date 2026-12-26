// Die Firmen der Nachtbörse und was man vorher über sie hört.

export interface NachtFirma {
  id: string;
  name: string;
  kuerzel: string;
  branche: string;
  /** Was der Markt in einer Zahlennacht an Bewegung erwartet. */
  spanne: number;
  kurs0: number;
  /** Umsatz im Quartal, Milliarden Dollar. */
  umsatz: number;
  produkt: string;
  /** Verkauft Dinge zum Anfassen: Dann zählen Lager und Zulieferer. */
  ware: boolean;
  /** Europäische Aktien, die am nächsten Morgen mitgehen. */
  europa: string[];
}

export const NACHT_FIRMEN: NachtFirma[] = [
  { id: "nvidia", name: "NVIDIA", kuerzel: "NVDA", branche: "KI-Chips", spanne: 0.1, kurs0: 178, umsatz: 57, produkt: "KI-Beschleuniger", ware: true, europa: ["isarchip", "kryon"] },
  { id: "tesla", name: "Tesla", kuerzel: "TSLA", branche: "Elektroautos", spanne: 0.12, kurs0: 415, umsatz: 27, produkt: "Elektroautos", ware: true, europa: ["velomo", "falkenberg", "autarka"] },
  { id: "amazon", name: "Amazon", kuerzel: "AMZN", branche: "Handel und Cloud", spanne: 0.09, kurs0: 224, umsatz: 180, produkt: "Cloud-Dienste", ware: false, europa: ["linden", "hansekai"] },
  { id: "meta", name: "Meta", kuerzel: "META", branche: "Werbung", spanne: 0.13, kurs0: 640, umsatz: 51, produkt: "Werbeplätze", ware: false, europa: ["spielhof", "lumera"] },
  { id: "netflix", name: "Netflix", kuerzel: "NFLX", branche: "Streaming", spanne: 0.12, kurs0: 1090, umsatz: 11.5, produkt: "Abos", ware: false, europa: ["spielhof", "glasfaser"] },
  { id: "palantir", name: "Palantir", kuerzel: "PLTR", branche: "Datenanalyse", spanne: 0.17, kurs0: 172, umsatz: 1.2, produkt: "Analysesoftware", ware: false, europa: ["datavia", "kryon"] },
  { id: "amd", name: "AMD", kuerzel: "AMD", branche: "Prozessoren", spanne: 0.12, kurs0: 214, umsatz: 9.2, produkt: "Serverchips", ware: true, europa: ["isarchip"] },
  { id: "intel", name: "Intel", kuerzel: "INTC", branche: "Halbleiter", spanne: 0.14, kurs0: 37, umsatz: 13.6, produkt: "Prozessoren", ware: true, europa: ["isarchip"] },
  { id: "nike", name: "Nike", kuerzel: "NKE", branche: "Sport und Mode", spanne: 0.11, kurs0: 66, umsatz: 11.7, produkt: "Laufschuhe", ware: true, europa: ["lumera", "linden"] },
  { id: "boeing", name: "Boeing", kuerzel: "BA", branche: "Flugzeuge", spanne: 0.08, kurs0: 201, umsatz: 23, produkt: "Verkehrsflugzeuge", ware: true, europa: ["aerowerk"] },
  { id: "airbnb", name: "Airbnb", kuerzel: "ABNB", branche: "Reisen", spanne: 0.12, kurs0: 122, umsatz: 4.1, produkt: "Übernachtungen", ware: false, europa: ["alpenblick"] },
  { id: "moderna", name: "Moderna", kuerzel: "MRNA", branche: "Impfstoffe", spanne: 0.15, kurs0: 26, umsatz: 1, produkt: "Impfstoffe", ware: true, europa: ["helixa", "kessler"] },
  { id: "snowflake", name: "Snowflake", kuerzel: "SNOW", branche: "Datenbanken", spanne: 0.18, kurs0: 236, umsatz: 1.2, produkt: "Datenspeicher", ware: false, europa: ["datavia"] },
  { id: "caterpillar", name: "Caterpillar", kuerzel: "CAT", branche: "Baumaschinen", spanne: 0.07, kurs0: 560, umsatz: 17.6, produkt: "Bagger und Motoren", ware: true, europa: ["brenner", "havelbau"] },
];

export interface Hinweis {
  /** Was er verrät: die Quartalszahlen oder den Ausblick. */
  sagt: "zahlen" | "ausblick";
  /** Nur für Firmen mit Waren. */
  ware?: boolean;
  gut: string;
  schlecht: string;
}

/** `{p}` steht für das Produkt. */
export const HINWEISE: Hinweis[] = [
  { sagt: "ausblick", ware: true, gut: "Ein Zulieferer hat für die nächsten Monate Sonderschichten angemeldet.", schlecht: "Ein Zulieferer spricht von gestrichenen Bestellungen für das nächste Quartal." },
  { sagt: "ausblick", ware: true, gut: "Bei den Händlern sind die Lager fast leer.", schlecht: "Bei den Händlern stapelt sich unverkaufte Ware." },
  { sagt: "ausblick", gut: "Die Firma sucht doppelt so viele Leute wie im Frühjahr.", schlecht: "Seit fünf Wochen ist keine neue Stelle mehr ausgeschrieben." },
  { sagt: "ausblick", gut: "Zwei Mitglieder des Vorstands haben mit eigenem Geld Aktien gekauft.", schlecht: "Zwei Mitglieder des Vorstands haben vor drei Wochen Aktien verkauft." },
  { sagt: "ausblick", gut: "Zum Gespräch mit den Analysten kommt diesmal auch der Technikchef.", schlecht: "Das Gespräch mit den Analysten wurde heute Mittag auf 30 Minuten gekürzt." },
  { sagt: "ausblick", gut: "Ein Großkunde hat seinen Vertrag vorzeitig um drei Jahre verlängert.", schlecht: "Ein Großkunde lässt gerade Angebote der Konkurrenz einholen." },
  { sagt: "zahlen", gut: "Kartendaten zeigen für das Quartal deutlich mehr Ausgaben für {p}.", schlecht: "Kartendaten zeigen für das Quartal weniger Ausgaben für {p}." },
  { sagt: "zahlen", gut: "Die Suchanfragen nach {p} lagen das ganze Quartal über dem Vorjahr.", schlecht: "Die Suchanfragen nach {p} sind im Quartal spürbar gefallen." },
  { sagt: "zahlen", gut: "Ein Konkurrent hat letzte Woche starke Zahlen gemeldet und lobte die Nachfrage.", schlecht: "Ein Konkurrent hat letzte Woche enttäuscht und klagte über die Nachfrage." },
  { sagt: "zahlen", gut: "Die Preise für {p} wurden im Quartal zweimal angehoben.", schlecht: "{p} gab es im Quartal wochenlang mit Rabatt." },
];

export const ERWARTUNG = {
  hoch: "Die Schätzungen wurden seit Wochen angehoben. Gute Zahlen sind schon eingepreist.",
  normal: "Die Schätzungen haben sich seit Wochen kaum bewegt.",
  tief: "Kaum jemand erwartet etwas. Schon ordentliche Zahlen wären eine Überraschung.",
};

/** Kleingedrucktes in den Zahlen: Wer es liest, ahnt, was in der Fragerunde kommt. */
export const KLEINGEDRUCKT: { ton: -1 | 0 | 1; text: string; frage: string }[] = [
  { ton: -1, text: "Im Gewinn steckt der einmalige Verkauf eines Bürogeländes.", frage: "Ein Analyst rechnet vor, was vom Gewinn ohne den Verkauf übrig bleibt." },
  { ton: -1, text: "Die offenen Rechnungen der Kunden sind um 38 % gestiegen.", frage: "Warum zahlen die Kunden so spät? Der Finanzvorstand weicht zweimal aus." },
  { ton: -1, text: "Ein einziger Kunde steht für 31 % des Umsatzes.", frage: "Auf die Frage nach dem größten Kunden folgt eine lange Pause." },
  { ton: -1, text: "Die Kosten für Werbung sind doppelt so schnell gewachsen wie der Umsatz.", frage: "Ein Analyst fragt, was das Wachstum ohne Werbung wäre. Die Antwort bleibt aus." },
  { ton: 1, text: "Eine einmalige Strafe drückt den Gewinn um 9 %.", frage: "Der Finanzvorstand bestätigt: Ohne die Strafe wäre es ein Rekordquartal gewesen." },
  { ton: 1, text: "Der Auftragsbestand liegt 35 % über dem Vorjahr.", frage: "Die Aufträge reichen schon jetzt bis ins übernächste Jahr, sagt der Vertriebschef." },
  { ton: 1, text: "Die Firma kauft für 10 % ihres Werts eigene Aktien zurück.", frage: "Der Rückkauf beginnt schon morgen früh, sagt der Finanzvorstand." },
  { ton: 1, text: "Die Kosten für zwei neue Werke sind schon vollständig verbucht.", frage: "Ab dem nächsten Quartal fallen diese Kosten weg. Die Analysten rechnen neu." },
  { ton: 0, text: "Die Firma eröffnet einen weiteren Standort in Austin.", frage: "Die Fragerunde bringt nichts Neues." },
  { ton: 0, text: "Der Aufsichtsrat bekommt zwei neue Mitglieder.", frage: "Zwanzig Minuten Fragen, zwanzig Minuten bekannte Antworten." },
];

export const AUSBLICK = {
  gut: ["Die Firma hebt ihre Prognose für das Jahr an.", "Für das nächste Quartal rechnet die Firma mit deutlich mehr Umsatz als der Markt."],
  mittel: ["Die Prognose für das Jahr bleibt, wie sie war.", "Der Ausblick trifft genau die Erwartung."],
  schlecht: ["Die Firma senkt ihre Prognose für das Jahr.", "Für das nächste Quartal erwartet die Firma weniger als der Markt."],
};
