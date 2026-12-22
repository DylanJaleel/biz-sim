// Fragen und Begründungen für den Zahlentag. Je Thema genug Fassungen, dass
// sich in zwei Spieljahren (höchstens sechs Zahlentage) keine wiederholt.

export type Topic = "kunde" | "kasse" | "marge" | "schulden" | "vertrauen" | "funde" | "wachstum" | "prognose" | "strategie" | "zusage";

/** What a question may quote: all taken from the company's real numbers. */
export interface QuestionFacts {
  name: string;
  growth: string;
  margin: string;
  customer: string;
  cash: string;
  runway: string;
  leverage: string;
  limit: string;
  trust: string;
  forecast: string;
  finding: string;
  promise: string;
}

export const TOPIC_LABEL: Record<Topic, string> = {
  kunde: "Abhängigkeit vom größten Kunden",
  kasse: "Kasse und Reichweite",
  marge: "Marge",
  schulden: "Schulden und Covenant",
  vertrauen: "Stimmung im Haus",
  funde: "Altlasten aus der Prüfung",
  wachstum: "Wachstum",
  prognose: "Verfehlte Prognose",
  strategie: "Strategie",
  zusage: "Offene Zusagen",
};

type Line = (f: QuestionFacts) => string;

export const QUESTIONS: Record<Topic, Line[]> = {
  kunde: [
    (f) => `Ein einziger Kunde macht ${f.customer} Ihres Umsatzes. Was passiert, wenn er morgen anruft und kündigt?`,
    (f) => `${f.customer} hängen an einem Vertrag. Wann läuft der aus?`,
    (f) => `Verhandeln Sie mit Ihrem größten Kunden noch, oder nehmen Sie, was er bietet? Bei ${f.customer} Anteil sieht es nach dem Zweiten aus.`,
    (f) => `Wie viele Kunden müssten Sie gewinnen, um die ${f.customer} zu ersetzen, und bis wann?`,
    (f) => `Vor drei Monaten hieß es, der Kundenstamm werde breiter. Jetzt lese ich ${f.customer}. Breiter als was?`,
    (f) => `Ihr größter Kunde kennt die Zahl auch. ${f.customer}. Hat er schon nach Rabatt gefragt?`,
    (f) => `Wenn ich ${f.name} ohne den größten Kunden rechne, was bleibt dann übrig?`,
  ],
  kasse: [
    (f) => `Auf dem Konto liegen ${f.cash}. Wie lange reicht das, wenn nichts Gutes passiert?`,
    (f) => `Reichweite ${f.runway}: Ist die nächste Finanzierung schon unterschrieben oder nur besprochen?`,
    (f) => `Wer hat bei ${f.name} entschieden, mit ${f.cash} in dieses Quartal zu gehen?`,
    (f) => `Können Sie die Gehälter im übernächsten Quartal zahlen? Ja oder nein reicht mir.`,
    (f) => `${f.cash} Kasse. Was streichen Sie zuerst, wenn ein großer Kunde sechs Wochen später zahlt?`,
    (f) => `Ich habe nachgerechnet und komme auf ${f.runway}. Kommen Sie auf mehr?`,
    (f) => `Brauchen Sie die Gesellschafter in diesem Jahr noch einmal?`,
  ],
  marge: [
    (f) => `${f.margin} Marge. Ihre Wettbewerber zeigen mehr. Was machen die anders?`,
    (f) => `Der Umsatz ist da, am Ende bleiben ${f.margin}. Wo geht das Geld hin?`,
    (f) => `Haben Sie Preise nachgelassen, um das Quartal zu retten?`,
    (f) => `Bei ${f.margin}: Ist das ein Tief oder das neue Normal?`,
    (f) => `Wenn Ihre Lieferanten um drei Prozent erhöhen, verdient ${f.name} dann noch Geld?`,
    (f) => `Sie haben Leute eingestellt, die Marge steht bei ${f.margin}. War das die Reihenfolge, die Sie wollten?`,
    (f) => `Nennen Sie mir einen Kostenblock, den Sie im nächsten Quartal kleiner sehen wollen.`,
  ],
  schulden: [
    (f) => `Die Nettoverschuldung liegt bei ${f.leverage}, erlaubt sind ${f.limit}. Wie viele schlechte Monate liegen dazwischen?`,
    (f) => `Hat Ihre Hausbank diese Zahlen schon gesehen?`,
    (f) => `Bei ${f.leverage}: Zahlen Sie in diesem Jahr Schulden zurück oder Zinsen?`,
    (f) => `Wenn der Covenant reißt, legen Sie dann eigenes Geld nach?`,
    (f) => `Wäre ${f.name} mit halb so viel Kredit heute die bessere Firma?`,
    (f) => `Zu welchem Zinssatz würde Ihnen heute noch jemand Geld geben?`,
    (f) => `${f.leverage}. War der Kaufpreis zu hoch oder die Planung zu schön?`,
  ],
  vertrauen: [
    (f) => `Zwei Ihrer Leute haben mir vor der Tür gesagt, sie schauen sich um. Einzelfälle?`,
    (f) => `Der Stimmungswert liegt bei ${f.trust} von 100. Was wissen Ihre Leute, das wir nicht wissen?`,
    (f) => `Wer führt ${f.name} eigentlich im Alltag, und glaubt ihm noch jemand?`,
    (f) => `Wie viele Kündigungen hatten Sie seit dem letzten Quartal?`,
    (f) => `Wann haben Sie zuletzt vor der Belegschaft gestanden statt vor uns?`,
    (f) => `${f.trust} von 100. Reden wir über Kommunikation oder über einen Wechsel an der Spitze?`,
    (f) => `Ihre besten Leute bekommen Anrufe. Was halten Sie dagegen außer einem Obstkorb?`,
  ],
  funde: [
    (f) => `In der Prüfung vor dem Kauf stand etwas: ${f.finding}. Ist das erledigt?`,
    (f) => `„${f.finding}“: Steht dafür inzwischen eine Rückstellung in der Bilanz?`,
    (f) => `Sie haben ${f.name} mit einer bekannten Altlast gekauft. Was hat sie bisher gekostet?`,
    (f) => `Ihr Prüfbericht nannte ${f.finding}. Wer kümmert sich darum, mit Namen?`,
    (f) => `Haben Sie den Kaufpreis wegen der Altlast gedrückt oder sie einfach übernommen?`,
    (f) => `Gibt es neben dem bekannten Punkt weitere, die Sie uns heute lieber selbst sagen?`,
  ],
  wachstum: [
    (f) => `${f.growth} im Quartal. Woran liegt das: am Markt oder an Ihnen?`,
    (f) => `Der Markt hatte mehr erwartet als ${f.growth}. Seit wann wussten Sie es?`,
    (f) => `Preise oder Kunden: Was steckt hinter den ${f.growth}?`,
    (f) => `Wenn ich ${f.growth} fortschreibe, ist die Bewertung zu hoch. Überzeugen Sie mich vom Gegenteil.`,
    (f) => `Welches Produkt trägt ${f.name} in zwei Jahren? Bitte nur eines.`,
    (f) => `Ihr Vertrieb hatte ein ganzes Quartal. Was ist in der Pipeline, das heute noch nicht in den Zahlen steht?`,
    (f) => `${f.growth}: Würden Sie bei dieser Zahl selbst Anteile kaufen?`,
  ],
  prognose: [
    (f) => `Sie hatten ${f.forecast} angekündigt. Geliefert wurde ${f.growth}. Wer hat da gerechnet?`,
    (f) => `Warum sollte ich Ihrer neuen Prognose glauben, wenn die alte nicht gehalten hat?`,
    (f) => `Zwischen ${f.forecast} und ${f.growth} liegt eine Warnung an den Markt. Warum gab es keine?`,
    (f) => `Wann war Ihnen klar, dass ${f.forecast} nicht mehr zu schaffen sind?`,
    (f) => `Ist Ihre Planung zu optimistisch oder Ihr Controlling zu langsam?`,
    (f) => `Haben Sie für die verfehlte Prognose jemanden zur Rechenschaft gezogen, sich selbst eingeschlossen?`,
  ],
  strategie: [
    (f) => `Was macht ${f.name} im nächsten Jahr nicht mehr, das Sie heute noch tun?`,
    (f) => `Kaufen Sie zu, oder werden Sie gekauft?`,
    (f) => `Wer ist in drei Jahren Ihr härtester Wettbewerber, und kennt der Sie schon?`,
    (f) => `Wie lange bleiben Sie noch an Bord, und was passiert danach?`,
    (f) => `Wenn Sie zehn Millionen mehr hätten: wohin damit?`,
    (f) => `Mir fehlt in Ihrer Präsentation die Folie mit dem, was schiefgehen kann. Haben Sie die gelöscht?`,
    (f) => `Ihr Vorgänger sprach an diesem Pult von Fokus. Sie auch. Worauf genau?`,
    (f) => `Was war in diesem Quartal Ihre teuerste Fehlentscheidung?`,
  ],
  zusage: [
    (f) => `Sie haben an diesem Pult zugesagt: ${f.promise}. Wo stehen Sie?`,
    (f) => `Ich habe mir Ihre letzte Zusage notiert: ${f.promise}. Gilt die noch?`,
    (f) => `„${f.promise}“, das waren Ihre Worte. Zwischenstand, bitte.`,
    (f) => `Letztes Mal haben Sie uns etwas versprochen: ${f.promise}. Sollen wir das streichen?`,
    (f) => `Wie viele Ihrer Leute arbeiten heute an diesem Punkt: ${f.promise}?`,
    (f) => `Erinnern Sie uns daran, bis wann das gilt: ${f.promise}.`,
  ],
};

