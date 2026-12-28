import type { EigenId } from "./wohnen";

// Dein eigenes Haus, selbst gebaut: Bauplätze, Stile, Räume, Fälle auf der Baustelle und der Rundgang
// durch den Rohbau. Nur Text und Zahlen; die Regeln stehen in villa.ts.

export type Stil = "beton" | "stein" | "weiss";
export type RaumExtra = "speise" | "spa" | "gaeste" | "saal" | "garage" | "heli" | "pool";
export type FestArt = "nachbarn" | "partner" | "presse";
export type Stelle = "dach" | "fenster" | "terrasse" | "treppe" | "keller";

export interface Platzwahl {
  name: string;
  preis: number;
  /** So viele besondere Räume passen auf das Grundstück. */
  raeume: number;
  reiz: string;
  haken: string;
  /** Faktor auf den Wert des fertigen Hauses. */
  wert: number;
  monate: number;
  /** Faktor auf die Baukosten. */
  bau: number;
}

export interface OrtDef {
  id: EigenId;
  ort: string;
  text: string;
  bringt: string;
  passt: Record<Stil, number>;
  plaetze: [Platzwahl, Platzwahl];
}

export const ORTE: OrtDef[] = [
  {
    id: "elbe",
    ort: "Hamburg, Elbchaussee",
    text: "Hinter dem Garten ziehen die Containerschiffe vorbei. Nach Bremen, Hannover und Berlin ist es nicht weit.",
    bringt: "Termine im Norden kosten keinen Reisetag.",
    passt: { beton: 0.05, stein: 0, weiss: 0.02 },
    plaetze: [
      { name: "Alter Kapitänsgarten", preis: 8_400_000, raeume: 4, reiz: "Alte Buchen und ein eigener Zugang zum Elbstrand.", haken: "Die Buchen stehen unter Schutz. Das kostet zwei Monate.", wert: 1.04, monate: 2, bau: 1 },
      { name: "Hang in Blankenese", preis: 6_900_000, raeume: 3, reiz: "Von jedem Zimmer sieht man den Fluss.", haken: "Schmal und steil: weniger Platz, teurere Fundamente.", wert: 1.07, monate: 0, bau: 1.06 },
    ],
  },
  {
    id: "kueste",
    ort: "Port d’Andratx, Mallorca",
    text: "Kalkfelsen, Pinien und das Meer bis zum Horizont. Von Mai bis September trifft sich hier halb Europa.",
    bringt: "Termine in Spanien liegen vor der Tür, und die Nachbarn kennen jeden Investor am Mittelmeer.",
    passt: { beton: 0.01, stein: 0.03, weiss: 0.06 },
    plaetze: [
      { name: "Klippe über der Bucht", preis: 9_800_000, raeume: 3, reiz: "Nichts zwischen dir und dem Wasser.", haken: "Der Bagger muss in den Fels: teurer und einen Monat länger.", wert: 1.1, monate: 1, bau: 1.08 },
      { name: "Pinienhain mit Meerblick", preis: 7_200_000, raeume: 5, reiz: "Schatten, Ruhe und viel Platz.", haken: "Zweite Reihe. Beim Verkauf zahlt niemand den Preis der Klippe.", wert: 1, monate: 0, bau: 1.02 },
    ],
  },
  {
    id: "hang",
    ort: "Kitzbühel, Tirol",
    text: "Sonne bis in den Abend und die Berge gegenüber. Im Januar ist hier jeder, der etwas zu verkaufen hat.",
    bringt: "Termine in München, Salzburg und Tirol kosten keinen Reisetag.",
    passt: { beton: -0.02, stein: 0.07, weiss: -0.04 },
    plaetze: [
      { name: "Sonnberg", preis: 8_900_000, raeume: 4, reiz: "Der begehrteste Hang im Tal.", haken: "Im Winter kommt kein Lkw hinauf: drei Monate länger.", wert: 1.08, monate: 3, bau: 1.1 },
      { name: "Waldrand in Aurach", preis: 5_600_000, raeume: 5, reiz: "Groß, still und nur zehn Minuten vom Ort.", haken: "Schattig. Käufer handeln später am Preis.", wert: 0.98, monate: 0, bau: 1.06 },
    ],
  },
];

