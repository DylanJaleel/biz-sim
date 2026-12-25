import type { ModellId } from "./modell";

// Junge Leute mit eigener Firma. Aus Ideen, Namen und Beweggründen entsteht jede Person fest aus ihrer
// Nummer, so gehen dem Spiel auch nach zwanzig Jahren die Gesichter nicht aus. Regeln: talente.ts.

export type Motiv = "bauen" | "welt" | "sicherheit" | "name" | "freiheit";

export interface MotivDef {
  id: Motiv;
  /** Was die Person wirklich will, sobald du es weißt. */
  will: string;
  /** Das Argument, das nur bei ihr zieht. */
  argument: string;
  argumentText: string;
  /** Drei Spuren: im Gespräch, aus der Presse, aus dem Umfeld. {er} und {ihm} werden ersetzt. */
  spuren: [string, string, string];
}

export const MOTIVE: MotivDef[] = [
  {
    id: "bauen", will: "die beste Technik der Welt bauen", argument: "Alles, was du zum Bauen brauchst",
    argumentText: "Rechenzentrum, Labor und zehn der besten Leute im Land. Niemand redet hinein, bis es fertig ist.",
    spuren: [
      "Zehn Minuten redet ihr über die Firma, zwei Stunden über die Technik. Beim Thema Geld schaut {er} aufs Handy.",
      "In jedem Interview sagt {er} dasselbe: Es fehlt nicht an Ideen, es fehlt an Rechnern und guten Leuten.",
      "Ein früherer Kollege erzählt: „Hat einmal einen Preis nicht abgeholt, weil gerade ein Versuch lief.“",
    ],
  },
  {
    id: "welt", will: "in zwanzig Ländern gleichzeitig starten", argument: "Unsere Wege in zwanzig Länder",
    argumentText: "Vertrieb, Verträge und Büros stehen schon. Was allein acht Jahre dauert, geht mit uns in einem.",
    spuren: [
      "An der Wand hängt eine Weltkarte mit Nadeln. Nur drei stecken in Deutschland, und auf die schaut {er} nie.",
      "Eine Zeitung zitiert: „Wer in diesem Geschäft Zweiter in Europa ist, ist in fünf Jahren weg.“",
      "Aus dem Team hörst du, dass gerade alle Portugiesisch und Polnisch lernen. Bezahlt hat es die Firma.",
    ],
  },
  {
    id: "sicherheit", will: "die Familie absichern und wieder schlafen", argument: "Ein großer Teil sofort und in bar",
    argumentText: "Das meiste Geld kommt am Tag der Unterschrift. Was danach passiert, ändert daran nichts mehr.",
    spuren: [
      "Du fragst nach dem nächsten Jahr. {er} erzählt vom Haus der Eltern, auf dem noch ein Kredit für die Firma liegt.",
      "Ein Porträt beschreibt drei Jahre ohne Gehalt und ein Kind, das im Büro schlafen lernte.",
      "Jemand aus dem Umfeld sagt: „Nach außen mutig. Nachts rechnet {er} nach, wie lange es noch reicht.“",
    ],
  },
  {
    id: "name", will: "zeigen, dass {er} es kann, und dafür gesehen werden", argument: "Dein Name an der Tür",
    argumentText: "Eine eigene Sparte mit deinem Namen, ein Platz in der ersten Reihe und dein Gesicht beim nächsten Zahlentag.",
    spuren: [
      "Beiläufig fallen vier Auszeichnungen. Bei der fünften, die jemand anders bekam, wird es still.",
      "Auf dem Titelbild lächelt {er} neben einem bekannten Konzernchef. Das Heft liegt im Büro gleich dreimal aus.",
      "Eine Studienfreundin verrät: „Der Professor hat damals gesagt, daraus wird nichts. Das sitzt noch.“",
    ],
  },
  {
    id: "freiheit", will: "selbst bestimmen, ohne jede Woche zu berichten", argument: "Wir reden zweimal im Jahr",
    argumentText: "Eigenes Budget, eigene Regeln, eigenes Büro. Wir sprechen im Frühjahr und im Herbst, sonst stört dich niemand.",
    spuren: [
      "Dreimal fällt das Wort „Konzern“, jedes Mal wie eine Krankheit. Ein Angebot mit acht Berichtslinien hat {er} zerrissen.",
      "Vor zwei Jahren schrieb eine Zeitung über den Streit mit dem ersten Investor. Es ging um wöchentliche Berichte.",
      "Ein Mitgründer sagt: „Wer {ihm} etwas vorschreibt, bekommt das Gegenteil. Wer fragt, bekommt alles.“",
    ],
  },
];

