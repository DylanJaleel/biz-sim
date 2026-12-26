import { eur } from "@/components/game/format";
import type { Fall, Figur, Knoten, Weg } from "./fall-regeln";
import { deineFirma, figurFuer } from "./faelle";
import { gendered, personOf } from "./network";
import { runwayMonths } from "./sim";
import type { GameState, Gig, Startup } from "./types";

// Unterwegs klingelt das Telefon oder eine Mail kommt an. Auslöser sind deine Firmen und Leute:
// Wer knapp bei Kasse ist, ruft deshalb an. Gespielt wird mit denselben Regeln wie vor Ort.
// Platzhalter: {firma}, {kasse}, {monate}, {kunde} (Anteil des größten Kunden), {team}, {kontakt}.

export type Medium = "anruf" | "mail" | "nachricht" | "persoenlich" | "persoenlich";

export interface Unterwegs extends Fall {
  medium: Medium;
}

interface Vorlage {
  id: string;
  medium: Medium;
  /** Ein Kontakt aus dem Netzwerk ruft an statt einer erfundenen Person. */
  kontakt?: true;
  person?: { name: string; rolle: string; figur: Figur };
  /** Wann das vorkommen kann; `s` ist deine größte Beteiligung. */
  wann: (s: Startup | undefined, state: GameState) => boolean;
  lage: string;
  sagt: string;
  wege: Weg[];
  dann?: Record<string, Knoten>;
}

const immer = () => true;
const mitFirma = (s: Startup | undefined) => !!s;

