import type { ModellId } from "./modell";

// Krisensitzungen: Jede dauert drei Runden. In jeder ist etwas unklar, und du kannst genau eine Person fragen.
// Wer die richtige fragt, weiß, welche Entscheidung passt. Regeln: krise.ts.

export type Berater = "finanz" | "technik" | "presse" | "recht" | "chef";
export const BERATER: Record<Berater, { name: string; rolle: string; figur: "f2" | "m3" | "m4" | "f4" | "m5" }> = {
  finanz: { name: "Miriam Vogel", rolle: "Finanzen", figur: "f2" },
  technik: { name: "Timo Ritter", rolle: "Technik und Betrieb", figur: "m3" },
  presse: { name: "Ole Brandt", rolle: "Presse", figur: "m4" },
  recht: { name: "Dr. Selma Aydın", rolle: "Recht", figur: "f4" },
  chef: { name: "Geschäftsführung", rolle: "Geschäftsführung", figur: "m5" },
};

export interface Frage {
  an: Berater;
  frage: string;
  /** Verrät diese Antwort, was wirklich los ist? Dann steht hier, was bei „ja“ und bei „nein“ kommt. */
  klar?: [ja: string, nein: string];
  /** Sonst: eine ehrliche Antwort, die hier nicht weiterhilft. */
  egal?: string;
}
export interface Weg {
  label: string;
  text: string;
  /** Richtig, wenn die Lage so ist; „sicher“ geht immer, kostet aber. */
  richtig: "ja" | "nein" | "sicher";
  /** Anteil eines Monatsumsatzes. */
  kosten: number;
  /** Was danach passiert, wenn es passte und wenn nicht. */
  gut: string;
  schlecht: string;
}
export interface Krisenrunde {
  uhr: string;
  lage: string;
  fragen: [Frage, Frage];
  wege: [Weg, Weg, Weg];
}
export interface KrisenFall {
  id: string;
  titel: string;
  /** Steht im Betreff und in der Zeitung. */
  zeile: string;
  modelle?: ModellId[];
  /** Nur für Firmen, auf die das zutrifft (krise.ts). */
  nur?: "boerse" | "grosskunde" | "team";
  /** So viel Umsatz steht auf dem Spiel. */
  schaden: number;
  runden: [Krisenrunde, Krisenrunde, Krisenrunde];
  /** Drei Monate später. */
  spaeter: [gut: string, schlecht: string];
}

