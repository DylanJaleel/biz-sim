// Texte und Zahlen zum Bauen: Städte, Nachbarn, Architekten, Zwischenfälle.

export type OrtId = "hamburg" | "berlin" | "muenchen" | "frankfurt" | "wien" | "lissabon" | "palma" | "newyork";
export type Nutzung = "wohnen" | "buero" | "hotel";
export type Klasse = "solide" | "gehoben" | "spitze";
export type Lage = "rand" | "gut" | "beste";

export interface OrtDef {
  id: OrtId;
  name: string;
  /** Grundstückspreis je m² erlaubter Fläche, Baukosten gegen den Schnitt. */
  land: number;
  bau: number;
  /** Verkaufspreis je m² Wohnfläche. */
  wohnen: number;
  /** Büromiete je m² im Monat und die Rendite, mit der Käufer rechnen. */
  miete: number;
  bueroRendite: number;
  /** Hotel: Zimmerpreis, Auslastung und Rendite. */
  zimmer: number;
  auslastung: number;
  hotelRendite: number;
  hoehe: [number, number];
  /** Fläche je Etage in m². */
  etage: [number, number];
  plaetze: Record<Lage, string[]>;
  text: string;
}

export const ORTE: OrtDef[] = [
  { id: "hamburg", name: "Hamburg", land: 1100, bau: 1, wohnen: 8500, miete: 30, bueroRendite: 0.048, zimmer: 190, auslastung: 0.74, hotelRendite: 0.055, hoehe: [6, 14], etage: [600, 1500], plaetze: { rand: ["Billwerder", "Harburg"], gut: ["Altona", "Barmbek"], beste: ["Hafenkante", "Alsterufer"] }, text: "Wohnungen am Wasser gehen gut, Büros rechnen sich nur in bester Lage." },
  { id: "berlin", name: "Berlin", land: 1050, bau: 0.98, wohnen: 8200, miete: 31, bueroRendite: 0.048, zimmer: 165, auslastung: 0.77, hotelRendite: 0.055, hoehe: [6, 16], etage: [700, 1800], plaetze: { rand: ["Marzahn", "Spandau"], gut: ["Wedding", "Friedrichshain"], beste: ["Gendarmenmarkt", "Spreeufer"] }, text: "Viel Nachfrage, viele Einsprüche." },
  { id: "muenchen", name: "München", land: 2900, bau: 1.08, wohnen: 11_800, miete: 42, bueroRendite: 0.045, zimmer: 215, auslastung: 0.76, hotelRendite: 0.052, hoehe: [5, 11], etage: [600, 1400], plaetze: { rand: ["Allach", "Neuperlach"], gut: ["Sendling", "Schwabing-Nord"], beste: ["Lehel", "Isarufer"] }, text: "Der Boden ist teuer, dafür zahlen Käufer fast jeden Preis." },
  { id: "frankfurt", name: "Frankfurt", land: 1450, bau: 1.03, wohnen: 8300, miete: 41, bueroRendite: 0.047, zimmer: 185, auslastung: 0.72, hotelRendite: 0.055, hoehe: [12, 36], etage: [800, 1700], plaetze: { rand: ["Griesheim", "Höchst"], gut: ["Ostend", "Bockenheim"], beste: ["Bankenviertel", "Mainufer"] }, text: "Die Stadt der Türme. Hier lohnen sich Büros." },
  { id: "wien", name: "Wien", land: 950, bau: 0.96, wohnen: 7800, miete: 27, bueroRendite: 0.049, zimmer: 180, auslastung: 0.78, hotelRendite: 0.053, hoehe: [5, 12], etage: [600, 1500], plaetze: { rand: ["Simmering", "Liesing"], gut: ["Leopoldstadt", "Landstraße"], beste: ["Ringstraße", "Donaukanal"] }, text: "Ruhiger Markt, strenge Ämter." },
  { id: "lissabon", name: "Lissabon", land: 800, bau: 0.82, wohnen: 6900, miete: 25, bueroRendite: 0.056, zimmer: 182, auslastung: 0.78, hotelRendite: 0.056, hoehe: [5, 10], etage: [500, 1200], plaetze: { rand: ["Marvila", "Amadora"], gut: ["Alcântara", "Graça"], beste: ["Alfama", "Belém"] }, text: "Gäste kommen das ganze Jahr. Hotels laufen, Büros kaum." },
  { id: "palma", name: "Palma", land: 2200, bau: 1.03, wohnen: 10_800, miete: 24, bueroRendite: 0.056, zimmer: 290, auslastung: 0.68, hotelRendite: 0.056, hoehe: [4, 8], etage: [600, 1400], plaetze: { rand: ["Son Gotleu", "Coll d’en Rabassa"], gut: ["Santa Catalina", "Portixol"], beste: ["Paseo Marítimo", "Cala Major"] }, text: "Am Meer zählt nur die Lage. In bester Lage lohnt sich das Teuerste." },
  { id: "newyork", name: "New York", land: 4300, bau: 1.9, wohnen: 22_500, miete: 90, bueroRendite: 0.052, zimmer: 470, auslastung: 0.82, hotelRendite: 0.055, hoehe: [24, 48], etage: [700, 1500], plaetze: { rand: ["Long Island City", "Mott Haven"], gut: ["Williamsburg", "Chelsea"], beste: ["Hudson Yards", "East River"] }, text: "Alles kostet doppelt, und alles bringt doppelt." },
];

