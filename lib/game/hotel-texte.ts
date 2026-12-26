// Texte und Zahlen zu den eigenen Hotels: Städte mit Saison, Direktion, Ausbau, Mängel, Fälle.

export type Gast = "geschaeft" | "urlaub" | "messe";
export const GAST: Record<Gast, string> = { geschaeft: "Geschäftsreisende", urlaub: "Urlauber", messe: "Messegäste" };

export interface HotelOrt {
  id: string;
  /** Üblicher Zimmerpreis und Auslastung im Jahresschnitt. */
  zimmer: number;
  auslastung: number;
  /** Nachfrage je Monat, Januar zuerst. Der Schnitt wird auf 1 gebracht. */
  saison: number[];
  gaeste: Record<Gast, number>;
  text: string;
}

export const HOTEL_ORTE: Record<string, HotelOrt> = {
  hamburg: { id: "hamburg", zimmer: 190, auslastung: 0.74, saison: [72, 78, 90, 100, 112, 114, 110, 110, 116, 108, 95, 95], gaeste: { geschaeft: 0.4, urlaub: 0.4, messe: 0.2 }, text: "Musicals, Hafen und Messen. Voll von Mai bis Oktober, im Januar still." },
  berlin: { id: "berlin", zimmer: 165, auslastung: 0.77, saison: [74, 86, 94, 102, 110, 110, 102, 104, 116, 110, 94, 98], gaeste: { geschaeft: 0.35, urlaub: 0.45, messe: 0.2 }, text: "Das ganze Jahr Betrieb, der September ist am stärksten. Die Preise bleiben niedrig, es gibt viele Betten." },
  muenchen: { id: "muenchen", zimmer: 215, auslastung: 0.76, saison: [80, 82, 90, 98, 104, 110, 108, 104, 136, 116, 86, 88], gaeste: { geschaeft: 0.4, urlaub: 0.35, messe: 0.25 }, text: "Zwei Wochen Oktoberfest zahlen den halben Herbst. Danach wird es ruhig." },
  frankfurt: { id: "frankfurt", zimmer: 185, auslastung: 0.72, saison: [88, 98, 110, 104, 106, 102, 84, 82, 118, 122, 106, 80], gaeste: { geschaeft: 0.5, urlaub: 0.1, messe: 0.4 }, text: "Banken und Messen. Im Sommer und am Wochenende schläft hier fast niemand." },
  wien: { id: "wien", zimmer: 180, auslastung: 0.78, saison: [76, 82, 92, 102, 110, 110, 102, 104, 110, 106, 94, 112], gaeste: { geschaeft: 0.25, urlaub: 0.6, messe: 0.15 }, text: "Oper, Bälle und Weihnachtsmärkte. Der Dezember ist so stark wie der Mai." },
  luzern: { id: "luzern", zimmer: 270, auslastung: 0.71, saison: [70, 76, 80, 92, 108, 120, 132, 134, 116, 96, 70, 106], gaeste: { geschaeft: 0.15, urlaub: 0.75, messe: 0.1 }, text: "See und Berge. Im Sommer ist jedes Bett belegt, im November keines." },
  lissabon: { id: "lissabon", zimmer: 182, auslastung: 0.78, saison: [64, 72, 88, 102, 112, 118, 120, 124, 120, 106, 90, 84], gaeste: { geschaeft: 0.2, urlaub: 0.7, messe: 0.1 }, text: "Städtereisende von März bis Oktober, viele aus den USA." },
  palma: { id: "palma", zimmer: 290, auslastung: 0.68, saison: [35, 45, 70, 96, 120, 138, 150, 152, 134, 106, 62, 42], gaeste: { geschaeft: 0.05, urlaub: 0.93, messe: 0.02 }, text: "Im August ausgebucht, im Februar leer. Der Sommer muss das ganze Jahr bezahlen." },
  newyork: { id: "newyork", zimmer: 470, auslastung: 0.82, saison: [78, 80, 92, 102, 108, 110, 100, 100, 114, 114, 104, 108], gaeste: { geschaeft: 0.45, urlaub: 0.45, messe: 0.1 }, text: "Die Stadt schläft nie, der Januar fast. Dafür sind Löhne und Erwartungen hoch." },
};

export type Service = "knapp" | "gut" | "erstklassig";
export const SERVICE: Record<Service, { name: string; text: string; kosten: number; ruf: number }> = {
  knapp: { name: "Knapp", text: "Eine Person am Empfang, Zimmer nur auf Wunsch gemacht.", kosten: -0.04, ruf: -11 },
  gut: { name: "Gut", text: "Alles, was man in der Stadt erwartet.", kosten: 0, ruf: 0 },
  erstklassig: { name: "Erstklassig", text: "Concierge, Wagenmeister, eine Nachricht mit deinem Namen auf dem Bett.", kosten: 0.055, ruf: 9 },
};

export type Name = "ohne" | "eigen" | "design" | "marriott" | "fourseasons";
export interface NameDef {
  name: string;
  text: string;
  /** Anteil vom Umsatz. */
  gebuehr: number;
  nachfrage: number;
  preis: number;
  jahre: number;
  /** Was die Marke verlangt: Zustand, Bewertung, Service. */
  zustand?: number;
  ruf?: number;
  service?: Service;
}
export const NAMEN: Record<Name, NameDef> = {
  ohne: { name: "Eigenständig", text: "Nur der Name des Hauses. Keine Gebühr, keine Hilfe.", gebuehr: 0, nachfrage: 0, preis: 0, jahre: 0 },
  eigen: { name: "Deine Marke", text: "Dein Name über der Tür. Je stärker er ist, desto voller das Haus. Ein Skandal trifft es mit.", gebuehr: 0, nachfrage: 0, preis: 0, jahre: 0 },
  design: { name: "Design Hotels", text: "Bucht Leute zu dir, die etwas Besonderes suchen. Kaum Vorschriften.", gebuehr: 0.035, nachfrage: 0.055, preis: 0.01, jahre: 3, zustand: 4 },
  marriott: { name: "Marriott", text: "200 Millionen Mitglieder sammeln Punkte. Füllt vor allem die ruhigen Monate.", gebuehr: 0.085, nachfrage: 0.15, preis: 0, jahre: 10, zustand: 3 },
  fourseasons: { name: "Four Seasons", text: "Die Gäste zahlen deutlich mehr und erwarten es auch. Fällt die Bewertung, geht die Marke.", gebuehr: 0.1, nachfrage: 0.05, preis: 0.17, jahre: 10, zustand: 5, ruf: 80, service: "erstklassig" },
};