export interface StilDef {
  id: Stil;
  name: string;
  von: string;
  text: string;
  bringt: string;
  nachteil: string;
  bau: number;
  monate: number;
  unterhalt: number;
}

export const STILE: StilDef[] = [
  { id: "beton", name: "Sichtbeton und Marmor", von: "Ines Aumont", text: "Zwei Betonrahmen, die über dem Garten schweben, dahinter Marmor und Glas.", bringt: "Architekturmagazine berichten jedes Jahr darüber: mehr Ruf.", nachteil: "10 % teurer, und die Nachbarn finden es kühl.", bau: 1.1, monate: 1, unterhalt: 1 },
  { id: "stein", name: "Naturstein und Holz", von: "Jonas Halden", text: "Mauern aus Stein, Dächer aus Schiefer, innen warmes Holz.", bringt: "Die Nachbarn mögen es sofort, und der Unterhalt ist 15 % niedriger.", nachteil: "Handarbeit: zwei Monate länger.", bau: 1, monate: 2, unterhalt: 0.85 },
  { id: "weiss", name: "Weißer Putz und Glas", von: "Sofie Kranz", text: "Klare weiße Flächen, Fenster vom Boden bis zur Decke.", bringt: "8 % billiger und einen Monat schneller fertig.", nachteil: "Viel Glas will geputzt und gekühlt werden: 15 % mehr Unterhalt.", bau: 0.92, monate: -1, unterhalt: 1.15 },
];

export interface RaumDef {
  id: RaumExtra;
  name: string;
  text: string;
  kosten: number;
  unterhalt: number;
}

/** Was in dein Haus kommt. Jeder Raum wirkt, solange du dort wohnst. */
export const RAEUME: RaumDef[] = [
  { id: "speise", name: "Speisesaal mit Weinkeller", text: "Deine Gäste kommen besser gelaunt an den Tisch, und im Keller ist Platz für 600 Flaschen.", kosten: 1_300_000, unterhalt: 900 },
  { id: "spa", name: "Spa und Trainingsraum", text: "Ein Abend Sport bringt mehr, und du verlierst im Monat weniger Form.", kosten: 1_600_000, unterhalt: 2_100 },
  { id: "gaeste", name: "Gästehaus", text: "Wer nach dem Essen bleiben kann, bleibt dir näher: gute Abende wirken um die Hälfte stärker.", kosten: 2_200_000, unterhalt: 1_800 },
  { id: "saal", name: "Sitzungssaal", text: "Kommt dein Team zur Quartalsrunde zu dir, steigt sein Vertrauen, als wärst du hingefahren.", kosten: 1_100_000, unterhalt: 500 },
  { id: "garage", name: "Tiefgarage", text: "18 statt 10 Stellplätze.", kosten: 1_800_000, unterhalt: 700 },
  { id: "heli", name: "Hubschrauberlandeplatz", text: "Jeder Flug mit dem Hubschrauber kostet 30 % weniger.", kosten: 900_000, unterhalt: 600 },
  { id: "pool", name: "Garten mit Infinity-Pool", text: "Zum Sommerfest kommen drei Gäste mehr, und alle bleiben länger.", kosten: 1_400_000, unterhalt: 1_600 },
];

export interface FallWahl {
  label: string;
  text: string;
  /** Anteil an den Baukosten. */
  geld?: number;
  monate?: number;
  guete?: number;
  naehe?: number;
  ruf?: number;
  /** Mit dieser Chance geht es schief und kostet dann so viel mehr. */
  risiko?: { chance: number; geld: number; monate?: number; text: string };
  danach: string;
}
export interface VillaFall {
  id: string;
  teil: 1 | 2;
  nur?: EigenId;
  stil?: Stil;
  titel: string;
  wer: string;
  text: string;
  wahl: [FallWahl, FallWahl, FallWahl];
}

