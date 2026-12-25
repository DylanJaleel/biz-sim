// Texte für Private Equity: elf Fonds mit eigener Art, ihre Firmen, Sparten von Konzernen und die Fragen,
// die nach einem Kauf kommen. Alle Häuser und Menschen sind erfunden.

export interface HausDef {
  /** Dieselbe Kennung wie in der Rangliste der Investoren (grossdeals.ts). */
  id: string;
  name: string;
  stadt: string;
  kopf: string;
  vorname: string;
  figur: "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "f1" | "f2" | "f3" | "f4" | "f5" | "f6";
  art: string;
  /** So groß sind die Firmen, die der Fonds kauft (Mio. €). */
  groesse: [number, number];
  /** Wie hart gespart wird (0..1): hebt den Gewinn heute und rächt sich später. */
  haerte: number;
  /** Jahre, die der Fonds eine Firma behält. */
  haelt: [number, number];
}

export const HAEUSER: HausDef[] = [
  { id: "nordwall", name: "Nordwall Equity Partners", stadt: "London", kopf: "Marcus Adeyemi", vorname: "Marcus", figur: "m6", art: "Kauft nur Großes, rechnet auf die Stelle genau und verkauft pünktlich.", groesse: [260, 900], haerte: 0.7, haelt: [4, 6] },
  { id: "castell", name: "Castell Kapital", stadt: "München", kopf: "Viktoria Castell", vorname: "Viktoria", figur: "f3", art: "Bringt eigene Leute mit und baut Firmen wirklich um.", groesse: [160, 480], haerte: 0.35, haelt: [5, 7] },
  { id: "hohenried", name: "Hohenried Beteiligungen", stadt: "Zürich", kopf: "Reto Hohenried", vorname: "Reto", figur: "m2", art: "Hat Geduld und zahlt lieber etwas mehr für ein ruhiges Geschäft.", groesse: [110, 320], haerte: 0.15, haelt: [6, 8] },
  { id: "alpenblick", name: "Alpenblick Private Equity", stadt: "München", kopf: "Florian Lechner", vorname: "Florian", figur: "m4", art: "Kauft viele kleine Firmen zu einer großen zusammen.", groesse: [70, 200], haerte: 0.45, haelt: [4, 6] },
  { id: "brueckner", name: "Brückner Holding", stadt: "Stuttgart", kopf: "Sabine Brückner", vorname: "Sabine", figur: "f6", art: "Kommt aus der Industrie und fragt zuerst nach den Maschinen.", groesse: [45, 130], haerte: 0.25, haelt: [5, 7] },
  { id: "hanse", name: "Hanse Capital Partners", stadt: "Hamburg", kopf: "Jan Petersen", vorname: "Jan", figur: "m1", art: "Schnell entschlossen, trägt viel Kredit und steht oft unter Zeitdruck.", groesse: [32, 90], haerte: 0.8, haelt: [3, 5] },
  { id: "rheintal", name: "Rheintal Capital", stadt: "Köln", kopf: "Aylin Demir", vorname: "Aylin", figur: "f1", art: "Setzt auf Vertrieb und nimmt gern Unternehmer als Partner dazu.", groesse: [20, 60], haerte: 0.3, haelt: [4, 6] },
  { id: "nordkap", name: "Nordkap Buyout Fonds", stadt: "Kiel", kopf: "Hauke Jensen", vorname: "Hauke", figur: "m5", art: "Spart zuerst und schaut danach, was übrig bleibt.", groesse: [12, 38], haerte: 0.9, haelt: [3, 5] },
  { id: "elbgrund", name: "Elbgrund Invest", stadt: "Dresden", kopf: "Mai Nguyen", vorname: "Mai", figur: "f5", art: "Kennt jede Firma persönlich und verkauft ungern an Fremde.", groesse: [8, 24], haerte: 0.2, haelt: [5, 7] },
  { id: "isarkreis", name: "Isarkreis Beteiligungen", stadt: "Rosenheim", kopf: "Daniel Okafor", vorname: "Daniel", figur: "m6", art: "Klein, freundlich, und bei Verträgen erstaunlich zäh.", groesse: [5, 16], haerte: 0.3, haelt: [4, 6] },
  { id: "kontor", name: "Kontor Zwölf", stadt: "Bremen", kopf: "Lena Wittrock", vorname: "Lena", figur: "f4", art: "Drei Leute in einem Büro am Hafen. Jeder Kauf ist für sie der wichtigste.", groesse: [3, 9], haerte: 0.25, haelt: [4, 6] },
];