export const KRISEN: KrisenFall[] = [
  {
    id: "hack",
    titel: "Die Bildschirme sind schwarz",
    zeile: "Hacker legen {firma} lahm",
    schaden: 0.16,
    runden: [
      {
        uhr: "6:40 Uhr",
        lage: "Alle Rechner von {firma} sind verschlüsselt. Auf jedem Bildschirm steht dieselbe Forderung: Geld bis Mitternacht, sonst ist alles weg.",
        fragen: [
          { an: "technik", frage: "Haben wir Sicherungen, die sie nicht erwischt haben?", klar: ["Ja, die Bänder im Keller hängen an keinem Netz. Stand von vorgestern.", "Nein. Sie waren seit Wochen im System und haben die Sicherungen zuerst gelöscht."] },
          { an: "presse", frage: "Weiß draußen schon jemand davon?", egal: "Noch nicht. Aber die erste Schicht steht vor verschlossenen Türen, das bleibt keine zwei Stunden geheim." },
        ],
        wege: [
          { label: "Nicht zahlen, alles neu aufsetzen", text: "Rechner löschen und aus den Sicherungen zurückholen.", richtig: "ja", kosten: 0.05, gut: "Um 14 Uhr läuft das Lager wieder, um 20 Uhr der Rest.", schlecht: "Es gibt nichts zurückzuholen. Zwei Tage später stehen die Leute immer noch vor leeren Bildschirmen." },
          { label: "Mit den Erpressern verhandeln", text: "Ein Spezialist drückt den Preis. Die Polizei rät ab.", richtig: "nein", kosten: 0.25, gut: "Für ein Drittel der Forderung kommt der Schlüssel, und er funktioniert.", schlecht: "Ihr zahlt für Daten, die ihr im Keller hattet." },
          { label: "Notbetrieb auf Papier", text: "Alle arbeiten von Hand weiter, bis die Lage klar ist. Langsam, aber es bricht nichts ab.", richtig: "sicher", kosten: 0.15, gut: "Zettel, Telefone, Taschenrechner. Die wichtigsten Kunden bekommen ihre Ware.", schlecht: "" },
        ],
      },
      {
        uhr: "11:15 Uhr",
        lage: "Ein Journalist ruft an. Er hat gehört, dass auch Kundendaten weg sind, und schreibt in einer Stunde.",
        fragen: [
          { an: "technik", frage: "Sind Kundendaten abgeflossen?", klar: ["Leider ja. Nachts gingen vierzig Gigabyte nach draußen, Adressen und Rechnungen.", "Nein. Ich habe die Leitungen geprüft, es ging nichts raus."] },
          { an: "finanz", frage: "Was kostet uns ein Tag Stillstand?", egal: "Ungefähr ein Dreißigstel des Monats. Das ist aber gerade nicht die Frage des Journalisten." },
        ],
        wege: [
          { label: "Alles offenlegen", text: "Heute noch jeden Kunden anschreiben und sagen, was fehlt.", richtig: "ja", kosten: 0.04, gut: "Die Schlagzeile heißt „Firma warnt ihre Kunden“, nicht „Firma verschweigt Datenklau“.", schlecht: "Ihr verschreckt Tausende Kunden wegen Daten, die nie weg waren." },
          { label: "Klar widersprechen", text: "Sagen, dass keine Kundendaten betroffen sind.", richtig: "nein", kosten: 0.01, gut: "Der Journalist prüft nach und schreibt eine kleine Meldung.", schlecht: "Am Abend stehen die ersten Adressen im Netz. Jetzt glaubt euch niemand mehr." },
          { label: "Sagen, dass ihr es noch prüft", text: "Ehrlich, aber unbefriedigend. Für morgen früh eine Antwort versprechen.", richtig: "sicher", kosten: 0.05, gut: "Ein unruhiger Tag, aber niemand kann euch eine Lüge vorwerfen.", schlecht: "" },
        ],
      },
      {
        uhr: "17:30 Uhr",
        lage: "Euer größter Kunde will wissen, ob er sich auf euch verlassen kann. Sonst bestellt er morgen woanders.",
        fragen: [
          { an: "chef", frage: "Schaffen wir seine Lieferung diese Woche?", klar: ["Ja, wenn das Lager heute Nacht durcharbeitet. Die Leute haben schon zugesagt.", "Ehrlich? Nein. Frühestens in zehn Tagen."] },
          { an: "recht", frage: "Kann er so schnell überhaupt kündigen?", egal: "Der Vertrag gibt ihm vier Wochen. Aber wer gehen will, der geht." },
        ],
        wege: [
          { label: "Pünktliche Lieferung versprechen", text: "Du rufst selbst an und gibst dein Wort.", richtig: "ja", kosten: 0.03, gut: "Donnerstag steht der Lastwagen auf seinem Hof. Er schickt eine Flasche Wein.", schlecht: "Du musst dein Wort am Donnerstag zurücknehmen. Er bestellt woanders." },
          { label: "Ihm einen Ersatzlieferanten besorgen", text: "Du vermittelst ihn für zwei Wochen an einen Wettbewerber.", richtig: "nein", kosten: 0.05, gut: "Damit hat er nicht gerechnet. Nach zwei Wochen ist er wieder da.", schlecht: "Ihr hättet liefern können. Jetzt lernt er den Wettbewerber kennen." },
          { label: "Preisnachlass fürs ganze Quartal", text: "Kostet Marge, hält ihn aber sicher bei der Stange.", richtig: "sicher", kosten: 0.12, gut: "Er bleibt, und er hat sich den Nachlass gemerkt.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["{firma} gilt in der Branche jetzt als Beispiel, wie man mit einem Angriff umgeht. Zwei neue Kunden nennen genau das als Grund.", "Eine Sammelklage wegen des Hackerangriffs ist angekommen. {firma} einigt sich außergerichtlich."],
  },
  {
    id: "rueckruf",
    titel: "Es ist im Produkt",
    zeile: "Verletzte nach Defekt bei {firma}",
    modelle: ["marke", "technik", "betrieb"],
    schaden: 0.18,
    runden: [
      {
        uhr: "8:05 Uhr",
        lage: "Drei Kunden haben sich am selben Produkt verletzt. Verkauft sind davon 40.000 Stück.",
        fragen: [
          { an: "technik", frage: "Steckt der Fehler in allen oder nur in einer Charge?", klar: ["In allen. Das Bauteil ist falsch ausgelegt, seit dem ersten Tag.", "Nur in einer Charge vom März. Ein Zulieferer hatte das falsche Material."] },
          { an: "recht", frage: "Müssen wir zurückrufen?", egal: "Bei Gefahr für Menschen ja. Wie viel ihr zurückruft, müsst ihr entscheiden." },
        ],
        wege: [
          { label: "Alles zurückrufen", text: "40.000 Stück, sofort, mit vollem Preis zurück.", richtig: "ja", kosten: 0.4, gut: "Teuer, aber kein weiterer Verletzter. Die Behörde lobt die Schnelligkeit.", schlecht: "Ihr holt 36.000 einwandfreie Stücke zurück und verbrennt Geld und Vertrauen." },
          { label: "Nur die Charge vom März", text: "Kunden prüfen die Nummer auf der Unterseite.", richtig: "nein", kosten: 0.08, gut: "Nach vier Tagen sind fast alle Stücke zurück.", schlecht: "Eine Woche später gibt es den vierten Verletzten, mit einem Stück aus dem Juni." },
          { label: "Verkauf stoppen und prüfen", text: "Zwei Tage kein Verkauf, bis das Labor fertig ist.", richtig: "sicher", kosten: 0.2, gut: "Das Labor hat am Freitag ein klares Ergebnis. Bis dahin ist nichts weiter passiert.", schlecht: "" },
        ],
      },
      {
        uhr: "13:20 Uhr",
        lage: "Eine der Verletzten gibt ein Interview. Sie sagt, sie habe euch schon vor Wochen geschrieben.",
        fragen: [
          { an: "chef", frage: "Stimmt das?", klar: ["Ja. Die Mail lag beim Kundendienst, niemand hat sie weitergegeben.", "Nein. Wir haben jede Nachricht durchsucht, da ist nichts von ihr."] },
          { an: "finanz", frage: "Zahlt das die Versicherung?", egal: "Einen Teil, in ein paar Monaten. Für heute hilft das nicht." },
        ],
        wege: [
          { label: "Zu ihr fahren und dich entschuldigen", text: "Persönlich, ohne Kameras.", richtig: "ja", kosten: 0.02, gut: "Sie erzählt es selbst weiter. Der Ton in den Zeitungen dreht sich.", schlecht: "Sie nimmt es als Eingeständnis, und ihr Anwalt auch." },
          { label: "Freundlich richtigstellen", text: "Ihr habt keine Nachricht bekommen und bietet trotzdem Hilfe an.", richtig: "nein", kosten: 0.01, gut: "Der Sender prüft nach und korrigiert den Bericht.", schlecht: "Sie zeigt ihre Mail in die Kamera. Mit Datum." },
          { label: "Einen Ombudsmann einsetzen", text: "Ein früherer Richter prüft alle Fälle und entscheidet über Entschädigung.", richtig: "sicher", kosten: 0.08, gut: "Es dauert, aber niemand kann euch vorwerfen, etwas zu verstecken.", schlecht: "" },
        ],
      },
      {
        uhr: "18:00 Uhr",
        lage: "Der größte Händler will eure Produkte aus dem Regal nehmen. Alle, nicht nur dieses.",
        fragen: [
          { an: "presse", frage: "Fragen seine Kunden wirklich danach?", klar: ["Ja, seine Hotline steht nicht still. Er hat Angst um seinen eigenen Namen.", "Kaum. Er nutzt die Lage, um den Preis zu drücken."] },
          { an: "technik", frage: "Sind die anderen Produkte sicher?", egal: "Ja, völlig anderes Bauteil. Aber das wird ihn allein nicht überzeugen." },
        ],
        wege: [
          { label: "Prüfsiegel und Rückgaberecht für alles", text: "Ein Prüfinstitut testet jedes Produkt, auf eure Kosten.", richtig: "ja", kosten: 0.12, gut: "Die Siegel kleben am Montag. Die Regale bleiben voll.", schlecht: "Er nimmt das Siegel und fordert den Nachlass trotzdem." },
          { label: "Hart bleiben", text: "Wer alles auslistet, bekommt auch die Bestseller nicht mehr.", richtig: "nein", kosten: 0, gut: "Nach einer Stunde ruft er zurück und redet nicht mehr vom Preis.", schlecht: "Am nächsten Morgen sind die Regale leer." },
          { label: "Zwei Monate Nachlass", text: "10 % weniger, dafür bleibt alles im Regal.", richtig: "sicher", kosten: 0.15, gut: "Er ist zufrieden, eure Marge weniger.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["Nach dem Rückruf kaufen mehr Leute bei {firma} als vorher. In Umfragen steht hinter dem Namen jetzt „ehrlich“.", "Zwei Verletzte ziehen vor Gericht. {firma} zahlt Schadenersatz."],
  },
  {
    id: "grosskunde",
    titel: "Der größte Kunde geht",
    zeile: "{firma} verliert wichtigsten Auftrag",
    nur: "grosskunde",
    schaden: 0.14,
    runden: [
      {
        uhr: "9:10 Uhr",
        lage: "Der größte Kunde kündigt zum Monatsende. Kein Grund, zwei Sätze.",
        fragen: [
          { an: "chef", frage: "Was ist da vorgefallen?", klar: ["Ihr neuer Einkaufschef kommt vom Wettbewerber. Er hat seinen alten Lieferanten mitgebracht.", "Wir haben dreimal zu spät geliefert. Ich hätte dir das sagen müssen."] },
          { an: "finanz", frage: "Wie viel hängt an ihm?", egal: "Etwa jeder fünfte Euro. Deshalb sitzen wir hier." },
        ],
        wege: [
          { label: "Eine Etage höher anrufen", text: "Du kennst jemanden im Vorstand.", richtig: "ja", kosten: 0.01, gut: "Der Vorstand wusste von nichts. Der Wechsel wird neu ausgeschrieben, und ihr seid dabei.", schlecht: "Im Vorstand liegt eine Liste mit euren Verspätungen. Das Gespräch ist kurz." },
          { label: "Den Fehler zugeben, Garantie anbieten", text: "Für jeden Tag Verspätung zahlt ihr ab jetzt.", richtig: "nein", kosten: 0.06, gut: "Er bleibt ein halbes Jahr auf Probe.", schlecht: "Du entschuldigst dich für etwas, das nie das Problem war. Er lächelt und geht." },
          { label: "Ihn ziehen lassen und das Angebot verbessern", text: "Ihr nehmt den Verlust hin und kämpft um die anderen.", richtig: "sicher", kosten: 0.08, gut: "Die übrigen Kunden bekommen mehr Aufmerksamkeit als je zuvor.", schlecht: "" },
        ],
      },
      {
        uhr: "14:00 Uhr",
        lage: "In der Werkstatt geht das Gerücht um, dass jeder Fünfte gehen muss.",
        fragen: [
          { an: "finanz", frage: "Können wir alle halten?", klar: ["Ja, die Kasse trägt uns acht Monate. Bis dahin haben wir Ersatz.", "Nein. Nach vier Monaten wird es eng."] },
          { an: "presse", frage: "Schreibt schon jemand darüber?", egal: "Die Lokalzeitung hat angerufen. Ich habe um einen Tag gebeten." },
        ],
        wege: [
          { label: "Niemand geht, dein Wort", text: "Du sagst es vor allen in der Halle.", richtig: "ja", kosten: 0.03, gut: "Erst ist es still, dann klatscht jemand. Kein Einziger kündigt.", schlecht: "Vier Monate später musst du es zurücknehmen. Das vergisst hier keiner." },
          { label: "Kurzarbeit für drei Monate", text: "Alle arbeiten weniger, niemand verliert den Job.", richtig: "nein", kosten: 0.02, gut: "Alle verlieren ein bisschen, niemand alles.", schlecht: "Es wäre gar nicht nötig gewesen. Die Besten suchen sich schon etwas Neues." },
          { label: "Freiwillige Abfindungen", text: "Wer gehen will, geht gut.", richtig: "sicher", kosten: 0.15, gut: "Elf Leute nehmen an. Die Stimmung hält.", schlecht: "" },
        ],
      },
      {
        uhr: "16:45 Uhr",
        lage: "Ein Interessent bietet an, die Lücke sofort zu füllen. Er will ein Drittel Nachlass und einen Vertrag über fünf Jahre.",
        fragen: [
          { an: "recht", frage: "Kommen wir aus so einem Vertrag wieder heraus?", klar: ["Ja, ich habe eine Klausel gefunden: nach zwölf Monaten kündbar.", "Nein. Fünf Jahre sind fünf Jahre, und die Vertragsstrafe ist hoch."] },
          { an: "chef", frage: "Haben wir die Leute dafür?", egal: "Ja, die sind ja gerade frei geworden." },
        ],
        wege: [
          { label: "Unterschreiben", text: "Die Hallen sind sofort wieder voll.", richtig: "ja", kosten: 0, gut: "Ein Jahr lang füllt er die Lücke, dann verhandelt ihr neu.", schlecht: "Fünf Jahre lang arbeitet ihr fast umsonst." },
          { label: "Ablehnen und drei kleinere suchen", text: "Dauert länger, macht euch aber unabhängig.", richtig: "nein", kosten: 0.05, gut: "Nach zwei Monaten sind drei neue Kunden da, zu normalen Preisen.", schlecht: "Zwei Monate stehen die Maschinen, und das Angebot ist weg." },
          { label: "Ein Jahr anbieten, ohne Nachlass im zweiten", text: "Ein Kompromiss, für den ihr etwas draufzahlt.", richtig: "sicher", kosten: 0.08, gut: "Er brummt und nimmt an.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["Die Lücke bei {firma} ist gefüllt, und an keinem Kunden hängt mehr so viel wie früher.", "Zwei gute Leute von {firma} sind zum Wettbewerber gegangen und haben einen Kunden mitgenommen."],
  },
  {
    id: "spekulant",
    titel: "Jemand wettet gegen euch",
    zeile: "Spekulant greift {firma} an",
    nur: "boerse",
    schaden: 0.1,
    runden: [
      {
        uhr: "9:02 Uhr",
        lage: "Ein Fonds hat einen Bericht über {firma} veröffentlicht: Der Umsatz sei geschönt. Der Kurs fällt seit zwei Minuten.",
        fragen: [
          { an: "finanz", frage: "Ist an den Zahlen etwas dran?", klar: ["Ein Punkt stimmt: Wir haben im März Aufträge zu früh gebucht. Kleiner Betrag, aber er stimmt.", "Nichts. Jede Rechnung ist geprüft, zweimal."] },
          { an: "recht", frage: "Können wir ihn verklagen?", egal: "Können wir. Das Urteil kommt in drei Jahren." },
        ],
        wege: [
          { label: "Den Fehler selbst korrigieren", text: "Heute noch, mit Zahlen und Entschuldigung.", richtig: "ja", kosten: 0.02, gut: "Der kleinste Vorwurf ist zugegeben, die großen fallen in sich zusammen.", schlecht: "Ihr entschuldigt euch für etwas, das korrekt war. Der Kurs fällt weiter." },
          { label: "Alles zurückweisen, Bücher öffnen", text: "Jeder darf jede Rechnung sehen.", richtig: "nein", kosten: 0.03, gut: "Zwei Zeitungen prüfen nach und finden nichts.", schlecht: "Sie finden die Aufträge vom März. Jetzt sieht es nach Absicht aus." },
          { label: "Unabhängige Prüfung ankündigen", text: "Teuer, dauert Wochen, ist aber unangreifbar.", richtig: "sicher", kosten: 0.1, gut: "Der Kurs beruhigt sich, bis das Ergebnis da ist.", schlecht: "" },
        ],
      },
      {
        uhr: "12:30 Uhr",
        lage: "Der Kurs steht 14 % tiefer. Zwei große Fonds wollen dich sprechen, gleichzeitig.",
        fragen: [
          { an: "presse", frage: "Was wollen sie wirklich hören?", klar: ["Dass du selbst Geld einsetzt. Sie glauben Taten.", "Einen Plan für das nächste Jahr. Käufe würden nach Panik aussehen."] },
          { an: "finanz", frage: "Wie viel haben wir in der Kasse?", egal: "Genug für beides. Die Frage ist, was sie überzeugt." },
        ],
        wege: [
          { label: "Die Firma kauft eigene Aktien", text: "Sofort und öffentlich.", richtig: "ja", kosten: 0.2, gut: "Um 15 Uhr dreht der Kurs. Der Spekulant muss zurückkaufen.", schlecht: "„Panikkäufe“, schreibt ein Analyst. Der Kurs gibt weiter nach." },
          { label: "Den Plan für nächstes Jahr zeigen", text: "Zahlen, Ziele, keine Aufregung.", richtig: "nein", kosten: 0.01, gut: "Beide Fonds legen auf und kaufen nach.", schlecht: "„Schöne Folien“, sagt einer. Verkauft wird trotzdem." },
          { label: "Handel aussetzen lassen", text: "Einen Tag Ruhe, bis alle Fragen beantwortet sind.", richtig: "sicher", kosten: 0.06, gut: "Am nächsten Morgen ist die Panik weg, ein Teil des Misstrauens nicht.", schlecht: "" },
        ],
      },
      {
        uhr: "20:15 Uhr",
        lage: "Eine Talkshow lädt dich ein. Der Spekulant sitzt schon im Studio.",
        fragen: [
          { an: "presse", frage: "Ist er vor der Kamera gut?", klar: ["Nein, er wird nervös und verheddert sich in Zahlen.", "Ja, er ist ein Profi. Er wartet nur darauf, dass du laut wirst."] },
          { an: "recht", frage: "Darfst du über laufende Zahlen reden?", egal: "Nur über das, was schon veröffentlicht ist." },
        ],
        wege: [
          { label: "Hingehen", text: "Live, zwanzig Minuten, zwei Meter Abstand.", richtig: "ja", kosten: 0, gut: "Du stellst ihm eine Frage zu seinem eigenen Bericht. Er blättert lange.", schlecht: "Er lächelt, du wirst laut. Der Ausschnitt läuft die ganze Woche." },
          { label: "Absagen und ein ruhiges Interview geben", text: "Morgen, in einer Zeitung, die nachrechnet.", richtig: "nein", kosten: 0, gut: "Er sitzt allein im Studio und wirkt wie jemand, der Geld verdienen will.", schlecht: "Zwanzig Minuten redet er unwidersprochen." },
          { label: "Die Finanzchefin schicken", text: "Sachlich, sicher, ohne Glanz.", richtig: "sicher", kosten: 0.02, gut: "Sie erklärt jede Zahl. Niemand erinnert sich an den Abend.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["Der Spekulant hat seine Wette gegen {firma} mit Verlust aufgelöst. Die Zeitungen rechnen vor, wie viel.", "Der Bericht hängt {firma} nach. Die Aufsicht hat Fragen, und die Anwälte rechnen nach Stunden ab."],
  },
  {
    id: "brand",
    titel: "Das Lager brennt",
    zeile: "Großbrand bei {firma}",
    modelle: ["betrieb", "marke", "technik"],
    schaden: 0.17,
    runden: [
      {
        uhr: "3:50 Uhr",
        lage: "Das Hauptlager steht in Flammen. Alle Leute sind draußen. Die Feuerwehr fragt, was dort liegt.",
        fragen: [
          { an: "technik", frage: "Lagern dort gefährliche Stoffe?", klar: ["Ja, in Halle zwei stehen Lacke und Lösungsmittel.", "Nein, nur fertige Ware und Kartons."] },
          { an: "finanz", frage: "Sind wir versichert?", egal: "Gebäude ja, Ware zum größten Teil. Das Geld kommt in Monaten." },
        ],
        wege: [
          { label: "Halle zwei aufgeben, Anwohner warnen", text: "Alle Kräfte weg vom Gebäude, Fenster zu im ganzen Viertel.", richtig: "ja", kosten: 0.12, gut: "Um vier Uhr zehn gibt es eine Explosion. Niemand ist in der Nähe.", schlecht: "Ihr gebt eine Halle auf, die man hätte retten können." },
          { label: "Halle zwei retten", text: "Dort liegt die Ware für den ganzen Monat.", richtig: "nein", kosten: 0.02, gut: "Um sechs Uhr steht Halle zwei noch, mit allem darin.", schlecht: "Um vier Uhr zehn gibt es eine Explosion. Zwei Feuerwehrleute sind verletzt." },
          { label: "Der Feuerwehr alles offen übergeben", text: "Pläne, Listen, Schlüssel. Sie entscheiden.", richtig: "sicher", kosten: 0.07, gut: "Sie retten die Hälfte und bedanken sich für die Listen.", schlecht: "" },
        ],
      },
      {
        uhr: "9:30 Uhr",
        lage: "Vierzig Lastwagen sollten heute hier laden. Die Fahrer rufen an.",
        fragen: [
          { an: "chef", frage: "Können wir woanders laden?", klar: ["Ja, das alte Werk steht leer. Bis Mittag haben wir Strom.", "Nein. Das nächste freie Lager ist zweihundert Kilometer weg."] },
          { an: "recht", frage: "Haften wir für die Verspätung?", egal: "Bei einem Brand meistens nicht. Beliebt macht euch das trotzdem nicht." },
        ],
        wege: [
          { label: "Umzug ins alte Werk", text: "Alle Hände, heute noch.", richtig: "ja", kosten: 0.06, gut: "Um 15 Uhr rollt der erste Lastwagen vom Hof.", schlecht: "Um 15 Uhr stehen vierzig Fahrer vor einem dunklen Gebäude." },
          { label: "Alle Aufträge an einen Dienstleister geben", text: "Teuer, aber er kann sofort.", richtig: "nein", kosten: 0.14, gut: "Die Kunden merken kaum etwas.", schlecht: "Ihr zahlt den Dienstleister, während das alte Werk leer steht." },
          { label: "Nur die wichtigsten zehn beliefern", text: "Den anderen ehrlich absagen.", richtig: "sicher", kosten: 0.05, gut: "Zehn sind froh, dreißig verstehen es.", schlecht: "" },
        ],
      },
      {
        uhr: "17:10 Uhr",
        lage: "Die Versicherung schickt einen Gutachter. Er fragt nach der Wartung der Sprinkler.",
        fragen: [
          { an: "technik", frage: "Wann wurden sie zuletzt gewartet?", klar: ["Im Mai, ich habe das Protokoll hier.", "Vor drei Jahren. Wir haben den Termin zweimal verschoben."] },
          { an: "finanz", frage: "Was passiert, wenn sie nicht zahlt?", egal: "Dann zahlen wir den Wiederaufbau selbst. Die Kasse würde es spüren." },
        ],
        wege: [
          { label: "Volle Zahlung verlangen", text: "Alle Unterlagen auf den Tisch.", richtig: "ja", kosten: 0, gut: "Der Gutachter blättert, nickt und unterschreibt.", schlecht: "Er blättert, findet den verschobenen Termin und kürzt auf die Hälfte." },
          { label: "Von selbst einen Vergleich anbieten", text: "70 %, dafür schnell und ohne Streit.", richtig: "nein", kosten: 0.08, gut: "Er ist erleichtert. Das Geld kommt in zwei Wochen.", schlecht: "Ihr verschenkt 30 % ohne Not." },
          { label: "Einen eigenen Gutachter dazuholen", text: "Kostet Zeit und Geld, schützt vor Überraschungen.", richtig: "sicher", kosten: 0.05, gut: "Nach sechs Wochen einigen sich die beiden.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["Das neue Lager von {firma} steht, kleiner und doppelt so schnell. Der Brand hat euch am Ende geholfen.", "Der Wiederaufbau bei {firma} wird teurer als gedacht, und ein Teil bleibt an euch hängen."],
  },
  {
    id: "chef",
    titel: "Vorwürfe gegen den Chef",
    zeile: "Schwere Vorwürfe bei {firma}",
    schaden: 0.12,
    runden: [
      {
        uhr: "7:30 Uhr",
        lage: "Drei Mitarbeiterinnen und Mitarbeiter werfen der Geschäftsführung vor, sie angeschrien und bedroht zu haben. Der Brief ging auch an eine Zeitung.",
        fragen: [
          { an: "recht", frage: "Gibt es Belege?", klar: ["Ja, zwei Aufnahmen und eine Reihe Nachrichten. Das ist eindeutig.", "Nein. Und zwei der drei haben letzte Woche eine Abmahnung bekommen."] },
          { an: "finanz", frage: "Was kostet uns ein Wechsel an der Spitze?", egal: "Eine Abfindung und ein halbes Jahr Unruhe. Das sollte hier nicht den Ausschlag geben." },
        ],
        wege: [
          { label: "Sofort freistellen", text: "Noch heute, vor der Zeitung.", richtig: "ja", kosten: 0.05, gut: "Am Abend lesen alle zuerst, dass ihr gehandelt habt.", schlecht: "Du opferst jemanden für einen Racheakt. Das halbe Haus ist entsetzt." },
          { label: "Dich davorstellen", text: "Öffentlich, mit deinem Namen.", richtig: "nein", kosten: 0, gut: "Eine Woche später zieht einer der drei seine Aussage zurück.", schlecht: "Dann kommen die Aufnahmen. Jetzt geht es auch um dich." },
          { label: "Kanzlei prüfen lassen, Chef pausiert", text: "Vier Wochen, bezahlt, ohne Urteil vorab.", richtig: "sicher", kosten: 0.07, gut: "Niemand ist glücklich, aber niemand kann euch Willkür vorwerfen.", schlecht: "" },
        ],
      },
      {
        uhr: "12:00 Uhr",
        lage: "In der Kantine wird nur noch darüber geredet. Sollst du etwas sagen?",
        fragen: [
          { an: "chef", frage: "Wie ist die Stimmung wirklich?", klar: ["Viele sind wütend. Das ist kein Einzelfall, sie warten seit Jahren.", "Verunsichert, mehr nicht. Die meisten wollen einfach arbeiten."] },
          { an: "presse", frage: "Hört die Zeitung mit?", egal: "Immer. Geh davon aus, dass jeder Satz draußen landet." },
        ],
        wege: [
          { label: "Alle zusammenholen und zuhören", text: "Du redest zwei Minuten, dann die anderen.", richtig: "ja", kosten: 0.03, gut: "Nach zwei Stunden ist es zum ersten Mal still. Drei Leute bedanken sich.", schlecht: "Aus einer Sorge werden zwanzig Beschwerden." },
          { label: "Eine kurze Mail an alle", text: "Was bekannt ist, was passiert, wann es weitergeht.", richtig: "nein", kosten: 0, gut: "Um 14 Uhr reden alle wieder über die Arbeit.", schlecht: "Jemand hängt die Mail ans Schwarze Brett und schreibt „Mehr nicht?“ darunter." },
          { label: "Eine Vertrauensperson einsetzen", text: "Von außen, mit offener Tür für alle.", richtig: "sicher", kosten: 0.04, gut: "In der ersten Woche kommen neun Leute.", schlecht: "" },
        ],
      },
      {
        uhr: "16:20 Uhr",
        lage: "Wer führt die Firma ab morgen?",
        fragen: [
          { an: "chef", frage: "Trägt die zweite Reihe das?", klar: ["Ja. Die Produktionsleiterin macht den Job seit einem Jahr im Stillen mit.", "Nein, die sind gute Fachleute, aber führen will keiner."] },
          { an: "recht", frage: "Wer darf im Moment unterschreiben?", egal: "Du und die Prokuristin. Das reicht für ein paar Wochen." },
        ],
        wege: [
          { label: "Die Produktionsleiterin befördern", text: "Ab morgen, mit deiner Rückendeckung.", richtig: "ja", kosten: 0.01, gut: "Am Freitag bringt jemand Kuchen mit. Das gab es hier lange nicht.", schlecht: "Nach drei Wochen bittet sie um ihren alten Job zurück." },
          { label: "Eine erfahrene Führungskraft von außen", text: "Auf Zeit, teuer, sofort da.", richtig: "nein", kosten: 0.1, gut: "Nach einer Woche weiß wieder jeder, was zu tun ist.", schlecht: "Die Leute hatten auf jemanden aus dem Haus gehofft." },
          { label: "Selbst einspringen", text: "Zwei Monate, bis jemand gefunden ist.", richtig: "sicher", kosten: 0.03, gut: "Du lernst die Firma besser kennen als je zuvor.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["Bei {firma} bewerben sich doppelt so viele Leute wie im Vorjahr. Es hat sich herumgesprochen, wie ihr damit umgegangen seid.", "Vor dem Arbeitsgericht wird es teuer für {firma}, und die Geschichte steht noch einmal in der Zeitung."],
  },
  {
    id: "ausfall",
    titel: "Nichts geht mehr",
    zeile: "Panne: {firma} stundenlang nicht erreichbar",
    modelle: ["ki", "finanz", "abo", "markt"],
    schaden: 0.15,
    runden: [
      {
        uhr: "10:10 Uhr",
        lage: "Seit vierzig Minuten kommt kein Kunde mehr hinein. Im Netz wird schon gescherzt.",
        fragen: [
          { an: "technik", frage: "War es unser letztes Update?", klar: ["Ja. Heute Morgen um neun, seitdem steigen die Fehler.", "Nein. Der Rechenzentrumsbetreiber hat selbst Probleme."] },
          { an: "presse", frage: "Wie schlimm ist es im Netz?", egal: "Platz zwei der Trends. Es gibt schon Bilder mit eurem Logo und einem Grabstein." },
        ],
        wege: [
          { label: "Zurück zur Version von gestern", text: "Alles, was heute neu war, ist wieder weg.", richtig: "ja", kosten: 0.01, gut: "Nach elf Minuten sind die ersten Kunden wieder drin.", schlecht: "Es ändert nichts. Eine Stunde verloren." },
          { label: "Zu einem anderen Rechenzentrum umziehen", text: "Mitten im Betrieb, mit allen Leuten.", richtig: "nein", kosten: 0.1, gut: "Um 13 Uhr läuft alles, während andere noch warten.", schlecht: "Der Fehler zieht mit um." },
          { label: "Alles abschalten, Schritt für Schritt neu starten", text: "Dauert den ganzen Tag, findet den Fehler sicher.", richtig: "sicher", kosten: 0.08, gut: "Um 19 Uhr ist der Fehler gefunden und alles läuft.", schlecht: "" },
        ],
      },
      {
        uhr: "14:40 Uhr",
        lage: "Ein paar Tausend Kunden haben doppelt bezahlt. Der Kundendienst kommt nicht mehr hinterher.",
        fragen: [
          { an: "finanz", frage: "Wissen wir genau, wen es trifft?", klar: ["Ja, die Liste ist vollständig, auf den Cent.", "Nein. Bei etwa der Hälfte sind die Daten durcheinander."] },
          { an: "recht", frage: "Wie schnell müssen wir zurückzahlen?", egal: "Unverzüglich. Das heißt Tage, nicht Stunden." },
        ],
        wege: [
          { label: "Heute noch alles zurücküberweisen", text: "Automatisch, ohne dass jemand fragen muss.", richtig: "ja", kosten: 0.03, gut: "Das Geld ist da, bevor die meisten es merken.", schlecht: "Die Hälfte bekommt Geld, das ihr nicht zusteht, die andere keins." },
          { label: "Jeden Fall einzeln prüfen", text: "Langsam, aber richtig. Alle helfen im Kundendienst.", richtig: "nein", kosten: 0.05, gut: "Bis Freitag ist jeder Fall geklärt, und jeder hat mit einem Menschen gesprochen.", schlecht: "Ihr lasst Leute warten, deren Fall längst klar ist." },
          { label: "Allen einen Monat schenken", text: "Auch denen, die nichts gemerkt haben.", richtig: "sicher", kosten: 0.25, gut: "Teuer, aber im Netz schlägt die Stimmung um.", schlecht: "" },
        ],
      },
      {
        uhr: "19:00 Uhr",
        lage: "Ein Konkurrent wirbt schon mit „Bei uns läuft es“. Eure wichtigsten Kunden bekommen Anrufe von ihm.",
        fragen: [
          { an: "chef", frage: "Wackelt jemand?", klar: ["Ja, vier große. Zwei haben schon Termine bei ihm.", "Nein, alle vier haben mich angerufen und gelacht. Sie kennen ihn."] },
          { an: "technik", frage: "Kann das morgen wieder passieren?", egal: "Unwahrscheinlich. Versprechen würde ich es nicht." },
        ],
        wege: [
          { label: "Heute noch bei allen vieren anrufen", text: "Du selbst, bis Mitternacht.", richtig: "ja", kosten: 0.02, gut: "Der dritte sagt: „Dass du selbst anrufst, reicht mir.“", schlecht: "Erst dein Anruf macht sie nervös." },
          { label: "Nicht reagieren", text: "Wer sich verteidigt, macht den anderen groß.", richtig: "nein", kosten: 0, gut: "Nach zwei Tagen redet niemand mehr über seine Werbung.", schlecht: "Zwei der vier unterschreiben bei ihm." },
          { label: "Ausfallgarantie für alle", text: "Für jede Stunde Ausfall gibt es Geld zurück.", richtig: "sicher", kosten: 0.08, gut: "Das hat sonst niemand. Es kostet, aber es hält.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["{firma} hat nach der Panne offen erklärt, was schiefging. Der Text wird bis heute geteilt und bringt Bewerber.", "Bei {firma} laufen Verträge aus, die nach der Panne niemand mehr verlängern wollte."],
  },
  {
    id: "lieferant",
    titel: "Das wichtigste Teil fehlt",
    zeile: "{firma} droht der Stillstand",
    modelle: ["betrieb", "marke", "technik"],
    schaden: 0.14,
    runden: [
      {
        uhr: "8:20 Uhr",
        lage: "Der einzige Lieferant für euer wichtigstes Teil hat Insolvenz angemeldet. Vorrat: neun Tage.",
        fragen: [
          { an: "finanz", frage: "Ist der Betrieb zu retten?", klar: ["Ja. Volle Auftragsbücher, ihm fehlt nur Geld für zwei Monate.", "Nein. Die Maschinen gehören schon der Bank."] },
          { an: "recht", frage: "Was ist mit unserer Anzahlung?", egal: "Die sehen wir vermutlich nie wieder. Das ist jetzt aber das kleinere Problem." },
        ],
        wege: [
          { label: "Ihm Geld leihen", text: "Genug für zwei Monate, gegen Lieferung zuerst an euch.", richtig: "ja", kosten: 0.12, gut: "Am Donnerstag läuft seine Maschine wieder, zuerst für euch.", schlecht: "Das Geld geht an die Bank. Teile kommen keine." },
          { label: "Sein ganzes Lager aufkaufen", text: "Heute noch, bevor es der Insolvenzverwalter versteigert.", richtig: "nein", kosten: 0.15, gut: "Damit kommt ihr elf Wochen weit. Zeit genug für einen neuen Lieferanten.", schlecht: "Jetzt habt ihr Teile für elf Wochen und einen Lieferanten, den ihr selbst erledigt habt." },
          { label: "Alle anderen Quellen gleichzeitig anfragen", text: "Polen, Italien, Taiwan. Mit Eilzuschlag.", richtig: "sicher", kosten: 0.18, gut: "Aus Italien kommt nach acht Tagen die erste Kiste.", schlecht: "" },
        ],
      },
      {
        uhr: "13:00 Uhr",
        lage: "Ein Angebot aus Übersee: das gleiche Teil, halber Preis, in fünf Tagen da.",
        fragen: [
          { an: "technik", frage: "Taugt das etwas?", klar: ["Ich habe ein Muster hier. Es ist sauber gearbeitet, das passt.", "Finger weg. Das Material ist viel zu weich, das bricht nach einem Winter."] },
          { an: "presse", frage: "Fällt das jemandem auf?", egal: "Von außen nicht. Bis etwas kaputtgeht." },
        ],
        wege: [
          { label: "Bestellen", text: "Für drei Monate.", richtig: "ja", kosten: 0.03, gut: "Die Teile passen, und ihr zahlt nur die Hälfte.", schlecht: "Im Februar kommen die ersten Reklamationen. Dann alle auf einmal." },
          { label: "Ablehnen und die Produktion drosseln", text: "Lieber wenig liefern als schlecht.", richtig: "nein", kosten: 0.08, gut: "Ein Wettbewerber hat zugegriffen. Im Februar ruft er seine Ware zurück.", schlecht: "Ihr steht still, während das Teil auf eurem Tisch liegt." },
          { label: "Kleine Menge bestellen und prüfen", text: "Kostet eine Woche.", richtig: "sicher", kosten: 0.06, gut: "Nach einer Woche wisst ihr Bescheid.", schlecht: "" },
        ],
      },
      {
        uhr: "17:45 Uhr",
        lage: "Zwei Kunden wollen dieselben letzten Geräte. Einer zahlt mehr, der andere ist seit zwanzig Jahren da.",
        fragen: [
          { an: "chef", frage: "Wie dringend braucht der alte Kunde sie?", klar: ["Sehr. Ohne unsere Geräte steht sein Werk am Montag.", "Gar nicht. Er bestellt auf Vorrat, wie jedes Jahr."] },
          { an: "finanz", frage: "Wie viel mehr zahlt der andere?", egal: "Ein Viertel. Für diesen Monat ist das nett, mehr nicht." },
        ],
        wege: [
          { label: "An den alten Kunden", text: "Zwanzig Jahre zählen.", richtig: "ja", kosten: 0.02, gut: "Sein Werk läuft. Er verlängert um fünf Jahre.", schlecht: "Die Geräte stehen bei ihm im Regal, und der andere ist weg." },
          { label: "An den, der mehr zahlt", text: "Und dem anderen offen sagen, warum.", richtig: "nein", kosten: 0, gut: "Der alte Kunde zuckt mit den Schultern. Er hat ja noch Vorrat.", schlecht: "Am Montag steht ein Werk still, und eine zwanzig Jahre alte Freundschaft auch." },
          { label: "Aufteilen", text: "Jeder bekommt die Hälfte, ihr zahlt den Eilversand.", richtig: "sicher", kosten: 0.04, gut: "Beide sind halb zufrieden.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["{firma} hat jetzt drei Lieferanten statt einem und zahlt weniger als vorher.", "Bei {firma} häufen sich Reklamationen aus der Zeit der Engpässe. Die Reparaturen gehen auf eure Kosten."],
  },
  {
    id: "streik",
    titel: "Die Tore sind zu",
    zeile: "Streik bei {firma}",
    nur: "team",
    schaden: 0.13,
    runden: [
      {
        uhr: "5:45 Uhr",
        lage: "Die Frühschicht steht vor dem Tor, mit Fahnen und Feuertonne. Sie wollen 12 % mehr Lohn.",
        fragen: [
          { an: "chef", frage: "Geht es wirklich ums Geld?", klar: ["Ja. Nebenan zahlen sie seit Januar deutlich mehr.", "Nein. Es geht um die Schichtpläne. Das Geld ist nur die Zahl, die auf ein Plakat passt."] },
          { an: "recht", frage: "Ist der Streik erlaubt?", egal: "Ja, ordentlich angemeldet. Da ist nichts zu machen." },
        ],
        wege: [
          { label: "7 % sofort anbieten", text: "Und den Rest nächstes Jahr.", richtig: "ja", kosten: 0.1, gut: "Um neun Uhr wird abgestimmt, um zehn gehen die Tore auf.", schlecht: "Sie nehmen das Geld und bleiben draußen. Die Schichten sind ja noch dieselben." },
          { label: "Neue Schichtpläne, gemeinsam", text: "Du setzt dich mit an die Feuertonne.", richtig: "nein", kosten: 0.03, gut: "Bis Mittag hängt ein neuer Plan, geschrieben von denen, die danach arbeiten.", schlecht: "„Schöne Pläne“, sagt einer. „Davon zahle ich keine Miete.“" },
          { label: "Schlichter holen", text: "Neutral, langsam, teuer.", richtig: "sicher", kosten: 0.12, gut: "Nach vier Tagen gibt es ein Ergebnis, mit dem alle leben können.", schlecht: "" },
        ],
      },
      {
        uhr: "11:00 Uhr",
        lage: "Kunden fragen, wann es weitergeht. Zwei Lastwagen mit verderblicher Ware stehen vor dem Tor.",
        fragen: [
          { an: "technik", frage: "Lassen sie die Lastwagen durch?", klar: ["Wenn du fragst, ja. Ich habe mit zweien geredet.", "Keine Chance. Heute kommt da nicht mal ein Fahrrad durch."] },
          { an: "finanz", frage: "Was ist die Ladung wert?", egal: "Nicht viel. Es geht eher um den Kunden dahinter." },
        ],
        wege: [
          { label: "Selbst ans Tor gehen und fragen", text: "Ohne Anwalt, ohne Presse.", richtig: "ja", kosten: 0, gut: "Sie treten zur Seite. Einer gibt dir einen Kaffee.", schlecht: "Du stehst eine Stunde vor verschlossenem Tor. Das Foto ist nicht schön." },
          { label: "Die Ware über einen Nachbarbetrieb leiten", text: "Kostet, geht aber leise.", richtig: "nein", kosten: 0.04, gut: "Bis 14 Uhr ist alles umgeladen.", schlecht: "Die Leute am Tor sehen es und werden richtig wütend." },
          { label: "Dem Kunden den Schaden ersetzen", text: "Sofort und ohne Diskussion.", richtig: "sicher", kosten: 0.06, gut: "Er bedankt sich und wartet.", schlecht: "" },
        ],
      },
      {
        uhr: "18:30 Uhr",
        lage: "Das Fernsehen steht vor dem Tor. Die Gewerkschaft hat schon gesprochen, jetzt bist du dran.",
        fragen: [
          { an: "presse", frage: "Auf wessen Seite sind die Leute?", klar: ["Klar auf ihrer. Jeder kennt jemanden, der Schicht arbeitet.", "Eher auf eurer. Viele hier leben davon, dass der Laden läuft."] },
          { an: "recht", frage: "Was darfst du über die Verhandlung sagen?", egal: "Am besten keine Zahlen. Den Rest darfst du." },
        ],
        wege: [
          { label: "Den Streikenden recht geben", text: "„Sie haben einen Punkt, und wir lösen das.“", richtig: "ja", kosten: 0.02, gut: "Am nächsten Morgen klopft dir einer auf die Schulter.", schlecht: "Die Gewerkschaft legt noch 2 % drauf. Du hast ihnen ja recht gegeben." },
          { label: "Vor Arbeitsplätzen warnen", text: "„Jeder Tag kostet uns Kunden.“", richtig: "nein", kosten: 0, gut: "Am Abend ruft der Bürgermeister an und bietet Hilfe an.", schlecht: "Im Netz heißt es, du drohst deinen eigenen Leuten." },
          { label: "Nichts sagen", text: "Verhandelt wird am Tisch, nicht im Fernsehen.", richtig: "sicher", kosten: 0.03, gut: "Ein leerer Stuhl im Beitrag. Aber auch kein falscher Satz.", schlecht: "" },
        ],
      },
    ],
    spaeter: ["Bei {firma} ist seit dem Streik niemand mehr gegangen. Die Ausschussquote hat sich halbiert.", "Der Frieden bei {firma} hält nicht. Es gibt wieder Warnstreiks, und die Überstunden kosten."],
  },
];
