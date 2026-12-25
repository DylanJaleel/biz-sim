// Probleme, die in deinen eigenen Firmen Geld kosten. Aus jedem kann im Studio eine
// Firma werden, die es löst, und deine Firma ist ihr erster Kunde.

export interface Problem {
  /** What goes wrong in the company, told by its management. */
  problem: string;
  name: string;
  tagline: string;
}

export const PROBLEME: Record<string, Problem[]> = {
  Mobilität: [
    { problem: "Jedes dritte Fahrzeug steht zu lange in der Werkstatt, weil niemand Verschleiß früh erkennt.", name: "Achsblick", tagline: "Meldet Verschleiß, bevor das Fahrzeug steht" },
    { problem: "Die Planung der Touren macht eine Person mit Tabellen. Ist sie krank, fahren Wagen leer.", name: "Tourwerk", tagline: "Plant Touren, auch wenn sich alles ändert" },
  ],
  "Software für Firmen": [
    { problem: "Der Kundendienst beantwortet jede Woche hunderte Male dieselben Fragen.", name: "Antwortlotse", tagline: "Beantwortet Kundenfragen aus dem eigenen Wissen" },
    { problem: "Angebote wandern durch fünf Abteilungen. Nach zwei Wochen hat der Kunde woanders gekauft.", name: "Schnellgebot", tagline: "Fertige Angebote in einer Stunde statt in zwei Wochen" },
  ],
  Lebensmittel: [
    { problem: "Jeden Tag landet ein Teil der Ware im Müll, weil die Bestellung nach Gefühl läuft.", name: "Restlos", tagline: "Sagt den Verkauf von morgen voraus" },
    { problem: "Für jede Prüfung der Hygiene suchen zwei Leute einen Tag lang Papiere zusammen.", name: "Prüfkorb", tagline: "Hygienenachweise, die sich selbst schreiben" },
  ],
  Bildung: [
    { problem: "Neue Leute brauchen ein halbes Jahr, bis sie allein arbeiten können.", name: "Anlernwerk", tagline: "Arbeitet neue Leute direkt am Platz ein" },
    { problem: "Kurse sind ausgebucht oder leer, weil niemand die Nachfrage kennt.", name: "Kursfühler", tagline: "Füllt Kurse, bevor sie starten" },
  ],
  Logistik: [
    { problem: "Paletten verschwinden zwischen zwei Lagern, und jede Suche kostet Stunden.", name: "Spurlager", tagline: "Zeigt, wo jede Palette gerade steht" },
    { problem: "Lkw warten an der Rampe im Schnitt 90 Minuten.", name: "Rampenzeit", tagline: "Verteilt Rampen und Zeiten automatisch" },
  ],
  Gesundheit: [
    { problem: "Abrechnungen mit den Kassen kommen in jedem zehnten Fall zurück.", name: "Kassenklar", tagline: "Abrechnungen, die beim ersten Mal stimmen" },
    { problem: "Termine fallen aus, und die Lücke füllt niemand.", name: "Nachrücker", tagline: "Füllt freie Termine in Minuten" },
  ],
  Energie: [
    { problem: "Anlagen laufen monatelang schlechter, ohne dass es jemand merkt.", name: "Anlagenpuls", tagline: "Findet Fehler in Energieanlagen aus der Ferne" },
    { problem: "Strom wird immer dann gekauft, wenn er am teuersten ist.", name: "Lastfuchs", tagline: "Verschiebt den Verbrauch in günstige Stunden" },
  ],
  Finanzen: [
    { problem: "Für jeden neuen Kunden werden dieselben Unterlagen dreimal abgetippt.", name: "Aktenfluss", tagline: "Nimmt neue Kunden ohne Abtippen auf" },
    { problem: "Kunden kündigen, und niemand hat die Anzeichen davor gesehen.", name: "Bleibewert", tagline: "Erkennt Kündigungen drei Monate vorher" },
  ],
  "Bau und Handwerk": [
    { problem: "Auf jeder zweiten Baustelle fehlt Material, und das Team fährt los und holt es.", name: "Materialruf", tagline: "Bringt Material auf die Baustelle, bevor es fehlt" },
    { problem: "Aufmaß, Angebot und Rechnung entstehen abends am Küchentisch.", name: "Feierabend", tagline: "Vom Foto der Baustelle zur fertigen Rechnung" },
  ],
  Tourismus: [
    { problem: "Zimmerpreise ändert ihr zweimal im Jahr, die Konkurrenz jede Stunde.", name: "Preisbrise", tagline: "Passt Preise an Wetter, Ferien und Nachfrage an" },
    { problem: "In der Hauptsaison fehlen Leute, im Winter sind es zu viele.", name: "Saisonkraft", tagline: "Teilt Personal zwischen Betrieben" },
  ],
};
/** For a company whose field has no list of its own. */
export const PROBLEME_ALLGEMEIN: Problem[] = [
  { problem: "Rechnungen bleiben liegen, weil drei Leute sie freigeben müssen.", name: "Freigabe", tagline: "Prüft und bezahlt Rechnungen von selbst" },
  { problem: "Gute Bewerber sagen ab, weil die Antwort drei Wochen dauert.", name: "Zusagezeit", tagline: "Antwortet Bewerbern am selben Tag" },
];