export const FAELLE: VillaFall[] = [
  {
    id: "fund",
    teil: 1,
    titel: "Scherben in der Baugrube",
    wer: "Polier Murat Demir",
    text: "Der Bagger hat eine alte Mauer freigelegt, dazu Scherben. Zwei Arbeiter haben schon Fotos gemacht.",
    wahl: [
      { label: "Das Amt anrufen", text: "Zwei Monate Pause. Dafür ist es sauber, und die Zeitung schreibt freundlich.", monate: 2, ruf: 1, danach: "Die Archäologen haben einen Töpferofen geborgen. Eine Scheibe im Boden der Halle zeigt ihn." },
      { label: "Eine Notgrabung bezahlen", text: "Kostet 3 % mehr, dauert nur ein paar Tage.", geld: 0.03, danach: "Zwölf Studierende haben eine Woche lang gegraben. Dann ging es weiter." },
      { label: "Weiterbaggern", text: "Kostet nichts. Kommt es heraus, steht der Bau still.", risiko: { chance: 0.5, geld: 0.06, monate: 3, text: "Ein Foto ist beim Denkmalamt gelandet. Baustopp und Bußgeld." }, danach: "Niemand hat etwas gesagt." },
    ],
  },
  {
    id: "vorkasse",
    teil: 1,
    titel: "Die Baufirma will vorab Geld",
    wer: "Bauleiterin Petra Lindner",
    text: "Der Stahl ist teurer geworden. Die Firma bittet um eine Anzahlung auf die nächste Rate.",
    wahl: [
      { label: "Gegen Bürgschaft zahlen", text: "Die Bankbürgschaft kostet 1 %, dafür bist du sicher.", geld: 0.01, danach: "Die Bank bürgt, der Stahl ist da." },
      { label: "Einfach überweisen", text: "Bringt dir einen Monat. Geht die Firma pleite, ist das Geld weg.", monate: -1, risiko: { chance: 0.25, geld: 0.09, monate: 1, text: "Die Firma ist zahlungsunfähig. Deine Anzahlung steckt in der Insolvenz." }, danach: "Der Stahl kam eine Woche früher als geplant." },
      { label: "Ablehnen", text: "Du hältst dich an den Vertrag. Es dauert einen Monat länger.", monate: 1, danach: "Die Firma hat den Stahl selbst bezahlt, etwas später." },
    ],
  },
  {
    id: "blick",
    teil: 1,
    titel: "„Sie nehmen mir den Blick“",
    wer: "Deine künftige Nachbarin",
    text: "Seit dreißig Jahren trinkt sie auf ihrer Terrasse Kaffee. Dein Rohbau steht jetzt genau davor.",
    wahl: [
      { label: "Den Flügel absenken", text: "Kostet 4 % und einen Monat. Die Nachbarschaft vergisst dir das nicht.", geld: 0.04, monate: 1, naehe: 14, danach: "Der linke Flügel liegt jetzt einen halben Meter tiefer. Sie hat Kuchen gebracht." },
      { label: "Ihr Bäume schenken", text: "Kostet 0,5 %. Ein freundlicher Kompromiss.", geld: 0.005, naehe: 4, danach: "Drei alte Kiefern stehen zwischen euren Häusern. Sie schaut lieber auf Bäume als auf Beton." },
      { label: "Auf die Genehmigung verweisen", text: "Kostet nichts. Man merkt sich das hier.", naehe: -12, danach: "Sie grüßt nicht mehr." },
    ],
  },
  {
    id: "fels",
    teil: 1,
    nur: "kueste",
    titel: "Der Fels gibt nicht nach",
    wer: "Polier Murat Demir",
    text: "Unter dem rechten Flügel liegt härterer Kalk als gedacht. Der Meißel schafft einen Meter am Tag.",
    wahl: [
      { label: "Sprengen lassen", text: "Kostet 3 %, eine Nacht Lärm, die Nachbarn sind verärgert.", geld: 0.03, naehe: -6, danach: "Um 22 Uhr hat es einmal gerumst. Der Fels ist weg." },
      { label: "Weiter meißeln", text: "Zwei Monate länger.", monate: 2, danach: "Nach acht Wochen war der letzte Block draußen." },
      { label: "Den Fels im Haus lassen", text: "Kostet 1,5 %. Er wird Teil des Wohnzimmers.", geld: 0.015, guete: 8, danach: "Der Kalkfelsen ragt jetzt durch die Wand ins Wohnzimmer. Alle fassen ihn an." },
    ],
  },
  {
    id: "lieferung",
    teil: 2,
    titel: "Der Naturstein hat die falsche Farbe",
    wer: "Bauleiterin Petra Lindner",
    text: "Bestellt war warmes Weiß, geliefert wurde ein Block mit grauen Adern. Vierzig Tonnen liegen im Hof.",
    wahl: [
      { label: "Zurückschicken", text: "Zwei Monate warten, dafür genau das, was du wolltest.", monate: 2, guete: 8, danach: "Der neue Block ist perfekt." },
      { label: "Behalten und Rabatt nehmen", text: "Du sparst 2 %. Ganz glücklich wirst du damit nicht.", geld: -0.02, guete: -6, danach: "Man gewöhnt sich an das Grau." },
      { label: "Selbst in den Steinbruch fahren", text: "Kostet 1,5 %. Du suchst den Block aus und siehst, was du bekommst.", geld: 0.015, guete: 10, danach: "Du hast eine Stunde im Steinbruch gestanden und auf einen Block gezeigt. Er liegt jetzt in deiner Halle." },
    ],
  },
  {
    id: "drohne",
    teil: 2,
    titel: "Eine Drohne über dem Rohbau",
    wer: "Redaktion der Abendpost",
    text: "Ein Fotograf hat dein Haus von oben aufgenommen. Morgen soll es auf Seite drei stehen, mit Grundriss.",
    wahl: [
      { label: "Zur Baustelle einladen", text: "Du führst sie herum und erzählst selbst. Bringt Ruf, die Nachbarn mögen den Rummel nicht.", ruf: 2, naehe: -5, danach: "„So wohnt Erfolg“ stand darüber. Es hätte schlimmer kommen können." },
      { label: "Den Anwalt schicken", text: "Kostet 1 %. Der Artikel erscheint ohne Bilder.", geld: 0.01, danach: "Seite drei zeigte einen Bauzaun." },
      { label: "Nichts tun", text: "Kostet nichts. Mit etwas Pech schreibt die Zeitung „Protzbau“.", risiko: { chance: 0.5, geld: 0, text: "„Protzbau“ steht in der Überschrift. Ruf −2." }, danach: "Am selben Tag trat ein Minister zurück. Niemand hat dein Haus gesehen." },
    ],
  },
  {
    id: "scheiben",
    teil: 2,
    titel: "Die Scheiben passen nicht durch die Straße",
    wer: "Bauleiterin Petra Lindner",
    text: "Jede ist sechs Meter breit. An der letzten Kurve geht es nicht weiter.",
    wahl: [
      { label: "Mit dem Hubschrauber", text: "Kostet 2,5 %, an einem Vormittag erledigt.", geld: 0.025, danach: "Das halbe Viertel stand am Zaun und hat gefilmt." },
      { label: "Kleinere Scheiben", text: "Kostet nichts. Der große Blick hat danach Streben.", guete: -8, danach: "Zwei Streben. Du siehst sie jeden Morgen." },
      { label: "Nachts mit Sperrung", text: "Kostet 0,8 % und einen Monat Papierkram. Die Nachbarn schlafen schlecht.", geld: 0.008, monate: 1, naehe: -4, danach: "Um vier Uhr früh war die letzte Scheibe drin." },
    ],
  },
  {
    id: "streit",
    teil: 2,
    titel: "Zwei Meister, ein Badezimmer",
    wer: "Polier Murat Demir",
    text: "Der Elektriker hat geschlitzt, wo der Fliesenleger gestern fertig war. Seitdem arbeitet keiner von beiden.",
    wahl: [
      { label: "Beide an einen Tisch", text: "Du fährst hin und hörst zu. Kostet nichts, klappt aber nicht immer.", risiko: { chance: 0.35, geld: 0.01, monate: 1, text: "Der Fliesenleger ist gegangen, ein neuer musste her." }, danach: "Nach zwei Kaffee haben sie den Plan zusammen neu gezeichnet." },
      { label: "Beiden den Schaden zahlen", text: "Kostet 1,2 %. Morgen geht es weiter.", geld: 0.012, danach: "Beide sind zufrieden, und beide wissen jetzt, dass du zahlst." },
      { label: "Den Elektriker austauschen", text: "Einen Monat länger. Der Neue arbeitet sauberer.", monate: 1, guete: 5, danach: "Die neue Elektrikerin hat gleich drei Fehler ihres Vorgängers gefunden." },
    ],
  },
];