const VORLAGEN: Vorlage[] = [
  {
    id: "u-kasse",
    medium: "anruf",
    person: { name: "Finanzleitung", rolle: "{firma}", figur: "f5" },
    wann: (s) => !!s && runwayMonths(s.metrics) < 9,
    lage: "Die Finanzleitung von {firma}. Sie ruft sonst nie an.",
    sagt: "„Wir haben {kasse} und kommen damit {monate} Monate weit. Unser Softwareanbieter will die Jahresrechnung heute. Zahlen?“",
    wege: [
      { text: "„Ruf ihn an und zahl monatlich. Sag ihm, dass wir bleiben.“", antwort: "„Das geht?“ Es geht. Kostet drei Prozent mehr und kauft euch Luft.", jetzt: { cash: 12_000, trust: 2 }, ruf: 0 },
      { text: "„Zahl. Und schick mir heute Abend jede Ausgabe über 1.000 Euro.“", antwort: "Um 21 Uhr hast du die Liste. Drei Abos nutzt niemand mehr.", jetzt: { opex: -900, axes: { finance: 3 } } },
      { text: "„Das entscheidest du.“", antwort: "Eine kurze Stille. „In Ordnung.“ Es klang nicht in Ordnung.", jetzt: { trust: -2, morale: -2 } },
    ],
  },
  {
    id: "u-grosskunde",
    medium: "anruf",
    person: { name: "Vertriebsleitung", rolle: "{firma}", figur: "m4" },
    wann: (s) => !!s && s.metrics.topCustomer > 0.25,
    lage: "Im Hintergrund Stimmen, jemand schließt eine Tür.",
    sagt: "„Unser größter Kunde sitzt nebenan. {kunde} vom Umsatz. Er will 12 Prozent Rabatt, sonst schreibt er neu aus. Er wartet auf eine Antwort. Jetzt.“",
    wege: [
      { text: "„Gib mir ihn. Ich rede selbst mit ihm.“", antwort: "Rascheln, dann eine neue Stimme: „Mit Ihnen persönlich? Na gut.“", dann: "kunde" },
      { text: "„5 Prozent, wenn er zwei Jahre fest unterschreibt.“", antwort: "Zwei Minuten Stille. Dann eine Nachricht: ein Foto von einer Unterschrift.", jetzt: { revenuePct: -0.015, trust: 3 }, ruf: 1 },
      { text: "„Gib ihm die 12 Prozent.“", antwort: "„Wirklich?“ Der Kunde ist begeistert. Die anderen Kunden hören davon.", jetzt: { revenuePct: -0.04, grossMargin: -0.01 } },
      { text: "„Dann soll er ausschreiben.“", antwort: "Man hört, wie ein Stuhl zurückgeschoben wird.", spaeter: { monate: 2, von: "Vertriebsleitung", betreff: "Er hat ausgeschrieben", text: "Der große Kunde hat ein Drittel seiner Bestellungen woanders vergeben. {firma} hängt jetzt weniger an ihm, aber der Umsatz fehlt.", firma: { revenuePct: -0.07, topCustomer: -0.08 } } },
    ],
    dann: {
      kunde: {
        art: "wahl",
        sagt: "„Sie haben 60 Sekunden. Warum soll ich bei Ihnen bleiben?“",
        wege: [
          { text: "„Weil Sie bei einem Neuen ein halbes Jahr lang üben. Das kostet Sie mehr als 12 Prozent.“", antwort: "Er lacht. „Das hat mein Einkauf auch gesagt, aber leiser.“ Er bleibt, zum alten Preis.", jetzt: { trust: 4 }, ruf: 1 },
          { text: "„Was ärgert Sie an uns, außer dem Preis?“", antwort: "Er redet zehn Minuten über die Lieferzeiten. Vom Rabatt spricht er nicht mehr.", jetzt: { trust: 2, axes: { product: 4 } } },
          { text: "„Weil wir uns so gut verstehen.“", antwort: "„Tun wir das?“ Er nimmt die 12 Prozent.", jetzt: { revenuePct: -0.04 } },
        ],
      },
    },
  },
  {
    id: "u-kuendigung",
    medium: "nachricht",
    person: { name: "Technikleitung", rolle: "{firma}", figur: "f4" },
    wann: (s) => !!s && s.metrics.morale < 65,
    lage: "Eine Nachricht, 23 Wörter, ohne Anrede.",
    sagt: "„Ich habe heute ein Angebot unterschrieben. Noch nicht abgeschickt. Ich wollte, dass du es von mir hörst. Tut mir leid.“",
    wege: [
      { text: "Anrufen, sofort, und erst einmal nur zuhören", antwort: "Vierzig Minuten. Es geht nicht ums Geld, es geht um eine Zusage vom Januar, die niemand gehalten hat. Du hältst sie jetzt.", jetzt: { morale: 6, trust: 4 } },
      { text: "„Was zahlen die? Ich lege 15 Prozent drauf.“", antwort: "„Okay.“ Gekauft, nicht gewonnen. Im Team spricht es sich herum.", jetzt: { opex: 1_300, morale: -2 } },
      { text: "„Schick es ab. Und empfiehl mir deine Nachfolge.“", antwort: "Drei Punkte erscheinen, verschwinden, erscheinen wieder. Dann ein Name.", spaeter: { monate: 2, von: "Neue Technikleitung", betreff: "Ich habe übernommen", text: "Die Übergabe war sauber, und ich habe ein paar Dinge anders gemacht. Das Team von {firma} atmet gerade durch.", firma: { morale: 4, axes: { product: 4 } } } },
      { text: "Daumen hoch", antwort: "Gelesen, 14:07 Uhr. Mehr kommt nicht.", jetzt: { morale: -6, axes: { product: -4 } } },
    ],
  },
  {
    id: "u-presse",
    medium: "anruf",
    person: { name: "Tarek Mansour", rolle: "Wirtschaftsblatt", figur: "m6" },
    wann: mitFirma,
    lage: "Unbekannte Nummer aus Frankfurt.",
    sagt: "„In zwanzig Minuten ist Redaktionsschluss. Wir schreiben, dass {firma} verkauft wird. Dementieren Sie?“",
    wege: [
      { text: "„Von wem haben Sie das?“", antwort: "„Von jemandem mit einer Visitenkarte Ihrer Firma.“ Jetzt weißt du immerhin, dass jemand redet.", dann: "leck" },
      { text: "„{firma} steht nicht zum Verkauf. Mit Namen, zum Zitieren.“", antwort: "„Das hilft mir.“ Der Artikel wird zu vier Zeilen auf Seite neun.", ruf: 1, jetzt: { trust: 2 } },
      { text: "„Kein Kommentar.“", antwort: "Um 18 Uhr steht es online: „… wollte den Verkauf nicht dementieren.“", jetzt: { trust: -4, morale: -4 }, ruf: -1 },
    ],
    dann: {
      leck: {
        art: "wahl",
        sagt: "„Also: ja oder nein?“",
        wege: [
          { text: "„Nein. Und wenn Sie warten, bekommen Sie nächste Woche eine echte Geschichte.“", antwort: "Pause. „Donnerstag, zehn Uhr. Wenn nichts kommt, drucke ich alles.“", spaeter: { monate: 1, von: "Wirtschaftsblatt", betreff: "Die echte Geschichte", text: "Du hast geliefert: ein offenes Interview über {firma}, eine ganze Seite. Zwei neue Kunden berufen sich darauf.", firma: { revenuePct: 0.03 }, ruf: 1 } },
          { text: "„Nein.“", antwort: "„Danke, das war klar genug.“", jetzt: { trust: 1 } },
        ],
      },
    },
  },
  {
    id: "u-kontakt-bitte",
    medium: "anruf",
    kontakt: true,
    wann: (_s, state) => state.contacts.some((c) => c.met && c.warmth >= 25),
    lage: "{kontakt} auf dem Display. Ihr habt länger nicht gesprochen.",
    sagt: "„Störe ich? Ich brauche einen Rat und keinen Berater. Man hat mir einen großen Posten angeboten. In einer anderen Stadt.“",
    wege: [
      { text: "„Was sagt der Teil von dir, der nicht rechnet?“", antwort: "Lange nichts. Dann: „Der sagt ab.“ Und ein Lachen, das du lange nicht gehört hast.", waerme: 12 },
      { text: "„Nimm ihn. So etwas kommt einmal.“", antwort: "„Das wollte ich hören.“ Ob es auch stimmt, wird sich zeigen.", waerme: 6 },
      { text: "„Ruf mich morgen an, ich bin gerade unterwegs.“", antwort: "„Klar.“ Morgen ruft niemand an.", waerme: -8 },
    ],
  },
  {
    id: "u-kontakt-tipp",
    medium: "nachricht",
    kontakt: true,
    wann: (s, state) => !!s && state.contacts.some((c) => c.met && c.warmth >= 40),
    lage: "{kontakt} schickt ein Foto: eine Serviette mit drei Zahlen.",
    sagt: "„Sitze neben jemandem, der genau das braucht, was {firma} macht. Er fliegt in einer Stunde. Hast du drei Sätze für mich?“",
    wege: [
      { text: "Drei Sätze schreiben: Problem, Beweis, nächster Schritt", antwort: "„Er hat gerade seine Karte rübergeschoben.“ Dahinter ein Häkchen.", waerme: 4, spaeter: { monate: 1, von: "Vertrieb", betreff: "Der Mann mit der Serviette", text: "Er hat bestellt, noch vom Flughafen aus. {firma} hat einen neuen Kunden, und du schuldest jemandem ein Abendessen.", firma: { revenuePct: 0.05, topCustomer: -0.03 } } },
      { text: "Die 40-Seiten-Präsentation schicken", antwort: "„Danke …“ Er steigt ein, ohne sie zu öffnen." },
      { text: "„Gib ihm meine Nummer.“", antwort: "Er ruft an, zwei Wochen später, zur Hälfte interessiert.", spaeter: { monate: 2, von: "Vertrieb", betreff: "Ein kleiner Auftrag", text: "Der Bekannte vom Flughafen testet {firma} in einer Abteilung. Klein, aber es ist ein Anfang.", firma: { revenuePct: 0.015 } } },
    ],
  },
  {
    id: "u-assistenz-zahlendreher",
    medium: "mail",
    person: { name: "Dein Büro", rolle: "Assistenz", figur: "f1" },
    wann: mitFirma,
    lage: "Betreff: „Bitte vor 15 Uhr freigeben“. Im Anhang das Angebot von {firma} für den nächsten Auftrag.",
    sagt: "Du überfliegst die Seite auf dem Laptop.",
    wege: [{ text: "Das Angebot Zeile für Zeile lesen", antwort: "Du ziehst den Laptop heran.", dann: "lesen" }, { text: "Freigeben, das Büro hat es geprüft", antwort: "Gesendet um 14:51 Uhr. Um 15:20 Uhr ruft der Kunde an und lacht: ein Komma zu weit links.", jetzt: { revenuePct: -0.02 }, ruf: -1 }, { text: "„Bitte noch einmal von jemand anderem prüfen lassen.“", antwort: "Um 14:58 Uhr kommt es zurück, mit einer roten Markierung. Knapp, aber gut.", jetzt: { axes: { finance: 2 } } }],
    dann: {
      lesen: {
        art: "pruefen",
        text: "Eine Zeile passt nicht zu den anderen. Welche?",
        zeilen: ["12 Monate Betreuung, monatlich 4.000 Euro", "Einrichtung einmalig 9.500 Euro", "Schulung für 20 Personen, 3.000 Euro", "Summe über zwölf Monate: 16.500 Euro", "Zahlbar in 30 Tagen"],
        falsch: 3,
        richtig: { antwort: "60.500 müssten es sein. Ein Fehler von 44.000 Euro, gefunden auf der A3.", jetzt: { cash: 22_000, axes: { finance: 3 } }, ruf: 0 },
        daneben: { antwort: "Die Zeile stimmt. Eine Station später fällt es dir doch auf: die Summe. Du rufst gerade noch rechtzeitig an.", jetzt: { axes: { finance: 1 } } },
      },
    },
  },
  {
    id: "u-familienbetrieb",
    medium: "anruf",
    person: { name: "Helga Sommer", rolle: "Inhaberin, Sommer Fenstertechnik", figur: "f3" },
    wann: immer,
    lage: "Eine ältere Stimme, sehr förmlich.",
    sagt: "„Sie kennen mich nicht. Mein Mann ist im Frühjahr gestorben. Morgen kommt einer und will unsere Firma für 900.000 Euro kaufen. Ist das viel?“",
    wege: [
      { text: "„Was hat die Firma letztes Jahr verdient, nach Ihrem Gehalt?“", antwort: "Papier raschelt. „310.000.“ – „Dann ist es zu wenig. Viel zu wenig.“", dann: "rat" },
      { text: "„Unterschreiben Sie morgen nichts. Das ist mein ganzer Rat.“", antwort: "„Das hätte mein Mann auch gesagt.“ Sie legt auf, bevor du nach dem Namen fragen kannst.", ruf: 1 },
      { text: "„Ich biete Ihnen eine Million.“", antwort: "Schweigen. „Dann sind Sie also auch so.“", ruf: -2 },
    ],
    dann: {
      rat: {
        art: "zahl",
        sagt: "„Und was wäre richtig?“",
        von: 0.9,
        bis: 4,
        schritt: 0.1,
        start: 1.2,
        einheit: "Millionen Euro",
        stufen: [
          { bis: 1.3, antwort: "Sie bedankt sich herzlich. Du weißt schon beim Auflegen, dass es zu wenig war.", ruf: 0 },
          { bis: 2.2, antwort: "„Das Doppelte? Dann soll er morgen erst einmal Kaffee kochen.“", ruf: 1, spaeter: { monate: 3, von: "Helga Sommer", betreff: "1,7 Millionen", text: "Er hat am Ende 1,7 Millionen gezahlt und musste sich dabei hinsetzen. Bitte nehmen Sie das hier an, mein Mann hätte darauf bestanden.", geld: 1.2, ruf: 1 } },
          { bis: 4, antwort: "Sie verlangt es. Der Käufer steht auf und kommt nicht wieder.", ruf: -1 },
        ],
      },
    },
  },
  {
    id: "u-unfall",
    medium: "anruf",
    person: { name: "Schichtleitung", rolle: "{firma}", figur: "m5" },
    wann: (s) => !!s && s.metrics.team >= 25,
    lage: "Lärm, dann wird es plötzlich ruhig in der Leitung.",
    sagt: "„Es gab einen Unfall. Hand gequetscht, er ist im Krankenhaus. Die Schicht fragt, ob sie weitermachen soll.“",
    wege: [
      { text: "„Alle Maschinen aus. Wie heißt er, und hat er Familie?“", antwort: "„Jan. Zwei Kinder.“ Du rufst seine Frau an, bevor das Krankenhaus es tut.", jetzt: { morale: 8, trust: 5, revenuePct: -0.01 }, ruf: 1 },
      { text: "„Nur die eine Maschine sperren, die anderen laufen weiter.“", antwort: "Vernünftig. Einige gehen trotzdem nach Hause.", jetzt: { morale: -1 } },
      { text: "„Der Auftrag muss heute raus. Weitermachen.“", antwort: "Er legt auf, ohne sich zu verabschieden.", jetzt: { morale: -9, trust: -4 }, spaeter: { monate: 2, von: "Berufsgenossenschaft", betreff: "Prüfung bei {firma}", text: "Die Maschine lief nach dem Unfall weiter. Das wird teuer, und es wird bekannt.", firma: { cash: -45_000, morale: -3 }, ruf: -2 } },
    ],
  },
  {
    id: "u-konkurrenz",
    medium: "mail",
    person: { name: "Unbekannt", rolle: "Weitergeleitete Mail", figur: "m3" },
    wann: mitFirma,
    lage: "Eine Mail, die nicht für dich bestimmt war. Im Anhang: die Preisliste des größten Konkurrenten von {firma}.",
    sagt: "Darunter ein Satz: „Falls es dir hilft. Keine Ursache.“",
    wege: [
      { text: "Ungelesen löschen und dem Konkurrenten Bescheid sagen", antwort: "Sein Anwalt ruft zurück, sprachlos. Zehn Minuten später ruft er selbst an.", ruf: 2, spaeter: { monate: 3, von: "Der Konkurrent", betreff: "Das vergesse ich nicht", text: "Wir bekommen einen Auftrag, der für uns allein zu groß ist. Ich möchte ihn mit {firma} teilen. Mit niemandem sonst.", firma: { revenuePct: 0.06 } } },
      { text: "Löschen, ohne sie zu öffnen", antwort: "Der Papierkorb ist leer. Der Gedanke daran bleibt noch ein paar Kilometer." },
      { text: "Öffnen", antwort: "Du siehst jeden Preis. Das nächste Angebot von {firma} liegt genau zwei Prozent darunter.", jetzt: { revenuePct: 0.05 }, spaeter: { monate: 4, von: "Kanzlei Sturm", betreff: "Geschäftsgeheimnisse", text: "Die Preisliste war markiert. Man kann nachweisen, wer sie geöffnet hat. {firma} zahlt, und die Branche redet.", firma: { cash: -60_000, trust: -6 }, ruf: -3 } },
    ],
  },
  {
    id: "u-fahrer",
    medium: "persoenlich",
    person: { name: "Matthias, dein Fahrer", rolle: "Auf dem Vordersitz", figur: "m5" },
    wann: (_s, state) => state.garage.includes("fahrer"),
    lage: "Kein Telefon. Der Blick im Rückspiegel ist heute anders als sonst.",
    sagt: "„Darf ich etwas Privates fragen? Meine Tochter hat eine Idee für eine Firma. Ich verstehe davon nichts. Ist das etwas, oder ist das Unsinn?“",
    wege: [
      { text: "„Rufen Sie sie an, auf laut. Ich höre zu.“", antwort: "Sie ist 23 und erklärt es in zwei Minuten besser als die meisten auf einer Bühne. Du nennst ihr drei Leute, mit denen sie reden soll.", ruf: 1, spaeter: { monate: 4, von: "Matthias", betreff: "Sie hat ihren ersten Kunden", text: "Und raten Sie, wen. {firma}. Ich soll Ihnen einen Kuchen geben, er liegt auf dem Rücksitz.", firma: { opex: -700, axes: { product: 3 } } } },
      { text: "„Sie soll es klein ausprobieren, neben dem Studium.“", antwort: "Er nickt und fährt den Rest der Strecke sehr sanft.", ruf: 0 },
      { text: "„Matthias, ich muss lesen.“", antwort: "„Natürlich.“ Er stellt das Radio aus. Du liest dieselbe Zeile viermal." },
    ],
  },
  {
    id: "u-fehlbuchung",
    medium: "mail",
    person: { name: "Hausbank", rolle: "Automatische Benachrichtigung", figur: "m1" },
    wann: immer,
    lage: "Betreff: „Zahlungseingang“. Auf deinem Privatkonto sind 84.000 Euro von einer Firma, die du nicht kennst.",
    sagt: "Verwendungszweck: „Rechnung 4471, wie besprochen“. Du hast nichts besprochen.",
    wege: [
      { text: "Die Bank anrufen und das Geld zurückgeben", antwort: "Es war ein Zahlendreher. Am anderen Ende weint eine Buchhalterin vor Erleichterung.", ruf: 1, spaeter: { monate: 2, von: "Kessler & Co.", betreff: "Rechnung 4471", text: "Die 84.000 Euro waren unsere Löhne. Wir sind klein, aber wir vergessen nichts: Wir haben gerade bei {firma} bestellt.", firma: { revenuePct: 0.025 } } },
      { text: "Abwarten, bis sich jemand meldet", antwort: "Es meldet sich jemand. Nach neun Tagen, per Anwalt.", ruf: -1 },
      { text: "Nachsehen, wer die Firma ist", antwort: "Ein Malerbetrieb mit elf Leuten. Morgen ist Zahltag.", dann: "maler" },
    ],
    dann: { maler: { art: "wahl", sagt: "Auf der Website ein Foto vom Team. Die Nummer steht darunter.", wege: [{ text: "Selbst anrufen und sofort zurücküberweisen", antwort: "„Moment, Ihren Namen kenne ich doch aus der Zeitung!“ Am nächsten Tag stehst du wirklich drin, freundlich.", ruf: 2 }, { text: "Das der Bank überlassen", antwort: "Es dauert vier Tage. Die Löhne kamen zu spät." }] } },
  },
  {
    id: "u-wettbewerber-kauf",
    medium: "anruf",
    person: { name: "Dr. Oliver Kranz", rolle: "Partner eines Wachstumsfonds", figur: "m1" },
    wann: (s) => !!s && s.stake >= 20,
    lage: "Eine sehr gute Verbindung. Er sitzt offenbar auch in einem leisen Wagen.",
    sagt: "„Ich sage es kurz: Wir würden {firma} gern kaufen. Bevor ich etwas schicke: Bei welcher Zahl legen Sie nicht auf?“",
    wege: [
      { text: "„Nennen Sie Ihre. Ich lege selten auf.“", antwort: "Er zögert und nennt eine, die höher ist als deine letzte Bewertung. „Schriftlich, bitte“, sagst du. Er lacht.", ruf: 1, jetzt: { trust: 2 } },
      { text: "„{firma} ist nicht zu verkaufen. Aber ich höre gern, warum Sie sie wollen.“", antwort: "Er erklärt es dir. Zwanzig Minuten kostenlose Strategieberatung.", jetzt: { axes: { market: 5 } } },
      { text: "Eine Zahl nennen", antwort: "„Interessant“, sagt er. Zwei Tage später kennt sie die halbe Branche.", jetzt: { trust: -4, morale: -4 } },
    ],
  },
  {
    id: "u-geburtstag",
    medium: "nachricht",
    kontakt: true,
    wann: (_s, state) => state.contacts.some((c) => c.met),
    lage: "Der Kalender meldet sich: {kontakt} hat heute Geburtstag.",
    sagt: "Du hast noch ein paar Minuten bis zum Ziel.",
    wege: [
      { text: "Anrufen", antwort: "„Außer dir ruft heute keiner an. Alle anderen schreiben.“ Ihr redet, bis der Wagen hält.", waerme: 10 },
      { text: "Eine Sprachnachricht singen", antwort: "Schief, aber mit allen Strophen. Sie wird herumgezeigt.", waerme: 8, ruf: 0 },
      { text: "Das Büro schickt Blumen", antwort: "Sehr schöne Blumen. Auf der Karte steht „Mit freundlichen Grüßen“.", waerme: 2 },
      { text: "Wegwischen", antwort: "Der Bildschirm ist wieder leer.", waerme: -3 },
    ],
  },
  {
    id: "u-gehalt",
    medium: "nachricht",
    person: { name: "Geschäftsführung", rolle: "{firma}", figur: "m4" },
    wann: (s) => !!s && s.metrics.growth > 0.03,
    lage: "Fünf Nachrichten in einer Minute, die letzte ist nur ein Ausrufezeichen.",
    sagt: "„WIR HABEN DEN AUFTRAG!! Das ganze Team steht hier. Ich will jedem heute 500 Euro geben. Darf ich?“ Es sind {team} Leute.",
    wege: [
      { text: "„Ja. Und stell mich auf laut.“", antwort: "Du hörst Jubel durch das kleine Gerät.", jetzt: { morale: 9, cash: -9_000 } },
      { text: "„Erst wenn das Geld da ist. Heute zahle ich das Essen.“", antwort: "„Pizza oder Sushi?“ Es wird beides.", jetzt: { morale: 5, cash: -1_200 } },
      { text: "„Bitte erst einen Antrag stellen.“", antwort: "Die drei Punkte erscheinen und verschwinden wieder.", jetzt: { morale: -6 } },
    ],
  },
  {
    id: "u-lieferant",
    medium: "anruf",
    person: { name: "Einkauf", rolle: "{firma}", figur: "f6" },
    wann: (s) => !!s && s.metrics.grossMargin < 0.7,
    lage: "Sie redet schnell, sie hat offenbar noch jemanden in der anderen Leitung.",
    sagt: "„Unser Lieferant macht zu. Restbestand für ein halbes Jahr, 30 Prozent unter Preis, aber nur bis heute Abend. Es wären 80.000 Euro.“",
    wege: [
      { text: "„Nimm die Hälfte und such ab morgen zwei neue.“", antwort: "„Zwei?“ – „Zwei.“ Sie versteht es sofort.", jetzt: { cash: -40_000, grossMargin: 0.012 } },
      { text: "„Alles nehmen.“", antwort: "Das Lager ist voll und die Kasse leerer. Wenn die Nachfrage hält, war es genial.", jetzt: { cash: -80_000, grossMargin: 0.02 } },
      { text: "„Warum macht er zu?“", antwort: "Sie fragt nach. „Rückruf. Das Material ist brüchig.“ Kurze Stille in beiden Leitungen.", ruf: 0, jetzt: { trust: 3, axes: { product: 3 } } },
    ],
  },
];

