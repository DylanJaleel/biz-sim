// Die großen Startups des Landes: 16 erfundene Firmen, acht davon sind gleichzeitig im Spiel. Regeln: szene.ts.

export interface SzeneDef {
  id: string;
  name: string;
  sector: string;
  was: string;
  ort: string;
  spitze: string;
  /** Farbe des Firmenzeichens. */
  farbe: string;
  /** Womit die Zeitung sie beschreibt. */
  ruf: string;
}

export const SZENE_FIRMEN: SzeneDef[] = [
  { id: "talerwerk", name: "Talerwerk", sector: "Finanzen", was: "Broker auf dem Handy, Sparpläne ab einem Euro", ort: "Berlin", spitze: "Jona Hirsch", farbe: "#101418", ruf: "Fünf Millionen Leute haben hier ihre erste Aktie gekauft." },
  { id: "kognos", name: "Kognos Labs", sector: "Software für Firmen", was: "Künstliche Intelligenz, die Akten liest und Briefe beantwortet", ort: "München", spitze: "Dr. Leonie Amsel", farbe: "#4b3fd1", ruf: "Drei Ministerien und die halbe Versicherungsbranche arbeiten damit." },
  { id: "voltara", name: "Voltara", sector: "Energie", was: "Großbatterien, die Wind- und Solarstrom speichern", ort: "Leipzig", spitze: "Pelin Aydin", farbe: "#0d8f5a", ruf: "Die erste eigene Fabrik ist ausverkauft, bevor sie steht." },
  { id: "flinkkorb", name: "Flinkkorb", sector: "Lebensmittel", was: "Einkauf in 15 Minuten an die Tür", ort: "Berlin", spitze: "Marc Oertel", farbe: "#e2482d", ruf: "Jeder kennt die roten Räder. Ob eine Lieferung Geld verdient, sagt niemand." },
  { id: "medivia", name: "Medivia", sector: "Gesundheit", was: "Arzt per Video und Rezept in die Apotheke", ort: "Hamburg", spitze: "Dr. Nele Brodersen", farbe: "#0f7ea8", ruf: "Zwei Kassen zahlen schon, die übrigen verhandeln." },
  { id: "greifarm", name: "Greifarm Robotics", sector: "Logistik", was: "Roboter, die jedes Paket greifen können", ort: "Karlsruhe", spitze: "Tobias Renk", farbe: "#c77700", ruf: "In vier Lagern arbeiten nachts keine Menschen mehr." },
  { id: "schienenfrei", name: "Schienenfrei", sector: "Mobilität", was: "Fernbusse und Nachtzüge in einer App", ort: "München", spitze: "Carla Vogt", farbe: "#6aa518", ruf: "In zwölf Ländern unterwegs, in keinem allein." },
  { id: "lernwelt", name: "Lernwelt", sector: "Bildung", was: "Nachhilfe von einer KI, die nie müde wird", ort: "Köln", spitze: "Samir Haddad", farbe: "#b0338f", ruf: "Zwei Bundesländer haben es für alle Schulen gekauft." },
  { id: "bauklar", name: "Bauklar", sector: "Bau und Handwerk", was: "Häuser aus der Fabrik, fertig in drei Wochen", ort: "Dortmund", spitze: "Hendrik Pahl", farbe: "#5b6b75", ruf: "Die Nachfrage ist riesig, die Werkshalle zu klein." },
  { id: "nordlogik", name: "Nordlogik", sector: "Logistik", was: "Software, die leere Lkw füllt", ort: "Hamburg", spitze: "Ina Petersen", farbe: "#17407a", ruf: "Jeder dritte Spediteur im Norden bucht darüber." },
  { id: "zellstoff", name: "Neuzell", sector: "Lebensmittel", was: "Fleisch aus dem Tank statt aus dem Stall", ort: "Freiburg", spitze: "Dr. Ayla Demir", farbe: "#a3352f", ruf: "Die Zulassung in Brüssel entscheidet alles." },
  { id: "reisig", name: "Reisig", sector: "Tourismus", was: "Ferienwohnungen, die wie Hotels funktionieren", ort: "Berlin", spitze: "Philipp Senn", farbe: "#d0632b", ruf: "20.000 Wohnungen, und in drei Städten Ärger mit dem Amt." },
  { id: "hausbank", name: "Hausfreund", sector: "Finanzen", was: "Baukredit in 20 Minuten statt in sechs Wochen", ort: "Frankfurt", spitze: "Miriam Stolz", farbe: "#1f6f5c", ruf: "Lebt von niedrigen Zinsen und hat gerade keine." },
  { id: "fusionskern", name: "Helion Süd", sector: "Energie", was: "Ein Fusionskraftwerk, das in zehn Jahren laufen soll", ort: "Garching", spitze: "Prof. Emil Kranz", farbe: "#2b2f8f", ruf: "Entweder die Firma des Jahrhunderts oder ein sehr teures Labor." },
  { id: "pflegia", name: "Pflegia", sector: "Gesundheit", was: "Vermittelt Pflegekräfte in Stunden statt in Monaten", ort: "Essen", spitze: "Sabine Öztürk", farbe: "#c23b6b", ruf: "Jedes zweite Krankenhaus in NRW ist Kunde." },
  { id: "codewerk", name: "Codewerk", sector: "Software für Firmen", was: "Programme, die sich selbst schreiben und prüfen", ort: "Berlin", spitze: "Aaron Weiß", farbe: "#0a5f73", ruf: "Entwickler lieben es oder fürchten um ihren Beruf." },
];

export const STUFEN: Record<number, string> = { 3: "Series C", 4: "Series D", 5: "Series E", 6: "Series F" };

export const SZENE_FONDS = ["Isar Growth", "Hanse Ventures", "Atlantic Peak", "Bluefin Capital", "Nordstern Growth", "Kestrel Partners"];
export const SZENE_KONZERNE = ["Alveon SE", "Rheinische Union", "Northgate Inc.", "Tengen Group"];