export interface Idee {
  sector: string;
  modell: ModellId;
  was: string;
  namen: [string, string];
}

export const IDEEN: Idee[] = [
  { sector: "Software für Firmen", modell: "ki", was: "Eine KI, die Verträge schneller liest als jede Kanzlei", namen: ["Paragraf Null", "Lexwerk"] },
  { sector: "Finanzen", modell: "finanz", was: "Gehalt jeden Tag statt einmal im Monat", namen: ["Tagwerk Pay", "Heutgeld"] },
  { sector: "Energie", modell: "technik", was: "Batterien aus Salz statt aus Lithium", namen: ["Salzstrom", "Natrion"] },
  { sector: "Logistik", modell: "ki", was: "Lager, die sich über Nacht selbst umräumen", namen: ["Nachtregal", "Schwarmlager"] },
  { sector: "Gesundheit", modell: "ki", was: "Erkennt Hautkrebs auf einem Handyfoto", namen: ["Dermalux", "Hautklar"] },
  { sector: "Handel", modell: "markt", was: "Gebrauchte Maschinen für Werkstätten in ganz Europa", namen: ["Zweitwerk", "Maschinenmarkt 24"] },
  { sector: "Software für Firmen", modell: "ki", was: "Eine Stimme am Telefon, die man nicht von einem Menschen unterscheidet", namen: ["Hallo Emil", "Stimmwerk"] },
  { sector: "Bildung", modell: "abo", was: "Sprachen lernen im Gespräch mit einer Figur", namen: ["Plauderei", "Zungenschlag"] },
  { sector: "Mobilität", modell: "technik", was: "Lastwagen, die auf der Autobahn allein fahren", namen: ["Leitplanke", "Fernlast Null"] },
  { sector: "Finanzen", modell: "finanz", was: "Versicherungen, die man in einer Minute kündigt", namen: ["Kurzschutz", "Policio"] },
  { sector: "Lebensmittel", modell: "marke", was: "Limonade ohne Zucker, die nach Zucker schmeckt", namen: ["Brausekopf", "Süßlos"] },
  { sector: "Bau und Handwerk", modell: "ki", was: "Baupläne, die sich nach jeder Änderung selbst prüfen", namen: ["Lotrecht", "Planfest"] },
  { sector: "Energie", modell: "technik", was: "Wärme aus Rechenzentren für ganze Stadtteile", namen: ["Abwärme Eins", "Kesselfrei"] },
  { sector: "Software für Firmen", modell: "abo", was: "Buchhaltung, die sich am Monatsende selbst macht", namen: ["Belegfrei", "Kontorium"] },
  { sector: "Gesundheit", modell: "technik", was: "Ein Pflaster, das Blutwerte misst", namen: ["Pflasterpuls", "Tropfenlos"] },
  { sector: "Tourismus", modell: "markt", was: "Leere Hotelzimmer am selben Abend zum halben Preis", namen: ["Spätzimmer", "Heutnacht"] },
  { sector: "Logistik", modell: "markt", was: "Pakete, die Nachbarn mitnehmen", namen: ["Mitbring", "Nebenan Post"] },
  { sector: "Software für Firmen", modell: "ki", was: "Findet Fehler in Programmen, bevor jemand sie bemerkt", namen: ["Fehlerteufel", "Prüfstein AI"] },
  { sector: "Handel", modell: "marke", was: "Turnschuhe, die man zurückgibt und neu bekommt", namen: ["Sohlenkreis", "Rundlauf"] },
  { sector: "Lebensmittel", modell: "technik", was: "Käse ohne Kuh, gewachsen im Tank", namen: ["Kuhfrei", "Molkerei Null"] },
  { sector: "Finanzen", modell: "ki", was: "Ein Vermögensverwalter für Leute mit 50 Euro im Monat", namen: ["Kleinvieh", "Fünfzig Euro"] },
  { sector: "Bildung", modell: "ki", was: "Korrigiert Klassenarbeiten und erklärt jeden Fehler", namen: ["Rotstift", "Heftrand"] },
  { sector: "Mobilität", modell: "markt", was: "Autos im Abo, ohne Vertrag und Werkstatt", namen: ["Schlüsselbund", "Fahrwechsel"] },
  { sector: "Gesundheit", modell: "abo", was: "Dienstpläne für Krankenhäuser, bei denen niemand streitet", namen: ["Schichtfrieden", "Stationsplan"] },
  { sector: "Energie", modell: "ki", was: "Verkauft Strom aus tausend Kellern an der Börse", namen: ["Kellerkraft", "Netzflüstern"] },
  { sector: "Bau und Handwerk", modell: "markt", was: "Handwerker, die am nächsten Tag wirklich kommen", namen: ["Morgenfrüh", "Handschlag"] },
  { sector: "Software für Firmen", modell: "ki", was: "Eigene KI für Firmen, die nichts nach Amerika schicken dürfen", namen: ["Hausgeist", "Eigenkopf"] },
  { sector: "Logistik", modell: "technik", was: "Drohnen, die Blutkonserven zwischen Kliniken fliegen", namen: ["Rotflug", "Luftkurier"] },
  { sector: "Tourismus", modell: "ki", was: "Plant Reisen, die genau zu dir passen", namen: ["Fernwehr", "Koffergeist"] },
  { sector: "Handel", modell: "markt", was: "Luxusuhren, geprüft und am selben Tag bezahlt", namen: ["Unruh & Feder", "Zeitwert"] },
];