export type AusbauId = "pool" | "club" | "bar" | "saal" | "suiten" | "gesund";
export interface AusbauDef {
  name: string;
  text: string;
  /** Anteil vom Hauswert. */
  kosten: number;
  monate: number;
  bild: string;
  /** Mehr Nachfrage je Gästegruppe, Preis, fester Umsatz, Bewertung. */
  nachfrage?: Partial<Record<Gast, number>>;
  ruhig?: number;
  preis?: number;
  zimmer?: number;
  umsatz?: number;
  /** Was vom zusätzlichen Umsatz bleibt. */
  marge?: number;
  ruf?: number;
  /** Ab dieser Bewertung wirkt es ganz, darunter zur Hälfte. */
  abRuf?: number;
}
export const AUSBAU: Record<AusbauId, AusbauDef> = {
  pool: { name: "Pool über der Stadt", text: "25 Meter unter Glas, mit Blick auf die Lichter. Urlauber buchen danach, Geschäftsleute sehen ihn nie.", kosten: 0.095, monate: 7, bild: "hotel-pool", nachfrage: { urlaub: 0.13, geschaeft: 0.02 }, preis: 0.02, ruf: 5 },
  club: { name: "Club mit Boxring", text: "Gewichte, Ring und Bar. Leute aus der Stadt zahlen jeden Monat Mitgliedsbeitrag, auch wenn das Haus leer ist.", kosten: 0.05, monate: 4, bild: "hotel-club", nachfrage: { geschaeft: 0.05 }, umsatz: 0.034, marge: 0.45, ruf: 2 },
  bar: { name: "Bar auf dem Dach", text: "Hier sitzt abends die halbe Stadt. Verdient an jedem Glas, macht das Haus bekannt.", kosten: 0.066, monate: 5, bild: "hotel-bar", nachfrage: { urlaub: 0.03, geschaeft: 0.03 }, umsatz: 0.055, marge: 0.36, ruf: 3 },
  saal: { name: "Festsaal und Tagungsräume", text: "Konferenzen am Montag, Hochzeiten am Samstag. Füllt Monate, in denen sonst niemand kommt.", kosten: 0.07, monate: 6, bild: "hotel-saal", nachfrage: { messe: 0.12, geschaeft: 0.06 }, ruhig: 0.07, umsatz: 0.03, marge: 0.4 },
  suiten: { name: "Suiten statt Zimmer", text: "Aus je drei Zimmern wird eine Suite. Weniger Betten, höherer Preis. Lohnt sich nur, wenn die Bewertung stimmt.", kosten: 0.095, monate: 6, bild: "hotel-suite", preis: 0.12, zimmer: -0.05, ruf: 3, abRuf: 82 },
  gesund: { name: "Gesundheitsetage", text: "Eine Klinik mit eigenem Eingang: Untersuchungen, Erholung nach Operationen, Wochen statt Nächte. Diese Gäste kommen zu jeder Jahreszeit.", kosten: 0.08, monate: 9, bild: "hotel-gesund", umsatz: 0.09, marge: 0.5, ruhig: 0.03, ruf: 2, abRuf: 84 },
};

export interface DirektionDef {
  id: string;
  name: string;
  figur: string;
  art: string;
  text: string;
  /** Kosten im Verhältnis zum Umsatz, Gästebewertung, Ruhe in Krisen. */
  kosten: number;
  ruf: number;
  ruhe: number;
  /** Anteil vom Normalumsatz im Jahr. */
  gehalt: number;
  macke: string;
}
export const DIREKTION: DirektionDef[] = [
  { id: "albers", name: "Friederike Albers", figur: "f1", art: "Gastgeberin", text: "Kennt nach einer Woche jeden Stammgast beim Namen.", kosten: 0.012, ruf: 8, ruhe: 0.05, gehalt: 0.012, macke: "Sagt nie Nein. Das kostet." },
  { id: "tomasi", name: "Luca Tomasi", figur: "m2", art: "Zahlenmensch", text: "Weiß morgens um sechs, wie voll das Haus in drei Wochen ist.", kosten: -0.03, ruf: -3, ruhe: 0, gehalt: 0.012, macke: "Spart zuerst dort, wo es Gäste merken." },
  { id: "okafor", name: "Grace Okafor", figur: "f5", art: "Krisenfest", text: "Hat ein Haus in Lagos durch drei Stromausfälle am Tag geführt.", kosten: 0, ruf: 3, ruhe: 0.2, gehalt: 0.014, macke: "Entscheidet manches, bevor sie dich fragt." },
  { id: "reuter", name: "Matthias Reuter", figur: "m4", art: "Alte Schule", text: "35 Jahre Grandhotel, sieben davon in der Küche.", kosten: 0.008, ruf: 6, ruhe: 0.12, gehalt: 0.013, macke: "Hält Buchungsseiten für eine Mode." },
  { id: "lindqvist", name: "Elin Lindqvist", figur: "f3", art: "Aufbauerin", text: "Hat zwei Häuser eröffnet und beide in einem Jahr gefüllt.", kosten: 0.004, ruf: 2, ruhe: 0.06, gehalt: 0.015, macke: "Wird unruhig, sobald alles läuft." },
  { id: "demir", name: "Emre Demir", figur: "m5", art: "Verkäufer", text: "Bringt sein Adressbuch mit: 40 Firmen, die jedes Jahr tagen.", kosten: -0.008, ruf: 0, ruhe: 0.03, gehalt: 0.014, macke: "Verspricht Kunden Dinge, die es noch nicht gibt." },
  { id: "marchand", name: "Colette Marchand", figur: "f6", art: "Perfektionistin", text: "Streicht mit dem Finger über Bilderrahmen. Auch in fremden Häusern.", kosten: 0.018, ruf: 11, ruhe: 0.02, gehalt: 0.016, macke: "Jede zweite Kraft kündigt im ersten Jahr." },
  { id: "sato", name: "Haruka Sato", figur: "f2", art: "Stille Beobachterin", text: "Sieht einem Gast an, ob er reden will oder schlafen.", kosten: 0.006, ruf: 7, ruhe: 0.08, gehalt: 0.014, macke: "Meldet Probleme erst, wenn sie gelöst sind." },
  { id: "quint", name: "Ruben Quint", figur: "m3", art: "Gastronom", text: "Hat drei Bars groß gemacht. Eine davon steht noch.", kosten: 0.01, ruf: 5, ruhe: 0.04, gehalt: 0.013, macke: "Denkt an die Bar zuerst und an die Betten zuletzt." },
  { id: "wieland", name: "Dorothea Wieland", figur: "f4", art: "Controllerin", text: "Kam aus der Buchhaltung und blieb am Empfang hängen.", kosten: -0.018, ruf: 1, ruhe: 0.05, gehalt: 0.012, macke: "Fragt bei jeder Blume, was sie kostet." },
  { id: "costa", name: "Rafael Costa", figur: "m6", art: "Weltbürger", text: "Spricht sieben Sprachen und duzt in allen.", kosten: 0.002, ruf: 4, ruhe: 0.1, gehalt: 0.014, macke: "Ist oft unterwegs, angeblich dienstlich." },
  { id: "bauer", name: "Hanno Bauer", figur: "m1", art: "Sanierer", text: "Holt man, wenn ein Haus Verlust macht.", kosten: -0.022, ruf: 0, ruhe: 0.1, gehalt: 0.015, macke: "Mag keine Feste. Auch keine bezahlten." },
];