export const LAGE: Record<Lage, { name: string; land: number; wert: Record<Klasse, number>; ikone: number }> = {
  rand: { name: "Randlage", land: 0.7, wert: { solide: 0.81, gehoben: 0.86, spitze: 0.9 }, ikone: 1.03 },
  gut: { name: "gute Lage", land: 1, wert: { solide: 0.85, gehoben: 1, spitze: 1.22 }, ikone: 1.08 },
  beste: { name: "beste Lage", land: 1.5, wert: { solide: 0.87, gehoben: 1.1, spitze: 1.5 }, ikone: 1.15 },
};

export const KLASSE: Record<Klasse, { name: string; text: string; kosten: number }> = {
  solide: { name: "Solide", text: "Gute Technik, einfache Oberflächen.", kosten: 3300 },
  gehoben: { name: "Gehoben", text: "Eichenboden, Naturstein, große Fenster.", kosten: 3900 },
  spitze: { name: "Spitze", text: "Alles nach Maß, Concierge, eigener Garten auf dem Dach.", kosten: 5600 },
};

export const NUTZUNG: Record<Nutzung, { name: string; kosten: number; text: string }> = {
  wohnen: { name: "Wohnungen", kosten: 1, text: "Einzeln verkaufen, auch schon vor dem Bau. Oder vermieten." },
  buero: { name: "Bürohaus", kosten: 0.96, text: "Vermieten und behalten oder mit Mieter verkaufen." },
  hotel: { name: "Hotel", kosten: 1.1, text: "An einen Betreiber verpachten oder nach der Eröffnung selbst führen." },
};

export type ArchitektId = "kranz" | "halden" | "aumont";
export const ARCHITEKTEN: { id: ArchitektId; name: string; art: string; figur: string; bau: number; monate: number; nachbarn: number; text: string }[] = [
  { id: "kranz", name: "Sofie Kranz", art: "rechnet jeden Meter", figur: "f6", bau: 0.95, monate: -1, nachbarn: 0, text: "5 % billiger, einen Monat schneller. Schön findet es niemand." },
  { id: "halden", name: "Jonas Halden", art: "klar und ruhig", figur: "m1", bau: 1, monate: 0, nachbarn: 0.06, text: "Passt sich ein. Nachbarn mögen seine Häuser." },
  { id: "aumont", name: "Ines Aumont", art: "baut Wahrzeichen", figur: "f4", bau: 1.09, monate: 4, nachbarn: 0.02, text: "9 % teurer, vier Monate länger. In bester Lage bis zu 15 % mehr wert, und die Zeitung schreibt darüber." },
];

