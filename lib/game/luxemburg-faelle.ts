import type { Fall, Figur } from "./fall-regeln";
import type { LuxAnlass } from "./luxemburg-regeln";

// Die Termine in Luxemburg. Platzhalter: {chef} führt dort die Geschäfte, {holding} ist deine Holding,
// {er}, {Er}, {ihm}, {ihn}, {sein} richten sich nach {chef}. `guete` hebt oder senkt den Nachweis (0 bis 100),
// `kasse` ist Geld der Holding.

export type LuxFall = Omit<Fall, "person" | "kind"> & { anlass: LuxAnlass; person?: { name: string; rolle: string; figur: Figur } };

const PRUEFERIN = { name: "Dr. Anke Stürmer", rolle: "Betriebsprüfung, Finanzamt", figur: "f4" as Figur };
const PRUEFER = { name: "Holger Matthes", rolle: "Betriebsprüfung, Finanzamt", figur: "m5" as Figur };

export const LUX_FAELLE: LuxFall[] = [
  // -------------------------------------------------------------- Versammlung
  {
    id: "lx-protokoll",
    anlass: "versammlung",
    titel: "Das Protokoll ist schon fertig",
    lage: "Zwei Kaffeetassen, ein runder Tisch, Blick auf den Kirchberg. Vor dir liegt das Protokoll der Gesellschafterversammlung. Es hat vier Seiten, alle Beschlüsse stehen drin, und das Datum ist von gestern.",
    vorab: "Das Protokoll kam laut Kopfzeile aus der Kanzlei in Köln. {chef} hat es selbst erst heute früh gesehen.",
    start: "tisch",
    knoten: {
      tisch: {
        art: "wahl",
        sagt: "„Ihre Anwälte waren so freundlich. Sie müssten nur unterschreiben, dann sind Sie um elf wieder im Auto.“",
        wege: [
          { text: "Unterschreiben. Es steht ja alles richtig drin.", antwort: "{chef} legt das Blatt in einen sehr dünnen Ordner. „Wenn jemand fragt, war das ein lebhaftes Gespräch.“", guete: -12, spaeter: { monate: 7, von: "{chef}", betreff: "Die Kopfzeile", text: "Unsere Buchhaltung fragt, warum auf einem Protokoll aus Luxemburg eine Kölner Faxnummer steht. Ich habe keine gute Antwort und wollte, dass Sie das wissen.", ruf: -1 } },
          { text: "„Zerreißen. Wir fangen mit der Tagesordnung an.“", antwort: "{chef} holt einen Block. Zum ersten Mal, seit du {ihn} kennst, wirkt {er} wach.", dann: "ordnung" },
          { text: "„Wer hat die Beschlüsse eigentlich gefasst?“", nur: "vorab", antwort: "„Köln“, sagt {chef}. „Ich bin froh, dass Sie fragen. Bisher hat das nie jemand.“", merkt: "koeln", dann: "ordnung" },
        ],
      },
      ordnung: {
        art: "wahl",
        sagt: "„Punkt eins: Was macht {holding} mit dem freien Geld? Ich hätte da eine Meinung. Aber es hat nie jemand danach gefragt.“",
        wege: [
          { text: "Die Meinung anhören und so beschließen", antwort: "{Er} würde ein Viertel in kurze Anleihen legen, falls sich eine Gelegenheit auftut. Der Beschluss trägt {sein} Kürzel und eine Begründung von einer halben Seite.", guete: 18 },
          { text: "„Zuerst rufen wir Köln an und stellen klar, wer hier entscheidet.“", nur: "koeln", antwort: "Das Gespräch dauert drei Minuten. Danach kommt aus Köln nie wieder ein fertiges Protokoll.", guete: 22, ruf: 1 },
          { text: "Deine Meinung ins Protokoll diktieren", antwort: "{chef} schreibt mit. Es sind gute Sätze. Es sind nur alle deine.", guete: 2 },
        ],
      },
    },
  },
  {
    id: "lx-nein",
    anlass: "versammlung",
    titel: "{chef} sagt Nein",
    lage: "{holding} soll deiner deutschen Holding Geld leihen, zinslos, weil es ja in der Familie bleibt. Auf dem Tisch liegt der Vertrag. {chef} hat den Stift noch nicht einmal aus der Tasche geholt.",
    vorab: "Fremde würden für so ein Darlehen rund fünf Prozent verlangen. Zinslos ist vor dem Finanzamt ein Geschenk, und Geschenke unter Gesellschaften kosten Steuern.",
    start: "nein",
    knoten: {
      nein: {
        art: "wahl",
        sagt: "„Das unterschreibe ich nicht. Keine Bank der Welt verleiht Geld umsonst, und wir sollen ja eine echte Gesellschaft sein.“",
        wege: [
          { text: "„Dann fünf Prozent, mit Sicherheiten. Wie unter Fremden.“", nur: "vorab", antwort: "{chef} rechnet nach und unterschreibt. „Genau dieses Blatt lege ich ganz oben in die Akte.“", guete: 20, kasse: 9_000 },
          { text: "„Was wäre denn ein Preis, den du verteidigen kannst?“", antwort: "„Fünf Prozent. Vielleicht viereinhalb, wenn wir Sicherheiten bekommen.“", dann: "preis" },
          { text: "„Das ist mein Geld. Unterschreib bitte.“", antwort: "{chef} unterschreibt und schreibt daneben: „auf Weisung“. Zwei Wörter, die jeder Prüfer liebt.", guete: -18 },
        ],
      },
      preis: {
        art: "zahl",
        sagt: "„Sagen Sie eine Zahl. Ich schreibe die Begründung dazu.“",
        von: 0,
        bis: 10,
        schritt: 0.5,
        start: 3,
        einheit: "% Zinsen",
        stufen: [
          { bis: 2, antwort: "„Das bekomme ich nicht begründet“, sagt {er} und unterschreibt trotzdem. Die Begründung bleibt leer.", guete: -8 },
          { bis: 4, antwort: "„Knapp. Mit einer Bürgschaft geht es.“ {Er} heftet drei Vergleichsangebote dazu.", guete: 9, kasse: 5_000 },
          { bis: 6.5, antwort: "„Das zahlt man draußen auch.“ {Er} unterschreibt, ohne aufzusehen.", guete: 17, kasse: 9_000 },
          { bis: 10, antwort: "„So viel zahlt niemand, der eine Wahl hat. Jetzt sieht es so aus, als sollten Gewinne nach Luxemburg wandern.“", guete: -6, kasse: 14_000 },
        ],
      },
    },
  },
  {
    id: "lx-buero",
    anlass: "versammlung",
    titel: "Ein Büro, das niemand benutzt",
    lage: "Du bist zwanzig Minuten zu früh. Die Tür ist offen, {chef} noch nicht da. Es riecht nach neuem Teppich.",
    vorab: "Im Mietvertrag stehen 60 Quadratmeter und zwei Arbeitsplätze. Bezahlt wird seit dem ersten Tag pünktlich.",
    start: "umsehen",
    knoten: {
      umsehen: {
        art: "umsehen",
        text: "Zeit genug, um dich so umzusehen, wie es ein Prüfer täte.",
        zeit: 2,
        dann: "chef",
        blicke: [
          { ort: "Der Briefkasten unten im Flur", text: "Siebzehn Firmen auf einem Schild, {holding} ist die elfte. Dein Kasten ist als einziger voll.", merkt: "kasten" },
          { ort: "Der Schreibtisch", text: "Der Bildschirm hat noch die Folie drauf. In der Schublade liegt ein Stift, sonst nichts.", merkt: "tisch" },
          { ort: "Der Wandkalender", text: "Drei Einträge im ganzen Jahr, alle drei sind deine Besuche.", merkt: "kalender" },
          { ort: "Die kleine Küche", text: "Eine Tasse. Sie ist benutzt, und das ist hier das erste gute Zeichen." },
        ],
      },
      chef: {
        art: "wahl",
        sagt: "{chef} kommt mit nassen Schuhen herein. „Sie sind ja schon da! Wollen wir gleich anfangen?“",
        wege: [
          { text: "„Die Folie auf dem Bildschirm. Wo arbeitest du wirklich?“", nur: "tisch", antwort: "„Zu Hause, in Trier.“ Pause. „Das ist Deutschland, ich weiß.“ Ab Montag steht hier ein Rechner, der auch angeschaltet wird.", guete: 20 },
          { text: "„In diesem Kalender finden nur meine Besuche statt.“", nur: "kalender", antwort: "{chef} wird rot. Am Nachmittag stehen zwölf Termine darin: Bank, Steuer, Makler, jeden Monat einer.", guete: 18 },
          { text: "„Wir ziehen um. In ein Haus ohne siebzehn Namen an der Tür.“", nur: "kasten", antwort: "Das neue Büro ist kleiner und teurer, aber an der Tür steht nur ein Name.", guete: 16, kasse: -14_000 },
          { text: "Nichts sagen und die Tagesordnung durchgehen", antwort: "Alles wird beschlossen, nichts besprochen. Beim Gehen fällt dir auf, dass das Licht im Büro einen Bewegungsmelder hat. Es war aus, als du kamst.", guete: -4 },
        ],
      },
    },
  },
  {
    id: "lx-grenze",
    anlass: "versammlung",
    titel: "Wie viel darf {chef} allein?",
    lage: "{chef} hat die Geschäftsordnung mitgebracht. An einer Stelle ist eine Lücke gelassen, mit Bleistift unterstrichen: der Betrag, bis zu dem {er} ohne dich entscheiden darf.",
    vorab: "Ein Prüfer sieht zuerst auf diese Zahl. Steht dort zu wenig, bist du die Geschäftsführung. Die üblichen Käufe von {holding} liegen zwischen 100.000 und 400.000 €.",
    start: "frage",
    knoten: {
      frage: {
        art: "zahl",
        sagt: "„Sagen Sie mir eine Zahl. Ich habe keine vorgeschlagen, damit es nicht heißt, ich hätte mir etwas genommen.“",
        von: 0,
        bis: 2_000,
        schritt: 50,
        start: 50,
        einheit: "Tausend €",
        stufen: [
          { bis: 75, antwort: "„Dafür kann ich Büromaterial kaufen“, sagt {chef} freundlich. „Für jede Anlage rufe ich dann in Köln an.“", guete: -10 },
          { bis: 250, antwort: "{Er} nickt. „Die Hälfte der Käufe schaffe ich damit allein.“", guete: 9 },
          { bis: 750, antwort: "{Er} schreibt die Zahl mit Tinte. „Jetzt bin ich die Geschäftsführung.“", guete: 19, spaeter: { monate: 5, von: "{chef}", betreff: "Ich habe allein gekauft", text: "Eine kurze Anleihe, 300.000 €, mit Vergleichsangeboten und Begründung. Sie erfahren es jetzt, so wie es sein soll: hinterher.", ruf: 1 } },
          { bis: 2_000, antwort: "{chef} lässt den Stift sinken. „Das trauen Sie mir zu?“ Es klingt nicht nur erfreut. Eure Bank verlangt für diese Vollmacht eine teure Versicherung.", guete: 12, kasse: -12_000 },
        ],
      },
    },
  },
  {
    id: "lx-untermiete",
    anlass: "versammlung",
    titel: "Drei Untermieter und ein guter Preis",
    lage: "{chef} hat gerechnet. Das Büro ist zu groß, und drei andere Holdings suchen eine Adresse. Sie brauchen keinen Stuhl, nur einen Briefkasten. Zusammen zahlen sie 24.000 € im Jahr.",
    vorab: "Eine der drei gehört jemandem, der im Frühjahr wegen Steuerhinterziehung in der Zeitung stand.",
    start: "angebot",
    knoten: {
      angebot: {
        art: "wahl",
        sagt: "„Es kostet uns nichts, und das Jahr bezahlt sich fast von selbst. Ich brauche nur Ihr Ja.“",
        wege: [
          { text: "„Alle drei. Geld ist Geld.“", antwort: "Das Türschild wird am selben Tag getauscht. Es ist jetzt ziemlich lang.", guete: -16, kasse: 24_000, spaeter: { monate: 9, von: "{chef}", betreff: "Besuch bei den Untermietern", text: "Heute früh standen vier Leute vom Zoll hier. Sie wollten nicht zu uns, aber sie haben sich unsere Tür sehr genau angesehen.", ruf: -1 } },
          { text: "„Die eine aus der Zeitung fliegt raus. Und die anderen bekommen echte Schreibtische.“", nur: "vorab", antwort: "Zwei bleiben. Donnerstags isst man jetzt zusammen zu Mittag, und plötzlich ist das hier ein Büro.", guete: 12, kasse: 12_000 },
          { text: "„Keine Untermieter. Das hier soll unser Büro sein.“", antwort: "{chef} streicht die Zeile. „Dann hätte ich gern eine halbe Stelle für die Buchhaltung.“", dann: "stelle" },
        ],
      },
      stelle: {
        art: "wahl",
        sagt: "„Dann wären wir zu zweit. Zwei Leute sind schwerer wegzudiskutieren als einer.“",
        wege: [
          { text: "„Einverstanden, halbe Stelle.“", antwort: "Zwei Wochen später sitzt dort Paulette. Sie findet am ersten Tag eine doppelt bezahlte Rechnung.", guete: 20, kasse: -18_000 },
          { text: "„Erst, wenn es mehr zu tun gibt.“", antwort: "{chef} macht sich eine Notiz und schließt die Mappe. Der zweite Stuhl bleibt leer.", guete: 5 },
        ],
      },
    },
  },
  {
    id: "lx-bank",
    anlass: "versammlung",
    titel: "Die Bank will wissen, wozu",
    lage: "Statt nach der Versammlung zu fahren, sitzt ihr plötzlich zu dritt. Eure Luxemburger Bank überprüft alle Holdings ausländischer Eigentümer. Das Konto von {holding} steht auf ihrer Liste, und der Mann von der Bank ist sehr höflich.",
    vorab: "Letzten Monat hat die Bank elf Konten gekündigt. Alle elf hatten auf die Frage nach dem Zweck geantwortet: Steuern.",
    start: "zweck",
    knoten: {
      zweck: {
        art: "wahl",
        sagt: "Der Mann klappt sein Heft auf. „Nur eine Frage. Wozu brauchen Sie eine Gesellschaft in Luxemburg?“ {chef} sieht dich an.",
        wege: [
          { text: "{chef} antworten lassen", antwort: "{chef} erzählt von den Anleihen, von zwei abgelehnten Käufen und vom Büro. Der Mann schreibt anderthalb Seiten mit.", guete: 17 },
          { text: "„Von hier aus lege ich in fünf Ländern an, ohne jedes Mal neu anzufangen.“", antwort: "„Das höre ich gern“, sagt er. „Zeigen Sie mir bitte die fünf Länder.“ Es sind zwei. Er schreibt es auf.", guete: 6 },
          { text: "„Die Steuern sind günstiger.“", antwort: "„Danke für die Offenheit.“ Er klappt das Heft zu, noch bevor der Kaffee kommt. {chef} sucht am Nachmittag eine neue Bank.", guete: -14, kasse: -6_000 },
        ],
      },
    },
  },
  // ----------------------------------------------------------------- Prüfung
  {
    id: "lx-pruefung-wer",
    anlass: "pruefung",
    person: PRUEFERIN,
    titel: "Wer hat das entschieden?",
    lage: "Dr. Stürmer hat keinen Laptop dabei, nur eine Liste mit den Käufen von {holding}. Sie setzt sich so, dass sie euch beide sieht. {chef} hat Wasser eingeschenkt und die Hand noch am Glas.",
    vorab: "Aus den Unterlagen: Der größte Kauf im letzten Jahr war {chef}s Idee. Du warst dagegen und hast es dann {ihm} überlassen. Es gibt sogar eine Mail dazu.",
    start: "frage",
    knoten: {
      frage: {
        art: "wahl",
        sagt: "„Dieser Kauf hier, der größte. Wer von Ihnen beiden hat das entschieden?“",
        wege: [
          { text: "{chef} ansehen und schweigen", antwort: "Drei Sekunden, dann redet {chef}: warum gekauft, warum zu diesem Preis, was dagegen sprach. Dr. Stürmer hört auf zu schreiben und hört zu.", merkt: "chef", dann: "zweite" },
          { text: "„Ich war sogar dagegen. Hier ist die Mail.“", nur: "vorab", antwort: "Sie liest sie zweimal. „So etwas sehe ich selten“, sagt sie, und das ist kein Vorwurf.", guete: 22, dann: "zweite" },
          { text: "„Ich. Es ist ja mein Geld.“", antwort: "Sie unterstreicht etwas. „Das wollte ich nur wissen.“ {chef} stellt das Glas ab.", guete: -24, dann: "zweite" },
        ],
      },
      zweite: {
        art: "wahl",
        sagt: "„Letzte Frage. Was würde sich ändern, wenn es dieses Büro ab morgen nicht mehr gäbe?“",
        wege: [
          { text: "„Fragen Sie das {chef}, nicht mich.“", nur: "chef", antwort: "{chef} zählt auf: zwei Verträge, eine Bank, neun laufende Anlagen. Dr. Stürmer nickt bei jeder Zahl.", guete: 18 },
          { text: "„Ich müsste jemanden finden, der so oft Nein sagt.“", antwort: "Zum ersten Mal lächelt sie. „Das glaube ich Ihnen sogar.“", guete: 9 },
          { text: "„Die Rechnung vom Finanzamt.“", antwort: "Niemand lacht. Sie schreibt den Satz wörtlich auf.", guete: -16 },
        ],
      },
    },
  },
  {
    id: "lx-pruefung-akte",
    anlass: "pruefung",
    person: PRUEFER,
    titel: "Fünf Blätter für Herrn Matthes",
    lage: "Herr Matthes kommt in zwanzig Minuten und will die Akte zum letzten Kauf sehen. {chef} hat fünf Blätter herausgesucht. „Lesen Sie bitte noch einmal drüber“, sagt {er}. „Irgendetwas stört mich.“",
    vorab: "Herr Matthes prüft seit neunzehn Jahren und fragt immer zuerst nach der Reihenfolge: Was war zuerst da, die Entscheidung oder der Kauf?",
    start: "akte",
    knoten: {
      akte: {
        art: "pruefen",
        text: "Welches Blatt verrät, dass hier niemand selbst entschieden hat? Der Kauf wurde am 12. März ausgeführt.",
        zeilen: ["3. März: Angebot der Bank, adressiert an {chef}", "5. März: Vergleich mit zwei anderen Anleihen, Kürzel {chef}", "10. März: Mail aus Köln, 23:14 Uhr: „Bitte morgen kaufen, Beschluss reiche ich nach“", "11. März: Telefonnotiz mit der Bank, Preis ausgehandelt", "31. März: Kontoauszug von {holding}"],
        falsch: 2,
        richtig: { antwort: "{chef} liest die Uhrzeit und atmet aus. „Die Mail kam von Ihnen.“ Ihr habt jetzt zwanzig Minuten.", merkt: "mail", dann: "matthes" },
        daneben: { antwort: "{chef} heftet alles zusammen. Herr Matthes blättert, hält beim dritten Blatt an und liest es laut vor. Mit Uhrzeit.", guete: -14, dann: "erklaeren" },
      },
      matthes: {
        art: "wahl",
        sagt: "Herr Matthes hängt seinen Mantel über den Stuhl. „Dann zeigen Sie mal.“",
        wege: [
          { text: "Ihm die Mail selbst geben und erklären, wie es seitdem läuft", nur: "mail", antwort: "Er liest, sieht dich an und legt sie zur Seite. „Wer mir das von allein gibt, bei dem suche ich nicht nach dem Rest.“", guete: 20 },
          { text: "Die Mail herausnehmen und nichts sagen", nur: "mail", antwort: "Er zählt die Blätter. „Vier? Auf der Liste Ihrer Bank stehen fünf Vorgänge.“ Es wird ein langer Nachmittag.", guete: -20, ruf: -1 },
          { text: "{chef} die Akte vorstellen lassen", antwort: "{chef} macht das ruhig und kommt bei der Mail kurz ins Stocken. Herr Matthes merkt es, fragt aber nur nach dem Preis.", guete: 6 },
        ],
      },
      erklaeren: {
        art: "wahl",
        sagt: "„23:14 Uhr“, sagt Herr Matthes. „Wer führt hier eigentlich die Geschäfte?“",
        wege: [
          { text: "„Das war ein Fehler von mir. Seitdem entscheidet {chef} allein.“", antwort: "„Seit wann genau?“ {chef} schiebt ihm die drei letzten Beschlüsse hin. Er liest sie alle.", guete: 13 },
          { text: "„Ich habe nur beraten.“", antwort: "„Mit ‚Bitte morgen kaufen‘?“ Er schreibt es auf, samt den Anführungszeichen.", guete: -10 },
        ],
      },
    },
  },
  {
    id: "lx-pruefung-tuer",
    anlass: "pruefung",
    person: PRUEFER,
    titel: "Unangemeldet",
    lage: "Eigentlich wart ihr für zwei Uhr verabredet. Um halb eins ruft {chef} an: Herr Matthes sitzt schon im Café gegenüber und beobachtet, wer das Haus betritt. Du stehst vor der Tür, er hat dich noch nicht gesehen.",
    vorab: "Der Nachbar im zweiten Stock wird bei solchen Prüfungen gern gefragt, wie oft bei euch Licht brennt.",
    start: "umsehen",
    knoten: {
      umsehen: {
        art: "umsehen",
        text: "Bis zwei Uhr schaffst du zwei Dinge.",
        zeit: 2,
        dann: "zwei",
        blicke: [
          { ort: "Mit dem Nachbarn im zweiten Stock reden", text: "„Bei Ihnen? Da brennt meistens Licht. Im August nicht, da war ja niemand da.“ Er würde das auch so sagen.", merkt: "nachbar" },
          { ort: "Den Mietvertrag und die Stromrechnung holen", text: "Strom für das ganze Jahr: unauffällig, wie bei einem Büro, in dem jemand arbeitet. Ein langweiliges Blatt, genau richtig.", merkt: "strom" },
          { ort: "{chef}s Reisekosten ansehen", text: "Vier Fahrten nach Köln im letzten Quartal. Jede steht als „Weisung abholen“ in der Abrechnung.", merkt: "reise" },
          { ort: "Die Blumen gießen", text: "Sie sind aus Plastik." },
        ],
      },
      zwei: {
        art: "wahl",
        sagt: "Punkt zwei steht Herr Matthes in der Tür. „Ich war etwas früher dran. Bei Ihnen ist ja Betrieb.“",
        wege: [
          { text: "Miete, Strom und Lohnzettel auf den Tisch legen", nur: "strom", antwort: "Er rechnet kurz im Kopf. „Das ist das Unspannendste, was ich diese Woche gesehen habe.“ Ein größeres Lob gibt es nicht.", guete: 19 },
          { text: "„Fragen Sie den Nachbarn. Auch nach dem August.“", nur: "nachbar", antwort: "Er geht wirklich hoch. Nach zehn Minuten kommt er zurück und steckt den Block ein.", guete: 17 },
          { text: "Die Reisekosten ansprechen, bevor er sie findet", nur: "reise", antwort: "„Weisung abholen“, liest er vor. Du erklärst, dass es Besprechungen waren und das Wort dumm gewählt war. Er glaubt dir die Hälfte.", guete: 5 },
          { text: "Ihn erst einmal zum Essen einladen", antwort: "„Das darf ich nicht annehmen, und das wissen Sie.“ Er setzt sich an {chef}s Schreibtisch und zieht die Schublade auf.", guete: -12 },
        ],
      },
    },
  },
];