/** Firmen, die Fonds besitzen, nach Branche (wie in dealgen.ts). */
export const PE_FIRMEN: Record<string, string[]> = {
  Mobilität: ["Achswerk Hagen", "Reifen Union", "Karosserie Vogt", "Ladepark Nord", "Flottendienst Mertens"],
  "Software für Firmen": ["Kontura Systeme", "Belegwerk", "Schichtplan Pro", "Lagerkopf", "Praxisblick"],
  Lebensmittel: ["Mühle Hartwig", "Feinkost Sander", "Bäckerkette Ohlsen", "Käserei Allgäu Süd", "Teehaus Friesland"],
  Bildung: ["Lernhaus Akademie", "Prüfzentrum West", "Fahrschulen Kranz", "Sprachinstitut Halle", "Meisterschule Rhein"],
  Logistik: ["Spedition Overbeck", "Paketring", "Kühlfracht Ems", "Lagerhaus Mitte", "Möbeltransport Lindner"],
  Gesundheit: ["Zahnzentren Viva", "Pflegedienst Morgenrot", "Labor Hartung", "Augenkliniken Süd", "Reha Seeblick"],
  Energie: ["Wärmewerk Anders", "Zählerdienst Kraus", "Solarbau Rhön", "Kesselbau Ritter", "Biogas Altmark"],
  Finanzen: ["Maklerhaus Bergmann", "Leasing Kontor", "Inkasso Hallenser", "Kassensysteme Pohl", "Lohnbüro Weber"],
  "Bau und Handwerk": ["Dachbau Sommer", "Fensterwerk Dahl", "Elektro Brinkmann", "Gerüstbau Kühn", "Sanitär Holtmann"],
  Tourismus: ["Ferienpark Ostsee", "Reisebus Albers", "Berghotels Zirm", "Campingwelt", "Bootsverleih Müritz"],
};

/** Sparten, von denen sich ein börsennotierter Konzern trennt. */
export const SPARTEN: { id: string; konzern: string; name: string; sector: string; warum: string }[] = [
  { id: "seehaus", konzern: "alpenblick", name: "Seehaus Hotels", sector: "Tourismus", warum: "Der Konzern will nur noch teure Häuser in den Bergen betreiben." },
  { id: "waerme", konzern: "nordlicht", name: "Nordlicht Wärme", sector: "Energie", warum: "Der Konzern steckt sein Geld ab jetzt in Stromnetze." },
  { id: "makler", konzern: "nordstern", name: "Nordstern Makler", sector: "Finanzen", warum: "Die Aufsicht verlangt, dass Versicherung und Makler getrennt werden." },
  { id: "backwaren", konzern: "linden", name: "Linden Backwaren", sector: "Lebensmittel", warum: "Die Supermärkte kaufen ihr Brot inzwischen günstiger ein." },
  { id: "nutzfahrzeuge", konzern: "falkenberg", name: "Falkenberg Nutzfahrzeuge", sector: "Mobilität", warum: "Der Konzern braucht Geld für den Umbau auf Elektroautos." },
  { id: "labor", konzern: "medivia", name: "Medivia Labor", sector: "Gesundheit", warum: "Der neue Vorstand will sich auf Kliniken beschränken." },
  { id: "kuehlhaus", konzern: "hansekai", name: "Hansekai Kühlhäuser", sector: "Logistik", warum: "Die Kühlhäuser liegen im Binnenland und haben mit dem Hafen nichts zu tun." },
  { id: "dach", konzern: "havelbau", name: "Havelbau Dach", sector: "Bau und Handwerk", warum: "Der Konzern baut lieber Brücken als Einfamilienhäuser." },
  { id: "lohn", konzern: "datavia", name: "Datavia Lohn", sector: "Software für Firmen", warum: "Ein Aktionär drängt den Vorstand, sich auf Buchhaltung zu beschränken." },
  { id: "lernen", konzern: "spielhof", name: "Spielhof Lernen", sector: "Bildung", warum: "Lernspiele wachsen, aber der Konzern will wieder nur Unterhaltung machen." },
];

