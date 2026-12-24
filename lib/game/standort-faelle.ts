import type { Fall } from "./fall-regeln";
import type { AnlassArt, StandortWeg } from "./standort-regeln";

// Die Fälle an den eigenen Standorten. Platzhalter: {chef} Leitung vor Ort, {firma}, {stadt}, {land},
// {er}, {ihm}, {ihn}, {sein} richten sich nach der Leitung. `guete` hebt oder senkt den Standort (0 bis 100).

export type StandortFall = Omit<Fall, "person" | "kind"> & { anlass: AnlassArt; weg?: StandortWeg };

export const STANDORT_FAELLE: StandortFall[] = [
  // ------------------------------------------------------------------ Eröffnung
  {
    id: "st-erster-kunde",
    anlass: "eroeffnung",
    titel: "Der Kunde, der nicht unterschreibt",
    lage: "Vierzig Leute, Sekt in Plastikbechern, an der Tür klebt noch Folie. {chef} zieht dich zur Seite. Hinten am Fenster steht der Mann, der ein Drittel der Kapazität kaufen könnte. Er schaut zum dritten Mal auf die Uhr.",
    vorab: "In den Unterlagen steht: Sein jetziger Lieferant hat ihn im März zwei Wochen warten lassen. Darüber spricht er nicht gern.",
    start: "tuer",
    knoten: {
      tuer: {
        art: "wahl",
        sagt: "„Er geht gleich. Wenn er ohne Zusage geht, haben wir im ersten Jahr kein Zugpferd. Soll ich ihm den Preis senken?“",
        wege: [
          { text: "„Kein Rabatt. Ich rede mit ihm, du hältst inzwischen die Rede.“", antwort: "{chef} wird blass, geht dann aber nach vorn. Der Mann am Fenster sieht dich kommen und steckt das Handy ein.", dann: "fenster" },
          { text: "„Zehn Prozent, und er unterschreibt heute.“", antwort: "Er unterschreibt. Beim Händeschütteln sagt er: „Dann war der erste Preis also nicht ernst gemeint.“", guete: 4, jetzt: { grossMargin: -0.004 } },
          { text: "„Lass ihn gehen. Wer am ersten Tag drängt, wirkt bedürftig.“", antwort: "Er geht. {chef} sagt nichts, schaut aber sehr lange auf die Tür.", guete: -5, spaeter: { monate: 3, von: "{chef}", betreff: "Er hat doch angerufen", text: "Der Mann vom Fenster hat bestellt, aber nur die kleine Menge. Er sagt, er wollte sehen, ob wir ohne ihn überleben.", firma: { revenuePct: 0.004 } } },
        ],
      },
      fenster: {
        art: "wahl",
        sagt: "„Schöne Feier. Ich habe allerdings schon einen Lieferanten.“",
        wege: [
          { text: "„Einen, der Sie im März zwei Wochen hat warten lassen.“", nur: "vorab", antwort: "Er stellt das Glas ab. „Woher …? Na gut. Was machen Sie anders?“ Zwanzig Minuten später liegt ein Auftrag auf der Fensterbank.", guete: 15, jetzt: { revenuePct: 0.012 }, ruf: 1 },
          { text: "„Was müsste passieren, damit Sie einen zweiten brauchen?“", antwort: "Er überlegt länger, als höflich ist. „Eine Lieferung am Samstag. Das kann hier niemand.“", merkt: "samstag", dann: "samstag" },
          { text: "„Unsere Qualität spricht für sich.“", antwort: "„Das sagen alle.“ Er lächelt, trinkt aus und geht.", guete: -3 },
        ],
      },
      samstag: {
        art: "wahl",
        sagt: "„Also. Können Sie samstags?“",
        wege: [
          { text: "{chef} holen und die Frage weitergeben", antwort: "{chef} rechnet laut. „Alle zwei Wochen, ja.“ Der Mann gibt {ihm} die Hand, nicht dir. Genau so sollte es sein.", guete: 14, jetzt: { revenuePct: 0.008, opex: 1_500 } },
          { text: "„Ja. Jeden Samstag.“", antwort: "Er unterschreibt sofort. {chef} hört es von einem Kellner und muss sich setzen.", guete: 3, jetzt: { revenuePct: 0.014, opex: 6_000, morale: -3 } },
          { text: "„Das muss ich prüfen.“", antwort: "„Dann prüfen Sie.“ Er lässt seine Karte da, mit einem Knick in der Ecke.", guete: 0 },
        ],
      },
    },
  },
  {
    id: "st-rede",
    anlass: "eroeffnung",
    titel: "Die Rede, die niemand abgesprochen hat",
    lage: "Auf dem Programm steht dein Name, und davon wusstest du nichts. Vor der Bühne stehen das neue Team, der Vizebürgermeister und eine Reporterin der Lokalzeitung. In der dritten Reihe hält jemand ein Schild hoch: „Wie lange bleibt ihr?“",
    vorab: "Der Vormieter hat hier vor zwei Jahren über Nacht geschlossen, 130 Leute standen auf der Straße. Sechs von ihnen arbeiten jetzt für euch.",
    start: "umsehen",
    knoten: {
      umsehen: {
        art: "umsehen",
        text: "Du hast vier Minuten, bis das Mikrofon angeht.",
        zeit: 2,
        dann: "buehne",
        blicke: [
          { ort: "Mit der Person mit dem Schild reden", text: "Sie heißt Ana und hat elf Jahre beim Vormieter gearbeitet. „Die haben auch Sekt ausgeschenkt“, sagt sie.", merkt: "ana" },
          { ort: "Die Reporterin begrüßen", text: "Sie fragt nach der Zahl der Arbeitsplätze. Ihre Überschrift steht schon: „Wieder ein Neuer“.", merkt: "presse" },
          { ort: "Den Vizebürgermeister fragen", text: "Er sagt, die Stadt bezahlt Lehrlinge zur Hälfte, wenn jemand sie ausbildet. Bisher will das niemand.", merkt: "lehre" },
          { ort: "In die leere Halle nebenan schauen", text: "An der Wand hängen noch die Schichtpläne vom Vormieter. Der letzte Tag ist mit Kugelschreiber eingekreist." },
        ],
      },
      buehne: {
        art: "wahl",
        sagt: "Das Mikrofon pfeift kurz. Dann ist es sehr still.",
        wege: [
          { text: "Ana auf die Bühne bitten und ihre Frage selbst beantworten", nur: "ana", antwort: "„Fünf Jahre Miete sind bezahlt. Wenn wir gehen, erfahren Sie es ein Jahr vorher, von mir.“ Jemand klatscht, dann alle. Du hast gerade etwas versprochen.", guete: 16, ruf: 1, spaeter: { monate: 6, von: "Ana Duarte", betreff: "Ich habe das Schild noch", text: "Es hängt jetzt im Pausenraum, mit Ihrer Antwort darunter. Letzte Woche haben sich vier alte Kollegen beworben. Alle vier haben zugesagt.", firma: { morale: 2, axes: { management: 1 } } } },
          { text: "„Wir bilden hier aus. Acht Lehrstellen, ab Herbst.“", nur: "lehre", antwort: "Der Vizebürgermeister verschluckt sich fast. Die Reporterin streicht ihre Überschrift durch.", guete: 12, ruf: 1, jetzt: { opex: 2_500, axes: { market: 1 } } },
          { text: "Die Wachstumszahlen von {firma} vorstellen", antwort: "Gute Zahlen. In der dritten Reihe wird das Schild wieder hochgehalten, diesmal höher.", guete: -4 },
          { text: "Das Mikrofon an {chef} geben", antwort: "{chef} spricht drei Sätze in der Landessprache. Du verstehst nur deinen Namen, aber die Leute lachen freundlich.", guete: 8 },
        ],
      },
    },
  },
  {
    id: "st-rundgang",
    anlass: "eroeffnung",
    titel: "Alles neu, alles schön",
    lage: "{chef} führt dich durch die Räume und lässt eine Tür aus. Beim zweiten Mal, als ihr daran vorbeikommt, spricht {er} schneller.",
    vorab: "Im letzten Bericht waren zwölf Leute eingeplant. Auf der Gehaltsliste stehen neun.",
    start: "umsehen",
    knoten: {
      umsehen: {
        art: "umsehen",
        text: "{chef} wird kurz ans Telefon geholt. Du bist allein im Flur.",
        zeit: 2,
        dann: "gespraech",
        blicke: [
          { ort: "Die Tür öffnen", text: "Dahinter stehen die Computer für das ganze Team, noch in Kartons. Der Lieferschein ist sieben Wochen alt, darauf klebt ein Zettel: „Zoll. Wer unterschreibt?“", merkt: "kartons" },
          { ort: "Eine Mitarbeiterin am Drucker fragen", text: "„Wir arbeiten auf den eigenen Laptops. Aber sagen Sie es bitte nicht {chef}, {er} schläft sowieso kaum noch.“", merkt: "laptops" },
          { ort: "Den Kalender an der Wand lesen", text: "Drei Vorstellungsgespräche, alle durchgestrichen. Daneben steht jedes Mal: „Zentrale fragen“.", merkt: "freigabe" },
          { ort: "Aus dem Fenster schauen", text: "Gute Lage. Direkt gegenüber sitzt der größte Wettbewerber und hat die Flagge draußen." },
        ],
      },
      gespraech: {
        art: "wahl",
        sagt: "„Entschuldige, das war die Zentrale. Wo waren wir? Es läuft alles nach Plan.“",
        wege: [
          { text: "„Ab heute unterschreibst du selbst, bis 25.000 Euro, ohne zu fragen.“", nur: "freigabe", antwort: "{chef} schaut dich an, als hättest du ein Fenster geöffnet. Noch am Abend gehen drei Zusagen an Bewerber raus.", guete: 17, jetzt: { axes: { management: 2 } } },
          { text: "„Hinter der Tür stehen eure Computer. Wer muss unterschreiben?“", nur: "kartons", antwort: "„Die Zentrale. Seit sieben Wochen.“ Du rufst dort an, während {er} danebensteht. Es dauert vier Minuten.", guete: 11 },
          { text: "„Was brauchst du, das du dich nicht zu sagen traust?“", antwort: "Lange Pause. „Jemanden, der abnimmt, wenn ich anrufe.“", guete: 7, dann: "nummer" },
          { text: "„Sehr gut. Weiter so.“", antwort: "{chef} lächelt erleichtert. Zu erleichtert.", guete: -6 },
        ],
      },
      nummer: {
        art: "wahl",
        sagt: "„Es sind keine großen Dinge. Es sind viele kleine, und jedes dauert eine Woche.“",
        wege: [
          { text: "Einen festen Paten in der Zentrale bestimmen, der jeden Tag um neun anruft", antwort: "Es klingt banal. Drei Monate später nennt {chef} es das Beste, was dem Standort passiert ist.", guete: 9, jetzt: { opex: 1_200 } },
          { text: "{ihm} deine private Nummer geben", antwort: "{chef} speichert sie sofort. In den nächsten Wochen klingelt es oft, meistens zu Recht.", guete: 6, jetzt: { trust: 2 } },
          { text: "„Schreib es auf, wir besprechen es im Quartal.“", antwort: "{chef} nickt und schreibt nichts auf.", guete: -4 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Krise
  {
    id: "st-genehmigung",
    anlass: "krise",
    titel: "Das Formular 14b",
    lage: "Im Büro steht alles bereit, nur arbeiten darf niemand. Auf dem Tisch liegt ein Schreiben der Behörde, dreimal gestempelt. {chef} hat Augenringe und eine Theorie: Jemand will Geld.",
    vorab: "Der Wettbewerber am Ort hat dieselbe Genehmigung in neun Tagen bekommen. Sein Antrag ist öffentlich einsehbar.",
    start: "umsehen",
    knoten: {
      umsehen: {
        art: "umsehen",
        text: "Der Termin beim Amt ist in einer Stunde.",
        zeit: 2,
        dann: "amt",
        blicke: [
          { ort: "Das Schreiben selbst lesen, Wort für Wort", text: "Nicht abgelehnt, sondern „unvollständig“. Es fehlt eine Anlage. Welche, steht auf der Rückseite.", merkt: "anlage" },
          { ort: "Den Hausmeister fragen", text: "„Frau Beamtin mag keine Anwälte. Der Letzte hat ihr gedroht, der wartet seit zwei Jahren.“", merkt: "anwalt" },
          { ort: "Den Antrag des Wettbewerbers ansehen", text: "Dort ist ein Lärmgutachten dabei. Bei euch nicht. Kosten: etwa 4.000 Euro.", merkt: "gutachten" },
          { ort: "Die Rechnungen der letzten Wochen prüfen", text: "7.500 Euro an einen „Berater für Behördenfragen“. Ohne Vertrag, bar bezahlt.", merkt: "berater" },
        ],
      },
      amt: {
        art: "wahl",
        sagt: "Die Beamtin legt beide Hände auf die Akte. „Sie sind also der Eigentümer. Ich höre.“",
        wege: [
          { text: "„Ihnen fehlt das Lärmgutachten. Es ist beauftragt und liegt Freitag hier.“", nur: "gutachten", antwort: "Zum ersten Mal lächelt sie. „Endlich liest jemand.“ Der Stempel kommt am Montag.", guete: 17, jetzt: { cash: -4_000 } },
          { text: "„Zeigen Sie mir bitte, welche Anlage fehlt. Dann stehle ich Ihnen keine Zeit mehr.“", nur: "anlage", antwort: "Sie dreht das Blatt um und tippt auf Zeile vier. Es dauert noch drei Wochen, aber es geht weiter.", guete: 11 },
          { text: "„Unsere Anwälte prüfen eine Klage.“", antwort: "Sie schließt die Akte. „Dann schreiben Sie mir bitte nur noch über Ihre Anwälte.“", guete: -13, jetzt: { cash: -35_000 } },
          { text: "Einen Umschlag auf den Tisch legen", antwort: "Sie sieht den Umschlag an, dann dich, dann das Telefon. Ihr steht nebeneinander auf der Straße, bevor du deinen Mantel anhast.", guete: -18, ruf: -3 },
        ],
      },
    },
  },
  {
    id: "st-alle-gehen",
    anlass: "krise",
    titel: "Fünf Kündigungen in einer Woche",
    lage: "An fünf Schreibtischen fehlt der Bildschirm. {chef} sagt, der Wettbewerber zahle mehr. Im Aufzug hat dich eine Kollegin angesehen, als wollte sie etwas sagen, und dann doch aufs Handy geschaut.",
    vorab: "Die Gehälter liegen vier Prozent unter dem Markt. Niemand kündigt wegen vier Prozent, schon gar nicht fünf auf einmal.",
    start: "umsehen",
    knoten: {
      umsehen: {
        art: "umsehen",
        text: "Du hast den Nachmittag. Wen willst du hören?",
        zeit: 2,
        dann: "chef",
        blicke: [
          { ort: "Mit der Kollegin aus dem Aufzug Kaffee trinken", text: "„Jeden Freitag um fünf ruft die Zentrale an, und jeden Montag ist alles anders. Wir haben dreimal dasselbe gebaut.“", merkt: "freitag" },
          { ort: "Eine der fünf anrufen", text: "„Beim neuen Laden verdiene ich genauso viel. Aber dort hat mein Chef mich nach meiner Meinung gefragt.“", merkt: "meinung" },
          { ort: "Die Überstunden ansehen", text: "Im Schnitt elf in der Woche, bezahlt wurde keine. Das ist hier verboten.", merkt: "stunden" },
          { ort: "Am leeren Platz in die Schublade schauen", text: "Ein Abschiedsbrief ans Team, nie abgeschickt. Zwei Seiten, sehr freundlich, sehr müde." },
        ],
      },
      chef: {
        art: "wahl",
        sagt: "„Gib mir zehn Prozent mehr Budget für Gehälter, dann halte ich den Rest.“",
        wege: [
          { text: "„Kein Geld. Ab Montag plant ihr hier selbst, die Zentrale ruft freitags nicht mehr an.“", nur: "freitag", antwort: "{chef} lässt sich in den Stuhl fallen. „Darauf warte ich seit März.“ Am Montag kommt einer der fünf zurück.", guete: 18, jetzt: { morale: 3, axes: { management: 2 } } },
          { text: "„Zuerst werden die Überstunden nachgezahlt. Alle, diese Woche.“", nur: "stunden", antwort: "Es kostet, und es ist richtig. Im Flur wird es lauter, auf die gute Art.", guete: 13, jetzt: { cash: -48_000, morale: 3 } },
          { text: "„Zehn Prozent, und du unterschreibst mir, dass niemand mehr geht.“", antwort: "{chef} unterschreibt. Zwei Wochen später gehen noch zwei, mit höherem letzten Gehalt.", guete: -4, jetzt: { opex: 9_000 } },
          { text: "„Fünf gehen, fünf kommen. Schreib die Stellen aus.“", antwort: "Hinter der Glaswand hat jemand mitgehört. Am Abend sind drei Lebensläufe unterwegs, nicht zu euch.", guete: -11, jetzt: { morale: -4 } },
        ],
      },
    },
  },
  {
    id: "st-schoene-zahlen",
    anlass: "krise",
    titel: "Der Bericht ist zu schön",
    lage: "Seit drei Monaten liegt der Standort genau im Plan, auf den Euro. {chef} hat Kuchen besorgt und den Bericht schon ausgedruckt. Auf dem Bankkonto ist davon nichts zu sehen.",
    vorab: "Die Zentrale hat {ihm} geschrieben, dass bei unter 90 Prozent geschlossen wird. Von dir kam das nicht.",
    start: "papier",
    knoten: {
      papier: {
        art: "pruefen",
        text: "Vier Zeilen aus dem Bericht. Eine passt nicht zu den anderen.",
        zeilen: ["Neue Kunden im Quartal: 14", "Rechnungen gestellt: 412.000 Euro, davon bezahlt: 96.000 Euro", "Mitarbeitende: 9, geplant: 10", "Miete und Nebenkosten: 11.400 Euro im Monat"],
        falsch: 1,
        richtig: { antwort: "{chef} legt die Kuchengabel hin. „Die meisten haben noch nicht bestellt. Ich dachte, bis du kommst, haben sie es.“", guete: 4, merkt: "wahr", dann: "wahrheit" },
        daneben: { antwort: "{chef} erklärt dir die Zeile ausführlich und schenkt Kaffee nach. Du merkst, dass du an der falschen Stelle gebohrt hast.", dann: "wahrheit" },
      },
      wahrheit: {
        art: "wahl",
        sagt: "„Wir brauchen nur noch ein Quartal. Wirklich.“",
        wege: [
          { text: "„Wer hat dir gesagt, dass wir bei 90 Prozent schließen?“", nur: "vorab", antwort: "{chef} zeigt dir die Mail. Du löschst den Satz in {sein}er Gegenwart. Danach bekommst du die echten Zahlen, und sie sind schlecht, aber brauchbar.", guete: 18, jetzt: { trust: 2, axes: { finance: 2 } } },
          { text: "„Ein neuer Plan mit echten Zahlen, bis Freitag, und du behältst die Leitung.“", nur: "wahr", antwort: "„Auch wenn er schlecht ist?“ – „Gerade dann.“ Der neue Plan ist ein Drittel kleiner und hält.", guete: 13, jetzt: { axes: { finance: 1 } } },
          { text: "„Du bist raus. Heute.“", antwort: "{chef} packt schweigend. Das Team erfährt es aus dem leeren Büro. Zwei Kunden kannten nur {ihn}.", guete: -8, jetzt: { morale: -3, revenuePct: -0.006 } },
          { text: "„Gut. Ein Quartal.“", antwort: "{chef} umarmt dich fast. Der nächste Bericht wird noch schöner.", guete: -10, spaeter: { monate: 3, von: "Wirtschaftsprüfung", betreff: "Rechnungen ohne Kunden in {stadt}", text: "Wir mussten einen Teil des Umsatzes streichen. Das hätte früher auffallen können.", firma: { revenuePct: -0.012, trust: -4 }, ruf: -1 } },
        ],
      },
    },
  },
  {
    id: "st-partner-doppelt",
    anlass: "krise",
    weg: "partner",
    titel: "Der Partner hat noch einen Partner",
    lage: "Im Ausstellungsraum stehen eure Produkte hinten links, neben dem Notausgang. Vorne, unter dem guten Licht, steht der Wettbewerber. {chef} hat es dir am Telefon schonender beigebracht.",
    vorab: "Im Vertrag mit dem Partner steht ein Mindestabsatz. Er liegt seit vier Monaten darunter und hat es nie erwähnt.",
    start: "partner",
    knoten: {
      partner: {
        art: "wahl",
        sagt: "Der Händler breitet die Arme aus. „Mein Freund! Was soll ich machen, die anderen zahlen mir 40 Prozent. Bei dir sind es 30.“",
        wege: [
          { text: "„Im Vertrag steht ein Mindestabsatz. Du bist seit vier Monaten darunter.“", nur: "vorab", antwort: "Die Arme sinken. Er bittet seine Assistentin, die Tür zu schließen. Jetzt verhandelt ihr.", guete: 6, dann: "tisch" },
          { text: "„Zeig mir, womit deine Kunden sonst noch Ärger haben.“", antwort: "Er zögert, dann holt er einen Ordner: lauter Reparaturen am Produkt des anderen. „Die 40 Prozent kosten mich Nerven.“", guete: 5, merkt: "aerger", dann: "tisch" },
          { text: "„40 Prozent. Und wir stehen vorne.“", antwort: "Er lässt sofort umräumen. {chef} rechnet im Kopf und hört bei der Hälfte auf.", guete: 6, jetzt: { grossMargin: -0.006 } },
        ],
      },
      tisch: {
        art: "zahl",
        sagt: "„Gut. Sag mir eine Zahl, mit der ich dich nach vorn stelle.“",
        von: 28,
        bis: 45,
        schritt: 1,
        start: 34,
        einheit: "Prozent",
        stufen: [
          { bis: 30, antwort: "Er lacht laut und steht auf. „Dann bleibst du beim Notausgang.“", guete: -6 },
          { bis: 36, antwort: "Er kratzt sich am Kinn. „Und du reparierst schneller als die anderen.“ Handschlag. Eure Kisten wandern nach vorn.", guete: 13 },
          { bis: 45, antwort: "Er unterschreibt, bevor du den Satz beendet hast. Auf dem Rückweg sagt {chef}: „Bei 35 hätte er auch ja gesagt.“", guete: 7, jetzt: { grossMargin: -0.005 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Führungswechsel
  {
    id: "st-angebot",
    anlass: "wechsel",
    titel: "{chef} hat ein anderes Angebot",
    lage: "{chef} wollte es dir persönlich sagen. Der Wettbewerber bietet 40 Prozent mehr und einen Dienstwagen. Der Brief liegt auf dem Tisch, noch nicht unterschrieben.",
    vorab: "{Sein} Stellvertreter, Tomás, macht seit einem halben Jahr die Hälfte der Arbeit. Das steht in keinem Bericht, aber in jeder Kundenmail.",
    start: "brief",
    knoten: {
      brief: {
        art: "wahl",
        sagt: "„Ich habe noch nicht zugesagt. Ich wollte erst hören, was du sagst.“",
        wege: [
          { text: "„Was fehlt dir hier, außer dem Geld?“", antwort: "„Ein Stück davon. Ich baue das auf, und am Ende gehört es allen außer mir.“", merkt: "anteil", dann: "stueck" },
          { text: "„Ich zahle dasselbe.“", antwort: "{chef} bleibt und bedankt sich. Ein halbes Jahr später liegt wieder ein Brief auf dem Tisch.", guete: 3, jetzt: { opex: 4_500 } },
          { text: "„Dann nimm es an. Und hilf mir, Tomás gut zu starten.“", nur: "vorab", antwort: "{chef} ist überrascht, dann ehrlich erleichtert. Die Übergabe dauert drei Wochen und ist die sauberste, die du je gesehen hast.", guete: 12, jetzt: { axes: { management: 1 } } },
          { text: "„Wer mit Angeboten winkt, kann gleich gehen.“", antwort: "{chef} unterschreibt mit deinem Kugelschreiber. Vier Kunden wechseln mit.", guete: -14, jetzt: { revenuePct: -0.01 } },
        ],
      },
      stueck: {
        art: "zahl",
        sagt: "„Wie viel vom Gewinn hier wäre meins?“",
        von: 0,
        bis: 20,
        schritt: 1,
        start: 5,
        einheit: "Prozent vom Gewinn des Standorts",
        stufen: [
          { bis: 3, antwort: "„Verstehe.“ {chef} nimmt den Brief wieder an sich.", guete: -7 },
          { bis: 10, antwort: "{chef} zerreißt den Brief, langsam, einmal längs, einmal quer. „Dann fangen wir jetzt richtig an.“", guete: 18, jetzt: { opex: 2_000, morale: 1 } },
          { bis: 20, antwort: "{chef} sagt sofort ja. In der Zentrale fragen am nächsten Tag drei andere Leitungen, was sie bekommen.", guete: 10, jetzt: { opex: 6_000, morale: -2 } },
        ],
      },
    },
  },
  {
    id: "st-zwei-kandidaten",
    anlass: "wechsel",
    titel: "Einer von beiden",
    lage: "{chef} geht zurück in die Zentrale, freiwillig und in Frieden. Zwei Leute wollen die Stelle. Beide sitzen im Nebenraum, auf Stühlen, die zu weit auseinanderstehen.",
    vorab: "Die Verkaufsleiterin hat das beste Jahr hinter sich. In den Austrittsgesprächen der letzten zwölf Monate fällt ihr Name dreimal.",
    start: "umsehen",
    knoten: {
      umsehen: {
        art: "umsehen",
        text: "Bevor du dich entscheidest, kannst du noch mit Leuten sprechen.",
        zeit: 2,
        dann: "wahl",
        blicke: [
          { ort: "Mit der Verkaufsleiterin", text: "Irena spricht schnell und hat zu allem eine Zahl. Auf die Frage nach ihrem größten Fehler sagt sie: „Ich vertraue zu leicht.“", merkt: "irena" },
          { ort: "Mit dem Werkstattleiter", text: "Paolo braucht für jede Antwort zehn Sekunden. Dann sagt er: „Verkaufen kann ich nicht. Dafür bräuchte ich Irena.“", merkt: "paolo" },
          { ort: "Mit der Person am Empfang", text: "„Wenn Irena kommt, werden alle leise. Wenn Paolo kommt, kommen alle mit ihren Problemen.“", merkt: "empfang" },
          { ort: "Mit {chef} unter vier Augen", text: "„Mit ihr verdienst du schneller. Mit ihm länger.“", merkt: "rat" },
        ],
      },
      wahl: {
        art: "wahl",
        sagt: "{chef} schaut auf die Uhr. „Sie wissen, dass du heute entscheidest.“",
        wege: [
          { text: "Paolo leitet, Irena bekommt den Vertrieb mit eigener Prämie", nur: "paolo", antwort: "Irena rechnet kurz und gibt Paolo die Hand. Es ist keine Freundschaft, aber ein Geschäft, das beide wollen.", guete: 17, jetzt: { opex: 2_500, axes: { management: 2 } } },
          { text: "Paolo", antwort: "Er wird rot. Irena gratuliert, etwas zu laut, und kündigt im Herbst.", guete: 5, spaeter: { monate: 4, von: "Paolo Conti", betreff: "Irena ist gegangen", text: "Sie hat zwei Kunden mitgenommen. Das Team ist ruhiger geworden, und niemand sonst will weg.", firma: { revenuePct: -0.006, morale: 2 } } },
          { text: "Irena", antwort: "Sie hat noch am selben Abend einen Plan für 90 Tage. Er ist gut. Im Flur ist es sehr still.", guete: 2, jetzt: { revenuePct: 0.008, morale: -3 } },
          { text: "Beide zusammen", antwort: "Beide nicken. Keiner von beiden meint es. Nach vier Wochen gibt es zwei Teams und zwei Kaffeemaschinen.", guete: -8 },
        ],
      },
    },
  },
  {
    id: "st-heimweh",
    anlass: "wechsel",
    titel: "{chef} kommt freitags nicht mehr",
    lage: "Seit acht Wochen ist {chef} von Freitag bis Montag verschwunden. Die Zahlen sind ordentlich, das Team deckt {ihn}, und niemand will der Erste sein, der es dir sagt.",
    vorab: "In der Personalakte steht ein Umzug, der nie abgerechnet wurde. Die Familie wohnt noch 700 Kilometer entfernt.",
    start: "gespraech",
    knoten: {
      gespraech: {
        art: "wahl",
        sagt: "„Falls es um die Freitage geht: Die Arbeit ist erledigt. Immer.“",
        wege: [
          { text: "„Deine Familie ist nie umgezogen, oder?“", nur: "vorab", antwort: "{chef} schaut aus dem Fenster. „Die Kleine kennt mich vom Telefon.“ Danach redet ihr zwei Stunden lang ehrlich.", guete: 8, merkt: "familie", dann: "loesung" },
          { text: "„Wie sieht deine Woche wirklich aus?“", antwort: "Vier Tage, je vierzehn Stunden, ein Bett im Nebenraum. „Ich dachte, wenn es jemand merkt, verliere ich beides.“", guete: 6, merkt: "familie", dann: "loesung" },
          { text: "„Ab sofort fünf Tage, wie alle anderen.“", antwort: "{chef} nickt. Am Monatsende liegt die Kündigung auf dem Tisch, sehr höflich formuliert.", guete: -12 },
        ],
      },
      loesung: {
        art: "wahl",
        sagt: "„Ich will hier nicht weg. Aber so geht es auch nicht weiter.“",
        wege: [
          { text: "Vier Tage offiziell machen, freitags übernimmt die Stellvertretung", nur: "familie", antwort: "Am Montag weiß es das ganze Team, und es ist, als hätte jemand gelüftet. Die Stellvertretung wächst an der Aufgabe.", guete: 13, jetzt: { morale: 2, opex: 1_800 } },
          { text: "Den Umzug der Familie bezahlen, mit Schule und Wohnung", antwort: "Es dauert vier Monate und kostet mehr als gedacht. Dann steht ein Kinderfahrrad im Eingang.", guete: 12, jetzt: { cash: -38_000 }, spaeter: { monate: 5, von: "{chef}", betreff: "Wir sind angekommen", text: "Meine Tochter übersetzt mir inzwischen die Speisekarte. Der Standort bekommt jetzt meinen ganzen Kopf.", firma: { axes: { management: 1 }, morale: 1 } } },
          { text: "Eine Nachfolge suchen, in Ruhe und gemeinsam", antwort: "{chef} sucht selbst mit und findet jemanden, der besser passt als {er}. Ihr trennt euch als Freunde.", guete: 8 },
        ],
      },
    },
  },
];