export const VORNAMEN_F = ["Anna", "Clara", "Elif", "Greta", "Ida", "Katja", "Mira", "Rosa", "Vera", "Zoe", "Leonie", "Sophie", "Nora", "Hanna", "Jasmin", "Pia", "Lena", "Selma", "Yasemin", "Miriam"];
export const VORNAMEN_M = ["Emil", "Jonas", "Kerem", "Linus", "Noah", "Paul", "Rafael", "Samuel", "Tarek", "Theo", "Viktor", "Anton", "Ben", "Davide", "Elias", "Finn", "Ilja", "Kaan", "Luca", "Max"];
export const NACHNAMEN = ["Arnold", "Bozkurt", "Czerny", "Dahlke", "Engels", "Farahani", "Gerber", "Hoang", "Iversen", "Jansen", "Karimi", "Lindemann", "Morawski", "Nguyen", "Oster", "Pauli", "Quandel", "Rossi", "Sommerfeld", "Tran", "Uhland", "Vuković", "Wendt", "Yilmaz", "Zander", "Achterberg", "Bellini", "Cordes", "Demirel", "Ehlers", "Feld", "Grabowski"];
export const ORTE = ["Berlin", "München", "Hamburg", "Köln", "Karlsruhe", "Leipzig", "Zürich", "Wien", "Heidelberg", "Aachen", "Dresden", "Freiburg"];
export const FARBEN = ["#1d4e89", "#7a3e9d", "#0f7a5a", "#b0492b", "#26323a", "#a3245b", "#5a6b1f", "#0a6c86", "#8a5a00", "#3b46a8"];
/** Wer sonst noch hinter jungen Talenten her ist. */
export const JAEGER = ["Northgate Inc.", "Rheinische Union", "Tengen Group", "Alveon SE", "Castell Kapital", "Nordwall Equity Partners"];

export interface AnliegenOption {
  label: string;
  text: string;
  /** Veränderung von Freiheit und Bindung, Tempo der Sparte im Monat. */
  freiheit: number;
  bindung: number;
  tempo: number;
  /** Laufende Kosten im Monat, als Teil des Umsatzes der Sparte (mindestens 5.000 €), und einmalig in Monatsumsätzen. */
  laufend?: number;
  einmalig?: number;
  stimmung?: number;
  /** So oft gelingt es; sonst bremst es die Sparte. */
  chance?: number;
  /** Diese Beweggründe freuen sich doppelt. */
  fuer?: Motiv[];
}
export interface Anliegen {
  id: string;
  titel: string;
  text: string;
  /** Welche Antwort gilt, wenn du dich nicht meldest. */
  sonst: number;
  options: [AnliegenOption, AnliegenOption, AnliegenOption];
}

