// Stufen, Prominente und Themen der Bekanntheit. Alle Personen und Marken sind erfunden.

export interface StufeDef {
  name: string;
  /** Vermögen und Bekanntheit, ab denen du dazugehörst. */
  vermoegen: number;
  wert: number;
  neu: string;
  titel: string;
}

export const STUFEN_RUHM: readonly StufeDef[] = [
  { name: "Unbekannt", vermoegen: 0, wert: 0, neu: "Außerhalb deiner Firmen kennt dich niemand.", titel: "" },
  { name: "In der Branche bekannt", vermoegen: 10_000_000, wert: 15, neu: "Du empfiehlst eigene Firmen, und die Fachpresse druckt es.", titel: "Wer ist die Person hinter diesen Firmen?" },
  { name: "Name im Wirtschaftsteil", vermoegen: 100_000_000, wert: 35, neu: "Prominente kommen mit Ideen auf dich zu, und du setzt Themen in der Politik.", titel: "Das leise Imperium" },
  { name: "Öffentliche Person", vermoegen: 500_000_000, wert: 55, neu: "Die Politik ruft an. Vor deinem Haus stehen Fotografen.", titel: "Was will dieser Mensch noch kaufen?" },
  { name: "Legende", vermoegen: 1_000_000_000, wert: 72, neu: "Ein Satz von dir bewegt Aktienkurse.", titel: "Eine Milliarde und kein Ende" },
];

export interface PromiDef {
  id: string;
  name: string;
  female: boolean;
  beruf: string;
  marke: string;
  idee: string;
  /** Branchen, in denen Werbung mit dieser Person besonders zieht. */
  passt: string[];
  /** 0..1: wie wenig Ärger sie macht. */
  treu: number;
  /** 0..1: wie gut die eigene Marke wird. */
  talent: number;
  skandal: string;
}

export const PROMIS: readonly PromiDef[] = [
  { id: "arendt", name: "Lina Arendt", female: true, beruf: "Schwimm-Olympiasiegerin", marke: "Bahn Vier", idee: "Schwimmschulen in alten Hallenbädern, die Städte sonst schließen", passt: ["Gesundheit", "Bildung"], treu: 0.95, talent: 0.6, skandal: "Ein alter Trainer behauptet, sie habe Proben verschwiegen." },
  { id: "marlow", name: "Till Marlow", female: false, beruf: "Rennfahrer", marke: "Marlow Classics", idee: "Alte Sportwagen auf Elektroantrieb umbauen", passt: ["Industrie", "Handwerk", "Mobilität"], treu: 0.6, talent: 0.5, skandal: "Er ist nachts mit 190 durch die Stadt gefahren, mit Video." },
  { id: "voigtland", name: "Edda Voigtland", female: true, beruf: "Schauspielerin", marke: "Haus Edda", idee: "Möbel und Stoffe aus den Werkstätten kleiner Betriebe", passt: ["Handel", "Handwerk", "Konsum"], treu: 0.85, talent: 0.7, skandal: "Ein Näherin-Verband rechnet vor, was sie pro Stück bezahlt." },
  { id: "brehm", name: "Kolja Brehm", female: false, beruf: "Fernsehkoch", marke: "Brehms Brühe", idee: "Fertige Fonds für Leute, die gern kochen, aber keine sechs Stunden Zeit haben", passt: ["Lebensmittel", "Konsum", "Handel"], treu: 0.7, talent: 0.75, skandal: "In seinem Restaurant hat das Gesundheitsamt eine Küche geschlossen." },
  { id: "falk", name: "Hanna Falk", female: true, beruf: "Künstlerin", marke: "Falk Farben", idee: "Wandfarben, die auf jedem Foto gleich aussehen", passt: ["Handwerk", "Bau", "Handel"], treu: 0.9, talent: 0.45, skandal: "Ein ehemaliger Assistent sagt, die Bilder seien von ihm." },
  { id: "reuss", name: "Janno Reuß", female: false, beruf: "Moderator", marke: "Frag Janno", idee: "Eine App, in der Handwerker per Video antworten", passt: ["Software", "Dienstleistung", "Handwerk"], treu: 0.55, talent: 0.4, skandal: "Ein Mitschnitt macht die Runde, in dem er über seine Zuschauer lacht." },
  { id: "sanders", name: "Amelie Sanders", female: true, beruf: "Fußball-Nationalspielerin", marke: "Elf Freundinnen", idee: "Sportschuhe, die für Frauenfüße gebaut sind und nicht nur kleiner", passt: ["Konsum", "Gesundheit", "Handel"], treu: 0.9, talent: 0.8, skandal: "Ihr Berater hat Geld in Dubai versteckt, sie wusste angeblich nichts." },
  { id: "lindt", name: "Vico Lenz", female: false, beruf: "Musiker", marke: "Stille Räume", idee: "Kopfhörer für Großraumbüros", passt: ["Software", "Industrie", "Konsum"], treu: 0.45, talent: 0.65, skandal: "Er hat ein Hotelzimmer zerlegt und die Rechnung nicht bezahlt." },
];

export type ThemaId = "nachfolge" | "gruender" | "energie";
export const THEMEN: Record<ThemaId, { kurz: string; titel: string; forderung: string; folge: string; ja: string; nein: string }> = {
  nachfolge: {
    kurz: "Nachfolge",
    titel: "Wer übernimmt den Mittelstand?",
    forderung: "Weniger Steuern, wenn ein Betrieb in gute Hände geht",
    folge: "Klappt es, kommen zwei Familienbetriebe direkt zu dir.",
    ja: "Das Gesetz ist durch. Zwei Inhaber haben sich gemeldet, bevor sie mit jemand anderem reden.",
    nein: "Eine Talkshow hat aus deinem Vorschlag ein Geschenk für Reiche gemacht.",
  },
  gruender: {
    kurz: "Junge Firmen",
    titel: "Gründen muss leichter werden",
    forderung: "Startgeld vom Bund für junge Firmen",
    folge: "Klappt es, wachsen deine Startups ein Jahr lang schneller.",
    ja: "Das Startgeld kommt. Deine jungen Firmen stellen ein.",
    nein: "Die Opposition fragt, wie viele dieser jungen Firmen dir gehören.",
  },
  energie: {
    kurz: "Strompreis",
    titel: "Strom darf kein Luxus sein",
    forderung: "Ein fester Strompreis für Betriebe",
    folge: "Klappt es, sinken die Kosten deiner Familienbetriebe um 1,5 %.",
    ja: "Der feste Strompreis gilt. Deine Betriebe merken es auf der nächsten Rechnung.",
    nein: "Umweltverbände zeigen Fotos von deinem Jet.",
  },
};
