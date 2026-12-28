import type { Figur } from "./fall-regeln";

// Die ganz Großen: sechs erfundene Milliardäre. Jeder will etwas Bestimmtes und meldet sich nur, wenn du es hast. Regeln: gipfel.ts.

export type GipfelId = "halberg" | "okonjo" | "thal" | "tanaka" | "duarte" | "solheim";
export interface GipfelDef {
  id: GipfelId;
  name: string;
  vorname: string;
  alter: number;
  female: boolean;
  figur: Figur;
  ort: string;
  /** Vermögen zu Beginn. */
  start: number;
  wovon: string;
  art: string;
  /** Was die Person von dir braucht, als Satz über dich. */
  will: string;
  fehlt: string;
  /** Wie es ankommt, wenn du mit einer Kolonne vorfährst. */
  kolonne: { mag: 1 | 0 | -1; sagt: string };
}
export const GIPFEL: GipfelDef[] = [
  { id: "okonjo", name: "Zara Okonjo", vorname: "Zara", alter: 44, female: true, figur: "f2", ort: "Austin", start: 86e9, wovon: "Raketen und künstliche Intelligenz", art: "Schläft vier Stunden, sagt laut, was sie denkt, und wettet auf alles.", will: "Du besitzt eine Technikfirma, die sie interessiert.", fehlt: "Dafür brauchst du eine KI- oder Technikfirma ab 20 Mio. € Wert.", kolonne: { mag: 1, sagt: "Zara grinst: „Fünf Autos? Meine Rakete hat neun Triebwerke.“ Das Eis ist gebrochen." } },
  { id: "tanaka", name: "Mei Tanaka", vorname: "Mei", alter: 52, female: true, figur: "f5", ort: "Osaka", start: 61e9, wovon: "Speicherchips, die in jedem Telefon stecken", art: "Redet wenig, rechnet nach und vergisst nichts.", will: "Eine deiner Firmen ist groß genug, um mit ihr Geschäfte zu machen.", fehlt: "Dafür brauchst du eine Firma ab 100 Mio. € Wert.", kolonne: { mag: -1, sagt: "Mei sieht kurz aus dem Fenster und notiert etwas. Aufwand ohne Zweck mag sie nicht." } },
  { id: "halberg", name: "Viktor Halberg", vorname: "Viktor", alter: 63, female: false, figur: "m2", ort: "Hamburg", start: 38e9, wovon: "Stahl, Werften und 400 Containerschiffe", art: "Ein Handschlag gilt. Wer ihn bricht, bekommt nie wieder einen Termin.", will: "Du führst Betriebe, in denen etwas hergestellt wird.", fehlt: "Dafür brauchst du die Mehrheit an zwei Familienbetrieben.", kolonne: { mag: -1, sagt: "Viktor ist mit dem Fahrrad da. „Wen willst du denn beeindrucken?“, fragt er." } },
  { id: "solheim", name: "Ingrid Solheim", vorname: "Ingrid", alter: 67, female: true, figur: "f3", ort: "Oslo", start: 29e9, wovon: "Windparks und Stromnetze in elf Ländern", art: "Freundlich im Ton, hart in der Sache.", will: "Du hast viel Geld, das gerade nicht arbeitet.", fehlt: "Dafür brauchst du 50 Mio. € flüssiges Geld, privat oder in Holdings.", kolonne: { mag: 0, sagt: "Ingrid nimmt es zur Kenntnis. Für sie zählt, was auf dem Tisch liegt." } },
  { id: "duarte", name: "Rafael Duarte", vorname: "Rafael", alter: 38, female: false, figur: "m1", ort: "Lissabon", start: 17e9, wovon: "eine Bank, die nur aus einer App besteht", art: "Charmant, ungeduldig, immer mit dem nächsten Einfall.", will: "Du beteiligst dich an jungen Firmen, so wie er.", fehlt: "Dafür brauchst du Anteile an drei jungen Firmen oder Talenten.", kolonne: { mag: 1, sagt: "Rafael macht ein Foto und schickt es herum, bevor du ausgestiegen bist." } },
  { id: "thal", name: "Kaspar von Thal", vorname: "Kaspar", alter: 58, female: false, figur: "m5", ort: "Zürich", start: 12e9, wovon: "Zeitungen, Sender und eine Fußballliga", art: "Kennt jeden und erzählt nie alles.", will: "Über dich wird geschrieben, das verkauft seine Zeitungen.", fehlt: "Dafür musst du bekannter sein: ab „Name im Wirtschaftsteil“.", kolonne: { mag: 1, sagt: "Kaspar steht schon am Eingang. Wer so ankommt, über den schreibt er gern." } },
];