export interface StelleDef {
  id: Stelle;
  name: string;
  /** Lage im Bild des Rohbaus in Prozent. */
  x: number;
  y: number;
  hinweis: string;
  mangel: string;
  gut: string;
  spaeter: string;
}

/** Fünf Stellen im Rohbau. Zwei davon haben einen Mangel, der Polier verrät sich bei einer. */
export const STELLEN: StelleDef[] = [
  { id: "dach", name: "Flachdach", x: 72, y: 22, hinweis: "„Aufs Dach kommen wir heute nicht mehr, die Leiter ist weg.“", mangel: "Die Abdichtung endet eine Handbreit vor der Kante.", gut: "Die Folie ist sauber verschweißt, das Wasser läuft ab.", spaeter: "Regen läuft durch die Decke des Schlafzimmers. Die Abdichtung am Dach endete zu früh." },
  { id: "fenster", name: "Große Fensterfront", x: 60, y: 37, hinweis: "„Die Scheiben kamen gestern, wir haben uns ein bisschen beeilt.“", mangel: "Zwei Anker fehlen. Beim ersten Sturm würde die Scheibe wandern.", gut: "Alle Anker sitzen, die Fugen sind gleichmäßig.", spaeter: "Im Herbststurm ist eine Scheibe aus dem Rahmen gerutscht. Zwei Anker haben gefehlt." },
  { id: "terrasse", name: "Obere Terrasse", x: 33, y: 34, hinweis: "„Auf der Terrasse stand nach dem Regen etwas Wasser, das trocknet schon.“", mangel: "Das Gefälle zeigt zum Haus statt nach außen.", gut: "Eine Murmel rollt nach außen. So soll es sein.", spaeter: "Das Wasser von der Terrasse steht im Wohnzimmer. Das Gefälle zeigte zum Haus." },
  { id: "treppe", name: "Treppenhaus", x: 48, y: 57, hinweis: "„An der Treppe hat der Lehrling betoniert, sieht doch gut aus.“", mangel: "Im Beton klingt es hohl. Zwei Stufen sind ohne Stahl.", gut: "Fester Beton, gerade Kanten.", spaeter: "In der Treppe sind Risse. Zwei Stufen müssen neu gegossen werden." },
  { id: "keller", name: "Kellerwand", x: 26, y: 66, hinweis: "„Unten riecht es etwas feucht, das ist bei Neubauten normal.“", mangel: "Ein Riss, so lang wie ein Arm, und er ist nass.", gut: "Trocken und glatt.", spaeter: "Der Keller steht zehn Zentimeter unter Wasser. Der Riss war schon im Rohbau da." },
];

export const FESTE: Record<FestArt, { name: string; text: string; preis: number }> = {
  nachbarn: { name: "Grillabend mit den Nachbarn", text: "Ihr kennt euch vom ersten Tag an. Die nächsten Abende beginnen herzlicher.", preis: 18_000 },
  partner: { name: "Empfang für Geschäftspartner", text: "Fünf Kontakte aus deinem Netzwerk werden wärmer.", preis: 65_000 },
  presse: { name: "Große Eröffnung mit Presse", text: "Alle reden darüber: mehr Bekanntheit und Ruf. Die Nachbarn hätten es gern ruhiger.", preis: 140_000 },
};