export type Zusage = "kita" | "park" | "guenstig" | "garage" | "ruhe";
export const ZUSAGEN: Record<Zusage, { name: string; text: string; kosten: number; wert: number; monate: number }> = {
  kita: { name: "Kita im Erdgeschoss", text: "Vier Gruppen, vermietet an die Stadt.", kosten: 0.022, wert: 0, monate: 0 },
  park: { name: "Kleiner Park", text: "Ein Fünftel des Grundstücks bleibt grün und offen.", kosten: 0.018, wert: 0, monate: 0 },
  guenstig: { name: "Günstige Wohnungen", text: "Jede fünfte Wohnung bleibt 15 Jahre bezahlbar.", kosten: 0, wert: -0.05, monate: 0 },
  garage: { name: "Tiefgarage", text: "Zwei Ebenen, damit niemand die Straße zuparkt.", kosten: 0.032, wert: 0.008, monate: 2 },
  ruhe: { name: "Ruhige Baustelle", text: "Kein Lärm vor acht und nach fünf, samstags Pause.", kosten: 0.008, wert: 0, monate: 3 },
};

export interface NachbarDef {
  id: string;
  name: string;
  wer: string;
  figur: string;
  sagt: string;
  will: Zusage;
  /** Wenn du das Anliegen übergehst. */
  boese: string;
}
export const NACHBARN: NachbarDef[] = [
  { id: "lehrerin", name: "Birgit Sommer", wer: "Lehrerin, wohnt seit 30 Jahren hier", figur: "f3", sagt: "Meine Schule hat 40 Kinder auf der Warteliste. Und jetzt kommen noch einmal hundert Familien?", will: "kita", boese: "Sie sammelt Unterschriften vor der Schule." },
  { id: "rentner", name: "Heinz Paschke", wer: "Rentner, erste Reihe", figur: "m2", sagt: "Ich gehe jeden Morgen mit dem Hund über diese Wiese. Danach sehe ich nur noch Ihre Wand.", will: "park", boese: "Er klagt wegen des Schattens." },
  { id: "pflegerin", name: "Selin Aydın", wer: "Krankenpflegerin", figur: "f6", sagt: "Ich arbeite Nachtschicht im Klinikum. Von Ihren Wohnungen kann ich mir keine einzige leisten.", will: "guenstig", boese: "Sie spricht im Lokalfernsehen, und viele nicken." },
  { id: "baecker", name: "Marco Bellini", wer: "Bäcker an der Ecke", figur: "m4", sagt: "Meine Kunden finden heute schon keinen Parkplatz. Mit Ihrem Haus kann ich zumachen.", will: "garage", boese: "Er hängt ein Plakat ins Schaufenster." },
  { id: "mutter", name: "Yuna Volkmer", wer: "Mutter von Zwillingen", figur: "f5", sagt: "Zwei Jahre Presslufthammer unter dem Kinderzimmer. Würden Sie das wollen?", will: "ruhe", boese: "Sie ruft bei jedem Lärm das Ordnungsamt." },
  { id: "wirt", name: "Kwame Boateng", wer: "Wirt gegenüber", figur: "m6", sagt: "Ich lebe von meiner Terrasse. Bei einer Baustelle setzt sich da keiner hin.", will: "ruhe", boese: "Er verlangt Schadensersatz und bekommt Applaus." },
  { id: "student", name: "Naomi Adeyemi", wer: "Studentin", figur: "f2", sagt: "Alle, die ich kenne, ziehen weg, weil sie die Miete nicht zahlen können. Was ändern Sie daran?", will: "guenstig", boese: "Ihr Video sehen über Nacht 200.000 Leute." },
  { id: "arzt", name: "Dr. Paul Reinhardt", wer: "Kinderarzt", figur: "m3", sagt: "Hier gibt es keinen einzigen Ort, an dem Kinder rennen können. Das war die letzte freie Fläche.", will: "park", boese: "Er schreibt einen offenen Brief an die Bürgermeisterin." },
];