/** Wirkung einer Antwort. Anteile vom Jahresumsatz (kosten) oder Veränderungen der Firma. */
export interface PeWirkung {
  /** Einmalig aus der Kasse der Firma, Anteil vom Jahresumsatz. */
  kosten?: number;
  /** Dauerhaft auf die Fixkosten, Anteil vom Monatsumsatz (negativ spart). */
  fix?: number;
  /** Umsatz auf einen Schlag (0,04 = 4 % mehr). */
  umsatz?: number;
  morale?: number;
  trust?: number;
  management?: number;
  product?: number;
  /** Verhältnis zum Fonds. */
  nah?: number;
  /** Ausschüttung an alle Eigentümer, Anteil der Kasse. */
  ausschuettung?: number;
}
export interface PeWahl {
  label: string;
  text: string;
  wirkung: PeWirkung;
}

/** Die drei Schritte, bis eine Sparte ohne ihren Konzern leben kann. */
export const TRENNUNG: { id: string; titel: string; text: string; wahl: [PeWahl, PeWahl, PeWahl] }[] = [
  {
    id: "it",
    titel: "Die Computer gehören noch dem Konzern",
    text: "Rechnungen, Lager und E-Mail laufen auf fremden Servern. In drei Monaten schaltet der Konzern ab.",
    wahl: [
      { label: "Eigenes System kaufen", text: "Teuer, aber danach hängt ihr an niemandem mehr.", wirkung: { kosten: 0.03, product: 5 } },
      { label: "Beim Konzern mieten", text: "Nichts ändert sich, nur schickt der Konzern jeden Monat eine Rechnung.", wirkung: { fix: 0.012 } },
      { label: "Günstig selbst bauen", text: "Zwei Leute basteln etwas zusammen. Die ersten Wochen gehen Aufträge verloren.", wirkung: { kosten: 0.008, umsatz: -0.04, morale: -5 } },
    ],
  },
  {
    id: "name",
    titel: "Der Name läuft aus",
    text: "Ihr dürft den Namen des Konzerns noch ein halbes Jahr führen. Kunden kennen euch unter keinem anderen.",
    wahl: [
      { label: "Neuer Name, große Kampagne", text: "Jeder Kunde bekommt Besuch, jedes Schild wird getauscht.", wirkung: { kosten: 0.022, umsatz: 0.03, morale: 4 } },
      { label: "Namen weiter mieten", text: "Kein Risiko, aber eine Gebühr auf jeden Euro Umsatz.", wirkung: { fix: 0.009 } },
      { label: "Leise umbenennen", text: "Neues Schild, neue Rechnung, sonst nichts. Manche Kunden finden euch nicht wieder.", wirkung: { kosten: 0.004, umsatz: -0.035 } },
    ],
  },
  {
    id: "leute",
    titel: "Es fehlt eine eigene Verwaltung",
    text: "Lohn, Recht und Einkauf hat bisher der Konzern gemacht. Zwölf seiner Leute würden zu euch wechseln.",
    wahl: [
      { label: "Alle zwölf holen", text: "Sie kennen das Geschäft und verdienen Konzerngehälter.", wirkung: { fix: 0.008, management: 9, trust: 4 } },
      { label: "Die vier Besten holen", text: "Den Rest machen eure Leute mit. Das wird ein hartes Jahr.", wirkung: { kosten: 0.006, fix: 0.003, management: 4, morale: -6 } },
      { label: "Alles nach außen geben", text: "Ein Dienstleister übernimmt. Billig, aber niemand fühlt sich zuständig.", wirkung: { kosten: 0.004, management: -6, trust: -4 } },
    ],
  },
];