/** Ziele für gemeinsame Käufe: Was die Person sagt, wenn die Sache gut ist, und wenn nicht. */
export interface ZielDef {
  id: string;
  firma: string;
  was: string;
  preis: number;
  gut: string;
  schlecht: string;
  ausGut: string;
  ausSchlecht: string;
}
export const ZIELE: ZielDef[] = [
  { id: "kabel", firma: "Nordsee Kabel", was: "verlegt Stromkabel auf dem Meeresgrund", preis: 1.4e9, gut: "Weil der Vorstand zerstritten ist und niemand sonst merkt, dass die Schiffe bis 2034 ausgebucht sind.", schlecht: "Weil zwei der drei Schiffe bald ersetzt werden müssen. Das kostet, und das weiß der Markt noch nicht.", ausGut: "Ein Netzbetreiber kauft alles, mitsamt den vollen Auftragsbüchern.", ausSchlecht: "Zwei Schiffe fallen aus. Am Ende bleibt nur ein Notverkauf." },
  { id: "klinik", firma: "Alpina Kliniken", was: "betreibt 34 Krankenhäuser in den Alpen", preis: 2.1e9, gut: "Der Gründer will an jemanden verkaufen, der nicht zerschlägt. Den Preis bekommen nur wir.", schlecht: "Die Kassen kürzen nächstes Jahr. Ich hoffe, dass es nicht so schlimm wird.", ausGut: "Eine Pensionskasse übernimmt die Häuser zum Rekordpreis.", ausSchlecht: "Die Kassen kürzen stärker als gedacht. Sechs Häuser schließen." },
  { id: "spiele", firma: "Pixelwerk", was: "macht das meistgespielte Handyspiel Europas", preis: 900e6, gut: "Der Nachfolger ist fertig. Ich habe ihn gespielt und zwei Nächte nicht geschlafen.", schlecht: "Das Spiel ist sieben Jahre alt. Der Nachfolger … sagen wir, man arbeitet daran.", ausGut: "Der Nachfolger bricht alle Rekorde, ein Konzern aus Seoul kauft.", ausSchlecht: "Der Nachfolger floppt am ersten Wochenende." },
  { id: "bahn", firma: "TransAlp Cargo", was: "fährt Güterzüge von Rotterdam nach Genua", preis: 1.2e9, gut: "Der neue Tunnel öffnet ein Jahr früher. Ich sitze im Aufsichtsrat der Baufirma.", schlecht: "Wenn der Tunnel pünktlich fertig wird, ist es Gold wert. Wenn.", ausGut: "Der Tunnel ist offen, die Züge sind voll, die Staatsbahn kauft.", ausSchlecht: "Der Tunnel verspätet sich um vier Jahre." },
  { id: "parfum", firma: "Maison Aurelle", was: "macht Parfums seit 1871", preis: 760e6, gut: "Die Familie hat die Marke zwanzig Jahre schlafen lassen. In Asien reißt man uns die Flakons aus der Hand.", schlecht: "Es ist eine Liebhaberei von mir. Die Zahlen sind, nun ja, französisch.", ausGut: "Ein Luxuskonzern aus Paris zahlt fast das Dreifache.", ausSchlecht: "Die Marke riecht gut und verkauft sich schlecht." },
  { id: "satellit", firma: "Orbit Nine", was: "vermietet Satelliten an Wetterdienste", preis: 1.8e9, gut: "Drei Regierungen haben gerade unterschrieben. Morgen steht es in der Zeitung.", schlecht: "Die Satelliten halten noch fünf Jahre, sagen die einen. Drei, sagen die anderen.", ausGut: "Drei Regierungen unterschreiben, ein Rüstungskonzern kauft.", ausSchlecht: "Zwei Satelliten fallen aus, die Kunden gehen." },
  { id: "saat", firma: "Terra Saat", was: "züchtet Weizen, der mit wenig Wasser wächst", preis: 1.1e9, gut: "Die Zulassung ist durch, sie wird nächste Woche veröffentlicht.", schlecht: "Die Zulassung sollte dieses Jahr kommen. Das hieß es letztes Jahr auch.", ausGut: "Die Zulassung kommt, der halbe Kontinent bestellt.", ausSchlecht: "Die Behörde sagt Nein." },
  { id: "hafen", firma: "Porto Leixões Terminal", was: "ist der modernste Hafen am Atlantik", preis: 2.6e9, gut: "Eine große Reederei verlegt ihre Route hierher. Ich weiß das, weil es meine ist.", schlecht: "Es fehlt nur noch eine große Reederei. Ich telefoniere jeden Tag.", ausGut: "Die Reederei kommt, der Umschlag verdoppelt sich.", ausSchlecht: "Die Reederei bleibt in Rotterdam. Der Hafen steht halb leer." },
  { id: "akku", firma: "Voltano", was: "baut Akkus, die in fünf Minuten laden", preis: 1.6e9, gut: "Zwei Autobauer haben getestet. Einer hat schon unterschrieben.", schlecht: "Im Labor laden sie in fünf Minuten. Im Winter noch nicht.", ausGut: "Drei Autobauer bestellen, einer kauft gleich die ganze Firma.", ausSchlecht: "Die Akkus versagen bei Kälte. Der Rest ist Patentstreit." },
  { id: "verlag", firma: "Kompass Medien", was: "gehören 60 Fachzeitschriften und ihre Datenbanken", preis: 640e6, gut: "Vergiss die Zeitschriften. Die Datenbanken kauft jede Kanzlei der Welt.", schlecht: "Papier ist schwierig. Aber irgendwer muss es ja lesen.", ausGut: "Ein Datenkonzern aus Toronto kauft die Datenbanken.", ausSchlecht: "Die Leser sterben aus, die Datenbanken gehören am Ende der Bank." },
];

export const SPITZEN = [
  "„{firma}? Das ist keine Firma, das ist ein Hobby.“",
  "„Wer so wächst wie {firma}, hat entweder Glück oder kreative Buchhalter.“",
  "„Nette Leute dort. Mehr fällt mir zu {firma} nicht ein.“",
  "„In fünf Jahren wird niemand mehr wissen, was {firma} gemacht hat.“",
];