/** Wo im Haus etwas nicht stimmt. Die Gäste deuten es an, bevor jemand es findet. */
export type OrtImHaus = "zimmer" | "empfang" | "kueche" | "technik";
export const ORT_IM_HAUS: Record<OrtImHaus, string> = { zimmer: "Zimmer und Flure", empfang: "Empfang und Halle", kueche: "Küche und Frühstück", technik: "Keller und Technik" };
export interface MangelDef {
  id: string;
  wo: OrtImHaus;
  hinweis: string[];
  titel: string;
  text: string;
  /** Kosten im Verhältnis zum normalen Monatsumsatz. */
  kosten: number;
}
export const MANGEL: MangelDef[] = [
  { id: "matratzen", wo: "zimmer", hinweis: ["„Schönes Haus, aber ich bin mit Rückenschmerzen abgereist.“", "„Beim nächsten Mal bringe ich mein eigenes Kissen mit.“"], titel: "Durchgelegene Matratzen", text: "Im vierten und fünften Stock liegen noch die alten. Jemand hat sie nur gewendet.", kosten: 0.22 },
  { id: "hellhoerig", wo: "zimmer", hinweis: ["„Ich kenne jetzt die Eheprobleme von Zimmer 312.“", "„Um sechs hat nebenan jemand geduscht. Ich war dabei.“"], titel: "Undichte Türen", text: "Die Dichtungen an den Zimmertüren sind hart geworden. Jedes Wort vom Flur steht im Zimmer.", kosten: 0.12 },
  { id: "schlange", wo: "empfang", hinweis: ["„Nach zehn Stunden Flug 25 Minuten in der Schlange.“", "„Zwei Leute am Tresen, einer davon am Telefon.“"], titel: "Falscher Dienstplan", text: "Die Schicht wechselt um drei. Genau dann kommen alle Gäste an.", kosten: 0.05 },
  { id: "ton", wo: "empfang", hinweis: ["„Als ich nach einem späteren Check-out fragte, wurde gelacht.“", "„Freundlich ist man hier nur zu Leuten mit teurem Koffer.“"], titel: "Der Nachtempfang", text: "Einer vom Nachtdienst behandelt Gäste nach ihren Schuhen. Alle wissen es, niemand sagt es dir.", kosten: 0.04 },
  { id: "fruehstueck", wo: "kueche", hinweis: ["„Ab halb zehn gab es noch Gurke.“", "„Das Rührei kam aus dem Karton, das schmeckt man.“"], titel: "Frühstück aus dem Karton", text: "Die Küche hat still den Lieferanten gewechselt. Die Ersparnis steckt sich jemand ein.", kosten: 0.08 },
  { id: "kalt", wo: "kueche", hinweis: ["„Das Essen aufs Zimmer war kalt. Zweimal.“", "„Für 38 Euro darf ein Burger warm sein.“"], titel: "Der lange Weg nach oben", text: "Der Speisenaufzug steht seit März. Die Teller fahren mit den Gästen.", kosten: 0.15 },
  { id: "wasser", wo: "technik", hinweis: ["„Das Wasser wird erst warm, wenn man fertig ist.“", "„Duschen nur vor sieben, danach ist es lau.“"], titel: "Zu kleine Kessel", text: "Von drei Kesseln läuft einer. Der Hausmeister hat es zweimal gemeldet, schriftlich.", kosten: 0.28 },
  { id: "luft", wo: "technik", hinweis: ["„Im Zimmer roch es wie in einem Bus.“", "„Klimaanlage aus: heiß. Klimaanlage an: laut.“"], titel: "Verstopfte Lüftung", text: "Die Filter wurden seit der Eröffnung nicht getauscht. In den Schächten liegt fingerdick Staub.", kosten: 0.18 },
];

export interface Wirkung {
  /** Anteil am normalen Monatsumsatz, positiv ist Geld für dich. */
  geld?: number;
  ruf?: number;
  /** Nachfrage in Prozent und für wie viele Monate. */
  nachfrage?: [number, number];
  treue?: number;
  bekannt?: number;
  /** Dein Name hängt daran: Es trifft auch deine Marke. */
  skandal?: 1 | 2;
}
export interface Spaeter {
  nach: number;
  chance: number;
  gut: { text: string; w: Wirkung };
  schlecht: { text: string; w: Wirkung };
}
export interface WahlDef {
  label: string;
  text: string;
  sagt: string;
  w: Wirkung;
  spaeter?: Spaeter;
}
export interface FallDef {
  id: string;
  titel: string;
  text: string;
  grund: string;
  wenn?: (x: FallLage) => boolean;
  wahl: [WahlDef, WahlDef, WahlDef];
}
/** Was für ein Fall zutreffen muss, damit er zu deinem Haus passt. */
export interface FallLage {
  saison: number;
  gaeste: Record<Gast, number>;
  ruf: number;
  zustand: number;
  service: Service;
  name: Name;
  ausbau: AusbauId[];
  treue: number;
  flaute: boolean;
  alter: number;
}