export type Answer = "zahl" | "zusage" | "ausweichen" | "cfo";
export type AnswerOutcome =
  | "good" // the number is fine
  | "bad" // the number hurts, but it is out
  | "known" // everybody suspected it
  | "commit"
  | "commitDoubt"
  | "commitMany"
  | "dodgeOk"
  | "dodgeCaught"
  | "dodgeSilly"
  | "cfoGood"
  | "cfoWeak"
  | "cfoAgain";

/** One sentence on why the price moved. */
export const REASONS: Record<AnswerOutcome, string[]> = {
  good: ["Die Zahl ist gut und du sagst sie ohne Anlauf. Die Bleistifte bewegen sich.", "Eine Zahl, kein Adjektiv. In der dritten Reihe nickt jemand.", "Die Zahl hält der Nachfrage stand. Es kommt keine zweite."],
  bad: ["Die Zahl war neu im Saal. Zwei Analysten rechnen, einer geht telefonieren.", "Es wird still. Die Zahl tut weh, aber jetzt ist sie draußen.", "Hinten klappt ein Laptop auf. Morgen steht es in jedem Bericht, von dir gesagt und nicht von anderen."],
  known: ["Alle hatten es vermutet. Dass du es selbst sagst, nimmt der Sache die Spitze.", "Der Saal wusste es schon. Bestätigt kostet es weniger als gerochen."],
  commit: ["Ein Ziel mit Datum. Der Saal schreibt es auf, Wort für Wort.", "Du legst dich fest. Das zieht, bis nachgemessen wird.", "Die Zusage steht im Protokoll. Ab heute läuft die Frist."],
  commitDoubt: ["Jemand lacht kurz. Deine Zusagen haben hier keinen Kurs mehr.", "Der Saal notiert die Zusage mit Fragezeichen."],
  commitMany: ["Noch eine Zusage. Langsam zählen sie mit.", "Die Liste deiner Versprechen wird länger als die der Ergebnisse."],
  dodgeOk: ["Du redest vierzig Sekunden und sagst nichts. Die nächste Hand geht hoch.", "Die Antwort war keine, aber niemand hakt nach.", "Der Moderator nimmt die nächste Frage. Das Thema ist nicht weg, nur vertagt."],
  dodgeCaught: ["„Das war nicht meine Frage.“ Der Satz bleibt stehen, bis es alle merken.", "Die Nachfrage kommt sofort, und sie ist lauter als die Frage.", "Jemand liest die richtige Zahl laut vor. Du hättest sie sagen können."],
  dodgeSilly: ["Die Zahl war harmlos. Jetzt klingt sie nicht mehr so.", "Du weichst einer Frage aus, die keiner gefährlich fand. Jetzt schon."],
  cfoGood: ["Dein CFO steht auf, nennt drei Zahlen und setzt sich wieder. So geht das.", "Der CFO kennt die Zahl auf die Nachkommastelle."],
  cfoWeak: ["Der CFO blättert. Er blättert lange.", "Der CFO nennt eine Zahl und korrigiert sie im selben Satz."],
  cfoAgain: ["Wieder der CFO. Aus Reihe vier: „Wer führt hier eigentlich?“", "Du gibst zum zweiten Mal weiter. Der Saal schaut nicht mehr zum CFO, sondern zu dir."],
};