/** {name} ist die Person, {firma} deine Firma. Was du antwortest, ergibt mit der Zeit, wie frei sie arbeitet. */
export const ANLIEGEN: Anliegen[] = [
  {
    id: "leute", titel: "{name} will zwölf eigene Leute", sonst: 2,
    text: "„Mit den Leuten aus {firma} komme ich nicht weiter. Die sind gut, aber sie arbeiten, wie man hier immer gearbeitet hat. Ich will zwölf Neue, die ich selbst aussuche.“",
    options: [
      { label: "Such sie dir aus", text: "Eigene Leute, eigene Gehälter. Im Rest der Firma wird darüber geredet.", freiheit: 12, bindung: 8, tempo: 0.012, laufend: 0.12, stimmung: -3, fuer: ["bauen", "freiheit"] },
      { label: "Sechs neue, sechs von uns", text: "Halb so teuer, und beide Seiten lernen voneinander.", freiheit: 4, bindung: 3, tempo: 0.005, laufend: 0.06 },
      { label: "Nein, mit dem Team, das da ist", text: "Kostet nichts. {name} merkt sich das.", freiheit: -8, bindung: -9, tempo: -0.004 },
    ],
  },
  {
    id: "rechner", titel: "Eine Rechnung, bei der alle schlucken", sonst: 2,
    text: "„Für die nächste Version brauche ich ein eigenes Rechenzentrum. Ich weiß, was das kostet. Ich weiß auch, was es kostet, wenn wir es nicht machen.“",
    options: [
      { label: "Bezahlen", text: "Ein großer Sprung, wenn es gelingt. Das tut es in drei von vier Fällen.", freiheit: 5, bindung: 9, tempo: 0.016, einmalig: 3, chance: 0.75, fuer: ["bauen"] },
      { label: "Mieten statt kaufen", text: "Billiger am Anfang, dafür jeden Monat.", freiheit: 0, bindung: 2, tempo: 0.007, laufend: 0.1 },
      { label: "Erst zeigen, dass es sich lohnt", text: "Drei Monate Berichte statt neuer Technik.", freiheit: -7, bindung: -8, tempo: -0.003 },
    ],
  },
  {
    id: "vorstand", titel: "Streit mit deiner Geschäftsführung", sonst: 1,
    text: "Die Geschäftsführung von {firma} beschwert sich: {name} kommt nicht in Besprechungen, stellt Leute ohne Freigabe ein und hat einen Kunden zugesagt, den niemand kannte. Der Kunde ist allerdings der größte des Jahres.",
    options: [
      { label: "Hinter {name} stellen", text: "Ab jetzt berichtet die Sparte nur noch dir. Die Geschäftsführung ist verletzt.", freiheit: 15, bindung: 10, tempo: 0.01, stimmung: -7, fuer: ["freiheit", "name"] },
      { label: "Beide an einen Tisch", text: "Ein langer Abend und klare Absprachen für beide.", freiheit: 2, bindung: 2, tempo: 0.002, stimmung: 1 },
      { label: "Die Regeln gelten für alle", text: "Die Firma atmet auf. {name} schweigt den Rest des Tages.", freiheit: -14, bindung: -12, tempo: -0.006, stimmung: 5 },
    ],
  },
  {
    id: "buehne", titel: "Die Zeitung will {name}, nicht dich", sonst: 2,
    text: "Das Wirtschaftsblatt plant eine Titelgeschichte über die Sparte. Es geht darin nur um {name}, {firma} kommt in einem Satz vor.",
    options: [
      { label: "Soll glänzen", text: "Das zieht gute Bewerber an. Und Leute, die abwerben wollen.", freiheit: 6, bindung: 7, tempo: 0.006, fuer: ["name"] },
      { label: "Nur gemeinsam mit der Firma", text: "Ein Bild mit dem ganzen Team.", freiheit: 0, bindung: 0, tempo: 0.003, stimmung: 3 },
      { label: "Keine Presse", text: "Es bleibt ruhig. Das Heft findet jemand anderen.", freiheit: -5, bindung: -6, tempo: 0 },
    ],
  },
  {
    id: "abwerben", titel: "Ein Angebot aus Amerika", sonst: 2,
    text: "{name} sagt es dir selbst: Ein Konzern aus Kalifornien bietet das Vierfache. „Ich will gar nicht weg. Aber ich will wissen, woran ich bin.“",
    options: [
      { label: "Am Erfolg der Sparte beteiligen", text: "Wächst sie, wächst der Anteil mit. Kostet dauerhaft, hält aber wirklich.", freiheit: 4, bindung: 18, tempo: 0.005, laufend: 0.08, fuer: ["sicherheit"] },
      { label: "Einmalige Zahlung", text: "Das Angebot aus Amerika ist damit vom Tisch, für dieses Jahr.", freiheit: 0, bindung: 9, tempo: 0, einmalig: 2, fuer: ["sicherheit"] },
      { label: "Auf das Wort vertrauen", text: "Du sagst, wie sehr du die Arbeit schätzt. Mehr nicht.", freiheit: 2, bindung: -8, tempo: 0 },
    ],
  },
  {
    id: "land", titel: "„Lass uns in Brasilien anfangen“", sonst: 1,
    text: "„In Deutschland dauert jede Genehmigung ein Jahr. In São Paulo könnten wir im März anfangen. Es ist riskant, aber der Markt ist zehnmal so groß.“",
    options: [
      { label: "Flieg hin und fang an", text: "Zwei von drei solchen Anfängen gelingen.", freiheit: 10, bindung: 8, tempo: 0.014, einmalig: 2, chance: 0.66, fuer: ["welt", "freiheit"] },
      { label: "Erst ein kleiner Versuch", text: "Drei Kunden, ein Büro auf Zeit.", freiheit: 3, bindung: 3, tempo: 0.005, einmalig: 0.5, fuer: ["welt"] },
      { label: "Erst hier fertig werden", text: "Weniger Risiko, weniger Schwung.", freiheit: -5, bindung: -6, tempo: -0.003 },
    ],
  },
  {
    id: "scheitern", titel: "Es hat nicht funktioniert", sonst: 1,
    text: "Ein halbes Jahr Arbeit ist weg. {name} steht vor dir und redet nichts schön: „Das war meine Entscheidung, und sie war falsch.“",
    options: [
      { label: "Weitermachen, mit neuem Budget", text: "Fehler gehören dazu. Das vergisst man dir nicht.", freiheit: 6, bindung: 15, tempo: 0.008, einmalig: 1.5, fuer: ["bauen", "sicherheit"] },
      { label: "Gemeinsam nachrechnen", text: "Zwei Tage lang, bis klar ist, woran es lag.", freiheit: -2, bindung: 5, tempo: 0.004 },
      { label: "Ab jetzt jede Ausgabe freigeben", text: "So passiert es nicht noch einmal. Viel anderes auch nicht.", freiheit: -15, bindung: -10, tempo: -0.007, stimmung: 2 },
    ],
  },
  {
    id: "zusammen", titel: "Die ganze Firma umkrempeln?", sonst: 2,
    text: "„Meine Sparte wächst, der Rest von {firma} nicht. Gib mir den Vertrieb dazu, und ich zeige euch, wie es geht.“",
    options: [
      { label: "Du bekommst ihn", text: "Mutig. Alte Vertriebsleute werden gehen.", freiheit: 14, bindung: 9, tempo: 0.011, stimmung: -8, fuer: ["name", "welt"] },
      { label: "Für ein Jahr zur Probe", text: "Beide Teams arbeiten zusammen, geführt wird getrennt.", freiheit: 5, bindung: 5, tempo: 0.006, stimmung: -2 },
      { label: "Die Sparte reicht", text: "Alles bleibt, wie es ist.", freiheit: -4, bindung: -5, tempo: 0, stimmung: 2 },
    ],
  },
];
