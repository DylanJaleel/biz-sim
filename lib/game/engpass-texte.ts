// Was schnell wachsende Firmen ausbremst. Fünf Arten von Aufgaben, jede verlangt etwas anderes:
// Kräfte verteilen, jemanden auswählen, die falsche Zahl finden, überzeugen, einen Preis setzen.
// {firma} wird ersetzt. Regeln: engpass.ts.

export type EngpassArt = "verteilen" | "kandidat" | "zahl" | "argument" | "preis";

interface Basis {
  id: string;
  art: EngpassArt;
  titel: string;
  text: string;
}
/** Zehn Leute auf drei Felder. Je Feld ein Befund für wenig, mittleren und hohen Bedarf. */
export interface Verteilen extends Basis {
  art: "verteilen";
  einheit: string;
  felder: { name: string; befund: [string, string, string] }[];
}
/** Eine Stelle, drei Leute: der erste passt, der zweite geht, der dritte glänzt nur. */
export interface Kandidat extends Basis {
  art: "kandidat";
  stelle: string;
  namen: [string, string, string];
  leute: [string, string, string];
  warum: string;
}
/** Eine Tabelle, eine Zeile verrät das Problem. `falsch` ist ihr Platz in `zeilen`. */
export interface Zahl extends Basis {
  art: "zahl";
  zeilen: { was: string; vorher: string; heute: string }[];
  falsch: number;
  warum: string;
}
/** Jemand muss überzeugt werden. Das erste Argument trifft, das zweite halb, das dritte schadet. */
export interface Argument extends Basis {
  art: "argument";
  wer: string;
  sagt: string;
  argumente: [string, string, string];
  warum: string;
}
/** Von 100 Kunden bleiben so viele bei 0, 10, 20, 30 und 40 % Nachlass. */
export interface Preis extends Basis {
  art: "preis";
  bleiben: [number, number, number, number, number];
  kosten: number;
}
export type EngpassDef = Verteilen | Kandidat | Zahl | Argument | Preis;

export const NACHLASS = [0, 10, 20, 30, 40] as const;

