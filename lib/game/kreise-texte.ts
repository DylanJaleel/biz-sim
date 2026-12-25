import type { Gabe } from "./nachbarn-texte";

// Die vier Kreise und ihre Menschen. Nur Text und feste Merkmale; die Regeln stehen in kreise.ts.

export type KreisId = "luxemburg" | "berlin" | "mosel" | "ring";
/** Was jemand hat und was jemand sucht. Passt beides zusammen, wird aus einer Vorstellung ein Geschäft. */
export type Gut = "kapital" | "kunden" | "technik" | "leute" | "firmen";

export const GUT: Record<Gut, string> = { kapital: "Kapital", kunden: "Kunden", technik: "Technik", leute: "Führungskräfte", firmen: "Firmen zum Kauf" };

export interface KreisDef {
  id: KreisId;
  name: string;
  ort: string;
  /** Der Abend, zu dem man fährt. */
  abend: string;
  text: string;
  /** Was die Leute dort für dich tun, wenn sie dir vertrauen. */
  bringt: string;
  gabe: Gabe;
  ticket: number;
  /** Kalendermonate (1 bis 12), in denen es Abende gibt; fehlt: immer. */
  monate?: number[];
}

export const KREISE: KreisDef[] = [
  {
    id: "luxemburg",
    name: "Family Offices",
    ort: "Luxemburg",
    abend: "Abend in der Bibliothek",
    text: "Familien, die seit Generationen Vermögen verwalten. Niemand hier fragt nach deinem Umsatz, alle fragen nach deinem Ruf.",
    bringt: "Käufer für deine Firmen, die mehr zahlen als der Markt",
    gabe: "kaeufer",
    ticket: 2_500,
  },
  {
    id: "berlin",
    name: "Gründer",
    ort: "Berlin",
    abend: "Gründerabend im Loft",
    text: "Leute, die gerade ihre zweite oder dritte Firma bauen. Wer hier dazugehört, hört von Runden, bevor es sie gibt.",
    bringt: "Einstieg bei jungen Firmen, bevor andere davon wissen",
    gabe: "junge",
    ticket: 0,
  },
  {
    id: "mosel",
    name: "Unternehmerfamilien",
    ort: "Winningen",
    abend: "Kellerabend auf dem Weingut",
    text: "Inhaber in dritter und vierter Generation. Über Verkäufe reden sie nur unter sich und erst nach dem zweiten Glas.",
    bringt: "Familienbetriebe, die nie öffentlich zum Verkauf stehen",
    gabe: "firma",
    ticket: 800,
  },
  {
    id: "ring",
    name: "Industrievorstände",
    ort: "Nürburgring",
    abend: "Renntag in der Box",
    text: "Vorstände großer Zulieferer und Hersteller. An der Strecke reden sie offener als in jedem Besprechungsraum.",
    bringt: "Große Kunden für deine Firmen",
    gabe: "kunde",
    ticket: 4_000,
    monate: [4, 5, 6, 7, 8, 9, 10],
  },
];

export interface KreisPerson {
  id: string;
  kreis: KreisId;
  name: string;
  female: boolean;
  rolle: string;
  hat: Gut;
  sucht: Gut;
  /** Gibt ungern nach: Zwei davon an einem Tisch streiten leicht. */
  stur?: boolean;
  /** Was die Person beim Zuhören erzählt, der Reihe nach. Der erste Satz verrät, was sie sucht. */
  erzaehlt: [string, string, string];
  /** Der Sturz: was passiert ist. */
  sturz: string;
  /** Wo die Person nach einem Aufstieg sitzt. */
  oben: string;
  firma: string;
}

