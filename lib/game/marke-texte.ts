// Wer deinen Namen haben will. Zu jeder Anfrage gehört ein Hinweis, der sich ändert, je nachdem, ob sie sauber ist.

export interface Anfrage {
  id: string;
  von: string;
  firma: string;
  female: boolean;
  titel: string;
  text: string;
  /** Der Satz im Gespräch, wenn alles stimmt, und wenn nicht. */
  gut: string;
  schlecht: string;
  /** Was die Prüfung ergibt. */
  geprueftGut: string;
  geprueftSchlecht: string;
  /** Die Schlagzeile, wenn es schiefgeht. */
  zeile: string;
  /** Was nach einem Jahr daraus geworden ist. */
  erfolg: string;
}

export const ANFRAGEN: Anfrage[] = [
  {
    id: "uhr",
    von: "Henriette Falk",
    firma: "Falk Zeitmesser",
    female: true,
    titel: "Eine Uhr mit deinem Zeichen",
    text: "500 Stück im Jahr, dein Zeichen auf dem Zifferblatt, 14.000 € das Stück.",
    gut: "„Die Werke bauen wir selbst, in Glashütte. Kommen Sie vorbei, die Werkstatt ist offen.“",
    schlecht: "„Die Werke kommen aus Europa. Woher genau, möchten wir ungern in den Vertrag schreiben.“",
    geprueftGut: "Die Werkstatt gibt es, und die Uhren laufen. Drei Händler haben schon vorbestellt.",
    geprueftSchlecht: "Die Werke kosten 90 € und kommen aus einer Fabrik, die auch Werbegeschenke baut.",
    zeile: "Luxusuhr mit Billigwerk: Käufer wollen ihr Geld zurück",
    erfolg: "Die erste Auflage war in neun Tagen weg. Ein Museum hat Nummer 1 gekauft.",
  },
  {
    id: "schule",
    von: "Prof. Aurel Wendt",
    firma: "Hochschule am Elbufer",
    female: false,
    titel: "Ein Studiengang trägt deinen Namen",
    text: "Zwei Jahre, 80 Plätze, dein Name auf jedem Zeugnis.",
    gut: "„Die Lehrpläne prüft das Land, die Ergebnisse stehen im Netz. Sie dürfen jede Vorlesung besuchen.“",
    schlecht: "„Die Zulassung ist beantragt. Die ersten Studierenden haben trotzdem schon bezahlt.“",
    geprueftGut: "Zugelassen, gute Noten, und neun von zehn finden sofort eine Stelle.",
    geprueftSchlecht: "Es gibt keine Zulassung. 60 Leute haben 18.000 € für ein Zeugnis bezahlt, das nichts gilt.",
    zeile: "Studierende stehen ohne Abschluss da",
    erfolg: "Der erste Jahrgang ist fertig. Elf davon arbeiten jetzt in deinen Firmen.",
  },
  {
    id: "hotel",
    von: "Tarek Nassar",
    firma: "Nassar Hotels",
    female: false,
    titel: "Eine Suite, die nach dir heißt",
    text: "In zwölf Häusern bekommt die beste Suite deinen Namen und dein Zeichen.",
    gut: "„Jede Suite nehmen Sie selbst ab. Gefällt sie Ihnen nicht, bauen wir um.“",
    schlecht: "„In einigen Häusern wird noch umgebaut. Die Schilder würden wir gern schon anbringen.“",
    geprueftGut: "Zwölf fertige Suiten, sehr gute Bewertungen, pünktliche Zahlungen.",
    geprueftSchlecht: "Vier der zwölf Häuser sind Baustellen, und zwei Handwerker warten seit Monaten auf ihr Geld.",
    zeile: "Gäste zahlen 1.800 € für eine Suite auf der Baustelle",
    erfolg: "Die Suiten sind bis zum Sommer ausgebucht. Zwei Geschäftspartner haben dort übernachtet.",
  },
  {
    id: "getraenk",
    von: "Kira Lund",
    firma: "Volt & Co.",
    female: true,
    titel: "Dein Name auf einem Energydrink",
    text: "In 9.000 Supermärkten, mit deinem Gesicht auf der Dose.",
    gut: "„Koffein wie in einem Espresso, steht groß auf der Dose. Verkauft wird erst ab 16.“",
    schlecht: "„Die Werbung läuft vor allem dort, wo Jugendliche sind. Da wächst der Markt.“",
    geprueftGut: "Die Rezeptur ist harmlos, und die Altersgrenze hält der Handel ein.",
    geprueftSchlecht: "Eine Dose hat so viel Koffein wie vier Espressi, und die Werbung zielt auf Vierzehnjährige.",
    zeile: "Schüler kippen nach Energydrink um",
    erfolg: "Die Dose ist überall. Ernst nehmen dich manche seitdem etwas weniger, kennen tun dich alle.",
  },
  {
    id: "wohnen",
    von: "Dietmar Kroll",
    firma: "Kroll Wohnbau",
    female: false,
    titel: "Ein Wohnhaus mit deinem Namen am Dach",
    text: "140 Wohnungen, verkauft über deinen Namen. Gebaut wird von anderen.",
    gut: "„Baugenehmigung liegt vor, die Bank zahlt nach Baufortschritt. Käufer zahlen erst bei Übergabe.“",
    schlecht: "„Die Käufer zahlen heute alles. Mit dem Geld bauen wir dann.“",
    geprueftGut: "Genehmigt, finanziert, und der Bauleiter hat zwanzig solcher Häuser fertig gebaut.",
    geprueftSchlecht: "Das Geld der Käufer ist schon in ein anderes Projekt geflossen. Der Bau hat nie begonnen.",
    zeile: "140 Familien warten auf ihre Wohnung",
    erfolg: "Das Haus steht, dein Name leuchtet über der Stadt, und die Mieten daneben steigen.",
  },
  {
    id: "mode",
    von: "Elisa Conti",
    firma: "Sartoria Conti",
    female: true,
    titel: "Anzüge aus deiner Hand",
    text: "Eine kleine Linie, Maß genommen in Mailand, dein Zeichen im Futter.",
    gut: "„Meine Leute nähen hier im Haus, seit 1961. Ich zeige Ihnen gern die Lohnzettel.“",
    schlecht: "„Genäht wird bei Partnern. Die Preise dort sind unschlagbar, fragen Sie lieber nicht.“",
    geprueftGut: "Elf Schneider, faire Löhne, ein Jahr Wartezeit. Genau so sieht gute Arbeit aus.",
    geprueftSchlecht: "Genäht wird nachts in einem Keller, für drei Euro die Stunde.",
    zeile: "Drei Euro die Stunde für den Anzug der Chefs",
    erfolg: "Auf zwei Hauptversammlungen saß man dir in deinen eigenen Anzügen gegenüber.",
  },
  {
    id: "stadion",
    von: "Jörg Pahl",
    firma: "SV Hansa 04",
    female: false,
    titel: "Das Stadion soll nach dir heißen",
    text: "38.000 Plätze, jedes zweite Wochenende im Fernsehen.",
    gut: "„Wir haben die Fans gefragt. 71 % sind dafür, wenn der alte Name der Kurve bleibt.“",
    schlecht: "„Die Fans wissen noch nichts davon. Das erklären wir ihnen nach der Unterschrift.“",
    geprueftGut: "Die Abstimmung gab es wirklich, und der Verein zahlt seine Rechnungen.",
    geprueftSchlecht: "Zwei Fanverbände haben schon Protest angekündigt, falls der Name fällt.",
    zeile: "38.000 pfeifen den neuen Stadionnamen aus",
    erfolg: "Beim Pokalabend stand dein Name neun Millionen Mal im Bild.",
  },
  {
    id: "app",
    von: "Bao Tran",
    firma: "Kapitalkompass",
    female: false,
    titel: "Eine Geld-App mit deiner Empfehlung",
    text: "Tipps zum Sparen, unterschrieben mit deinem Namen.",
    gut: "„Wir verdienen an der Monatsgebühr, sonst an nichts. Das steht auf der ersten Seite.“",
    schlecht: "„Umsonst für die Nutzer. Wir verdienen, wenn sie oft handeln, aber das merkt kaum jemand.“",
    geprueftGut: "Klare Preise, keine versteckten Gebühren, von der Aufsicht zugelassen.",
    geprueftSchlecht: "Die App drängt Anfänger in riskante Wetten und kassiert an jeder mit.",
    zeile: "Sparer verlieren Geld mit der App des Milliardärs",
    erfolg: "200.000 Leute sparen damit. Einige schreiben dir, dass es ihr erstes Depot ist.",
  },
];