export const ENGPAESSE: EngpassDef[] = [
  {
    id: "ansturm", art: "verteilen", titel: "Zehn neue Leute, aber wohin?", einheit: "Leute",
    text: "Der Ansturm hört nicht auf. {firma} kann sofort zehn Leute einstellen, mehr schafft die Einarbeitung nicht. Lies die Befunde und verteile sie.",
    felder: [
      { name: "Technik", befund: ["Die Server laufen ruhig, ein Ausfall im ganzen Monat.", "Zweimal stand am Montagmorgen alles für eine Stunde.", "Fast jeden zweiten Tag bricht das System zusammen."] },
      { name: "Kundendienst", befund: ["Anfragen sind am selben Tag beantwortet.", "Kunden warten im Schnitt zwei Tage auf eine Antwort.", "Über 4.000 Anfragen liegen offen, manche seit drei Wochen."] },
      { name: "Vertrieb", befund: ["Neue Kunden kommen von allein, niemand muss sie rufen.", "Jede dritte Anfrage großer Firmen bleibt liegen.", "Vier von fünf großen Firmen hören nie wieder von uns."] },
    ],
  },
  {
    id: "land", art: "verteilen", titel: "Start in Frankreich", einheit: "Leute",
    text: "{firma} öffnet in Paris. Zehn Leute ziehen um oder werden dort eingestellt. Was fehlt dort am meisten?",
    felder: [
      { name: "Verkauf vor Ort", befund: ["Drei große Händler haben schon von sich aus unterschrieben.", "Es gibt Interesse, aber niemand spricht mit den Leuten.", "In Paris kennt uns niemand, und Mails auf Englisch bleiben liegen."] },
      { name: "Recht und Zulassung", befund: ["Das Produkt ist in der ganzen EU zugelassen.", "Zwei Formulare fehlen, das Amt fragt nach.", "Ohne französische Zulassung darf nichts verkauft werden."] },
      { name: "Anpassung", befund: ["Die Übersetzung ist fertig und gut.", "Rechnungen und Adressen passen noch nicht zu Frankreich.", "Die Hälfte der Funktionen geht nur mit deutschen Banken."] },
    ],
  },
  {
    id: "auslieferung", art: "verteilen", titel: "Alles klemmt gleichzeitig", einheit: "Schichten",
    text: "{firma} hat mehr Bestellungen als je zuvor. Zehn zusätzliche Schichten im Monat sind drin. Wo fehlt es wirklich?",
    felder: [
      { name: "Herstellung", befund: ["Die Regale sind voll, es wird auf Vorrat gearbeitet.", "An zwei Tagen in der Woche fehlt Ware.", "Kunden warten sieben Wochen, weil nichts fertig ist."] },
      { name: "Versand", befund: ["Pakete gehen am selben Tag raus.", "Freitags bleibt die Hälfte bis Montag liegen.", "Fertige Ware stapelt sich bis unter die Decke."] },
      { name: "Kontrolle", befund: ["Fast nichts kommt zurück.", "Drei von hundert Lieferungen haben einen Fehler.", "Jede achte Lieferung kommt kaputt zurück."] },
    ],
  },
  {
    id: "kuendigungen", art: "verteilen", titel: "Vorne kommen sie, hinten gehen sie", einheit: "Leute",
    text: "Jeden Monat gewinnt {firma} viele Kunden und verliert fast genauso viele. Zehn Leute sollen das ändern.",
    felder: [
      { name: "Einrichtung", befund: ["Neue Kunden kommen am ersten Tag zurecht.", "Jeder vierte neue Kunde bricht die Einrichtung ab.", "Mehr als die Hälfte kündigt, bevor sie das Produkt je richtig benutzt hat."] },
      { name: "Produkt", befund: ["Wer bleibt, benutzt es jeden Tag.", "Eine oft gewünschte Funktion fehlt seit einem Jahr.", "Kunden gehen zur Konkurrenz, weil dort das Wichtigste einfach geht."] },
      { name: "Betreuung", befund: ["Die Betreuung bekommt Bestnoten.", "Kleine Kunden hören nach dem Kauf nichts mehr.", "Kündigungen fallen erst auf, wenn die Zahlung ausbleibt."] },
    ],
  },
  {
    id: "technikchef", art: "kandidat", titel: "Wer führt die Technik?", stelle: "Leitung Technik",
    text: "Seit der Gründung baut ein kleines Team alles selbst. Jetzt nutzen hundertmal so viele Leute das Produkt, und bei jedem Ansturm fällt es aus. {firma} braucht jemanden, der das schon einmal gelöst hat.",
    namen: ["Henrik Falk", "Nora Wiegand", "Pascal Thoma"],
    leute: [
      "Hat bei einem Reiseportal die Technik betrieben, als dort an Feiertagen Millionen gleichzeitig buchten. Redet wenig, fragt im Gespräch nach euren Ausfällen.",
      "Neun Jahre bei einer Bank, sehr ordentlich. Kennt sichere Systeme, aber keinen Ansturm. Will zuerst ein halbes Jahr planen.",
      "War in drei berühmten Startups, überall unter einem Jahr. Zeigt beeindruckende Folien über die Technik von morgen. Zu den Ausfällen sagt er, das löse sich von selbst.",
    ],
    warum: "Gesucht war jemand, der einen Ansturm schon einmal bewältigt hat. Bekannte Namen im Lebenslauf helfen dabei nicht.",
  },
  {
    id: "vertriebschef", art: "kandidat", titel: "Wer verkauft an die Großen?", stelle: "Leitung Vertrieb",
    text: "Bisher kaufen kleine Firmen im Internet. Jetzt fragen Konzerne an, und dort dauert ein Verkauf neun Monate, mit Einkauf, Datenschutz und Betriebsrat. {firma} hat darin keine Erfahrung.",
    namen: ["Cem Aksoy", "Leonie Brandt", "Ruben Schilling"],
    leute: [
      "Hat zwölf Jahre lang Software an Versicherungen verkauft, sechs große Verträge im letzten Jahr. Fragt, wer bei euch die Datenschutzfragen beantwortet.",
      "Hat ein Team aufgebaut, das 200 kleine Kunden am Tag gewinnt. Schnell und beliebt. Einen Konzern hat sie noch nie als Kunden gehabt.",
      "Verspricht, den Umsatz in einem Jahr zu verfünffachen, und will dafür die höchste Provision. Auf die Frage nach einem alten Kunden als Referenz weicht er aus.",
    ],
    warum: "An Konzerne verkauft, wer ihre langen Wege kennt. Große Versprechen ohne Referenz sind ein Warnzeichen.",
  },
  {
    id: "finanzchef", art: "kandidat", titel: "Wer hält das Geld zusammen?", stelle: "Leitung Finanzen",
    text: "{firma} gibt mehr aus, als jemand zählen kann. Rechnungen werden doppelt bezahlt, und die Investoren wollen jeden Monat Zahlen. Es fehlt jemand, der Ordnung schafft, ohne alles zu bremsen.",
    namen: ["Ines Albrecht", "Georg Menke", "Dario Conti"],
    leute: [
      "Hat in einer Firma, die sich zweimal verdoppelt hat, die Buchhaltung neu aufgebaut. Bringt eine Liste mit, was in den ersten 30 Tagen passieren muss.",
      "Kommt aus einem Konzern mit 40 Leuten in der Buchhaltung. Sehr genau. Möchte als Erstes 15 Leute einstellen.",
      "War Investmentbanker und will vor allem den Börsengang vorbereiten. Die doppelten Rechnungen findet er nicht so wichtig.",
    ],
    warum: "Zuerst müssen die Rechnungen stimmen. Der Börsengang kommt später, und ein großes Team kann die Firma noch nicht bezahlen.",
  },
  {
    id: "personalchef", art: "kandidat", titel: "Achtzig Leute in sechs Monaten", stelle: "Leitung Personal",
    text: "{firma} muss 80 Leute einstellen. Von den letzten zwanzig ist die Hälfte in der Probezeit gegangen, weil niemand sie eingearbeitet hat.",
    namen: ["Hanna Lorenz", "Jens Pohl", "Carolin Fuchs"],
    leute: [
      "Hat für eine Hotelkette 300 Leute eingestellt. Nach einem Jahr waren noch 270 da. Fragt zuerst, warum die zehn bei euch gegangen sind.",
      "Betreibt eine Agentur und liefert jeden Monat dreißig Bewerbungen. Was nach der Unterschrift passiert, ist nicht sein Thema.",
      "Will eine Werbekampagne mit Tischkicker, Obstkorb und Videos drehen. Zahlen dazu, wer am Ende bleibt, hat sie nicht.",
    ],
    warum: "An Bewerbungen fehlt es nicht. Das Problem ist, dass die Leute wieder gehen.",
  },
  {
    id: "auslandschef", art: "kandidat", titel: "Wer führt das Büro in Warschau?", stelle: "Leitung Polen",
    text: "In Polen wächst der Markt doppelt so schnell wie hier. {firma} braucht dort jemanden, der ohne tägliche Anrufe zurechtkommt.",
    namen: ["Marek Nowak", "Ola Zielinska", "Oliver Grant"],
    leute: [
      "Hat in Warschau für einen dänischen Anbieter ganz von vorn angefangen und nach drei Jahren 60 Leute geführt. Will eigenes Budget und einen Termin im Monat mit euch.",
      "Die beste Verkäuferin aus eurem Team, spricht Polnisch, kennt das Produkt genau. Hat noch nie jemanden geführt.",
      "Berater aus London, hat Berichte über Polen geschrieben. Würde zwei Tage in der Woche hinfliegen.",
    ],
    warum: "Ein neues Land braucht jemanden, der dort lebt und schon einmal ganz von vorn angefangen hat.",
  },
  {
    id: "rabatt", art: "zahl", titel: "Rekordmonat, oder doch nicht?",
    text: "Der Bericht von {firma} klingt großartig. Eine Zeile verrät aber, dass etwas nicht stimmt. Welche?",
    zeilen: [
      { was: "Neue Kunden im Monat", vorher: "1.200", heute: "2.600" },
      { was: "Besucher der Seite", vorher: "80.000", heute: "165.000" },
      { was: "Umsatz je neuem Kunden", vorher: "49 €", heute: "21 €" },
      { was: "Mitarbeiter im Vertrieb", vorher: "14", heute: "19" },
    ],
    falsch: 2, warum: "Doppelt so viele Kunden, aber jeder zahlt weniger als die Hälfte. Der Vertrieb hat sich das Wachstum mit Rabatten gekauft.",
  },
  {
    id: "forderungen", art: "zahl", titel: "Viel verkauft, wenig Geld",
    text: "{firma} meldet starke Verkäufe, die Kasse schrumpft trotzdem. Welche Zeile erklärt es?",
    zeilen: [
      { was: "Verkäufe im Monat", vorher: "1,1 Mio. €", heute: "1,6 Mio. €" },
      { was: "Offene Rechnungen", vorher: "0,9 Mio. €", heute: "4,2 Mio. €" },
      { was: "Gehälter", vorher: "0,5 Mio. €", heute: "0,6 Mio. €" },
      { was: "Miete", vorher: "40.000 €", heute: "44.000 €" },
    ],
    falsch: 1, warum: "Die Kunden bestellen, aber sie zahlen nicht. Aus Umsatz wird erst Geld, wenn die Rechnung beglichen ist.",
  },
  {
    id: "abwanderung", art: "zahl", titel: "Der leise Verlust",
    text: "Alles steigt bei {firma}, sagt die Geschäftsführung. Finde die Zeile, die in einem Jahr wehtut.",
    zeilen: [
      { was: "Kunden insgesamt", vorher: "18.000", heute: "21.000" },
      { was: "Neue Kunden im Monat", vorher: "1.500", heute: "1.900" },
      { was: "Bewertung im Netz", vorher: "4,3", heute: "4,2" },
      { was: "Kündigungen im Monat", vorher: "2 von 100", heute: "7 von 100" },
    ],
    falsch: 3, warum: "Wer jeden Monat sieben von hundert Kunden verliert, tauscht in einem Jahr mehr als die Hälfte aus. Neue zu gewinnen wird immer teurer.",
  },
  {
    id: "werbung", art: "zahl", titel: "Das Budget wächst schneller",
    text: "{firma} will das Werbegeld verdoppeln, weil es so gut läuft. Welche Zeile spricht dagegen?",
    zeilen: [
      { was: "Kosten für einen neuen Kunden", vorher: "60 €", heute: "210 €" },
      { was: "Gewinn mit einem Kunden im Jahr", vorher: "150 €", heute: "155 €" },
      { was: "Neue Kunden im Monat", vorher: "3.000", heute: "3.900" },
      { was: "Bekanntheit in Umfragen", vorher: "12 %", heute: "19 %" },
    ],
    falsch: 0, warum: "Ein neuer Kunde kostet inzwischen mehr, als er in einem Jahr einbringt. Mehr Werbung macht den Verlust größer.",
  },
  {
    id: "rechenzeit", art: "zahl", titel: "Jeder Kunde kostet mehr",
    text: "Der Umsatz von {firma} hat sich verdoppelt, der Verlust aber auch. Woran liegt es?",
    zeilen: [
      { was: "Umsatz im Monat", vorher: "0,8 Mio. €", heute: "1,6 Mio. €" },
      { was: "Leute", vorher: "42", heute: "51" },
      { was: "Rechenzentrum im Monat", vorher: "0,3 Mio. €", heute: "1,2 Mio. €" },
      { was: "Büro und Reisen", vorher: "60.000 €", heute: "75.000 €" },
    ],
    falsch: 2, warum: "Der Umsatz hat sich verdoppelt, die Technik kostet viermal so viel. Einzelne Kunden verbrauchen mehr, als sie bezahlen.",
  },
  {
    id: "grosskunde", art: "argument", titel: "Der größte Kunde will gehen", wer: "Frau Dr. Sieber, Einkauf eines Autobauers",
    text: "Er bringt ein Sechstel des Umsatzes, und sein Vertrag läuft aus. Du sitzt mit am Telefon.",
    sagt: "„Der Preis ist in Ordnung. Aber dreimal standen unsere Bänder still, weil Ihr System nicht lief. Mein Vorstand fragt mich, warum ich Sie noch verteidige.“",
    argumente: ["Ein eigenes, getrenntes System nur für sie. Fällt es aus, zahlt {firma} den Schaden.", "Ein fester Ansprechpartner, der Tag und Nacht erreichbar ist.", "15 % Nachlass, wenn sie heute verlängert."],
    warum: "Sie hat selbst gesagt, dass der Preis nicht das Problem ist. Ihr Vorstand will die Sicherheit, dass die Bänder laufen.",
  },
  {
    id: "zulieferer", art: "argument", titel: "Ohne ihn steht alles", wer: "Herr Lindqvist, Zulieferer aus Schweden",
    text: "Er liefert das eine Teil, das sonst niemand hat, und will im nächsten Jahr weniger liefern. {firma} braucht aber dreimal so viel.",
    sagt: "„Ich mag euch. Aber für eure Menge brauche ich eine neue Halle. Und wenn ihr nächstes Jahr woanders kauft, sitze ich auf dem Kredit.“",
    argumente: ["Fünf Jahre feste Abnahme, schriftlich. Damit gibt ihm jede Bank den Kredit.", "Eine Anzahlung für die ersten drei Monate.", "Der Hinweis, dass ihr in Asien schon andere Anbieter prüft."],
    warum: "Er hat Angst, allein auf dem Kredit zu sitzen. Eine lange Zusage nimmt ihm die Angst, eine Drohung bestätigt sie.",
  },
  {
    id: "aufsicht", art: "argument", titel: "Post von der Behörde", wer: "Herr Wagenknecht, Aufsichtsbehörde",
    text: "Die Behörde prüft, ob {firma} neue Kunden aufnehmen darf. Ein Aufnahmestopp würde das Wachstum sofort beenden.",
    sagt: "„Sie nehmen im Monat 40.000 Kunden auf, und eine einzige Person prüft die Ausweise. Erklären Sie mir das.“",
    argumente: ["Wir stellen zwanzig Prüfer ein und nehmen bis dahin freiwillig nur die Hälfte auf.", "Eine Kanzlei schreibt ein Gutachten, dass alles den Regeln entspricht.", "Zwei Bundestagsabgeordnete halten uns für ein Vorbild."],
    warum: "Die Behörde sieht ein Problem und will hören, dass ihr es löst. Wer freiwillig langsamer macht, wird nicht gestoppt.",
  },
  {
    id: "entwicklerin", art: "argument", titel: "Die wichtigste Entwicklerin hat ein Angebot", wer: "Mira Kaya, erste Mitarbeiterin",
    text: "Ein amerikanischer Konzern bietet ihr das Dreifache. Geht sie, geht ein großer Teil des Wissens mit.",
    sagt: "„Es ist nicht das Geld. Früher habe ich gebaut, heute sitze ich in neun Besprechungen am Tag. Ich weiß gar nicht mehr, wofür ich zuständig bin.“",
    argumente: ["Sie bekommt ein eigenes kleines Team und baut das nächste Produkt. Besprechungen übernimmt jemand anders.", "Vier Wochen Pause, danach redet ihr in Ruhe.", "Ihr zieht mit dem Gehalt gleich."],
    warum: "Sie hat gesagt, was ihr fehlt: wieder selbst bauen. Mit mehr Geld säße sie immer noch in neun Besprechungen.",
  },
  {
    id: "presse", art: "argument", titel: "Ein Artikel erscheint morgen", wer: "Jan Petersen, Wirtschaftsblatt",
    text: "Durch einen Fehler konnten Kunden von {firma} für zwei Stunden fremde Rechnungen sehen. Die Zeitung weiß es.",
    sagt: "„Ich schreibe das so oder so. Mich interessiert nur, ob Ihre Kunden es von Ihnen erfahren oder von mir.“",
    argumente: ["Alle Kunden heute noch selbst informieren, mit Ursache und Lösung, und ihm dieselbe Mail geben.", "Ihm ein langes Gespräch mit der Geschäftsführung anbieten, nächste Woche.", "Einen Anwalt anrufen lassen, damit der Artikel nicht erscheint."],
    warum: "Er hat euch die Antwort in den Mund gelegt: Die Kunden sollen es zuerst von euch hören.",
  },
  {
    id: "kampfpreis", art: "preis", titel: "Ein Konkurrent halbiert die Preise", kosten: 35,
    text: "Ein neuer Anbieter mit viel Investorengeld lockt die Kunden von {firma}. Wie weit geht ihr mit dem Preis herunter? Gezählt wird, was am Ende übrig bleibt.",
    bleiben: [55, 72, 86, 91, 94],
  },
  {
    id: "treue", art: "preis", titel: "Müssen wir wirklich billiger werden?", kosten: 45,
    text: "Der Vertrieb von {firma} will den Preis um 30 % senken, weil ein Konkurrent billiger ist. Eine Umfrage zeigt, wer wirklich gehen würde.",
    bleiben: [84, 88, 90, 92, 93],
  },
  {
    id: "massenmarkt", art: "preis", titel: "Billig für alle?", kosten: 8,
    text: "{firma} könnte vom teuren Nischenprodukt zum Massenprodukt werden. Jeder zusätzliche Kunde kostet fast nichts. Welcher Preis bringt am meisten?",
    bleiben: [40, 51, 66, 84, 93],
  },
];