// Wer in deinen Firmen anruft, hat einen Namen und behält ihn: je Firma und Stelle immer derselbe.
const LEUTE = {
  f: ["Carla Brandt", "Mira Sahin", "Judith Kern", "Leonie Pahl", "Nadja Wirth", "Sophie Lenz", "Aylin Demir", "Ruth Haas"],
  m: ["Jan Petersen", "Emre Aksoy", "Lukas Thoma", "Henrik Voigt", "Paul Schirmer", "Nils Harder", "Samir Haddad", "Georg Winkler"],
};
const STELLEN = new Set(["Finanzleitung", "Vertriebsleitung", "Technikleitung", "Schichtleitung", "Geschäftsführung", "Einkauf"]);
function mitNamen(p: { name: string; rolle: string; figur: Figur }, s?: Startup) {
  if (!s || !STELLEN.has(p.name)) return p;
  let h = 7;
  for (const c of s.id + p.name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const l = p.figur.startsWith("f") ? LEUTE.f : LEUTE.m;
  return { ...p, name: l[h % l.length]!, rolle: `${p.name}, ${p.rolle}` };
}

const geldText = (v: number) => (Math.abs(v) >= 999_500_000 ? eur(v) : (v >= 1e6 ? `${(v / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio. €` : `${(Math.round(v / 1000) * 1000).toLocaleString("de-DE")} €`));

/** Was auf dieser Fahrt passiert, oder nichts. Für einen Auftrag immer dasselbe, bis er erledigt ist. */
export function unterwegsFuer(state: GameState, gig: Gig, r: () => number, weg?: string): (Unterwegs & { kontaktId?: string }) | null {
  if (r() < 0.12) return null;
  const s = deineFirma(state);
  const log = state.faelle?.log ?? [];
  const zuletzt = (id: string) => log.reduce((m, l) => (l.id === id ? Math.max(m, l.month) : m), -99);
  // Persönlich spricht dich nur dein Fahrer an, also nur im Wagen mit ihm.
  const moeglich = VORLAGEN.filter((v) => (v.medium !== "persoenlich" || weg === "fahrer") && v.wann(s, state) && state.month - zuletzt(v.id) >= 8 && (s || !JSON.stringify([v.lage, v.sagt]).includes("{firma}")));
  if (!moeglich.length) return null;
  const v = moeglich[Math.floor(r() * moeglich.length) % moeglich.length]!;
  const freunde = state.contacts.filter((c) => c.met && c.id !== gig.contactId).sort((a, b) => b.warmth - a.warmth || a.id.localeCompare(b.id)).slice(0, 5);
  const c = v.kontakt ? freunde[Math.floor(r() * freunde.length) % Math.max(1, freunde.length)] : undefined;
  if (v.kontakt && !c) return null;
  const p = c && personOf(state, c);
  const monate = s ? runwayMonths(s.metrics) : 0;
  const werte: Record<string, string> = {
    firma: s?.name ?? "deine Firma",
    kasse: s ? geldText(s.metrics.cash) : "",
    monate: Number.isFinite(monate) ? String(Math.max(1, Math.round(monate))) : "viele",
    kunde: s ? `${Math.round(s.metrics.topCustomer * 100)} Prozent` : "",
    team: s ? String(Math.round(s.metrics.team)) : "",
    kontakt: p?.name ?? "",
  };
  const wer = v.person && mitNamen(v.person, s);
  const fall = { id: v.id, medium: v.medium, kind: "unterwegs", person: wer ?? { name: p!.name, rolle: `${p!.role}, ${p!.org}`, figur: figurFuer(p!.name, p!.female) }, titel: wer?.name ?? p!.name, lage: v.lage, vorab: "", start: "anfang", knoten: { anfang: { art: "wahl", sagt: v.sagt, wege: v.wege }, ...v.dann } } satisfies Unterwegs;
  const text = JSON.stringify(fall).replace(/\{(firma|kasse|monate|kunde|team|kontakt)\}/g, (_m, k: string) => werte[k]!.replace(/["\\]/g, ""));
  return { ...(JSON.parse(gendered(text, p?.female ?? false)) as Unterwegs), ...(c ? { kontaktId: c.id } : {}) };
}