export const PROMISE_TEXT: Record<Topic, (target: string) => string> = {
  kunde: (t) => `größter Kunde unter ${t} des Umsatzes`,
  kasse: (t) => `Kasse mindestens ${t}`,
  marge: (t) => `Marge mindestens ${t}`,
  schulden: (t) => `Verschuldung höchstens ${t}`,
  vertrauen: (t) => `Stimmung im Haus mindestens ${t} von 100`,
  funde: (t) => `Zahlenwerk aufgeräumt, Note mindestens ${t} von 100`,
  prognose: (t) => `Controlling verbessert, Note mindestens ${t} von 100`,
  wachstum: (t) => `Umsatz auf mindestens ${t} im Jahr`,
  strategie: (t) => `Umsatz auf mindestens ${t} im Jahr`,
  zusage: (t) => `Umsatz auf mindestens ${t} im Jahr`,
};

export const ANALYST_HOUSES = ["Bankhaus Elbtor", "Rheinkapital Research", "Alster Invest", "Morgenstern Analysten", "Süddeutsche Vermögensbank", "Hansetreu Asset Management"];
export const ANALYST_NAMES = ["Katrin Osterloh", "Philipp Rau", "Dilek Aydın", "Georg Hartleben", "Nora Wiechert", "Samuel Prinz", "Ulrike Damm", "Fabian Kötter"];