export const KREIS_LEUTE: KreisPerson[] = [
  { id: "wintgen", kreis: "luxemburg", name: "Claire Wintgen", female: true, rolle: "Leitet das Vermögen ihrer Familie", hat: "kapital", sucht: "firmen", erzaehlt: ["„Wir haben mehr Geld als gute Firmen. Fonds kaufe ich nicht mehr, ich will wissen, wem der Laden gehört.“", "„Mein Großvater hat Stahl verkauft. Ich verkaufe Geduld.“", "„Wer mir nach einem schlechten Jahr noch dieselben Zahlen zeigt, bekommt mein Geld noch einmal.“"], sturz: "Ihre Cousins haben sie aus der Leitung gedrängt", oben: "Vorsitz im Investitionsausschuss", firma: "Wintgen Familienholding" },
  { id: "delvaux", kreis: "luxemburg", name: "Henri Delvaux", female: false, rolle: "Privatbankier", hat: "kapital", sucht: "technik", stur: true, erzaehlt: ["„Meine Bank rechnet wie vor dreißig Jahren. Ich suche jemanden, der das ändert, ohne dass es die Kunden merken.“", "„Ich habe zweimal in meinem Leben nachgegeben. Beide Male war es ein Fehler.“", "„Diskretion heißt nicht schweigen. Sie heißt, zu wissen, wem man es sagt.“"], sturz: "Seine Bank wird verkauft, und der neue Eigentümer braucht ihn nicht", oben: "Vorstand", firma: "Banque Delvaux & Cie" },
  { id: "harff", kreis: "luxemburg", name: "Beatrix von Harff", female: true, rolle: "Verwaltet elf Familienbetriebe", hat: "firmen", sucht: "leute", erzaehlt: ["„Elf Betriebe, und in vier davon geht der Geschäftsführer bald in Rente. Finden Sie mir vier gute Leute, und wir reden über alles.“", "„Ich kaufe nie den Betrieb. Ich kaufe die Meister.“", "„Zwei meiner Firmen würden woanders besser aufgehoben sein. Das sage ich nicht jedem.“"], sturz: "Zwei ihrer Betriebe sind pleite, die Familie will Antworten", oben: "Aufsichtsratsvorsitz", firma: "Harff Beteiligungen" },
  { id: "reuland", kreis: "luxemburg", name: "Paul Reuland", female: false, rolle: "Vermittelt Vorstände", hat: "leute", sucht: "kapital", erzaehlt: ["„Ich möchte mein Büro in Zürich und Wien eröffnen. Dafür brauche ich jemanden mit Geld und ohne Eile.“", "„Die Besten suchen nie. Man muss sie an einem schlechten Tag anrufen.“", "„Lebensläufe lese ich nicht. Ich frage den Fahrer.“"], sturz: "Sein Partner ist mit der Kundenliste verschwunden", oben: "Personalvorstand", firma: "Ardenne Industries" },
  { id: "soenmez", kreis: "berlin", name: "Lale Sönmez", female: true, rolle: "Gründerin, Software für Kliniken", hat: "technik", sucht: "kunden", erzaehlt: ["„Das Produkt ist fertig, drei Kliniken nutzen es täglich. Mir fehlt jemand, der mir bei den großen Trägern die Tür aufmacht.“", "„Meine erste Firma ist gescheitert, weil ich zu höflich war.“", "„Ich stelle nur Leute ein, die mir im Gespräch widersprechen.“"], sturz: "Ihr größter Investor steigt aus, das Geld reicht noch sechs Wochen", oben: "Vorständin für Digitales", firma: "Medicor Kliniken" },
  { id: "linde", kreis: "berlin", name: "Jaro Linde", female: false, rolle: "Gründer, Batterietechnik", hat: "technik", sucht: "kapital", stur: true, erzaehlt: ["„Die Zelle hält doppelt so lange. Was sie nicht kann, ist sich selbst eine Fabrik bauen. Dafür brauche ich echtes Geld.“", "„Mir haben sieben Leute gesagt, es geht nicht. Zwei davon arbeiten jetzt bei mir.“", "„Kompromisse sind für Leute, die nicht fertig gerechnet haben.“"], sturz: "Ein Prototyp ist abgebrannt, die Presse schreibt vom Ende", oben: "Technikvorstand", firma: "Voltan Energie" },
  { id: "rau", kreis: "berlin", name: "Philippa Rau", female: true, rolle: "Baut Teams für junge Firmen auf", hat: "leute", sucht: "technik", erzaehlt: ["„Ich kenne vierhundert Entwickler mit Namen. Was mir fehlt, ist ein Werkzeug, das sie besser zuordnet als mein Kopf.“", "„Die zweite Einstellung entscheidet mehr als die erste.“", "„Wer im Gespräch nur ‚wir‘ sagt, war meistens nicht dabei.“"], sturz: "Drei Kunden zahlen nicht, sie muss ihr Büro schließen", oben: "Personalvorständin", firma: "Kranich Software" },
  { id: "petri", kreis: "berlin", name: "Milan Petri", female: false, rolle: "Gründer, Handelsplattform", hat: "kunden", sucht: "leute", erzaehlt: ["„Neuntausend Händler auf der Plattform und ein Finanzchef, der gestern gekündigt hat. Kennen Sie jemanden, der ruhig bleibt?“", "„Wachstum ist einfach. Danach aufzuräumen ist der Beruf.“", "„Ich habe die erste Version an einem Wochenende gebaut. Die Rechnung dafür zahlen wir heute noch.“"], sturz: "Der Beirat hat ihn als Geschäftsführer abgesetzt", oben: "Vertriebsvorstand", firma: "Handelsunion" },
  { id: "schiefer", kreis: "mosel", name: "Gernot Schiefer", female: false, rolle: "Inhaber, Maschinenbau in vierter Generation", hat: "firmen", sucht: "leute", stur: true, erzaehlt: ["„Meine Tochter will nicht, mein Sohn kann nicht. Ich suche jemanden, der die Firma führt, ohne sie umzukrempeln.“", "„Am Stammtisch weiß jeder, wer verkauft. Nur die Zeitung weiß es nie.“", "„Ich habe noch nie einen Berater bezahlt, der mir recht gegeben hat.“"], sturz: "Ein Großkunde ist weg, die Hausbank kündigt ihm die Linie", oben: "Verbandspräsident und Aufsichtsrat", firma: "Schiefer Gruppe" },
  { id: "thelen", kreis: "mosel", name: "Walburga Thelen", female: true, rolle: "Beliefert 900 Restaurants", hat: "kunden", sucht: "kapital", erzaehlt: ["„Ich könnte den Wettbewerber in Trier kaufen. Er will, ich will, nur die Bank rechnet seit März.“", "„Wer pünktlich zahlt, bekommt bei mir auch im Winter Spargel.“", "„Neunhundert Köche, neunhundert Meinungen. Danach ist jede Verhandlung ein Spaziergang.“"], sturz: "Ein Lagerbrand hat ihr halbes Geschäft vernichtet", oben: "Vorständin", firma: "Rheinland Feinkost" },
  { id: "kasper", kreis: "mosel", name: "Rainer Kasper", female: false, rolle: "Inhaber von drei Handwerksbetrieben", hat: "firmen", sucht: "technik", erzaehlt: ["„Wir schreiben die Aufträge noch auf Zettel. Wer mir das löst, ohne dass meine Leute kündigen, hat einen Freund fürs Leben.“", "„Einen Betrieb gebe ich ab. Welchen, entscheide ich nach dem Käufer.“", "„Mein Vater hat gesagt: Kauf nie etwas, das du nicht reparieren kannst.“"], sturz: "Er hat für einen Freund gebürgt und haftet jetzt selbst", oben: "Geschäftsführer", firma: "Kasper Haustechnik" },
  { id: "moog", kreis: "mosel", name: "Hiltrud Moog", female: true, rolle: "Hat ihre Brauerei verkauft", hat: "kapital", sucht: "kunden", erzaehlt: ["„Mein Geld steckt jetzt in einer kleinen Fabrik für Gläser. Schöne Gläser. Es weiß nur niemand.“", "„Verkauft habe ich an dem Tag, an dem mir langweilig war.“", "„Ich frage jeden, was er mit dem zweiten Geld macht. Das erste gibt jeder gleich aus.“"], sturz: "Ihre Glasfabrik schreibt rote Zahlen, sie steckt alles hinein", oben: "Beirätin", firma: "Moselglas" },
  { id: "stahlberg", kreis: "ring", name: "Viktor Stahlberg", female: false, rolle: "Einkaufsvorstand eines Zulieferers", hat: "kunden", sucht: "firmen", stur: true, erzaehlt: ["„Wir wollen drei Lieferanten kaufen statt sie zu drücken. Mein Problem: Sobald ich anrufe, verdoppelt sich der Preis.“", "„In Kurve sieben sieht man, wer bremst, weil er muss, und wer, weil er denkt.“", "„Ich vergesse Preise. Unpünktlichkeit vergesse ich nie.“"], sturz: "Eine Rückrufaktion kostet ihn den Posten", oben: "Vorstandschef", firma: "Rheinstahl Automotive" },
  { id: "esch", kreis: "ring", name: "Corinna Esch", female: true, rolle: "Leitet ein Logistiknetz mit 40 Standorten", hat: "kunden", sucht: "technik", erzaehlt: ["„Vierzig Standorte, elf verschiedene Systeme. Ich suche kein weiteres System, ich suche eines, das die anderen überflüssig macht.“", "„Mein Boxenstopp dauert vier Minuten: Lkw rein, Lkw raus.“", "„Wer mir einen Termin nennt, den er nicht halten kann, spart uns beiden Zeit, wenn er gleich geht.“"], sturz: "Ein Streik hat ihr Netz lahmgelegt, der Vorstand sucht jemanden, der schuld ist", oben: "Vorständin für das Tagesgeschäft", firma: "Transnord Logistik" },
  { id: "holtkamp", kreis: "ring", name: "Arne Holtkamp", female: false, rolle: "Finanzvorstand eines Herstellers", hat: "kapital", sucht: "leute", erzaehlt: ["„Wir haben zwei Milliarden für neue Geschäfte und niemanden, der sie führen will. Alle wollen in den alten Konzern.“", "„Ich fahre selbst, aber nur, wenn keiner zusieht.“", "„Ein guter Plan passt auf eine Seite. Ein ehrlicher auf eine halbe.“"], sturz: "Er hat eine Gewinnwarnung zu spät gemeldet und muss gehen", oben: "Vorstandschef", firma: "Holsten Mobility" },
  { id: "falk", kreis: "ring", name: "Judith Falk", female: true, rolle: "Personalvorständin", hat: "leute", sucht: "firmen", erzaehlt: ["„Wir bauen Stellen ab, und ich habe Werkleiter, um die sich jeder reißen müsste. Mir wäre ein Zukauf lieber als eine Abfindung.“", "„Kündigen kann jeder. Danach noch gegrüßt zu werden ist Arbeit.“", "„An der Strecke sind alle gleich nervös. Das mag ich.“"], sturz: "Der Betriebsrat hat sie öffentlich zum Rücktritt aufgefordert", oben: "Vorstandschefin", firma: "Falk Industries" },
];