export const FAELLE: FallDef[] = [
  {
    id: "ueberbucht", titel: "34 Zimmer zu viel verkauft", text: "Für Samstag gibt es 34 Buchungen mehr als Betten.", grund: "Sonst sagen immer genug ab. Diesmal hat niemand abgesagt.", wenn: (x) => x.saison > 1.08,
    wahl: [
      { label: "Ins beste Haus der Stadt umbuchen", text: "Du zahlst Zimmer, Taxi und Abendessen.", sagt: "34 Leute schlafen besser als gebucht. Elf schreiben darüber.", w: { geld: -0.05, ruf: 2 } },
      { label: "Wer zuletzt kommt, hat Pech", text: "Geld zurück, mehr nicht.", sagt: "Um elf Uhr nachts steht eine Familie mit zwei Kindern in der Halle. Jemand filmt.", w: { geld: -0.01, ruf: -5 } },
      { label: "Anrufen und tauschen", text: "Wer freiwillig eine Woche später kommt, bekommt eine Nacht geschenkt.", sagt: "22 sagen Ja. Für die anderen findet sich etwas.", w: { geld: -0.03, ruf: 1 }, spaeter: { nach: 2, chance: 0.75, gut: { text: "Die 22 Gäste sind da und haben Freunde mitgebracht.", w: { geld: 0.04 } }, schlecht: { text: "Die geschenkten Nächte fallen auf ein ausgebuchtes Wochenende.", w: { geld: -0.03 } } } },
    ],
  },
  {
    id: "star", titel: "Eine ganze Etage für fünf Nächte", text: "Ein Weltstar geht auf Tournee. Das Management will den achten Stock, die Küche rund um die Uhr und absolute Stille.", grund: "Der Tourmanager hat hier vor Jahren einmal gut geschlafen.", wenn: (x) => x.ruf >= 74,
    wahl: [
      { label: "Zusagen, alles möglich machen", text: "Der volle Preis für 40 Zimmer. Vor der Tür stehen Fans.", sagt: "Fünf Nächte Kreischen, 40 Zimmer bezahlt, ein Foto aus dem Fenster geht um die Welt.", w: { geld: 0.16, ruf: -1, bekannt: 1 }, spaeter: { nach: 3, chance: 0.7, gut: { text: "Fans buchen jetzt genau dieses Zimmer. Die Etage hat eine Warteliste.", w: { nachfrage: [6, 8] } }, schlecht: { text: "Die Rechnung für zwei zerlegte Suiten kommt. Das Management nennt es Abnutzung.", w: { geld: -0.08 } } } },
      { label: "Nur mit Hausordnung", text: "Keine Fans in der Halle, Ruhe ab Mitternacht. Vielleicht gehen sie woanders hin.", sagt: "Sie murren und kommen trotzdem, mit der halben Mannschaft.", w: { geld: 0.09, ruf: 1 } },
      { label: "Absagen", text: "Deine Stammgäste haben für diese Woche gebucht.", sagt: "Zwei Stammgäste hören davon und schicken Blumen an den Empfang.", w: { ruf: 2, treue: 4 } },
    ],
  },
  {
    id: "kuechenchef", titel: "Die Küche will einen Stern", text: "Deine Küchenchefin hat ein Angebot aus Kopenhagen. Sie bleibt, wenn sie ihr eigenes kleines Restaurant im Haus bekommt.", grund: "Sie kocht seit zwei Jahren Clubsandwiches und hat davor für einen Stern gekocht.",
    wahl: [
      { label: "Acht Tische, ihr Name", text: "Kostet Umbau und verdient lange nichts.", sagt: "Sie sagt Kopenhagen noch am selben Abend ab.", w: { geld: -0.18, treue: 3 }, spaeter: { nach: 11, chance: 0.55, gut: { text: "Der Stern ist da. Die acht Tische sind bis Frühjahr vergeben.", w: { ruf: 6, nachfrage: [7, 18], bekannt: 1 } }, schlecht: { text: "Kein Stern. Das Restaurant ist gut besucht, mehr nicht.", w: { ruf: 2, geld: 0.03 } } } },
      { label: "Mehr Gehalt, gleiche Küche", text: "Sie bleibt noch eine Weile.", sagt: "Sie nickt. Begeistert klingt es nicht.", w: { geld: -0.04 }, spaeter: { nach: 7, chance: 0.4, gut: { text: "Sie ist geblieben und hat das Frühstück neu erfunden.", w: { ruf: 2 } }, schlecht: { text: "Sie ist doch nach Kopenhagen gegangen, mit ihrem Souschef.", w: { ruf: -4 } } } },
      { label: "Gehen lassen", text: "Ein Hotel verkauft Betten.", sagt: "Ihr Nachfolger kann alles, was auf der Karte steht. Sonst nichts.", w: { ruf: -3, geld: 0.02 } },
    ],
  },
  {
    id: "kritiker", titel: "Eine Kritikerin war hier", text: "Unter falschem Namen, drei Nächte. Morgen erscheint ihr Text, und sie fragt nach einem Satz von dir.", grund: "Sie bereist gerade alle Häuser der Stadt für eine Bestenliste.",
    wahl: [
      { label: "Fragen, was schlecht war", text: "Du bekommst eine ehrliche Liste. Sie schreibt, dass du gefragt hast.", sagt: "Es sind neun Punkte. Sechs davon kosten nichts.", w: { ruf: 3 } },
      { label: "Sie noch einmal einladen", text: "Eine Woche in der Suite, auf deine Kosten.", sagt: "Sie lehnt höflich ab und erwähnt es im letzten Absatz.", w: { ruf: -2 } },
      { label: "Gar nichts sagen", text: "Der Text steht ohnehin fest.", sagt: "Der Text ist fair. Ein bisschen kühl.", w: { ruf: 0 } },
    ],
  },
  {
    id: "messe", titel: "Die große Messe fällt aus", text: "Der Veranstalter hat abgesagt. 180 Zimmer waren seit einem Jahr fest gebucht.", grund: "Zwei der drei größten Aussteller sparen.", wenn: (x) => x.gaeste.messe >= 0.2 && x.saison > 0.95,
    wahl: [
      { label: "Auf den Verträgen bestehen", text: "Die Firmen müssen 80 % zahlen, auch wenn niemand kommt.", sagt: "Das Geld kommt. Zwei Reiseabteilungen streichen dich von der Liste.", w: { geld: 0.06, nachfrage: [-4, 9] } },
      { label: "Kostenlos verschieben", text: "Du verdienst jetzt nichts und behältst die Kunden.", sagt: "Alle verschieben. Einer schreibt: „Das vergessen wir nicht.“", w: { geld: -0.12 }, spaeter: { nach: 6, chance: 0.8, gut: { text: "Die verschobenen Firmen sind da, mit mehr Leuten als geplant.", w: { geld: 0.17 } }, schlecht: { text: "Die Hälfte der Verschobenen kommt nicht mehr.", w: { geld: 0.05 } } } },
      { label: "Zimmer billig ins Netz", text: "Voll wird es, aber mit anderen Gästen.", sagt: "Drei Junggesellenabschiede und ein Kegelverein. Das Haus ist voll.", w: { geld: -0.05, ruf: -3 } },
    ],
  },
  {
    id: "reinigung", titel: "Die Zimmerfrauen wollen fest zu dir", text: "24 Frauen putzen über eine Fremdfirma für den Mindestlohn. Sie wollen deine Angestellten sein.", grund: "Die Fremdfirma hat zum dritten Mal Überstunden nicht bezahlt.",
    wahl: [
      { label: "Alle einstellen", text: "Teurer, jeden Monat. Dafür kennen sie das Haus.", sagt: "Eine von ihnen weint kurz, dann geht sie wieder an die Arbeit.", w: { geld: -0.09, ruf: 4, treue: 6 }, spaeter: { nach: 8, chance: 0.85, gut: { text: "Seit die Frauen fest angestellt sind, hat sich niemand mehr über ein Zimmer beschwert.", w: { ruf: 4 } }, schlecht: { text: "Die Krankentage steigen. Es bleibt trotzdem sauberer als vorher.", w: { ruf: 1, geld: -0.03 } } } },
      { label: "Fremdfirma wechseln", text: "Eine, die pünktlich zahlt. Etwas teurer.", sagt: "Die meisten wechseln mit. Vier gehen.", w: { geld: -0.03, ruf: 0 } },
      { label: "Nichts ändern", text: "Das ist Sache der Fremdfirma.", sagt: "Sie hören zu und sagen nichts mehr.", w: {}, spaeter: { nach: 4, chance: 0.35, gut: { text: "Die Fremdfirma hat nachgezahlt. Es ist wieder still.", w: {} }, schlecht: { text: "Ein Fernsehteam hat die Frauen vor deinem Eingang befragt.", w: { ruf: -7, skandal: 1 } } } },
    ],
  },
  {
    id: "rohr", titel: "Wasser im dritten Stock", text: "Um vier Uhr früh ist ein Rohr gebrochen. Elf Zimmer sind nass, die Gäste stehen im Bademantel auf dem Flur.", grund: "Die Leitungen sind so alt wie das Haus.", wenn: (x) => x.zustand <= 4,
    wahl: [
      { label: "Den ganzen Strang tauschen", text: "Drei Wochen Lärm, dann ist Ruhe.", sagt: "Die Handwerker finden zwei weitere Stellen, die bald geplatzt wären.", w: { geld: -0.2, nachfrage: [-8, 1] } },
      { label: "Nur die Stelle flicken", text: "Morgen ist alles trocken.", sagt: "Es hält. Der Klempner sagt „vorerst“ und schaut dabei zur Decke.", w: { geld: -0.05 }, spaeter: { nach: 6, chance: 0.4, gut: { text: "Die geflickte Leitung hält immer noch.", w: {} }, schlecht: { text: "Der nächste Bruch, diesmal über der Suite. Der Schaden ist doppelt so groß.", w: { geld: -0.3, ruf: -5 } } } },
      { label: "Etage schließen und neu machen", text: "Zwei Monate ohne den dritten Stock, danach neue Bäder.", sagt: "Es wird leiser im Haus. Und teurer, als gedacht.", w: { geld: -0.3, nachfrage: [-10, 2] }, spaeter: { nach: 3, chance: 0.9, gut: { text: "Der dritte Stock ist wieder offen und der schönste im Haus.", w: { ruf: 6, nachfrage: [4, 14] } }, schlecht: { text: "Der dritte Stock ist offen. Die Fliesen sind die falschen.", w: { ruf: 2 } } } },
    ],
  },
  {
    id: "hochzeit", titel: "Eine Hochzeit will das ganze Haus", text: "Eine Familie möchte von Freitag bis Sonntag alles: jedes Zimmer, die Küche, die Terrasse. Sie zahlt 40 % mehr.", grund: "Die Großeltern haben sich hier kennengelernt.", wenn: (x) => x.saison > 1,
    wahl: [
      { label: "Zusagen und alle umbuchen", text: "90 Gäste, die schon gebucht haben, müssen weichen.", sagt: "Es wird das schönste Fest des Jahres. 90 Leute feiern es nicht mit.", w: { geld: 0.13, ruf: -5 } },
      { label: "Zwei Etagen anbieten", text: "Das Fest im Saal, der Rest des Hauses bleibt offen.", sagt: "Der Brautvater handelt noch zehn Minuten, dann schlägt er ein.", w: { geld: 0.07, ruf: 1 } },
      { label: "Ein Wochenende im ruhigen Monat", text: "Gleiches Fest, halber Preis, volles Haus im Winter.", sagt: "Sie schlafen eine Nacht darüber.", w: {}, spaeter: { nach: 4, chance: 0.6, gut: { text: "Die Hochzeit im Winter hat das Haus drei Tage lang gefüllt.", w: { geld: 0.12, ruf: 2 } }, schlecht: { text: "Die Familie hat sich für ein Schloss entschieden.", w: {} } } },
    ],
  },
  {
    id: "portal", titel: "Booking.com will mehr", text: "Für 18 statt 15 % stehst du ganz oben in der Liste. Vierzig von hundert Gästen kommen von dort.", grund: "Ein Haus zwei Straßen weiter hat schon unterschrieben.",
    wahl: [
      { label: "Mehr zahlen", text: "Mehr Buchungen, weniger bleibt hängen.", sagt: "Schon am Abend kommen die ersten zwölf Buchungen mehr.", w: { geld: -0.05, nachfrage: [7, 9] } },
      { label: "Eigene Seite bauen", text: "Wer direkt bucht, bekommt das Frühstück dazu.", sagt: "Die ersten Wochen passiert wenig.", w: { geld: -0.08 }, spaeter: { nach: 6, chance: 0.65, gut: { text: "Jeder dritte Gast bucht jetzt direkt bei dir. Die Provision fällt weg.", w: { geld: 0.14, nachfrage: [3, 12] } }, schlecht: { text: "Die eigene Seite kennt kaum jemand. Die Buchungen kommen weiter vom Portal.", w: { geld: 0.01 } } } },
      { label: "Bleiben, wie es ist", text: "Seite zwei statt Seite eins.", sagt: "Du rutschst um neun Plätze.", w: { nachfrage: [-3, 6] } },
    ],
  },
  {
    id: "safe", titel: "Eine Uhr ist weg", text: "Ein Gast vermisst eine Patek aus dem Safe, 74.000 € wert. Er sitzt in der Halle und spricht laut.", grund: "Den Safe hat an dem Tag nur eine Person geöffnet, und das war laut Protokoll er selbst.",
    wahl: [
      { label: "Bezahlen, damit Ruhe ist", text: "Schnell und teuer.", sagt: "Er nimmt das Geld und kommt nicht wieder. Du hast ein komisches Gefühl.", w: { geld: -0.04, ruf: 1 } },
      { label: "Protokoll zeigen, Polizei rufen", text: "Du glaubst deinen Leuten.", sagt: "Er wird erst lauter und dann sehr leise.", w: { treue: 8 }, spaeter: { nach: 2, chance: 0.75, gut: { text: "Die Uhr war beim Uhrmacher. Der Gast hat es schriftlich.", w: { ruf: 2 } }, schlecht: { text: "Es war doch ein Techniker mit einem zweiten Schlüssel. Du zahlst, und es steht in der Zeitung.", w: { geld: -0.05, ruf: -4 } } } },
      { label: "Das Team befragen", text: "Jemand muss etwas wissen.", sagt: "Niemand weiß etwas. Drei Leute reden seitdem kaum noch mit dir.", w: { treue: -8, ruf: 0 } },
    ],
  },
  {
    id: "staatsgast", titel: "Zwei Etagen für eine Regierung", text: "Eine Delegation kommt für vier Tage. Sicherheitsleute wollen die Halle sperren und die Gästeliste sehen.", grund: "Das Protokoll sucht ein Haus mit zwei getrennten Aufzügen.", wenn: (x) => x.ruf >= 70 && x.gaeste.geschaeft >= 0.25,
    wahl: [
      { label: "Ja, aber keine Gästeliste", text: "Die Namen deiner Gäste bleiben bei dir.", sagt: "Sie prüfen das zwei Tage lang. Dann kommen sie trotzdem.", w: { geld: 0.09, ruf: 2 } },
      { label: "Ja zu allem", text: "Der volle Preis und ein Dankschreiben.", sagt: "Die Halle ist vier Tage lang leer und sehr still.", w: { geld: 0.13 }, spaeter: { nach: 3, chance: 0.55, gut: { text: "Das Protokoll hat dich weiterempfohlen. Die nächste Delegation bucht im Frühjahr.", w: { geld: 0.08, bekannt: 1 } }, schlecht: { text: "Eine Journalistin fragt, warum du Namen von Gästen weitergegeben hast.", w: { ruf: -7, skandal: 1 } } } },
      { label: "Absagen", text: "Vier Tage Sperrzone verträgt das Haus nicht.", sagt: "Die Delegation wohnt jetzt gegenüber.", w: {} },
    ],
  },
  {
    id: "konkurrenz", titel: "Gegenüber macht ein neues Haus auf", text: "240 Zimmer, alles neu, zum Start 30 % billiger.", grund: "Der Bau war angekündigt, die Eröffnung kommt ein halbes Jahr früher.",
    wahl: [
      { label: "Mit dem Preis runter", text: "Du hältst die Gäste und verdienst weniger.", sagt: "Beide Häuser sind voll. Beide verdienen kaum.", w: { geld: -0.12, nachfrage: [-2, 5] } },
      { label: "Besser werden", text: "Neue Betten, neue Uniformen, eine Bar, die offen bleibt.", sagt: "Das kostet. Aber nach zwei Wochen kommen die Ersten zurück.", w: { geld: -0.16, ruf: 5, nachfrage: [-5, 4] } },
      { label: "Abwarten", text: "Eröffnungspreise halten nie lange.", sagt: "Es wird leerer. Deine Direktion schaut oft aus dem Fenster.", w: { nachfrage: [-11, 5] }, spaeter: { nach: 6, chance: 0.6, gut: { text: "Das neue Haus hat die Preise angehoben. Deine Gäste sind wieder da.", w: { nachfrage: [4, 6] } }, schlecht: { text: "Das neue Haus hat zwei deiner Firmenkunden fest unter Vertrag.", w: { nachfrage: [-6, 9] } } } },
    ],
  },
  {
    id: "influencer", titel: "Drei Nächte gegen drei Videos", text: "Eine Reisebloggerin mit 1,4 Millionen Leuten fragt nach der größten Suite, gratis.", grund: "Sie macht gerade eine Reihe über Häuser, in denen man bleiben will.", wenn: (x) => x.gaeste.urlaub >= 0.35,
    wahl: [
      { label: "Einladen, ohne Vorgaben", text: "Sie zeigt, was sie sieht.", sagt: "Sie filmt vor allem den Portier. Der ist jetzt berühmt.", w: { geld: -0.01 }, spaeter: { nach: 1, chance: 0.68, gut: { text: "Zwei Millionen haben das Video gesehen. Das Telefon steht nicht still.", w: { nachfrage: [9, 5], bekannt: 1 } }, schlecht: { text: "Das meistgesehene Video zeigt den Schimmel in der Dusche.", w: { ruf: -6 } } } },
      { label: "Nur mit Vertrag und Freigabe", text: "Schön und glatt, wie eine Anzeige.", sagt: "Die Videos sehen teuer aus. Unter jedem steht „Werbung“.", w: { geld: -0.01, nachfrage: [2, 3] } },
      { label: "Wie alle anderen zahlen lassen", text: "Ein Zimmer kostet, was es kostet.", sagt: "Sie bucht gegenüber.", w: {} },
    ],
  },
  {
    id: "personal", titel: "14 Stellen sind offen", text: "Am Empfang, in der Küche und im Zimmerdienst fehlen Leute. Die Übrigen arbeiten sechs Tage.", grund: "Eine Wohnung in der Nähe kostet mehr, als sie im Monat verdienen.",
    wahl: [
      { label: "Personalwohnungen mieten", text: "Ein altes Gästehaus um die Ecke, 20 Betten.", sagt: "Nach drei Wochen sind elf Stellen besetzt.", w: { geld: -0.1, ruf: 3, treue: 5 } },
      { label: "Höhere Löhne", text: "Alle bekommen 6 % mehr.", sagt: "Die Bewerbungen kommen. Die Rechnung auch, jeden Monat.", w: { geld: -0.14, ruf: 4, treue: 6 } },
      { label: "Leiharbeit", text: "Morgen sind alle da. Übermorgen andere.", sagt: "Jede Woche erklärt jemand neuen Leuten, wo die Handtücher liegen.", w: { geld: -0.06, ruf: -4 } },
    ],
  },
  {
    id: "wanzen", titel: "Bettwanzen auf 407", text: "Ein Gast hat Stiche, die Kammerjägerin nickt. Bisher weiß es nur ihr dritter Anruf.", grund: "Sie reisen in Koffern, auch in teuren.",
    wahl: [
      { label: "Etage schließen, Gäste anrufen", text: "Auch die, die schon abgereist sind.", sagt: "60 unangenehme Gespräche an einem Nachmittag. Am Ende bedanken sich die meisten.", w: { geld: -0.1, ruf: -1 }, spaeter: { nach: 3, chance: 0.85, gut: { text: "Eine Zeitung lobt, wie offen du mit den Wanzen umgegangen bist.", w: { ruf: 5 } }, schlecht: { text: "Ein Gast verlangt Geld für sein ganzes Schlafzimmer.", w: { geld: -0.03 } } } },
      { label: "Nur Zimmer 407, still", text: "Behandeln und nichts sagen.", sagt: "Die Kammerjägerin fragt, ob du auch die Nachbarzimmer sehen willst. Du sagst Nein.", w: { geld: -0.01 }, spaeter: { nach: 2, chance: 0.4, gut: { text: "Auf 407 ist Ruhe. Glück gehabt.", w: {} }, schlecht: { text: "Jetzt sind es neun Zimmer, und das Foto steht im Netz.", w: { geld: -0.16, ruf: -11, skandal: 1 } } } },
      { label: "Alle Etagen prüfen", text: "Spürhunde, zwei Nächte, offen angekündigt.", sagt: "Zwei Beagles laufen durch das Haus. Die Kinder unter den Gästen finden es großartig.", w: { geld: -0.05, ruf: 1 } },
    ],
  },
  {
    id: "dauergast", titel: "Ein Herr möchte bleiben", text: "Dr. Weiland, 81, will für immer in Suite 511 wohnen. Er zahlt ein Jahr im Voraus und bringt sein Klavier mit.", grund: "Seine Frau ist gestorben. Mit ihr war er jeden Herbst hier.",
    wahl: [
      { label: "Ja, mit Klavier", text: "Ein fester Mieter, unter dem Preis der Hochsaison.", sagt: "Abends spielt er in der Halle. Niemand geht mehr früh aufs Zimmer.", w: { geld: 0.06, ruf: 3 }, spaeter: { nach: 12, chance: 0.8, gut: { text: "Dr. Weiland hat verlängert. Eine Zeitung hat ihn porträtiert, samt Haus.", w: { geld: 0.05, ruf: 3 } }, schlecht: { text: "Dr. Weiland ist gestorben. Er hat dem Haus das Klavier vermacht.", w: { ruf: 3 } } } },
      { label: "Ja, zum vollen Preis", text: "Auch im August.", sagt: "Er rechnet kurz und nimmt ein kleineres Zimmer.", w: { geld: 0.03 } },
      { label: "Nein", text: "Ein Hotel ist kein Altersheim.", sagt: "Er bedankt sich und gibt dem Portier die Hand.", w: { ruf: -1, treue: -4 } },
    ],
  },
  {
    id: "abwerbung", titel: "Jemand will deine Direktion", text: "Ein Haus in Dubai bietet deiner Direktion das Doppelte.", grund: "Dort haben sie gesehen, wie sich deine Zahlen entwickeln.", wenn: (x) => x.alter >= 10 && x.ruf >= 74,
    wahl: [
      { label: "Am Ergebnis beteiligen", text: "Ein Teil vom Gewinn, dafür bleibt sie oder er drei Jahre.", sagt: "„Dann rechne ich ab heute anders“, heißt es, und das ist freundlich gemeint.", w: { geld: -0.06, treue: 30 } },
      { label: "Nur anerkennen, was war", text: "Ein gutes Gespräch und ein Bonus.", sagt: "Ein langer Händedruck. Eine Antwort bekommst du nicht.", w: { geld: -0.02, treue: 4 } },
      { label: "Glück wünschen", text: "Niemand ist unersetzlich.", sagt: "Das hört man im Haus noch vor dem Mittag.", w: { treue: -35 } },
    ],
  },
  {
    id: "film", titel: "Eine Serie will die Halle", text: "Zwölf Drehtage, nachts. Es geht um eine reiche Familie, die sich nicht mag.", grund: "Die Ausstatterin hat im Netz ein Foto deiner Halle gesehen.", wenn: (x) => x.zustand >= 4,
    wahl: [
      { label: "Zusagen", text: "Gute Miete, zwölf unruhige Nächte.", sagt: "Eine Schauspielerin schläft jeden Morgen in der Halle ein.", w: { geld: 0.08, ruf: -2 }, spaeter: { nach: 9, chance: 0.6, gut: { text: "Die Serie läuft. Leute buchen „das Haus aus dem Vorspann“.", w: { nachfrage: [8, 10], bekannt: 1 } }, schlecht: { text: "Deine Halle ist in der Serie der Ort, an dem der Mord passiert.", w: { nachfrage: [-2, 4] } } } },
      { label: "Nur im ruhigen Monat", text: "Weniger Miete, niemand wird wach.", sagt: "Sie legen den Drehplan um.", w: { geld: 0.05 } },
      { label: "Nein", text: "Gäste wollen schlafen.", sagt: "Sie drehen jetzt in einem Nachbau in Ungarn.", w: {} },
    ],
  },
  {
    id: "leer", titel: "Im Februar ist niemand da", text: "Die Buchungen decken nicht einmal die Heizung. Deine Direktion fragt, was sie tun soll.", grund: "Es ist jedes Jahr so. Dieses Jahr ist es deutlicher.", wenn: (x) => x.saison < 0.82,
    wahl: [
      { label: "Sechs Wochen schließen", text: "Alle nehmen Urlaub, die Böden werden abgeschliffen.", sagt: "Zum ersten Mal seit Jahren hört man die Uhr in der Halle.", w: { geld: -0.05, ruf: 4, treue: 3 } },
      { label: "Künstler einladen", text: "20 Zimmer für eine Schreibwerkstatt, fast umsonst.", sagt: "Es wird viel geraucht und wenig bezahlt.", w: { geld: -0.03 }, spaeter: { nach: 8, chance: 0.5, gut: { text: "Ein Roman aus der Schreibwerkstatt spielt in deinem Haus und verkauft sich gut.", w: { ruf: 3, nachfrage: [6, 10] } }, schlecht: { text: "Aus der Schreibwerkstatt blieb ein Gästebuch voller Gedichte.", w: { ruf: 1 } } } },
      { label: "Reisebusse", text: "Zwei Nächte mit Halbpension für 79 €.", sagt: "Um 17 Uhr stehen drei Busse vor der Tür und alle wollen zugleich essen.", w: { geld: 0.05, ruf: -4 } },
    ],
  },
  {
    id: "pruefer", titel: "Die Marke schickt eine Prüferin", text: "Sie hat 212 Punkte auf ihrer Liste. Bei 31 macht sie ein Kreuz.", grund: "Sie kommt einmal im Jahr, unangemeldet.", wenn: (x) => x.name === "marriott" || x.name === "fourseasons",
    wahl: [
      { label: "Alles sofort beheben", text: "Von den Kleiderbügeln bis zur Wassertemperatur.", sagt: "Sie kommt nach vier Wochen wieder und findet ein einziges Haar.", w: { geld: -0.13, ruf: 5 } },
      { label: "Die zehn wichtigsten", text: "Den Rest bis zum nächsten Jahr.", sagt: "„Bis zum nächsten Jahr“, sagt sie und schreibt es auf.", w: { geld: -0.05, ruf: 1 } },
      { label: "Widersprechen", text: "31 Punkte sind Geschmackssache.", sagt: "Die Zentrale antwortet mit einem Anwalt im Verteiler.", w: { ruf: -2, nachfrage: [-5, 6] } },
    ],
  },
  {
    id: "name", titel: "Dein Name steht über der Tür", text: "Ein Gast hat sich beschwert, und zwar nicht am Empfang. Er schreibt dir persönlich.", grund: "„Wer seinen Namen hinschreibt, liest das hoffentlich auch selbst“, steht im Brief.", wenn: (x) => x.name === "eigen",
    wahl: [
      { label: "Selbst anrufen", text: "Zehn Minuten.", sagt: "Er hat nicht damit gerechnet. Am Ende entschuldigt er sich bei dir.", w: { ruf: 3 }, spaeter: { nach: 5, chance: 0.7, gut: { text: "Der Gast, den du angerufen hast, sitzt im Vorstand einer Versicherung. Er bucht 60 Nächte im Jahr.", w: { geld: 0.06, nachfrage: [2, 12] } }, schlecht: { text: "Seit deinem Anruf schreiben dir viele Gäste persönlich. Sehr viele.", w: { ruf: 1 } } } },
      { label: "Die Direktion antworten lassen", text: "So steht es im Handbuch.", sagt: "Ein guter Brief. Er klingt wie ein guter Brief.", w: { ruf: 0 } },
      { label: "Gutschein schicken", text: "Zwei Nächte.", sagt: "Er schickt ihn zurück.", w: { ruf: -2 } },
    ],
  },
  {
    id: "poolunfall", titel: "Ein Kind ist im Pool ausgerutscht", text: "Platzwunde, es geht ihm gut. Die Mutter fragt, warum niemand aufgepasst hat.", grund: "Die Aufsicht war zehn Minuten am Empfang, weil dort jemand fehlte.", wenn: (x) => x.ausbau.includes("pool"),
    wahl: [
      { label: "Ins Krankenhaus fahren", text: "Du gehst selbst hin und änderst den Dienstplan.", sagt: "Der Junge zeigt dir seine sieben Stiche. Er ist sehr stolz.", w: { geld: -0.03, ruf: 2, treue: 2 } },
      { label: "Anwalt einschalten", text: "Schilder hängen überall.", sagt: "Rechtlich ist alles in Ordnung. Sonst nicht.", w: { geld: -0.01 }, spaeter: { nach: 3, chance: 0.5, gut: { text: "Die Familie hat die Sache auf sich beruhen lassen.", w: {} }, schlecht: { text: "Die Mutter hat aufgeschrieben, wie du reagiert hast. 400.000 Leute haben es gelesen.", w: { ruf: -9, skandal: 1 } } } },
      { label: "Pool für Kinder sperren", text: "Dann kann nichts passieren.", sagt: "Es passiert nichts mehr. Es kommen auch keine Familien mehr.", w: { nachfrage: [-4, 12] } },
    ],
  },
  {
    id: "clubstreit", titel: "Der Club ist zu voll", text: "Mitglieder beschweren sich über Hotelgäste, Hotelgäste über Mitglieder. Beide wollen morgens um sieben an dieselbe Bank.", grund: "Es gibt inzwischen 540 Mitglieder. Geplant waren 400.", wenn: (x) => x.ausbau.includes("club"),
    wahl: [
      { label: "Warteliste und höherer Beitrag", text: "Wer bleiben will, zahlt mehr.", sagt: "90 gehen. 200 stehen auf der Liste.", w: { geld: 0.04, ruf: 1 }, spaeter: { nach: 6, chance: 0.75, gut: { text: "Eine Mitgliedschaft in deinem Club gilt jetzt als schwer zu bekommen.", w: { geld: 0.05, bekannt: 1 } }, schlecht: { text: "Die Warteliste ist leer. Der Beitrag war wohl doch zu hoch.", w: { geld: -0.03 } } } },
      { label: "Früh nur für Hotelgäste", text: "Von sechs bis acht.", sagt: "Die Hotelgäste freuen sich. Die Mitglieder kommen jetzt alle um fünf nach acht.", w: { ruf: 2, geld: -0.02 } },
      { label: "Noch mehr Mitglieder", text: "Voll ist gut.", sagt: "Um sieben steht eine Schlange vor dem Laufband.", w: { geld: 0.06, ruf: -5 } },
    ],
  },
  {
    id: "flaute", titel: "Alle Firmen streichen Reisen", text: "Drei Großkunden sagen für das Halbjahr ab. Dein Haus ist halb leer, und so wird es bleiben.", grund: "Die Wirtschaft schwächelt, und Reisen spart man zuerst.", wenn: (x) => x.flaute,
    wahl: [
      { label: "Alle behalten, Kurzarbeit", text: "Du zahlst drauf und hast danach ein Team.", sagt: "Jemand aus der Küche backt Kuchen für alle. Mitten am Nachmittag.", w: { geld: -0.14, treue: 10 }, spaeter: { nach: 9, chance: 0.85, gut: { text: "Als die Gäste zurückkamen, warst du das einzige Haus mit vollständigem Team.", w: { ruf: 5, nachfrage: [8, 8] } }, schlecht: { text: "Die Flaute dauerte länger als gedacht. Immerhin sind alle noch da.", w: { ruf: 2 } } } },
      { label: "30 Leute entlassen", text: "Die Kosten sinken sofort.", sagt: "Die Direktion führt alle 30 Gespräche allein.", w: { geld: 0.08, ruf: -5, treue: -10 } },
      { label: "Homeoffice auf dem Zimmer", text: "Tageszimmer mit Schreibtisch und Mittagessen für 69 €.", sagt: "Am dritten Tag sind 40 Zimmer von neun bis fünf belegt.", w: { geld: 0.04, nachfrage: [2, 6] } },
    ],
  },
];
