import type { Answer, Topic } from "./results-texts";

// Was du auf eine Frage antwortest, Wort für Wort und zu genau dieser Frage. Reihenfolge wie in
// QUESTIONS. {zahl}: die echte Zahl zum Thema, {ziel}: wozu du dich verpflichtest.
// Je Frage: Zahl nennen, verbindlich zusagen, ausweichen, an den CFO geben.

type Satz = [zahl: string, zusage: string, ausweichen: string, cfo: string];

const ANTWORTEN: Record<Topic, Satz[]> = {
  kunde: [
    ["„Dann fehlen uns {zahl}. Genau deshalb schlafe ich schlecht, und genau deshalb sage ich es Ihnen.“", "„Dann trifft es uns weniger als heute: {ziel}, in sechs Monaten.“", "„Er hat gestern angerufen. Er wollte mehr bestellen.“", "„Den Fall haben wir durchgerechnet. Zeigen Sie ihnen das Blatt?“"],
    ["„Es sind {zahl}, und der Vertrag ist nicht ewig. Das ist das Risiko, das Sie kaufen.“", "„Bevor er ausläuft, brauchen wir ihn weniger. {ziel}, in sechs Monaten.“", "„Verträge dieser Größe werden bei uns früh verlängert.“", "„Die Laufzeiten hat der CFO im Kopf.“"],
    ["„Wir verhandeln. Aber mit {zahl} am Tisch sitzt er auf dem besseren Stuhl.“", "„In sechs Monaten verhandeln wir aus einer anderen Position. {ziel}.“", "„Über laufende Gespräche rede ich nicht, das wissen Sie.“", "„Was wir beim letzten Mal herausgeholt haben, weiß der CFO auf den Cent.“"],
    ["„Es geht um {zahl}. Mit einem Kunden ist das nicht zu machen, eher mit einem Dutzend.“", "„Ich gebe Ihnen kein Dutzend Namen, ich gebe Ihnen eine Zahl: {ziel}, in sechs Monaten.“", "„Ersetzen wollen wir niemanden. Wir wollen dazugewinnen.“", "„Wie viele es genau wären, hat der CFO gerechnet.“"],
    ["„Breiter als nichts. Es sind {zahl}, und das habe ich zu schön gesagt.“", "„Beim nächsten Mal lesen Sie eine andere Zahl. {ziel}.“", "„Breiter bei den Neukunden. Das sieht man in dieser Zahl noch nicht.“", "„Die Neukunden der letzten drei Monate hat der CFO dabei.“"],
    ["„Ja, er kennt sie. {zahl}, und natürlich hat er gefragt. Er hat weniger bekommen, als er wollte.“", "„Er fragt, solange er sich unersetzlich fühlt. {ziel}, in sechs Monaten.“", "„Wer fragt bei Ihnen nicht nach Rabatt?“", "„Zu Preisen darf der CFO mehr sagen als ich.“"],
    ["„Dann fehlen {zahl}. Was bleibt, ist kleiner und verdient trotzdem Geld. Rechnen Sie es bitte nach.“", "„In sechs Monaten rechnen Sie es noch einmal, und es tut weniger weh: {ziel}.“", "„Ohne die besten Stürmer verliert auch München.“", "„Die Rechnung ohne ihn haben wir. Bitte.“"],
  ],
  kasse: [
    ["„{zahl}. Ohne ein einziges Wunder.“", "„Länger, als Sie denken. {ziel}, in sechs Monaten.“", "„Bei uns passiert ja meistens etwas Gutes.“", "„Der schlechte Fall liegt beim CFO auf Seite eins.“"],
    ["„Besprochen, nicht unterschrieben. Auf dem Konto: {zahl}.“", "„Unabhängig von jeder Finanzierung: {ziel}. In sechs Monaten.“", "„Es gibt mehrere Interessenten. Mehr darf ich nicht sagen.“", "„Wo die Verträge stehen, sagt Ihnen der CFO.“"],
    ["„Ich. {zahl}, und ich wusste, was ich tue.“", "„Ich, und ich ändere es: {ziel}, in sechs Monaten.“", "„Das war eine gemeinsame Entscheidung der Führung.“", "„Der CFO war dagegen. Er darf es Ihnen selbst erzählen.“"],
    ["„Ja. {zahl}.“", "„Ja. Und Sie können mich messen: {ziel}, in sechs Monaten.“", "„So einfach lässt sich das nicht beantworten.“", "„Ja. Die Rechnung dazu macht der CFO.“"],
    ["„Zuerst die Berater, dann mein Gehalt. Wir haben {zahl}.“", "„Ich will nicht streichen müssen. Deshalb: {ziel}, in sechs Monaten.“", "„Unsere großen Kunden zahlen pünktlich.“", "„Die Liste gibt es, der CFO hat sie geschrieben.“"],
    ["„Nein, Sie haben richtig gerechnet. {zahl}.“", "„Heute nicht. In sechs Monaten schon: {ziel}.“", "„Sie rechnen vermutlich ohne unser Neugeschäft.“", "„Legen Sie die beiden Rechnungen nebeneinander, Ihre und die vom CFO.“"],
    ["„Wenn alles normal läuft, nein. Hier ist die Zahl dazu: {zahl}.“", "„Nein. Und damit das so bleibt: {ziel}, in sechs Monaten.“", "„Unsere Gesellschafter stehen hinter uns, immer.“", "„Der CFO plant ohne sie. Fragen Sie ihn, wie knapp.“"],
  ],
  marge: [
    ["„Sie sind billiger im Einkauf. Wir stehen bei {zahl}, da gibt es nichts zu beschönigen.“", "„Das, was wir ab morgen auch machen. {ziel}, in sechs Monaten.“", "„Die rechnen anders. Das ist nicht vergleichbar.“", "„Den Vergleich, Posten für Posten, hat der CFO.“"],
    ["„In Löhne und Material, in dieser Reihenfolge. Übrig bleiben {zahl}.“", "„Zu viel davon in Dinge, die keiner braucht. {ziel}, in sechs Monaten.“", "„In die Zukunft. Wir investieren.“", "„Wohin jeder Euro geht, zeigt Ihnen der CFO.“"],
    ["„Bei zwei Aufträgen, ja. Sie sehen es an der Marge: {zahl}.“", "„Und das war das letzte Mal. {ziel}, in sechs Monaten.“", "„Wir sind bei Preisen immer flexibel gewesen.“", "„Die Rabattliste führt der CFO, und sie ist kürzer, als Sie glauben.“"],
    ["„Ein Tief, wenn ich meine Arbeit mache. Heute sind es {zahl}.“", "„Ein Tief. {ziel}, und zwar in sechs Monaten.“", "„Was ist schon normal in diesem Markt?“", "„Der CFO hat zwölf Quartale nebeneinandergelegt. Schauen Sie selbst.“"],
    ["„Ja, aber es wird eng. Wir starten bei {zahl}.“", "„Ja, und danach mehr als heute. {ziel}, in sechs Monaten.“", "„Unsere Lieferanten sind Partner, die tun so etwas nicht.“", "„Genau die drei Prozent hat der CFO letzte Woche gerechnet.“"],
    ["„Nein. Erst die Marge, dann die Leute, so herum wäre es besser gewesen. {zahl}.“", "„Die Leute sind da, jetzt kommt die Marge. {ziel}, in sechs Monaten.“", "„Gute Leute stellt man ein, wenn man sie bekommt.“", "„Was ein neuer Platz kostet und bringt, sagt Ihnen der CFO.“"],
    ["„Die Leiharbeit. Bei {zahl} können wir sie uns nicht leisten.“", "„Alle zusammen, um genau so viel, dass gilt: {ziel}, in sechs Monaten.“", "„Wir schauen uns grundsätzlich alles an.“", "„Der CFO hat drei auf dem Zettel. Er darf sich einen aussuchen.“"],
  ],
  schulden: [
    ["„Weniger, als mir lieb ist. {zahl}.“", "„In sechs Monaten mehr als heute: {ziel}.“", "„Wir rechnen nicht mit schlechten Monaten.“", "„Der CFO kann es Ihnen in Monaten sagen, mit Nachkomma.“"],
    ["„Ja, gestern Abend. Mit derselben Zahl wie Sie: {zahl}.“", "„Ja, und sie hat dieselbe Zusage bekommen wie Sie jetzt: {ziel}, in sechs Monaten.“", "„Wir stehen in einem sehr guten Austausch.“", "„Der CFO war um acht Uhr dort. Bitte.“"],
    ["„Zinsen, vor allem Zinsen. {zahl}.“", "„Beides. Und zurück so viel, dass gilt: {ziel}, in sechs Monaten.“", "„Wir bedienen alles, wie vereinbart.“", "„Den Tilgungsplan hat der CFO.“"],
    ["„Wenn es sein muss, ja. Heute stehen wir bei {zahl}.“", "„So weit kommt es nicht. {ziel}, in sechs Monaten.“", "„Die Frage stellt sich nicht.“", "„Wie weit weg wir davon sind, zeigt Ihnen der CFO.“"],
    ["„Ruhiger wäre sie. Aber auch kleiner. Wir stehen bei {zahl}.“", "„Finden wir es heraus: {ziel}, in sechs Monaten.“", "„Kredit ist ein Werkzeug wie jedes andere.“", "„Beide Fassungen hat der CFO gerechnet, mit und ohne.“"],
    ["„Zu einem, der mir nicht gefällt. Bei {zahl} bekommt man keine Geschenke.“", "„In sechs Monaten zu einem besseren. {ziel}.“", "„Zu Konditionen sage ich öffentlich nichts.“", "„Drei Angebote liegen beim CFO.“"],
    ["„Die Planung war zu schön. Und nun sind es {zahl}.“", "„Das klären wir, wenn es kleiner ist. {ziel}, in sechs Monaten.“", "„Hinterher ist man immer klüger.“", "„Die alte Planung und die neue: Der CFO hat beide dabei.“"],
  ],
  vertrauen: [
    ["„Nein. Bei {zahl} sind das keine Einzelfälle.“", "„Fragen Sie die beiden in sechs Monaten noch einmal. Bis dahin: {ziel}.“", "„Vor der Tür wird viel geredet.“", "„Wie viele wirklich gegangen sind, weiß der CFO.“"],
    ["„Dass wir ihnen zu viel zugemutet haben. {zahl}, die Zahl stimmt.“", "„Dass ich es versprochen habe: {ziel}, in sechs Monaten.“", "„Solche Umfragen sind Momentaufnahmen.“", "„Der CFO kennt die Umfrage nach Abteilungen.“"],
    ["„Die Geschäftsführung, und ihr glauben im Moment nicht alle. {zahl}.“", "„In sechs Monaten beantworten Ihnen das die Leute selbst. {ziel}.“", "„Wir haben ein starkes Team.“", "„Fragen Sie ihn, er sitzt neben mir.“"],
    ["„Zu viele. Sie sehen es am Stimmungswert: {zahl}.“", "„Zu viele, und das drehe ich: {ziel}, in sechs Monaten.“", "„Nicht mehr als andere in dieser Branche.“", "„Der CFO zahlt die Gehälter, er hat die Zahl.“"],
    ["„Zu lange her. Man merkt es: {zahl}.“", "„Morgen früh um sieben. Und Sie messen das Ergebnis: {ziel}, in sechs Monaten.“", "„Meine Tür steht immer offen.“", "„Der CFO war letzte Woche in der Frühschicht. Erzählen Sie.“"],
    ["„Reden wir über beides. {zahl} ist zu wenig.“", "„Über sechs Monate. Dann gilt: {ziel}, oder wir reden über einen Wechsel.“", "„Über Personalien spreche ich nicht am Pult.“", "„Dazu darf der CFO etwas sagen, er ist am längsten hier.“"],
    ["„Im Moment zu wenig, sonst stünden wir nicht bei {zahl}.“", "„Eine Beteiligung statt Obst. {ziel}, in sechs Monaten.“", "„Unterschätzen Sie den Obstkorb nicht.“", "„Das Bonusmodell hat der CFO gebaut. Bitte.“"],
  ],
  funde: [
    ["„Nein. Auf dem Zettel stehen noch: {zahl}.“", "„Noch nicht, aber mit Datum. In sechs Monaten: {ziel}.“", "„Das ist in guten Händen.“", "„Den Stand hat der CFO, Punkt für Punkt.“"],
    ["„Teilweise. Offen sind: {zahl}.“", "„In sechs Monaten vollständig. {ziel}.“", "„Die Bilanz ist geprüft.“", "„Seite und Betrag nennt Ihnen der CFO.“"],
    ["„Mehr als im Bericht stand. Es geht um: {zahl}.“", "„Weniger, als sie gekostet hätte. Und danach ist Schluss: {ziel}, in sechs Monaten.“", "„Beim Kauf war das alles eingepreist.“", "„Der CFO führt darüber ein eigenes Konto.“"],
    ["„Ich. Mein Name genügt. Es geht um: {zahl}.“", "„Ich, und in sechs Monaten gilt: {ziel}.“", "„Dafür haben wir Fachleute.“", "„Er sitzt neben mir.“"],
    ["„Gedrückt, aber nicht genug. Bekannt sind: {zahl}.“", "„Gedrückt. Und den Rest räumen wir auf: {ziel}, in sechs Monaten.“", "„Über den Kaufpreis haben wir Stillschweigen vereinbart.“", "„Der CFO saß in der Verhandlung.“"],
    ["„Ja, lieber von mir: {zahl}.“", "„Alles, was wir kennen, ist in sechs Monaten erledigt. {ziel}.“", "„Mir ist nichts bekannt.“", "„Der CFO liest Ihnen die ganze Liste vor. Sie ist kurz.“"],
  ],
  wachstum: [
    ["„An uns, im Guten wie im Schlechten. {zahl}.“", "„Das nächste Mal eindeutig an uns: {ziel}, in sechs Monaten.“", "„Von beidem etwas, wie immer.“", "„Der CFO kann den Markt herausrechnen.“"],
    ["„Seit drei Wochen. {zahl}, und heute ist der richtige Tag, es zu sagen.“", "„Lange genug, um einen Plan zu haben: {ziel}, in sechs Monaten.“", "„Erwartungen macht der Markt, nicht wir.“", "„Der CFO sieht die Zahlen vor mir. Fragen Sie ihn.“"],
    ["„Mehr Preise als Kunden. {zahl}.“", "„Beim nächsten Mal: Kunden. {ziel}, in sechs Monaten.“", "„Eine gesunde Mischung.“", "„Die Aufteilung, sauber getrennt, hat der CFO.“"],
    ["„Schreiben Sie es nicht fort. {zahl} ist ein Quartal, kein Schicksal.“", "„Mit einer Zahl: {ziel}, in sechs Monaten.“", "„Überzeugen müssen Sie die Produkte, nicht ich.“", "„Der CFO überzeugt Sie besser. Er mag Tabellen.“"],
    ["„Eines, das heute noch wenig verkauft. Deshalb sehen Sie nur {zahl}.“", "„Das, an dem Sie uns messen können: {ziel}, in sechs Monaten.“", "„Unsere Stärke ist das ganze Sortiment.“", "„Welches am meisten verdient, weiß der CFO.“"],
    ["„Zu wenig, um heute damit anzugeben. In den Zahlen steht {zahl}.“", "„Genug für das hier: {ziel}, in sechs Monaten.“", "„Eine Menge. Lassen Sie sich überraschen.“", "„Der CFO zählt nur unterschriebene Verträge. Bitte.“"],
    ["„Ich habe es getan. Bei {zahl}.“", "„Ja. Und in sechs Monaten kosten sie mehr: {ziel}.“", "„Das wäre jetzt eine Anlageempfehlung.“", "„Der CFO hat letzte Woche welche gekauft.“"],
  ],
  prognose: [
    ["„Ich. Und ich lag falsch. {zahl}.“", "„Ab heute rechnen andere, und besser: {ziel}, in sechs Monaten.“", "„Der Markt hat sich anders entwickelt.“", "„Der CFO. Er erklärt Ihnen auch, wo der Fehler lag.“"],
    ["„Heute noch nicht. Schauen Sie auf das, was da ist: {zahl}.“", "„Weil wir die Rechnung selbst reparieren: {ziel}, in sechs Monaten.“", "„Weil diesmal alles anders ist.“", "„Weil sie diesmal vom CFO kommt.“"],
    ["„Es hätte eine geben müssen. Es ist {zahl}, und das hätten Sie früher hören sollen.“", "„Beim nächsten Mal gibt es eine. {ziel}, in sechs Monaten.“", "„Rechtlich war keine nötig.“", "„Der CFO wollte eine. Fragen Sie ihn nach dem Datum.“"],
    ["„Im zweiten Monat. Herausgekommen ist {zahl}.“", "„Zu spät. Damit das nicht wieder passiert: {ziel}, in sechs Monaten.“", "„So etwas zeichnet sich nie an einem Tag ab.“", "„Der CFO hat die Mail noch.“"],
    ["„Beides. Das Ergebnis ist {zahl}.“", "„Beides, und beides wird besser: {ziel}, in sechs Monaten.“", "„Weder noch.“", "„Der CFO wird Ihnen sagen: die Planung.“"],
    ["„Mich. Mein Bonus ist weg. {zahl}.“", "„Mich. Und ich habe unterschrieben: {ziel}, in sechs Monaten.“", "„Wir suchen keine Schuldigen, wir suchen Lösungen.“", "„Fragen Sie den CFO, wie das Gespräch lief.“"],
  ],
  strategie: [
    ["„Alles, was nur Umsatz bringt und kein Geld. Heute: {zahl}.“", "„Uns verzetteln. {ziel}, in sechs Monaten.“", "„Wir halten uns alle Möglichkeiten offen.“", "„Der CFO hat eine Streichliste, und er liebt sie.“"],
    ["„Wir kaufen, wenn der Preis stimmt. Leisten können wir es: {zahl}.“", "„Weder noch, bis das hier steht: {ziel}, in sechs Monaten.“", "„Wer weiß das schon.“", "„Was in der Kasse dafür liegt, sagt der CFO.“"],
    ["„Einer, der heute noch in einer Garage sitzt. Uns misst er an {zahl}.“", "„Wer auch immer: Bis dahin gilt {ziel}, in sechs Monaten.“", "„Wir schauen auf uns, nicht auf andere.“", "„Der CFO liest deren Bilanzen zum Frühstück.“"],
    ["„So lange, bis die Zahlen ohne mich stimmen. Heute: {zahl}.“", "„Mindestens, bis das hier erreicht ist: {ziel}, in sechs Monaten.“", "„Ich fühle mich ausgezeichnet.“", "„Der CFO hofft vermutlich: noch eine Weile.“"],
    ["„In den Vertrieb. Weil dort die Lücke ist: {zahl}.“", "„Dorthin, wo es zählt: {ziel}, in sechs Monaten, auch ohne die zehn.“", "„Haben Sie zehn Millionen dabei?“", "„Der CFO würde sie zuerst einmal zählen.“"],
    ["„Sie fehlt, Sie haben recht. Auf ihr stünde: {zahl}.“", "„Dann sage ich es ohne Folie. Und messen Sie mich: {ziel}, in sechs Monaten.“", "„Die Zeit war knapp heute.“", "„Der CFO hat sie. Er wollte sie zeigen.“"],
    ["„Auf eine einzige Zahl: {zahl}. Alles andere ist Dekoration.“", "„Auf das hier: {ziel}, in sechs Monaten.“", "„Auf das Wesentliche.“", "„Auf seine Zahlen. Bitte.“"],
    ["„Ich habe zu spät Nein gesagt. Sie sehen es hier: {zahl}.“", "„Eine, die ich gerade repariere: {ziel}, in sechs Monaten.“", "„Es waren viele gute dabei.“", "„Der CFO nennt Ihnen den Betrag. Ich halte mir so lange die Ohren zu.“"],
  ],
  zusage: [
    ["„Hier ist der Zwischenstand, ohne Schmuck: {zahl}.“", "", "„Wir sind auf einem guten Weg.“", "„Den Stand von heute früh hat der CFO.“"],
    ["„Sie gilt. Wort für Wort: {zahl}.“", "", "„Die Umstände haben sich verändert.“", "„Der CFO hat sie sich auch notiert.“"],
    ["„Bitte: {zahl}. Daran arbeiten wir, und fertig sind wir nicht.“", "", "„Darf ich das am Ende beantworten?“", "„Der CFO misst es jeden Montag.“"],
    ["„Nein, stehen lassen. {zahl}. Ich will daran gemessen werden.“", "", "„Das wäre zu früh für ein Urteil.“", "„Streichen darf nur der CFO, und er tut es nicht.“"],
    ["„Zu wenige. Das Ziel bleibt trotzdem: {zahl}.“", "", "„Im Grunde alle, jeden Tag.“", "„Namen und Köpfe hat der CFO.“"],
    ["„Sechs Monate nach dem Tag, an dem ich es gesagt habe. {zahl}.“", "", "„Bis es erledigt ist.“", "„Der CFO hat das Datum im Kalender.“"],
  ],
};

const STELLE: Record<Answer, 0 | 1 | 2 | 3> = { zahl: 0, zusage: 1, ausweichen: 2, cfo: 3 };

/** Deine Worte zu genau dieser Frage. */
export function antwortSatz(topic: Topic, frage: number, answer: Answer, zahl: string, ziel: string): string {
  const s = ANTWORTEN[topic][frage]![STELLE[answer]];
  // „{ziel}.“ am Satzanfang wird groß geschrieben.
  return s.replace("{zahl}", zahl).replace(/(^„|[.?!] )\{ziel\}/, (_m, a: string) => a + ziel.charAt(0).toUpperCase() + ziel.slice(1)).replace("{ziel}", ziel);
}

export const ANTWORT_ZAHL = Object.fromEntries(Object.entries(ANTWORTEN).map(([k, v]) => [k, v.length])) as Record<Topic, number>;