/** Was ein Fonds als Miteigentümer von dir will. */
export const PARTNER_FRAGEN: { id: string; titel: string; text: string; wahl: [PeWahl, PeWahl, PeWahl] }[] = [
  {
    id: "dividende",
    titel: "Wir wollen Geld sehen",
    text: "Die Kasse ist voll und unser Fonds muss seinen Anlegern etwas zeigen. Wir schlagen eine Ausschüttung vor.",
    wahl: [
      { label: "Halbe Kasse ausschütten", text: "Jeder bekommt seinen Anteil, du auch.", wirkung: { ausschuettung: 0.5, nah: 8, trust: -3 } },
      { label: "Ein Viertel ausschütten", text: "Ein Kompromiss, der niemanden begeistert.", wirkung: { ausschuettung: 0.25, nah: 2 } },
      { label: "Das Geld bleibt in der Firma", text: "Die Leitung freut sich, der Fonds nicht.", wirkung: { nah: -8, trust: 5, morale: 3 } },
    ],
  },
  {
    id: "sparen",
    titel: "Da geht noch etwas bei den Kosten",
    text: "Unsere Berater haben jede Abteilung angesehen. Sie finden überall jemanden, der doppelt arbeitet.",
    wahl: [
      { label: "Den Plan umsetzen", text: "Der Gewinn steigt sofort. Einige gute Leute gehen mit.", wirkung: { fix: -0.022, morale: -13, product: -3, nah: 7 } },
      { label: "Nur Einkauf und Mieten", text: "Verträge neu verhandeln, niemand verliert den Job.", wirkung: { fix: -0.009, nah: 2 } },
      { label: "Nichts streichen", text: "Du stellst dich vor die Belegschaft, und das spricht sich herum.", wirkung: { morale: 8, nah: -7 } },
    ],
  },
  {
    id: "chef",
    titel: "Wir haben jemanden für die Leitung",
    text: "Eine Frau aus unserem Netz hat zwei solche Firmen groß gemacht. Sie könnte im nächsten Monat anfangen.",
    wahl: [
      { label: "Sie übernimmt", text: "Mehr Tempo und eine Leitung, die dem Fonds verbunden ist.", wirkung: { management: 13, kosten: 0.004, trust: -9, nah: 7 } },
      { label: "Sie berät ein Jahr", text: "Die bisherige Leitung bleibt und lernt dazu.", wirkung: { management: 6, kosten: 0.005, nah: 2 } },
      { label: "Die Leitung bleibt", text: "Du vertraust den Leuten, die da sind.", wirkung: { trust: 8, nah: -5 } },
    ],
  },
  {
    id: "kunden",
    titel: "Wir öffnen euch ein paar Türen",
    text: "Drei unserer anderen Firmen könnten bei euch kaufen. Dafür erwarten sie Vorzugspreise.",
    wahl: [
      { label: "Annehmen", text: "Mehr Umsatz, weniger Gewinn an jedem Auftrag.", wirkung: { umsatz: 0.07, fix: 0.022, nah: 5 } },
      { label: "Zu normalen Preisen", text: "Eine der drei sagt zu.", wirkung: { umsatz: 0.022, nah: 1 } },
      { label: "Danke, nein", text: "Ihr bleibt unabhängig, und das wissen eure Kunden zu schätzen.", wirkung: { trust: 3, nah: -3 } },
    ],
  },
  {
    id: "ausbau",
    titel: "Jetzt oder nie: verdoppeln",
    text: "Der Markt ist gerade offen. Wir würden alles, was die Firma verdient, in neue Standorte stecken.",
    wahl: [
      { label: "Voll mitgehen", text: "Ein teures Jahr, danach eine größere Firma.", wirkung: { kosten: 0.05, umsatz: 0.09, morale: -4, nah: 6 } },
      { label: "Einen Standort testen", text: "Weniger Risiko, weniger Wirkung.", wirkung: { kosten: 0.016, umsatz: 0.028, nah: 1 } },
      { label: "Erst das Bestehende ordnen", text: "Prozesse aufräumen statt wachsen.", wirkung: { product: 6, management: 3, nah: -5 } },
    ],
  },
];

/** Was ein hart sparender Fonds gestrichen hat. Kommt nach dem Kauf heraus, wenn du nicht fragst. */
export const GESTRICHEN = [
  "Zwei Jahre lang wurde keine Maschine gewartet",
  "Die besten sechs Verkäufer sind letztes Jahr gegangen und nie ersetzt worden",
  "Der wichtigste Liefervertrag läuft in wenigen Monaten aus",
  "Die Entwicklung besteht nur noch aus einer Person kurz vor der Rente",
  "Die Gebäude wurden verkauft und teuer zurückgemietet",
] as const;