/** Was im Boden steckt. Ohne Prüfung merkst du es erst, wenn der Bagger da ist. */
export type MangelId = "altlast" | "wasser" | "mauer" | "bombe";
export const MAENGEL: Record<MangelId, { titel: string; befund: string; bau: string; kosten: number; monate: number }> = {
  altlast: { titel: "Altlasten", befund: "Eine frühere Tankstelle hat Öl im Boden hinterlassen.", bau: "Der Bagger bringt ölige Erde hoch. Eine frühere Tankstelle.", kosten: 0.07, monate: 3 },
  wasser: { titel: "Grundwasser", befund: "Das Grundwasser steht nur zwei Meter tief.", bau: "Die Grube läuft voll. Das Grundwasser steht viel höher als gedacht.", kosten: 0.055, monate: 2 },
  mauer: { titel: "Alte Stadtmauer", befund: "Unter der Fläche verläuft ein Stück der alten Stadtmauer.", bau: "Unter dem Schutt liegt eine Mauer aus dem Mittelalter. Das Denkmalamt sperrt die Grube.", kosten: 0.03, monate: 6 },
  bombe: { titel: "Blindgänger", befund: "Luftbilder zeigen einen möglichen Blindgänger.", bau: "Eine Fliegerbombe. 3.000 Nachbarn müssen für einen Tag raus.", kosten: 0.02, monate: 2 },
};

export interface FolgeDef {
  label: string;
  text: string;
  /** Mehrkosten als Anteil der Baukosten, Monate, Qualität, Wert. */
  geld?: number;
  monate?: number;
  guete?: number;
  wert?: number;
  /** Mit dieser Chance geht es schief und kostet das Doppelte an Geld und Zeit. */
  risiko?: number;
  /** Du steigst aus und bekommst deine Kosten mal diesen Wert. */
  aussteigen?: number;
  ergebnis: string;
  schief?: string;
}
export interface VorfallDef {
  id: string;
  titel: string;
  text: string;
  /** Warum es dich trifft. */
  grund: string;
  /** Erst ab diesem Baufortschritt und bis zu diesem. */
  von: number;
  bis: number;
  nur?: Nutzung;
  wahl: [FolgeDef, FolgeDef, FolgeDef];
}

export const VORFAELLE: VorfallDef[] = [
  { id: "pleite", titel: "Die Rohbaufirma ist pleite", text: "Am Montag ist niemand auf der Baustelle erschienen. Der Insolvenzverwalter bittet um Geduld.", grund: "Sie hat drei Großbaustellen gleichzeitig angenommen.", von: 0.1, bis: 0.6, wahl: [
    { label: "Sofort neu vergeben", text: "Teurer, aber nächste Woche geht es weiter.", geld: 0.045, monate: 1, ergebnis: "Eine Firma aus Bremen übernimmt und findet sich schnell zurecht." },
    { label: "Neu ausschreiben", text: "Drei Angebote einholen, in Ruhe.", geld: 0.015, monate: 4, ergebnis: "Die neue Firma ist günstiger als gedacht. Der Kran stand dafür vier Monate still." },
    { label: "Die Leute übernehmen", text: "Du stellst den Polier und seine Kolonne direkt an.", geld: 0.02, monate: 2, guete: 6, risiko: 0.3, ergebnis: "Die Kolonne arbeitet besser als vorher. Sie kennt jede Leitung im Haus.", schief: "Die halbe Kolonne ist schon woanders. Du musst doch noch neu vergeben." },
  ] },
  { id: "stahl", titel: "Stahl kostet ein Drittel mehr", text: "Zwei Werke in Europa stehen still. Der Händler gibt seine Preise nur noch für 24 Stunden.", grund: "Der Preis hängt am Weltmarkt, nicht an dir.", von: 0.05, bis: 0.5, wahl: [
    { label: "Jetzt alles kaufen", text: "Der ganze Bedarf auf Lager.", geld: 0.03, ergebnis: "Einen Monat später ist Stahl noch teurer. Gut, dass deiner schon da ist." },
    { label: "Abwarten", text: "Vielleicht beruhigt es sich.", geld: 0.012, monate: 1, risiko: 0.45, ergebnis: "Die Werke laufen wieder an, der Preis fällt.", schief: "Der Preis steigt weiter. Am Ende zahlst du das Doppelte." },
    { label: "Mit Holz planen", text: "Die oberen Etagen werden umgezeichnet.", geld: 0.02, monate: 3, guete: 8, wert: 0.012, ergebnis: "Das Holz riecht man bis auf die Straße. Käufer mögen es." },
  ] },
  { id: "kran", titel: "Der Kran steht still", text: "Der TÜV hat ihn gesperrt. Ersatz gibt es in drei Wochen oder sofort zum doppelten Preis.", grund: "Der Vermieter hat die Wartung verschlafen.", von: 0.1, bis: 0.65, wahl: [
    { label: "Sofort Ersatz", text: "Zum doppelten Preis.", geld: 0.012, ergebnis: "Am nächsten Morgen dreht sich ein anderer Kran." },
    { label: "Drei Wochen warten", text: "Kostet nichts außer Zeit.", monate: 1, ergebnis: "Die Leute betonieren in der Zeit den Keller fertig." },
    { label: "Vermieter verklagen", text: "Er soll zahlen.", geld: -0.006, monate: 2, risiko: 0.5, ergebnis: "Er zahlt einen Vergleich.", schief: "Das Gericht braucht länger als der Kran." },
  ] },
  { id: "winter", titel: "Dauerfrost", text: "Minus zwölf Grad seit zwei Wochen. Bei dieser Kälte härtet Beton nicht aus.", grund: "Der Rohbau fällt genau in den Winter.", von: 0.1, bis: 0.55, wahl: [
    { label: "Zelt und Heizung", text: "Die Baustelle wird eingepackt.", geld: 0.014, ergebnis: "Unter der Plane sind es fünf Grad. Es geht weiter." },
    { label: "Pause machen", text: "Zwei Monate Ruhe.", monate: 2, ergebnis: "Im März sind alle wieder da, und der Beton ist gut." },
    { label: "Trotzdem betonieren", text: "Wird schon halten.", guete: -14, risiko: 0.35, geld: 0, ergebnis: "Es hält. Der Statiker schaut trotzdem ernst.", schief: "Zwei Decken haben Risse. Das wird jemand später finden." },
  ] },
  { id: "nachbarklage", titel: "Ein Nachbar klagt", text: "Er behauptet, seine Hauswand habe Risse, seit du baust.", grund: "Beim Rammen hat es in der ganzen Straße gewackelt.", von: 0.08, bis: 0.5, wahl: [
    { label: "Reparieren lassen", text: "Und einen Blumenstrauß dazu.", geld: 0.008, ergebnis: "Er zieht die Klage zurück und grüßt wieder." },
    { label: "Gutachten einholen", text: "Waren die Risse schon vorher da?", geld: 0.004, monate: 2, risiko: 0.35, ergebnis: "Das Gutachten sagt: Die Risse sind älter als dein Kran.", schief: "Das Gutachten gibt ihm recht." },
    { label: "Ignorieren", text: "Er wird sich beruhigen.", monate: 1, risiko: 0.6, geld: 0.006, ergebnis: "Er zieht tatsächlich weg.", schief: "Das Gericht stoppt die Arbeiten, bis du zahlst." },
  ] },
  { id: "unfall", titel: "Ein Arbeiter ist gestürzt", text: "Drei Meter tief, das Bein ist gebrochen. Das Amt will wissen, warum das Geländer fehlte.", grund: "Der Zeitplan war eng, und jemand hat gespart.", von: 0.2, bis: 0.75, wahl: [
    { label: "Alles anhalten und prüfen", text: "Jedes Gerüst, jede Leiter.", geld: 0.006, monate: 1, guete: 8, ergebnis: "Beim Prüfen fallen noch vier andere Stellen auf. Danach arbeiten alle sorgfältiger." },
    { label: "Geländer nachrüsten", text: "Nur an dieser Stelle.", geld: 0.002, risiko: 0.25, ergebnis: "Das Amt ist zufrieden.", schief: "Zwei Wochen später passiert es an der nächsten Stelle. Das Amt sperrt die Baustelle." },
    { label: "Die Baufirma soll es klären", text: "Es ist ihre Verantwortung.", monate: 2, guete: -4, ergebnis: "Sie klärt es, aber langsam. Zwei gute Leute gehen." },
  ] },
  { id: "aufzug", titel: "Die Aufzüge kommen ein halbes Jahr später", text: "Der Hersteller hat einen Großauftrag aus Dubai angenommen.", grund: "Du bist für ihn ein kleiner Kunde.", von: 0.45, bis: 0.85, wahl: [
    { label: "Anderer Hersteller", text: "Teurer, dafür pünktlich.", geld: 0.018, ergebnis: "Die neuen Aufzüge sind sogar leiser." },
    { label: "Warten", text: "Der Ausbau geht so weit wie möglich weiter.", monate: 3, ergebnis: "Bis dahin tragen alle ihre Farbeimer die Treppe hoch." },
    { label: "Selbst hinfahren", text: "Du redest mit dem Chef.", monate: 1, risiko: 0.4, geld: 0.004, ergebnis: "Er zieht dich vor. Dein Name hat geholfen.", schief: "Er hört höflich zu und ändert nichts." },
  ] },
  { id: "fenster", titel: "Falsche Fenster geliefert", text: "240 Fenster, alle acht Zentimeter zu schmal.", grund: "Der Plan hatte zwei Fassungen. Bestellt wurde die alte.", von: 0.45, bis: 0.8, wahl: [
    { label: "Zurück und neu", text: "So, wie es geplant war.", geld: 0.016, monate: 2, guete: 4, ergebnis: "Die richtigen Fenster sitzen auf den Millimeter." },
    { label: "Rahmen anpassen", text: "Breitere Leisten, kaum zu sehen.", geld: 0.005, guete: -8, ergebnis: "Von der Straße sieht es niemand. Von innen schon." },
    { label: "Den Planer zahlen lassen", text: "Es war sein Fehler.", monate: 3, risiko: 0.4, geld: 0.004, ergebnis: "Seine Versicherung übernimmt alles.", schief: "Er streitet es ab, und am Ende teilt ihr euch die Kosten." },
  ] },
  { id: "influencer", titel: "Deine Baustelle ist plötzlich berühmt", text: "Jemand hat bei Sonnenuntergang ein Foto vom Rohbau gemacht. Zwei Millionen Aufrufe.", grund: "Der Rohbau steht genau in der Blickachse der Brücke.", von: 0.3, bis: 0.75, wahl: [
    { label: "Aussicht öffnen", text: "Samstags dürfen Leute hoch.", geld: 0.004, wert: 0.02, ergebnis: "Die Schlange reicht um den Block. 300 Leute wollen dort einziehen." },
    { label: "Eigene Kampagne", text: "Mit Film und Anzeigen.", geld: 0.012, wert: 0.035, risiko: 0.3, ergebnis: "Die Anfragen verdoppeln sich.", schief: "Der Film wirkt gekauft. Es bleibt bei dem einen Foto." },
    { label: "Nichts tun", text: "Der Trubel legt sich.", wert: 0.005, ergebnis: "Eine Woche später redet niemand mehr davon." },
  ] },
  { id: "grossmieter", titel: "Eine Kanzlei will vier Etagen", text: "Sofort, zehn Jahre fest. Sie will aber eigene Treppen zwischen den Etagen.", grund: "Ihr altes Haus wird abgerissen.", von: 0.4, bis: 0.85, nur: "buero", wahl: [
    { label: "Umbauen und unterschreiben", text: "Vier Etagen sind sicher vermietet.", geld: 0.02, monate: 1, wert: 0.05, ergebnis: "Mit so einem Mieter steigt der Wert des ganzen Hauses." },
    { label: "Ohne Treppen anbieten", text: "Dafür drei Monate mietfrei.", wert: 0.03, risiko: 0.45, ergebnis: "Sie nimmt an.", schief: "Sie unterschreibt gegenüber." },
    { label: "Absagen", text: "Du willst viele kleine Mieter.", wert: 0.005, ergebnis: "Kleine Mieter kommen. Es dauert nur länger." },
  ] },
  { id: "betreiber", titel: "Der Betreiber will mehr Zimmer", text: "Statt der Bar im Dach lieber zwölf Zimmer. Er rechnet dir vor, was das bringt.", grund: "Seine letzten drei Häuser hatten leere Bars.", von: 0.4, bis: 0.8, nur: "hotel", wahl: [
    { label: "Zimmer bauen", text: "Mehr Pacht, weniger Charakter.", geld: 0.008, wert: 0.025, guete: -4, ergebnis: "Die Pacht steigt. Reiseführer nennen das Haus zweckmäßig." },
    { label: "Bar behalten", text: "Der Blick gehört allen.", guete: 6, wert: 0.012, ergebnis: "Die Bar wird zum Treffpunkt der Stadt." },
    { label: "Beides", text: "Die Bar wird kleiner und teurer.", geld: 0.022, monate: 1, wert: 0.04, risiko: 0.3, ergebnis: "Zwölf Zimmer und die beste Bar der Stadt.", schief: "Der Umbau frisst Geld, und die Bar wirkt gequetscht." },
  ] },
  { id: "vorkaeufer", titel: "Käufer springen ab", text: "Eine Familie nach der anderen storniert. In der Zeitung stand, der Bau verzögere sich.", grund: "Ein Gerücht aus dem Rathaus.", von: 0.35, bis: 0.85, nur: "wohnen", wahl: [
    { label: "Tag der offenen Baustelle", text: "Alle dürfen sehen, wie weit du bist.", geld: 0.004, wert: 0.01, ergebnis: "Beim Rundgang unterschreiben drei neue Familien." },
    { label: "Nachlass geben", text: "Wer bleibt, zahlt weniger.", wert: -0.02, ergebnis: "Die meisten bleiben." },
    { label: "Gegendarstellung", text: "Die Zeitung soll es richtigstellen.", risiko: 0.4, wert: 0, ergebnis: "Am nächsten Tag steht es richtig da.", schief: "Es liest sich, als hättest du etwas zu verbergen." },
  ] },
  { id: "energie", titel: "Neue Energievorschrift", text: "Ab sofort brauchen Neubauten eine bessere Dämmung. Deine Genehmigung ist älter und gilt noch.", grund: "Das Gesetz wurde letzte Woche beschlossen.", von: 0.2, bis: 0.65, wahl: [
    { label: "Freiwillig erfüllen", text: "Geringere Nebenkosten für jeden, der einzieht.", geld: 0.022, guete: 8, wert: 0.028, ergebnis: "Das Haus gilt als vorbildlich. Banken und Käufer mögen das." },
    { label: "Beim alten Plan bleiben", text: "Es ist erlaubt.", wert: -0.008, ergebnis: "Der Bau läuft. Später fragt jeder Käufer nach den Heizkosten." },
    { label: "Förderung beantragen", text: "Der Staat zahlt mit, wenn du wartest.", geld: 0.006, monate: 3, guete: 6, wert: 0.022, ergebnis: "Der Bescheid kommt. Drei Viertel der Dämmung zahlt der Staat." },
  ] },
  { id: "diebe", titel: "Kupfer gestohlen", text: "In der Nacht hat jemand alle Leitungen aus drei Etagen gezogen.", grund: "Der Bauzaun hatte seit Tagen ein Loch.", von: 0.4, bis: 0.75, wahl: [
    { label: "Wachdienst und neu verlegen", text: "Ab jetzt schläft hier jemand.", geld: 0.011, monate: 1, ergebnis: "Es passiert kein zweites Mal." },
    { label: "Nur neu verlegen", text: "Zweimal schlägt der Blitz nicht ein.", geld: 0.007, monate: 1, risiko: 0.35, ergebnis: "Es bleibt bei dem einen Mal.", schief: "Zwei Wochen später ist das neue Kupfer auch weg." },
    { label: "Auf Aluminium umsteigen", text: "Das klaut niemand.", geld: 0.004, monate: 1, guete: -6, ergebnis: "Es funktioniert. Elektriker rümpfen die Nase." },
  ] },
  { id: "kuenstler", titel: "Ein Künstler will deine Fassade", text: "Er bietet ein Relief über sechs Etagen an und will dafür nur das Material.", grund: "Er hat den Rohbau vom Zug aus gesehen.", von: 0.5, bis: 0.85, wahl: [
    { label: "Zusagen", text: "Das Haus bekommt ein Gesicht.", geld: 0.007, wert: 0.02, risiko: 0.25, ergebnis: "Touristen fotografieren es. Es steht in jedem Stadtführer.", schief: "Die Hälfte der Stadt hasst es. Immerhin kennt es jeder." },
    { label: "Nur in der Lobby", text: "Kleiner, aber sicher.", geld: 0.003, wert: 0.008, ergebnis: "Ein schöner erster Eindruck." },
    { label: "Absagen", text: "Du baust Häuser, keine Museen.", ergebnis: "Er fragt gegenüber." },
  ] },
  { id: "schneller", titel: "Der Rohbau ist sechs Wochen voraus", text: "Die Kolonne ist eingespielt. Der Polier fragt, ob er das Tempo halten soll.", grund: "Gute Leute und trockenes Wetter.", von: 0.3, bis: 0.6, wahl: [
    { label: "Prämie zahlen", text: "Tempo halten.", geld: 0.006, monate: -2, ergebnis: "Zwei Monate früher fertig. Das spart Zinsen." },
    { label: "Zeit in Sorgfalt stecken", text: "Lieber genauer arbeiten.", guete: 9, ergebnis: "Der Prüfer findet zum ersten Mal in seiner Laufbahn nichts." },
    { label: "Einfach weiter", text: "Läuft doch.", monate: -1, ergebnis: "Einen Monat früher als geplant." },
  ] },
  { id: "wasserschaden", titel: "Ein Rohr ist geplatzt", text: "Über Nacht stand das Wasser in vier Etagen. Die Wände sind nass.", grund: "Ein Ventil war nur von Hand zugedreht.", von: 0.65, bis: 0.95, wahl: [
    { label: "Wände raus und neu", text: "Danach ist sicher alles trocken.", geld: 0.02, monate: 2, guete: 3, ergebnis: "Teuer, aber da kommt nichts nach." },
    { label: "Trocknen lassen", text: "Gebläse und Geduld.", geld: 0.006, monate: 1, guete: -10, ergebnis: "Das Messgerät sagt trocken. Mehr oder weniger." },
    { label: "Versicherung melden", text: "Sie schickt einen Gutachter.", geld: 0.004, monate: 2, risiko: 0.3, ergebnis: "Sie zahlt fast alles.", schief: "Sie zahlt nichts: Das Ventil war dein Fehler." },
  ] },
  { id: "bieter", titel: "Jemand will dir den Rohbau abkaufen", text: "Ein Fonds zahlt dir deine Kosten und etwas drauf, wenn du heute aussteigst.", grund: "Er hat Geld, das bis Jahresende weg muss.", von: 0.35, bis: 0.75, wahl: [
    { label: "Verkaufen", text: "Kosten zurück und 9 % drauf. Das Haus baut ein anderer fertig.", aussteigen: 1.09, ergebnis: "Am Freitag wechselt das Schild am Bauzaun." },
    { label: "Nach der Eröffnung", text: "Er soll das fertige Haus kaufen.", wert: 0.03, risiko: 0.45, ergebnis: "Er gibt dir eine Zusage zu einem guten Preis.", schief: "Er kauft einen anderen Rohbau." },
    { label: "Ablehnen", text: "Du baust es fertig.", ergebnis: "Er meldet sich wieder, wenn es steht." },
  ] },
];
