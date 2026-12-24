import type { Fall } from "./fall-regeln";

// Die Fälle vor Ort. Regeln beim Schreiben: Jede Wahl antwortet auf den Satz davor. Was du
// herausfindest, öffnet neue Wege. Gute Wege sind nicht die freundlichsten, sondern die richtigen.

export const FAELLE: Fall[] = [
  // ------------------------------------------------------------------ Workshop
  {
    id: "workshop-zwei-chefs",
    kind: "workshop",
    person: { name: "Henrike Kröger", rolle: "Geschäftsführerin", figur: "f3" },
    titel: "Zwei Chefs, zwei Richtungen",
    lage: "Henrike Kröger will nach Österreich, ihr Bruder Jens will die Halle automatisieren. Für beides reicht das Geld nicht. Am Whiteboard stehen zwei Listen, dazwischen ein dicker Strich.",
    vorab: "In den Unterlagen steht es klein: 41 Prozent des Gewinns kommen aus dem Servicegeschäft. Auf keiner der beiden Listen taucht es auf.",
    start: "anfang",
    knoten: {
      anfang: {
        art: "wahl",
        sagt: "„Sagen Sie uns einfach, wer von uns beiden recht hat. Dafür haben wir Sie geholt.“",
        wege: [
          { text: "„Keiner. Ihr Geld verdienen Sie mit Service, und der steht auf keiner Liste.“", nur: "vorab", antwort: "Jens legt den Stift hin. „Moment. Wie viel Prozent?“ Zum ersten Mal schauen beide auf dieselbe Zahl.", ruf: 1, dann: "service" },
          { text: "„Was passiert, wenn Sie beides zwei Jahre lang nicht tun?“", antwort: "Stille. Dann sagt Henrike: „Bei Österreich nichts. Bei der Halle verlieren wir den größten Kunden.“", merkt: "kunde", dann: "folge" },
          { text: "„Österreich. Der Markt wächst dort schneller.“", antwort: "Henrike strahlt. Jens klappt den Laptop zu und sagt an diesem Tag nichts mehr.", waerme: 4, dann: "bruder" },
          { text: "„Die Halle. Ohne Marge brauchen Sie keinen neuen Markt.“", antwort: "Jens nickt heftig. Henrike schreibt sich etwas auf und unterstreicht es zweimal.", dann: "bruder" },
        ],
      },
      service: {
        art: "zahl",
        sagt: "„Gut, also Service. Wie viel von unserem Budget soll da hinein? Wir haben 600.000 Euro.“",
        von: 0,
        bis: 600,
        schritt: 50,
        start: 200,
        einheit: "Tausend Euro",
        stufen: [
          { bis: 100, antwort: "„Das ist ein Prospekt und ein Praktikant.“ Jens hat recht, und alle wissen es.", honorar: -0.05 },
          { bis: 350, antwort: "„Das können wir stemmen, und die Halle bekommt den Rest.“ Die Geschwister geben sich die Hand, etwas unbeholfen.", honorar: 0.2, spaeter: { monate: 4, von: "Henrike Kröger", betreff: "Der Service trägt uns", text: "Zwei Techniker eingestellt, elf neue Wartungsverträge. Jens und ich reden wieder miteinander. Kommen Sie für das nächste Jahr noch einmal?", auftrag: { titel: "Zweiter Strategie-Workshop", faktor: 1.4 } } },
          { bis: 600, antwort: "„Und wovon bezahlen wir die Maschine, die im März auseinanderfällt?“ Du hast das Richtige gesagt und zu viel davon.", ruf: -1 },
        ],
      },
      folge: {
        art: "wahl",
        sagt: "„Dann ist die Halle also Pflicht. Und Österreich beerdigen wir?“",
        wege: [
          { text: "„Verschieben, mit Datum. Sonst reden Sie nächstes Jahr wieder darüber.“", antwort: "Henrike schreibt „1. Oktober“ ans Whiteboard. Sie wirkt fast erleichtert.", honorar: 0.15, ruf: 1 },
          { text: "„Fragen Sie den Kunden, ob er die Automatisierung mitbezahlt.“", nur: "kunde", antwort: "Jens lacht. Dann hört er auf zu lachen und greift zum Telefon.", honorar: 0.1, spaeter: { monate: 3, von: "Jens Kröger", betreff: "Er zahlt mit", text: "Der Kunde übernimmt ein Drittel der Anlage, gegen fünf Jahre feste Preise. Darauf wäre hier niemand gekommen. Ihr Bonus ist unterwegs.", geld: 0.35, ruf: 1 } },
          { text: "„Ja. Beerdigen.“", antwort: "Ein klares Wort. Henrike bedankt sich sehr höflich.", waerme: -4 },
        ],
      },
      bruder: {
        art: "wahl",
        sagt: "Die eine Hälfte des Tisches ist zufrieden, die andere sitzt mit verschränkten Armen da.",
        wege: [
          { text: "Die Verlierer-Seite bitten, die stärksten Einwände aufzuschreiben", antwort: "Es werden sieben. Zwei davon ändern den Plan, und der Streit hat eine Form.", honorar: 0.1, tage: 1, ruf: 1 },
          { text: "Den Plan durchziehen, die Zeit ist knapp", antwort: "Um 16 Uhr steht der Plan. Um 16:05 Uhr telefoniert jemand mit dem Anwalt der Familie.", ruf: -1, spaeter: { monate: 3, von: "Henrike Kröger", betreff: "Der Plan ist vom Tisch", text: "Mein Bruder hat den Plan im Gesellschafterkreis gestoppt. Wir fangen von vorn an, diesmal mit jemand anderem.", ruf: -1 } },
        ],
      },
    },
  },
  {
    id: "workshop-roter-stift",
    kind: "workshop",
    person: { name: "Cem Arslan", rolle: "Leiter Entwicklung", figur: "m6" },
    titel: "Elf Prioritäten",
    lage: "Die Geschäftsführung hat elf Projekte mit „Priorität A“ markiert. Cem Arslan soll sie alle umsetzen, mit vier Leuten. Er hat seit März keinen freien Tag eingetragen.",
    vorab: "Im Projektplan fällt dir auf: Sieben der elf Projekte hängen an derselben Person. An Cem Arslan.",
    start: "liste",
    knoten: {
      liste: {
        art: "umsehen",
        text: "Vor dem Workshop ist noch Zeit für kurze Gespräche. Mit wem sprichst du?",
        zeit: 2,
        blicke: [
          { ort: "Cem Arslan in der Kaffeeküche", text: "„Ich habe ein Angebot aus Stuttgart. Sagen Sie das bitte niemandem.“", merkt: "geht" },
          { ort: "Der Vertriebschef", text: "„Projekt 4 habe ich dem Kunden schon versprochen. Mit Datum.“", merkt: "versprochen" },
          { ort: "Die Buchhaltung", text: "„Projekt 9 läuft seit drei Jahren. 210.000 Euro bisher. Benutzt hat es noch keiner.“", merkt: "leiche" },
          { ort: "Der Senior im Flur", text: "„Früher haben wir eins nach dem anderen gemacht.“ Er geht weiter." },
        ],
        dann: "runde",
      },
      runde: {
        art: "wahl",
        sagt: "„Elf Punkte, zwei Tage“, sagt die Geschäftsführung. „Womit fangen wir an?“",
        wege: [
          { text: "„Mit dem roten Stift. Projekt 9 hat 210.000 Euro gekostet und keinen Nutzer.“", nur: "leiche", antwort: "Ein kurzer Schreck, dann lacht jemand. Der erste Strich ist der schwerste, danach fallen vier weitere.", honorar: 0.2, ruf: 1, dann: "rest" },
          { text: "„Mit einer Frage: Was davon ist einem Kunden schon versprochen?“", nur: "versprochen", antwort: "Der Vertriebschef wird rot. Projekt 4 rückt nach oben, zwei andere verschwinden still.", honorar: 0.1, dann: "rest" },
          { text: "„Jeder verteilt drei Punkte. Was leer ausgeht, fliegt.“", antwort: "Am Ende haben alle elf Projekte mindestens einen Punkt. Du hättest es wissen können.", honorar: -0.05, dann: "rest" },
          { text: "„Mit Punkt eins. Wir gehen alle durch.“", antwort: "Am Abend seid ihr bei Punkt sechs. Alle nicken, keiner weiß, was gilt.", ruf: -1, tage: 1, dann: "rest" },
        ],
      },
      rest: {
        art: "wahl",
        sagt: "In der Pause steht Cem neben dir. „Und wer macht das jetzt alles?“",
        wege: [
          { text: "Die Geschäftsführung unter vier Augen warnen: ohne Entlastung verlieren Sie ihn", nur: "geht", antwort: "Du nennst keinen Namen und kein Angebot. Man versteht dich trotzdem.", spaeter: { monate: 3, von: "Cem Arslan", betreff: "Ich bin geblieben", text: "Ich habe zwei Leute bekommen und Urlaub genommen. Ich weiß, dass das von Ihnen kam. Meine Schwester sucht übrigens gerade einen Partner für ihre Kunden, und {firma} passt genau.", firma: { revenuePct: 0.05, topCustomer: -0.03 }, ruf: 1 } },
          { text: "„Vorab gesehen: Sieben Projekte hängen an Ihnen. Das ist der eigentliche Engpass.“", nur: "vorab", antwort: "„Endlich sagt das mal einer.“ Er holt die anderen zurück in den Raum, und ihr verteilt neu.", honorar: 0.1, ruf: 1 },
          { text: "„Das klären Sie am besten intern.“", antwort: "Er nickt, als hätte er nichts anderes erwartet.", spaeter: { monate: 2, von: "Entwicklung", betreff: "Kündigung Arslan", text: "Cem Arslan ist weg, und mit ihm der Plan aus dem Workshop. Die Geschäftsführung fragt sich, wofür sie das Honorar bezahlt hat.", ruf: -1 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Pitch-Jury
  {
    id: "pitch-geklaute-folie",
    kind: "pitch",
    person: { name: "Lina Berg", rolle: "Gründerin von Wattwerk", figur: "f4" },
    titel: "Die Folie kommt dir bekannt vor",
    lage: "Lina Berg pitcht als Siebte und reißt den Saal mit. Bei der Marktfolie stutzt du: Diese Grafik hast du vor zwei Stunden schon einmal gesehen, beim dritten Team.",
    vorab: "Du hast alle zehn Unterlagen gelesen. Das dritte Team hat seine Grafik im April hochgeladen. Wattwerk im Januar.",
    start: "frage",
    knoten: {
      frage: {
        art: "wahl",
        sagt: "„Haben Sie Fragen?“, sagt Lina und schaut genau dich an.",
        wege: [
          { text: "„Von wem ist die Grafik auf Folie sechs?“", antwort: "„Von mir. Gezeichnet im Januar, nachts.“ Sie zuckt nicht. In Reihe vier steht jemand vom dritten Team auf und geht.", merkt: "echt", dann: "jury" },
          { text: "„Wer zahlt Ihnen heute schon Geld, und wie viel?“", antwort: "„Drei Stadtwerke. Zusammen 4.200 Euro im Monat.“ Kleine Zahl, aber eine echte.", merkt: "zahlt", dann: "jury" },
          { text: "Nichts sagen und das der Jury überlassen", antwort: "Die nächste Frage geht um die Farbe des Logos.", dann: "jury" },
        ],
      },
      jury: {
        art: "wahl",
        sagt: "Im Hinterzimmer sagt die Vorsitzende: „Bei Wattwerk und Team drei stimmt etwas nicht. Raus mit beiden?“",
        wege: [
          { text: "„Nein. Wattwerk hat die Grafik im Januar hochgeladen, die anderen im April.“", nur: "vorab", antwort: "Ihr prüft den Zeitstempel. Team drei ist raus, Wattwerk gewinnt mit einer Stimme Vorsprung.", ruf: 2, spaeter: { monate: 5, von: "Lina Berg", betreff: "Ohne Sie wäre ich nach Hause gefahren", text: "Wir haben unsere Runde geschlossen, und ich habe zuerst an Sie gedacht. {firma} bekommt von uns die ersten drei Stadtwerke als Kunden.", firma: { revenuePct: 0.06, topCustomer: -0.03 } } },
          { text: "„Fragen wir beide Teams einzeln. Zehn Minuten.“", antwort: "Nach vier Minuten gibt das dritte Team es zu. Der Abend verschiebt sich, aber er bleibt sauber.", ruf: 1, honorar: 0.1 },
          { text: "„Wattwerk hat zahlende Kunden. Das zählt mehr als eine Folie.“", nur: "zahlt", antwort: "Die Jury folgt dir. Der Verdacht bleibt trotzdem im Raum stehen.", waerme: 4 },
          { text: "„Beide raus, sicher ist sicher.“", antwort: "Lina packt schweigend ein. Am nächsten Tag steht im Netz, wer die Grafik wirklich gezeichnet hat.", ruf: -2 },
        ],
      },
    },
  },
  {
    id: "pitch-das-schlechte-team",
    kind: "pitch",
    person: { name: "Jonas Wirtz", rolle: "Gründer, Team neun", figur: "m4" },
    titel: "Der schlechteste Pitch des Tages",
    lage: "Jonas Wirtz verhaspelt sich, die Demo stürzt ab, nach drei Minuten schwitzt er durchs Hemd. Die Jury schaut schon in die Mittagskarte. Auf seinem Prototyp klebt ein Inventaraufkleber der Uniklinik.",
    vorab: "Im Anhang, den sonst niemand geöffnet hat: Zwei Kliniken testen das Gerät seit acht Monaten.",
    start: "abbruch",
    knoten: {
      abbruch: {
        art: "wahl",
        sagt: "„Ich … Entschuldigung. Das lief zu Hause noch.“ Die Uhr zeigt noch 1:40 Minuten.",
        wege: [
          { text: "„Vergessen Sie die Folien. Warum klebt da ein Aufkleber der Uniklinik?“", antwort: "Er atmet aus. „Weil die es uns nicht mehr zurückgeben wollen.“ Jetzt hören alle zu.", merkt: "klinik", ruf: 1, dann: "urteil" },
          { text: "„Wie viele Leben hat das Gerät bisher verändert?“", antwort: "„Das … kann man so nicht sagen.“ Er verliert den Faden endgültig.", dann: "urteil" },
          { text: "Ihn die 1:40 Minuten allein zu Ende bringen lassen", antwort: "Es sind sehr lange 1:40 Minuten.", dann: "urteil" },
        ],
      },
      urteil: {
        art: "wahl",
        sagt: "„Team neun können wir überspringen, oder?“, fragt die Moderation leise.",
        wege: [
          { text: "„Nein. Zwei Kliniken testen seit acht Monaten. Das steht im Anhang.“", nur: "vorab", antwort: "Die Jury blättert. Eine Investorin fotografiert die Seite ab.", ruf: 2, spaeter: { monate: 6, von: "Jonas Wirtz", betreff: "Zulassung ist da", text: "Das Gerät ist zugelassen. Außer Ihnen hat niemand in den Anhang geschaut. Bei unserem ersten Beirat hätten wir Sie gern dabei, bezahlt natürlich.", auftrag: { titel: "Beirat für ein Medizintechnik-Startup", faktor: 2.2 } } },
          { text: "„Sonderpreis für das beste Produkt. Pitchen kann man lernen.“", nur: "klinik", antwort: "Der Saal klatscht länger als beim Sieger. Jonas weiß nicht, wohin mit den Händen.", ruf: 1, honorar: 0.1 },
          { text: "Jonas danach eine halbe Stunde beim Üben helfen", antwort: "Ihr sitzt auf der Treppe. Beim vierten Mal stimmt der erste Satz.", waerme: 6, spaeter: { monate: 3, von: "Jonas Wirtz", betreff: "Der erste Satz sitzt", text: "Gestern habe ich mit Ihrem ersten Satz angefangen und eine Förderung bekommen. Ich erzähle überall, von wem er ist.", ruf: 1 } },
          { text: "„Ja, überspringen.“", antwort: "Ein halbes Jahr später liest du seinen Namen in der Zeitung.", spaeter: { monate: 6, von: "Wirtschaftsblatt", betreff: "Das Startup, das keiner wollte", text: "Eine Jury ließ Jonas Wirtz durchfallen, heute rüstet er vierzig Kliniken aus. In der Jury saßen, neben anderen, auch Sie.", ruf: -1 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Expertengespräche
  {
    id: "expert-gefaelligkeit",
    kind: "expert",
    person: { name: "Dr. Oliver Kranz", rolle: "Partner eines Wachstumsfonds", figur: "m1" },
    titel: "Die Frage hinter der Frage",
    lage: "Fünf Gespräche liefen glatt. Das sechste führt Dr. Kranz im Café persönlich. Er fragt nach dem Markt, dann nach Preisen und dann nach einer Firma, die du aus deiner Zeit im Beirat kennst.",
    vorab: "Kranz’ Fonds hat vor zwei Wochen in den größten Konkurrenten dieser Firma investiert. Es stand in einem Halbsatz im Branchenbrief.",
    start: "frage",
    knoten: {
      frage: {
        art: "wahl",
        sagt: "„Nur zwischen uns: Wie lange reicht deren Geld noch? Ein Gefühl genügt mir.“",
        wege: [
          { text: "„Sie sind seit zwei Wochen beim Konkurrenten beteiligt. Wollen Sie die Frage wirklich stellen?“", nur: "vorab", antwort: "Er rührt sehr lange im Espresso. „Gut vorbereitet. Reden wir über etwas anderes.“", ruf: 2, dann: "danach" },
          { text: "„Das darf ich nicht sagen, und Sie wissen das.“", antwort: "„Ich musste fragen.“ Er lächelt und zieht einen anderen Zettel hervor.", ruf: 1, dann: "danach" },
          { text: "„Fragen Sie, wie viele Monate eine Firma dieser Größe üblicherweise hat. Das ist öffentlich.“", antwort: "Er merkt, dass du ihm nichts gibst, und respektiert es.", dann: "danach" },
          { text: "„Unter uns? Bis Sommer.“", antwort: "Er schreibt nichts auf. Das macht es nicht besser.", honorar: 0.6, spaeter: { monate: 3, von: "Kanzlei Reuter", betreff: "Vertraulichkeit verletzt", text: "Unsere Mandantin hat erfahren, von wem die Information über ihre Liquidität stammt. Wir erwarten die Vertragsstrafe innerhalb von zehn Tagen.", geld: -3, ruf: -4 } },
        ],
      },
      danach: {
        art: "zahl",
        sagt: "„Dann anders: Ich brauche jemanden, der unsere Firmen zweimal im Jahr ehrlich ansieht. Was kostet ein Tag von Ihnen?“",
        von: 1000,
        bis: 12000,
        schritt: 500,
        start: 3000,
        einheit: "Euro am Tag",
        stufen: [
          { bis: 2500, antwort: "„Abgemacht.“ Er sagt es sehr schnell. Zu schnell.", spaeter: { monate: 2, von: "Dr. Oliver Kranz", betreff: "Halbjahresblick", text: "Wie besprochen, zum vereinbarten Tagessatz. Sie waren günstiger, als ich dachte.", auftrag: { titel: "Halbjahresblick auf vier Beteiligungen", faktor: 1.2 } } },
          { bis: 7500, antwort: "Er überlegt kurz. „In Ordnung. Dafür will ich keine höflichen Berichte.“", spaeter: { monate: 2, von: "Dr. Oliver Kranz", betreff: "Halbjahresblick", text: "Vier Beteiligungen, zwei Tage, kein höflicher Bericht. So wie besprochen.", auftrag: { titel: "Halbjahresblick auf vier Beteiligungen", faktor: 2.6 } } },
          { bis: 12000, antwort: "„Für das Geld bekomme ich die Leute, die Sie ausbilden könnten.“ Er zahlt den Kaffee und geht." },
        ],
      },
    },
  },
  {
    id: "expert-die-eigene-meinung",
    kind: "expert",
    person: { name: "Mei Tanaka", rolle: "Investorin", figur: "f5" },
    titel: "Fünf sagen ja",
    lage: "Mei Tanaka will zehn Millionen in ein Lieferdienst-Startup stecken. Fünf Fachleute haben zugeraten. Du bist die sechste Stimme, und der Notar ist für morgen bestellt.",
    vorab: "Beim Lesen rechnest du nach: Der Lieferdienst zählt Bestellungen doppelt, wenn zwei Restaurants beteiligt sind. Das echte Wachstum ist halb so groß.",
    start: "runde",
    knoten: {
      runde: {
        art: "wahl",
        sagt: "„Ich höre seit Tagen nur Gutes. Was sehen Sie, was die anderen nicht sehen?“",
        wege: [
          { text: "„Doppelt gezählte Bestellungen. Halbieren Sie das Wachstum und rechnen Sie neu.“", nur: "vorab", antwort: "Sie tippt, rechnet, tippt noch einmal. Dann ruft sie den Notar an und sagt den Termin ab.", honorar: 0.5, ruf: 2, spaeter: { monate: 4, von: "Mei Tanaka", betreff: "Zehn Millionen gespart", text: "Der Lieferdienst ist insolvent. Ich schulde Ihnen etwas. Eines meiner Unternehmen wechselt als Kunde zu {firma}, das ist mein Dank.", firma: { revenuePct: 0.08, topCustomer: -0.02 } } },
          { text: "„Rufen Sie heute Abend drei Restaurants an. Nicht die, die man Ihnen nennt.“", antwort: "Um 22 Uhr schreibt sie: „Zwei von drei wollen kündigen. Danke.“", honorar: 0.25, ruf: 1 },
          { text: "„Fragen Sie sich, warum es morgen sein muss.“", antwort: "„Weil die Gründer einen zweiten Interessenten haben.“ Sie hört sich selbst zu. „Sagen sie.“", dann: "druck" },
          { text: "„Ich sehe dasselbe wie die anderen. Ein starkes Team.“", antwort: "Sie bedankt sich. Man sieht, dass sie auf etwas anderes gehofft hatte.", spaeter: { monate: 4, von: "Mei Tanaka", betreff: "Zu Ihrer Kenntnis", text: "Der Lieferdienst ist insolvent, zehn Millionen sind weg. Sechs Fachleute, sechsmal ja. Ich frage künftig andere.", ruf: -2 } },
        ],
      },
      druck: {
        art: "wahl",
        sagt: "„Wenn ich warte, verliere ich sie vielleicht.“",
        wege: [
          { text: "„Bieten Sie zwei Millionen jetzt und acht nach echten Zahlen.“", antwort: "Sie schreibt es wörtlich auf. Die Gründer nehmen an, etwas zu erleichtert.", honorar: 0.3, ruf: 1, spaeter: { monate: 5, von: "Mei Tanaka", betreff: "Acht Millionen, die ich noch habe", text: "Die echten Zahlen kamen nie. Ihre Stufen haben mir acht Millionen gerettet. Anbei ein kleiner Anteil davon.", geld: 1.5 } },
          { text: "„Dann verlieren Sie sie eben.“", antwort: "Sie lacht zum ersten Mal. „Das sagt mir sonst keiner.“", ruf: 1, waerme: 5 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Mentor
  {
    id: "mentor-die-trennung",
    kind: "mentor",
    person: { name: "Sophie Brandt", rolle: "Angel-Netzwerk", figur: "f1" },
    titel: "Zwei Gründer, ein Schweigen",
    lage: "Das Team ist das beste des Jahrgangs, das Produkt läuft. Nur reden die beiden Gründer nicht mehr miteinander, sondern über dich. „Sagen Sie Timo bitte …“, beginnt Ayla.",
    vorab: "Im Gesellschaftervertrag, den dir das Programm geschickt hat, gibt es keine Regel für den Fall, dass einer geht. 50 zu 50, kein Vesting.",
    start: "reden",
    knoten: {
      reden: {
        art: "umsehen",
        text: "Bis zur Mittagspause ist noch etwas Zeit. Wen nimmst du zur Seite?",
        zeit: 2,
        blicke: [
          { ort: "Ayla", text: "„Er hat ohne mich mit Investoren gesprochen. Zweimal.“", merkt: "ayla" },
          { ort: "Timo", text: "„Ich arbeite seit Mai ohne Gehalt. Sie hat noch ihren Job. Das weiß hier keiner.“", merkt: "timo" },
          { ort: "Die Entwicklerin", text: "„Wenn die sich trennen, bin ich weg. Und der Code ist in meinem Kopf.“", merkt: "code" },
        ],
        dann: "tisch",
      },
      tisch: {
        art: "wahl",
        sagt: "Alle drei sitzen jetzt an einem Tisch. In der letzten Reihe schaut {person} zu.",
        wege: [
          { text: "„Timo, sag ihr, was du mir gesagt hast. Ayla, du danach.“", nur: "timo", antwort: "Es wird laut, dann leise. Nach einer Stunde kündigt Ayla ihren Job, vor allen, per Telefon.", ruf: 1, waerme: 10, dann: "vertrag" },
          { text: "„Bevor ihr weiterredet: Was passiert laut Vertrag, wenn einer geht?“", nur: "vorab", antwort: "Beide schauen sich an. Keiner weiß es. Das ist die Antwort.", waerme: 8, dann: "vertrag" },
          { text: "„Ihr solltet euch trennen, solange es noch freundlich geht.“", antwort: "Niemand widerspricht. Das ist das Traurigste daran.", dann: "vertrag" },
          { text: "„Reißt euch zusammen, das Produkt läuft doch.“", antwort: "Sie nicken. Am Nachmittag sitzen sie wieder an verschiedenen Tischen.", waerme: -5, ruf: -1 },
        ],
      },
      vertrag: {
        art: "zahl",
        sagt: "„Okay, wir wollen eine Regel. Über wie viele Jahre verdient man sich seine Anteile?“",
        von: 1,
        bis: 8,
        schritt: 1,
        start: 2,
        einheit: "Jahre",
        stufen: [
          { bis: 2, antwort: "„Das schaffen wir schon.“ {person} hinten in der Reihe runzelt die Stirn.", waerme: 2 },
          { bis: 5, antwort: "„Vier Jahre, ein Jahr Bewährung, so machen es die meisten.“ Sie unterschreiben noch am selben Tag.", waerme: 12, ruf: 1, spaeter: { monate: 5, von: "Ayla und Timo", betreff: "Wir haben eine Runde", text: "Der Investor hat zuerst nach dem Vesting gefragt. Es war das einzige Dokument, das sofort passte. Wir empfehlen {firma} jetzt jedem hier im Programm.", firma: { revenuePct: 0.04, axes: { market: 4 } } } },
          { bis: 8, antwort: "„Acht Jahre? Dann bin ich vierzig.“ Die Stimmung kippt, die Regel wird vertagt.", waerme: -3 },
        ],
      },
    },
  },
  {
    id: "mentor-falscher-kunde",
    kind: "mentor",
    person: { name: "Sophie Brandt", rolle: "Angel-Netzwerk", figur: "f1" },
    titel: "Der Traumkunde",
    lage: "Drei Studierende haben eine Zusage vom größten Möbelhaus des Landes. Der Vertrag liegt zwischen den Pizzakartons. „Wir unterschreiben heute“, sagt Pascal. „Oder spricht etwas dagegen?“",
    vorab: "Du hast den Vertragsentwurf gelesen. Bei Verzug sind 5.000 Euro am Tag fällig, ohne Obergrenze. Das Team hat 31.000 Euro auf dem Konto.",
    start: "papier",
    knoten: {
      papier: {
        art: "pruefen",
        text: "Pascal schiebt dir die Seite hin. Bei welcher Zeile bleibst du hängen?",
        zeilen: ["Lieferung von 400 Sensoren bis zum 30. des Folgemonats", "Zahlung 60 Tage nach Abnahme", "Vertragsstrafe 5.000 Euro je Verzugstag, ohne Obergrenze", "Kündigung mit einer Frist von drei Monaten", "Gerichtsstand ist Wuppertal"],
        falsch: 2,
        richtig: { antwort: "„Ohne Obergrenze?“ Pascal liest die Zeile dreimal. Nach einer Woche Verzug wäre die Firma weg.", waerme: 8, merkt: "strafe", dann: "tun" },
        daneben: { antwort: "„Das ist üblich“, sagt jemand am Nebentisch, und es stimmt. Die gefährliche Zeile hast du überlesen.", dann: "tun" },
      },
      tun: {
        art: "wahl",
        sagt: "„Und jetzt? Wenn wir meckern, nehmen die jemand anderen.“",
        wege: [
          { text: "„Ruft an und verlangt zehn Prozent Obergrenze. Jetzt, ich sitze daneben.“", nur: "strafe", antwort: "Es dauert vier Minuten. Die Einkäuferin sagt: „Natürlich. Danach fragt sonst jeder.“", ruf: 1, waerme: 10, spaeter: { monate: 4, von: "Pascal", betreff: "Zwei Tage zu spät", text: "Wir waren zwei Tage zu spät. Es hat uns 800 Euro gekostet und nicht die Firma. {person} erzählt die Geschichte seitdem in jedem Kurs.", ruf: 1 } },
          { text: "„Bietet 100 Sensoren zum Start an. Wenn es klappt, die 300.“", antwort: "Das Möbelhaus murrt und sagt zu. Drei Leute schlafen heute Nacht.", waerme: 8 },
          { text: "„Unterschreiben. So eine Chance kommt nicht oft.“", antwort: "Jubel, Pizza, ein Gruppenfoto. {person} klatscht nicht mit.", waerme: -8, spaeter: { monate: 3, von: "Pascal", betreff: "Wir hören auf", text: "Elf Tage Verzug, 55.000 Euro Strafe. Wir melden heute Insolvenz an. Trotzdem danke für Ihre Zeit.", ruf: -2 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Due Diligence
  {
    id: "dd-zu-schoen",
    kind: "dd",
    person: { name: "Constanze von Thalberg", rolle: "Family Office Thalberg", figur: "f3" },
    titel: "Zahlen wie gemalt",
    lage: "Zwölf Quartale, zwölfmal genau über Plan. Constanze von Thalberg will 14 Millionen investieren und hat den Champagner schon kalt gestellt. Du hast drei Tage und eine Schlüsselkarte.",
    vorab: "Im Bericht fällt dir auf: In jedem Quartal kommt der größte Auftrag in der letzten Woche. Immer vom selben Händler.",
    start: "suche",
    knoten: {
      suche: {
        art: "umsehen",
        text: "Der Datenraum ist voll, deine Zeit ist es nicht. Wo schaust du nach?",
        zeit: 3,
        blicke: [
          { ort: "Debitorenliste", text: "Ein Händler schuldet 3,1 Millionen. Die älteste Rechnung ist 290 Tage alt.", merkt: "haendler" },
          { ort: "Lager", text: "Im hinteren Gang stehen Paletten mit Rücksendungen. Gebucht sind sie nirgends.", merkt: "retouren" },
          { ort: "Patentordner", text: "Acht Patente, alle gültig bis 2034. Sauber." },
          { ort: "Mittagessen mit der Buchhaltung", text: "„Am Quartalsende bleiben wir immer länger. Da kommt noch der große Auftrag.“ Sie sagt es zum Salat.", merkt: "quartal" },
          { ort: "Personalakten", text: "Der letzte Finanzchef ging nach sieben Monaten. Der davor nach fünf.", merkt: "cfo" },
        ],
        dann: "bericht",
      },
      bericht: {
        art: "wahl",
        sagt: "„Und? Kann ich die Flasche öffnen?“",
        wege: [
          { text: "„Nein. Der Umsatz wird am Quartalsende bei einem Händler geparkt und kommt als Rücksendung zurück.“", nur: "retouren", antwort: "Sie stellt das Glas ab. „Erzählen Sie mir das noch einmal, langsam. Mein Anwalt soll mitschreiben.“", honorar: 0.35, ruf: 2, dann: "preis" },
          { text: "„3,1 Millionen Forderungen sind faul. Ohne sie ist die Firma ein Drittel weniger wert.“", nur: "haendler", antwort: "Sie rechnet im Kopf, schneller als du. „Das ändert den Preis.“", honorar: 0.2, ruf: 1, dann: "preis" },
          { text: "„Zwei Finanzchefs in einem Jahr. Sprechen Sie mit beiden, bevor Sie zahlen.“", nur: "cfo", antwort: "Einer der beiden geht sofort ans Telefon. Er hat auf diesen Anruf gewartet.", honorar: 0.15, ruf: 1, dann: "preis" },
          { text: "„Solide. Ich sehe nichts, was dagegen spricht.“", antwort: "Der Korken knallt. Der Champagner ist sehr gut.", spaeter: { monate: 4, von: "Constanze von Thalberg", betreff: "Wir müssen reden", text: "Der Händler ist pleite, und mit ihm die Hälfte des Umsatzes. Mein Anwalt prüft, ob Ihr Gutachten das hätte sehen müssen. Einen Teil des Honorars fordern wir zurück.", geld: -0.6, ruf: -3 } },
        ],
      },
      preis: {
        art: "zahl",
        sagt: "„Ich will die Firma trotzdem. Was biete ich, statt der 14 Millionen?“",
        von: 4,
        bis: 14,
        schritt: 0.5,
        start: 12,
        einheit: "Millionen Euro",
        stufen: [
          { bis: 6, antwort: "Der Verkäufer legt auf. Constanze von Thalberg zuckt mit den Schultern: „Dann nicht.“" },
          { bis: 10, antwort: "Drei Stunden Schweigen, dann ein Handschlag. Der Verkäufer ist erleichtert, dass es jemand gemerkt hat.", honorar: 0.25, spaeter: { monate: 5, von: "Constanze von Thalberg", betreff: "Gut gekauft", text: "Neuer Finanzchef, ehrliche Quartale, und die Firma ist heute mehr wert als mein Preis. Ich habe Ihren Namen beim Abendessen fallen lassen.", ruf: 2, auftrag: { titel: "Prüfung einer zweiten Beteiligung", faktor: 1.5 } } },
          { bis: 14, antwort: "Der Verkäufer sagt zu, bevor sie den Satz beendet hat. Das ist nie ein gutes Zeichen.", honorar: -0.1 },
        ],
      },
    },
  },
  {
    id: "dd-der-anruf",
    kind: "dd",
    person: { name: "Frederik Hahn", rolle: "Verkäufer", figur: "m2" },
    titel: "Ein Angebot unter dem Tisch",
    lage: "Am zweiten Tag setzt sich der Verkäufer zu dir, ohne Assistentin, ohne Unterlagen. Er schließt die Tür selbst. Im Datenraum fehlt seit gestern ein Ordner.",
    vorab: "Du hast dir gestern die Liste der Ordner notiert. Heute fehlt Nummer 17: Rechtsstreitigkeiten.",
    start: "tuer",
    knoten: {
      tuer: {
        art: "wahl",
        sagt: "„Sie haben viel gearbeitet. Wenn der Bericht bis Freitag positiv ist, gibt es ein zweites Honorar. Von mir. Direkt an Sie.“",
        wege: [
          { text: "„Erst erklären Sie mir, wo Ordner 17 ist.“", nur: "vorab", antwort: "Sein Gesicht macht die Tür wieder auf. Zehn Minuten später ist Ordner 17 zurück: eine Klage über zwei Millionen.", ruf: 2, honorar: 0.3, merkt: "klage", dann: "melden" },
          { text: "„Dieses Gespräch steht heute Abend im Bericht.“", antwort: "Er steht auf und knöpft das Sakko zu. „Welches Gespräch?“", ruf: 1, dann: "melden" },
          { text: "„Darauf antworte ich nicht.“ Und weiterarbeiten", antwort: "Er lässt eine Visitenkarte liegen. Auf der Rückseite steht eine Zahl.", dann: "melden" },
          { text: "„Wie viel?“", antwort: "Er nennt eine Summe, die höher ist als dein Honorar. Ihr gebt euch nicht die Hand.", merkt: "genommen", spaeter: { monate: 2, von: "Ohne Absender", betreff: "Wie besprochen", text: "Ein Umschlag lag im Briefkasten. Darin genau die Summe von der Rückseite der Karte.", geld: 1.4 }, dann: "ende" },
        ],
      },
      melden: {
        art: "wahl",
        sagt: "Abends ruft das Family Office an. „Gibt es etwas, das wir wissen sollten?“",
        wege: [
          { text: "Alles erzählen: den Ordner, die Klage und das Angebot", nur: "klage", antwort: "Lange Pause. „Danke. So jemanden suchen wir seit Jahren.“", ruf: 2, spaeter: { monate: 3, von: "Family Office Thalberg", betreff: "Ein fester Platz", text: "Wir möchten, dass Sie unsere Prüfungen künftig leiten. Fangen wir mit der nächsten an.", auftrag: { titel: "Leitung einer Prüfung", faktor: 1.8 } } },
          { text: "Das Angebot des Verkäufers melden", antwort: "Das Family Office bricht die Gespräche ab und zahlt dir das volle Honorar.", ruf: 1, tage: -1 },
          { text: "„Der Verkäufer ist nervös. Mehr kann ich nicht belegen.“", antwort: "Vorsichtig und wahr. Man merkt trotzdem, dass du etwas weglässt." },
        ],
      },
      ende: {
        art: "wahl",
        sagt: "Der Bericht ist fertig. Ein Satz fehlt noch: das Urteil.",
        wege: [
          { text: "„Keine Auffälligkeiten.“", antwort: "Du liest den Satz noch einmal und schickst ihn ab.", spaeter: { monate: 5, von: "Staatsanwaltschaft Köln", betreff: "Ladung als Beschuldigter", text: "Im Verfahren gegen Frederik Hahn ist Ihr Name aufgetaucht. Es geht um eine Zahlung und um einen Ordner, der im Bericht fehlt. Die Geldauflage ist sofort fällig.", geld: -5, ruf: -4 } },
          { text: "Doch alles aufschreiben, auch das Angebot", antwort: "Hahn ruft elfmal an. Du gehst nicht dran.", ruf: 1 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Bank
  {
    id: "bank-baeckerei",
    kind: "bank",
    person: { name: "Ralf Becker", rolle: "Stadtsparkasse", figur: "m1" },
    titel: "Die Bäckerei mit neun Filialen",
    lage: "Der Kunde will 800.000 Euro für zwei neue Filialen. Die Akte ist dünn, der Bäcker sitzt nebenan und hat Brötchen mitgebracht. „Sie haben 40 Minuten“, sagt {person}.",
    vorab: "In der Akte: Drei der neun Filialen machen seit zwei Jahren Verlust. Der Bäcker hat es selbst mit Bleistift an den Rand geschrieben.",
    start: "zahlen",
    knoten: {
      zahlen: {
        art: "pruefen",
        text: "Der Finanzplan liegt vor dir. Welche Zeile trägt nicht?",
        zeilen: ["Miete je Filiale: 3.200 Euro im Monat", "Umsatz der neuen Filialen: ab dem ersten Monat voll", "Mehlpreis: plus 4 Prozent im Jahr", "Löhne: nach Tarif, plus 3 Prozent"],
        falsch: 1,
        richtig: { antwort: "„Ab dem ersten Monat?“ {person} schnaubt. „Unsere eigene Filiale hat zwei Jahre gebraucht.“", honorar: 0.1, waerme: 5, merkt: "anlauf", dann: "gespraech" },
        daneben: { antwort: "„Das ist eigentlich ganz ordentlich gerechnet“, sagt {person}. Der Fehler steht eine Zeile weiter.", dann: "gespraech" },
      },
      gespraech: {
        art: "wahl",
        sagt: "Der Bäcker kommt herein, Mehl am Ärmel. „Und? Bekomme ich es?“",
        wege: [
          { text: "„Warum zwei neue Filialen, wenn drei alte Verlust machen?“", nur: "vorab", antwort: "Er setzt sich. „Weil ich dachte, neue sind leichter als alte.“ Ein ehrlicher Satz, der erste heute.", waerme: 8, ruf: 1, dann: "rat" },
          { text: "„Mit einem Anlauf von zwölf Monaten rechnet es sich nicht. Ohne Puffer kippen Sie im März.“", nur: "anlauf", antwort: "Er schaut auf seine Hände. „Mein Vater hätte das gesehen.“", waerme: 5, dann: "rat" },
          { text: "„Erzählen Sie mir von Ihrem besten Laden.“", antwort: "Er redet zwanzig Minuten, und danach weißt du mehr als aus der Akte: Der beste Laden hat eine Sitzecke.", merkt: "sitzecke", dann: "rat" },
        ],
      },
      rat: {
        art: "zahl",
        sagt: "{person} fragt: „Ihre Empfehlung. Wie viel geben wir ihm?“",
        von: 0,
        bis: 800,
        schritt: 50,
        start: 800,
        einheit: "Tausend Euro",
        stufen: [
          { bis: 100, antwort: "Der Bäcker bedankt sich und lässt die Brötchen da. {person} isst keins.", waerme: -6 },
          { bis: 450, antwort: "„Eine Filiale, eine Sitzecke in den drei schwachen, und in einem Jahr reden wir weiter.“ Alle drei können damit leben.", honorar: 0.15, waerme: 12, ruf: 1, spaeter: { monate: 5, von: "{person}", betreff: "Der Bäcker", text: "Alle zehn Filialen im Plus. Er hat uns eine Torte mit Ihrem Namen geschickt. Wenn {firma} einmal eine Linie braucht: Ich schaue mir das persönlich an.", firma: { trust: 6, axes: { finance: 6 } } } },
          { bis: 800, antwort: "„Mutig“, sagt {person} und schreibt deinen Namen unter die Empfehlung.", spaeter: { monate: 6, von: "Stadtsparkasse", betreff: "Kreditausfall", text: "Die Bäckerei ist zahlungsunfähig. In der Akte steht Ihre Empfehlung über die volle Summe. Wir werden künftig vorsichtiger fragen.", ruf: -2 } },
        ],
      },
    },
  },
  {
    id: "bank-das-kuerzen",
    kind: "bank",
    person: { name: "Ralf Becker", rolle: "Stadtsparkasse", figur: "m1" },
    titel: "Die Linie soll weg",
    lage: "Die Zentrale will einem Maschinenbauer die Kreditlinie kündigen. 60 Leute. {person} kennt die Firma seit zwanzig Jahren und darf das nicht sagen. Deshalb sitzt du hier.",
    vorab: "Du hast das Auftragsbuch gelesen: Im Mai kommt eine Anzahlung über 1,2 Millionen. Die Kündigung wäre im April.",
    start: "satz",
    knoten: {
      satz: {
        art: "wahl",
        sagt: "„Offiziell brauche ich eine Bestätigung, dass die Kündigung vernünftig ist. Offiziell.“",
        wege: [
          { text: "„Sie wäre unvernünftig. Im Mai kommen 1,2 Millionen Anzahlung.“", nur: "vorab", antwort: "{person} atmet aus. „Schreiben Sie das bitte in den ersten Absatz. Fett.“", ruf: 1, waerme: 14, honorar: 0.1, dann: "zentrale" },
          { text: "„Und inoffiziell?“", antwort: "„Inoffiziell habe ich dort in den Schulferien gearbeitet.“ {Er|Sie} dreht den Monitor zu dir. „Schauen Sie ins Auftragsbuch.“", merkt: "vorab", waerme: 6, dann: "zentrale" },
          { text: "„Die Zahlen sind schwach. Ich bestätige das.“", antwort: "{person} tippt es ein, ohne dich anzusehen.", waerme: -12, spaeter: { monate: 3, von: "Lokalzeitung", betreff: "60 Leute verlieren ihre Arbeit", text: "Die Bank kündigte im April, im Mai wäre das Geld gekommen. Das Gutachten dazu trägt Ihren Namen.", ruf: -3 } },
        ],
      },
      zentrale: {
        art: "wahl",
        sagt: "Die Zentrale ist in der Leitung. Eine müde Stimme: „Wir haben Regeln. Warum sollten wir hier eine Ausnahme machen?“",
        wege: [
          { text: "„Weil Sie im April kündigen und im Mai 1,2 Millionen eingehen. Warten kostet Sie vier Wochen.“", nur: "vorab", antwort: "Man hört Papier. „Vier Wochen. Bis zum 31. Mai, keinen Tag länger.“", ruf: 1, honorar: 0.15, spaeter: { monate: 3, von: "{person}", betreff: "31. Mai, 11:20 Uhr", text: "Das Geld ist da. Alle 60 sind noch da. Ich darf Ihnen nichts schenken, aber ich darf Sie weiterempfehlen.", ruf: 1, auftrag: { titel: "Kreditgutachten für die Zentrale", faktor: 1.7 } } },
          { text: "„Weil 60 Leute dort arbeiten.“", antwort: "„Das steht in keiner Spalte.“ Die Stimme klingt nicht böse, nur müde." },
          { text: "„Halbieren Sie die Linie, statt sie zu streichen.“", antwort: "Ein Kompromiss, mit dem die Zentrale leben kann. Die Firma auch, knapp.", waerme: 5, honorar: 0.05 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Gastdozentur
  {
    id: "lecture-die-frage-hinten",
    kind: "lecture",
    person: { name: "Yusuf Demir", rolle: "Student, letzte Reihe", figur: "m4" },
    titel: "Die Frage aus der letzten Reihe",
    lage: "Du bist bei Folie 14, Liquidationspräferenzen. Hinten hebt jemand die Hand, seit zehn Minuten schon. Als du ihn drannimmst, steht er auf.",
    vorab: "Auf der Teilnehmerliste stand es: Yusuf Demir hat schon einmal gegründet. Die Firma ist vor einem Jahr eingegangen.",
    start: "frage",
    knoten: {
      frage: {
        art: "wahl",
        sagt: "„Mein Investor hat 1,5 Millionen bekommen und ich nichts. Nach vier Jahren. Finden Sie das eigentlich richtig?“",
        wege: [
          { text: "„Kommen Sie nach vorn. Wir rechnen Ihren Fall durch, wenn Sie wollen.“", nur: "vorab", antwort: "Er kommt. Eine Stunde lang schreibt der ganze Hörsaal mit. Niemand schaut auf das Telefon.", ruf: 2, dann: "danach" },
          { text: "„Richtig ist das falsche Wort. Es stand im Vertrag. Haben Sie ihn verstanden, als Sie unterschrieben haben?“", antwort: "„Nein.“ Es wird sehr still. „Dann ist das heute die wichtigste Vorlesung für alle hier.“", ruf: 1, dann: "danach" },
          { text: "„Nein. Und ich habe selbst schon auf der anderen Seite gesessen.“", antwort: "Das hat keiner erwartet. Er setzt sich langsam wieder hin.", ruf: 1, dann: "danach" },
          { text: "„Das klären wir gern nach der Vorlesung.“", antwort: "Du bist wieder bei Folie 14. Die letzte Reihe ist leer, als du fertig bist." },
        ],
      },
      danach: {
        art: "wahl",
        sagt: "Nach dem Applaus wartet er an der Tür. „Ich habe eine neue Idee. Aber ich traue mich nicht mehr.“",
        wege: [
          { text: "„Schicken Sie mir den nächsten Vertrag, bevor Sie ihn unterschreiben.“", antwort: "Er schreibt sich deine Nummer auf die Hand, obwohl er ein Telefon hat.", waerme: 5, spaeter: { monate: 5, von: "Yusuf Demir", betreff: "Diesmal habe ich ihn verstanden", text: "Ich habe wieder gegründet. Den Vertrag haben Sie gelesen, das Team kommt aus Ihrer Vorlesung. {firma} ist unser erster Partner, darauf habe ich bestanden.", firma: { revenuePct: 0.04, axes: { product: 5 } } } },
          { text: "„Was hat die erste Firma Sie gelehrt, das kein Buch lehrt?“", antwort: "Er redet zwanzig Minuten. Die Professorin steht daneben und fragt, ob ihr das nächstes Jahr zu zweit machen wollt.", spaeter: { monate: 4, von: "Hochschule Rhein", betreff: "Vorlesung zu zweit", text: "Die Studierenden haben Ihre Vorlesung zur besten des Jahres gewählt. Wir möchten sie wiederholen, mit Herrn Demir, und besser bezahlt.", ruf: 1, auftrag: { titel: "Vorlesung zu zweit", faktor: 1.6 } } },
          { text: "„Dann lassen Sie es.“", antwort: "Er nickt. Du weißt nicht, ob das ehrlich oder grausam war.", ruf: -1 },
        ],
      },
    },
  },
  {
    id: "lecture-leere-reihen",
    kind: "lecture",
    person: { name: "Prof. Ingrid Salz", rolle: "Hochschule Rhein", figur: "f6" },
    titel: "Zwölf von zweihundert",
    lage: "Zweihundert Plätze, zwölf Studierende. Prof. Salz entschuldigt sich: Draußen ist Sommerfest. Man hört den Bass durch die Wand.",
    vorab: "Du hast die Prüfungsordnung überflogen: Die zwölf sind freiwillig da. Der Kurs zählt für keine Note.",
    start: "raum",
    knoten: {
      raum: {
        art: "wahl",
        sagt: "„Wir können auch absagen“, sagt sie leise. „Das Honorar bekommen Sie natürlich trotzdem.“",
        wege: [
          { text: "„Zwölf, die freiwillig kommen, sind mehr wert als zweihundert. Stühle in den Kreis.“", nur: "vorab", antwort: "Keine Folien, kein Pult. Nach drei Stunden will keiner gehen.", ruf: 1, dann: "kreis" },
          { text: "„Wir gehen raus. Mit der Flipchart aufs Sommerfest.“", antwort: "Erst sind es zwölf, dann vierzig, dann stellt jemand die Musik leiser.", ruf: 2, tage: 0, dann: "kreis" },
          { text: "Die Folien wie geplant halten", antwort: "Zwölf höfliche Gesichter. Bei Folie 30 sind es neun." },
          { text: "„Dann sagen wir ab.“", antwort: "Du sitzt um elf wieder im Auto. Eine Studentin steht mit einem Notizbuch vor der verschlossenen Tür.", tage: -1, ruf: -1 },
        ],
      },
      kreis: {
        art: "wahl",
        sagt: "Eine Studentin fragt: „Was war Ihr teuerster Fehler? Mit Zahl, bitte.“",
        wege: [
          { text: "Die Zahl nennen, und wie es dazu kam", antwort: "Du nennst sie. Es ist so still, dass man den Bass zählen kann. Danach stellen alle zwölf ihre echten Fragen.", ruf: 1, spaeter: { monate: 3, von: "Prof. Ingrid Salz", betreff: "Zwölf Bewerbungen", text: "Zehn der zwölf wollen bei einer Ihrer Firmen arbeiten. Zwei der besten habe ich direkt an {firma} geschickt.", firma: { team: 2, morale: 4, axes: { product: 4, management: 3 } } } },
          { text: "„Darüber spreche ich nicht.“", antwort: "Sie schreibt etwas auf. Die nächste Frage ist harmloser." },
          { text: "Eine gute Geschichte erzählen, in der du klug aussiehst", antwort: "Alle lachen an der richtigen Stelle. Gelernt hat keiner etwas." },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Vortrag
  {
    id: "talk-technik-aus",
    kind: "talk",
    person: { name: "Renate Kolb", rolle: "Moderation, Mittelstandstag", figur: "f3" },
    titel: "Das Mikrofon ist tot",
    lage: "Nach acht Minuten knackt es, dann ist der Ton weg. Fünfhundert Leute, kein Licht auf der Leinwand. Vorn schauen alle zu dir, hinten greifen die Ersten zum Telefon.",
    vorab: "Du hast das Programm studiert: Nach dir spricht der Verbandspräsident über „Resilienz“. Er sitzt in Reihe eins und grinst.",
    start: "stille",
    knoten: {
      stille: {
        art: "wahl",
        sagt: "Renate Kolb formt mit den Lippen: „Fünf Minuten.“ Sie meint eher zwanzig.",
        wege: [
          { text: "Von der Bühne steigen und mitten im Saal weiterreden, laut", antwort: "Die Stühle drehen sich zu dir. Ohne Folien erzählst du zum ersten Mal, wie es wirklich war.", ruf: 1, dann: "saal" },
          { text: "„Herr Präsident, Sie sprechen gleich über Resilienz. Kommen Sie, wir üben.“", nur: "vorab", antwort: "Der Saal brüllt. Er kommt tatsächlich hoch, und ihr streitet euch fünfzehn Minuten lang großartig.", ruf: 2, spaeter: { monate: 3, von: "Verbandspräsidium", betreff: "Noch einmal, mit Mikrofon", text: "Unser Streitgespräch war das Einzige, woran sich alle erinnern. Wir möchten damit auf Tour gehen.", auftrag: { titel: "Streitgespräch auf der Verbandstour", faktor: 1.8 } }, dann: "saal" },
          { text: "Auf der Bühne warten, bis es weitergeht", antwort: "Es sind neunzehn Minuten. Danach ist der Saal halb leer und deine Zeit um.", honorar: -0.1 },
        ],
      },
      saal: {
        art: "wahl",
        sagt: "Eine Frau in der Mitte steht auf: „Sie reden vom Beirat. Meiner nickt nur. Was mache ich mit Leuten, die nur nicken?“",
        wege: [
          { text: "„Legen Sie ihnen nächstes Mal absichtlich eine falsche Zahl vor.“", antwort: "Gelächter, dann viel Mitschreiben. Der Satz macht am Abend die Runde.", ruf: 1 },
          { text: "„Fragen Sie jeden einzeln: Was würden Sie mit Ihrem eigenen Geld tun?“", antwort: "Sie wiederholt den Satz leise. In der Pause wartet sie auf dich.", spaeter: { monate: 3, von: "Petra Lindner, Lindner Fördertechnik", betreff: "Einer hat nicht genickt", text: "Ich habe Ihre Frage gestellt. Zwei Beiräte sind gegangen, einer hat zum ersten Mal widersprochen. Und unsere Steuerung bestellen wir jetzt bei {firma}.", firma: { revenuePct: 0.05, topCustomer: -0.02 }, ruf: 1 } },
          { text: "„Austauschen.“", antwort: "Kurzer Applaus von denen, die selbst keinen Beirat haben." },
        ],
      },
    },
  },
  {
    id: "talk-der-zwischenruf",
    kind: "talk",
    person: { name: "Günter Raabe", rolle: "Unternehmer, dritte Reihe", figur: "m2" },
    titel: "Der Zwischenruf",
    lage: "„Sie haben doch noch nie eine Lohnabrechnung selbst gemacht!“ Günter Raabe, 71, Schrauben und Muttern, steht in der dritten Reihe. Fünfhundert Köpfe drehen sich um.",
    vorab: "Raabe hat vor zwei Jahren 90 Leute entlassen müssen. Es stand im Pressespiegel, den du unterwegs gelesen hast.",
    start: "ruf",
    knoten: {
      ruf: {
        art: "wahl",
        sagt: "„Leute wie Sie rechnen, und Leute wie ich stehen dann vor der Belegschaft!“",
        wege: [
          { text: "„Sie haben vor 90 Leuten gestanden. Ich nicht. Erzählen Sie uns, was Sie heute anders machen würden.“", nur: "vorab", antwort: "Er braucht lange für den ersten Satz. Danach redet er zehn Minuten, und es ist das Beste am ganzen Tag.", ruf: 2, dann: "nachher" },
          { text: "„Doch. 2009, für elf Leute, und im Dezember falsch.“", antwort: "Gelächter. „Dezember ist immer falsch!“, ruft jemand. Raabe setzt sich, halb versöhnt.", ruf: 1, dann: "nachher" },
          { text: "„Danke für den Hinweis“ und weiter im Text", antwort: "Er bleibt noch eine Weile stehen. Es ist schwer, daneben weiterzureden." },
          { text: "„Vielleicht hätten Sie früher rechnen lassen sollen.“", antwort: "Ein Raunen. Drei Handys filmen. Raabe geht, und zwanzig Leute gehen mit.", ruf: -3 },
        ],
      },
      nachher: {
        art: "wahl",
        sagt: "Am Stehtisch schiebt er dir ein Bier hin. „Mein Sohn will nicht. Meine Tochter kann nicht. Was mache ich mit der Firma?“",
        wege: [
          { text: "„Was genau kann Ihre Tochter nicht?“", antwort: "Er denkt nach. „Mich ertragen, wahrscheinlich.“ Dann lacht er, bis ihm die Tränen kommen.", spaeter: { monate: 4, von: "Günter Raabe", betreff: "Sie kann es doch", text: "Meine Tochter führt die Firma, ich komme nur noch freitags. Sie möchte, dass Sie sie das erste Jahr begleiten.", ruf: 1, auftrag: { titel: "Begleitung einer Nachfolge", faktor: 2 } } },
          { text: "„Verkaufen Sie, solange die Zahlen gut sind.“", antwort: "„An Leute wie Sie?“ Er meint es fast freundlich.", honorar: 0.05 },
          { text: "„Darüber müsste ich mehr wissen.“", antwort: "Er gibt dir eine Karte aus echtem Blech. Du steckst sie ein und vergisst sie." },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Interim-CFO
  {
    id: "interim-die-schublade",
    kind: "interim",
    person: { name: "Margot Weber", rolle: "Inhaberin, Feinguss Weber", figur: "f3" },
    titel: "Die unterste Schublade",
    lage: "Dein erster Tag als Finanzchef. In der untersten Schublade deines Vorgängers liegen 43 ungeöffnete Briefe. Margot Weber steht in der Tür. „Ist es schlimm?“",
    vorab: "In den Kontoauszügen hast du gesehen: Am Freitag geht der Lohn raus. Es fehlen 38.000 Euro.",
    start: "briefe",
    knoten: {
      briefe: {
        art: "umsehen",
        text: "Bis zum Anruf der Bank schaffst du nicht alle Umschläge. Welche öffnest du?",
        zeit: 3,
        blicke: [
          { ort: "Finanzamt, gelb", text: "Umsatzsteuer, letzte Mahnung. Pfändung ab dem 15.", merkt: "amt" },
          { ort: "Größter Kunde, dick", text: "Eine Rechnung über 96.000 Euro, zurückgeschickt: falsche Adresse. Er würde sofort zahlen.", merkt: "rechnung" },
          { ort: "Krankenkasse", text: "Beiträge für zwei Monate offen. Das ist strafbar.", merkt: "kasse" },
          { ort: "Handgeschrieben, ohne Absender", text: "„Fragen Sie nach dem Ferienhaus.“ Mehr steht da nicht.", merkt: "haus" },
          { ort: "Leasingfirma", text: "Der Firmenwagen läuft aus. Rückgabe in vier Wochen." },
        ],
        dann: "bank",
      },
      bank: {
        art: "wahl",
        sagt: "Das Telefon. „Hier ist die Hausbank. Ihre Liquiditätsplanung war für gestern versprochen. Wie sieht es aus?“",
        wege: [
          { text: "„96.000 Euro gehen diese Woche ein, die Rechnung lag falsch. Den Plan haben Sie Freitag um zwölf.“", nur: "rechnung", antwort: "„Das ist das erste Mal, dass aus diesem Büro ein Datum kommt.“ Die Bank hält still.", honorar: 0.15, ruf: 1, dann: "chefin" },
          { text: "„Schlecht. Am Freitag fehlen 38.000 für den Lohn, und so will ich ihn trotzdem zahlen.“", nur: "vorab", antwort: "Pause. „Schicken Sie mir das genau so. Ich hole Ihnen die Freigabe.“", ruf: 1, dann: "chefin" },
          { text: "„Alles im Griff, der Plan kommt.“", antwort: "„Das hat Ihr Vorgänger auch immer gesagt.“", ruf: -1, dann: "chefin" },
        ],
      },
      chefin: {
        art: "wahl",
        sagt: "Margot Weber hat sich hingesetzt. „Sagen Sie es mir. Alles.“",
        wege: [
          { text: "„Die Krankenkasse zuerst, heute noch. Dafür haften Sie persönlich.“", nur: "kasse", antwort: "Sie überweist von ihrem Sparbuch, noch während du redest. Sie zittert nicht.", honorar: 0.2, ruf: 1, spaeter: { monate: 4, von: "Margot Weber", betreff: "Wir sind durch", text: "Alle Briefe sind geöffnet, alle Löhne bezahlt. Ich habe nachgerechnet, was Ihr erster Tag wert war. Bitte nehmen Sie das an.", geld: 0.4, ruf: 1 } },
          { text: "„Jemand schreibt von einem Ferienhaus. Wissen Sie etwas davon?“", nur: "haus", antwort: "Sie wird weiß. „Das gehört meinem Schwager.“ Der Schwager war dein Vorgänger.", honorar: 0.25, tage: 1, spaeter: { monate: 5, von: "Margot Weber", betreff: "140.000 Euro sind zurück", text: "Er hat es zugegeben, bevor der Anwalt den Satz beendet hatte. Weihnachten wird still. Danke.", geld: 0.6, ruf: 1 } },
          { text: "„Es sind drei Dinge, in dieser Reihenfolge. Das andere kann warten.“", antwort: "Du schreibst drei Zeilen auf einen Zettel. Sie hängt ihn über ihren Schreibtisch.", ruf: 1 },
          { text: "„Machen Sie sich keine Sorgen.“", antwort: "Sie macht sich ab jetzt welche.", honorar: -0.1 },
        ],
      },
    },
  },
  {
    id: "interim-weihnachtsgeld",
    kind: "interim",
    person: { name: "Rolf Teske", rolle: "Betriebsrat, Feinguss Weber", figur: "m5" },
    titel: "Das versprochene Weihnachtsgeld",
    lage: "Rolf Teske legt einen Zettel auf deinen Tisch. Darauf steht in der Schrift des alten Seniorchefs: „Weihnachtsgeld für alle, versprochen.“ Es wären 190.000 Euro. In der Kasse sind 230.000.",
    vorab: "Du hast den Tarifvertrag gelesen: Es gibt keinen Anspruch. Aber in den letzten neun Jahren wurde immer gezahlt, und das zählt vor Gericht.",
    start: "zettel",
    knoten: {
      zettel: {
        art: "wahl",
        sagt: "„Hundertzwölf Leute haben das schon ausgegeben. Was sage ich denen?“",
        wege: [
          { text: "„Neun Jahre lang gezahlt, also haben Sie wahrscheinlich ein Recht darauf. Reden wir über das Wann.“", nur: "vorab", antwort: "Teske hebt die Augenbrauen. „Der Letzte hätte gesagt: Klagen Sie doch.“", ruf: 1, merkt: "ehrlich", dann: "zahl" },
          { text: "Ihm den Kontostand zeigen", antwort: "Er schaut lange auf den Bildschirm. „Das hat uns noch nie jemand gezeigt.“", ruf: 1, merkt: "ehrlich", dann: "zahl" },
          { text: "„Ein Zettel ist kein Vertrag.“", antwort: "Er faltet ihn sehr sorgfältig wieder zusammen. „Dann reden wir eben anders.“", dann: "zahl" },
        ],
      },
      zahl: {
        art: "zahl",
        sagt: "„Eine Zahl, bitte. Wie viel im Dezember, der Rest im März?“",
        von: 0,
        bis: 190,
        schritt: 10,
        start: 100,
        einheit: "Tausend Euro",
        stufen: [
          { bis: 40, antwort: "Am nächsten Morgen steht die Halle still. Zwei Stunden, ganz ruhig, alle vor dem Tor.", honorar: -0.15, ruf: -1 },
          { bis: 120, antwort: "„Das kriege ich durch.“ In der Pause klopft jemand dreimal auf den Tisch, dann alle.", honorar: 0.2, ruf: 1, spaeter: { monate: 3, von: "Rolf Teske", betreff: "Der Rest kam pünktlich", text: "Im März war das Geld da, auf den Tag. Unsere besten zwei Gießer haben ein Angebot aus Bayern abgelehnt. Das wollte ich Ihnen sagen.", ruf: 1, geld: 0.2 } },
          { bis: 190, antwort: "Großer Jubel. Im Januar platzt die Rechnung für das Metall.", ruf: 1, spaeter: { monate: 2, von: "Hausbank", betreff: "Lastschrift geplatzt", text: "Feinguss Weber konnte im Januar das Material nicht bezahlen. Das Weihnachtsgeld hatte die Kasse geleert. Ihr Honorar wird nachverhandelt.", geld: -0.35, ruf: -1 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Sanierung
  {
    id: "turnaround-die-leute-am-tor",
    kind: "turnaround",
    person: { name: "Dr. Anton Haas", rolle: "Insolvenzverwalter", figur: "m2" },
    titel: "Achtzig Leute am Tor",
    lage: "Die Halle ist kalt, die Pressen stehen. Dr. Haas will bis Freitag ein Urteil: retten oder verkaufen, Stück für Stück. Draußen vor dem Tor wartet die Schicht.",
    vorab: "In der Gläubigerliste steht ein Autobauer. Ohne die Teile aus dieser Halle steht in neun Tagen auch dessen Band.",
    start: "halle",
    knoten: {
      halle: {
        art: "umsehen",
        text: "Du gehst durch die Halle. Für alles reicht das Licht nicht mehr.",
        zeit: 3,
        blicke: [
          { ort: "Presse 2", text: "Baujahr 2021, kaum Stunden. Allein 700.000 Euro wert.", merkt: "presse" },
          { ort: "Kalkulation im Meisterbüro", text: "Der größte Auftrag wird seit zwei Jahren unter den Kosten verkauft. Um 6 Prozent.", merkt: "preis" },
          { ort: "Die Leute am Tor", text: "„Wir haben auf zwei Monatslöhne verzichtet. Hat Ihnen das jemand gesagt?“ Nein.", merkt: "leute" },
          { ort: "Werkzeuglager", text: "Die Formen gehören dem Autobauer. Ohne sie kann er nirgends sonst fertigen lassen.", merkt: "formen" },
        ],
        dann: "urteil",
      },
      urteil: {
        art: "wahl",
        sagt: "„Zerlegen bringt den Gläubigern sicher zwei Millionen“, sagt Haas. „Haben Sie etwas Besseres?“",
        wege: [
          { text: "„Rufen Sie den Autobauer an. Seine Formen liegen hier, und in neun Tagen steht sein Band.“", nur: "vorab", antwort: "Haas wählt selbst. Nach elf Minuten legt er auf und sieht zehn Jahre jünger aus. „Sie zahlen vor.“", honorar: 0.35, ruf: 2, dann: "tor" },
          { text: "„6 Prozent mehr beim größten Auftrag, und die Halle verdient Geld.“", nur: "preis", antwort: "Er rechnet mit dem Finger auf dem staubigen Tisch. „So einfach?“ So einfach.", honorar: 0.2, ruf: 1, dann: "tor" },
          { text: "„Presse 2 verkaufen, damit drei Monate Luft gewinnen.“", nur: "presse", antwort: "Drei Monate sind besser als neun Tage. Der Käufer kommt am Montag.", honorar: 0.1, dann: "tor" },
          { text: "„Zerlegen. Alles andere ist Hoffnung.“", antwort: "Haas nickt und klappt die Mappe zu. Am Tor geht das Licht aus.", spaeter: { monate: 4, von: "Dr. Anton Haas", betreff: "Zu spät erfahren", text: "Der Autobauer hätte gezahlt, um sein Band zu retten. Er hat angerufen, als die Pressen schon verladen waren. Das hätten wir beide sehen müssen.", ruf: -2 } },
        ],
      },
      tor: {
        art: "wahl",
        sagt: "Haas schaut zum Tor. „Einer muss es ihnen sagen. Ich bin in so etwas nicht gut.“",
        wege: [
          { text: "Hinausgehen und mit den zwei Monatslöhnen anfangen", nur: "leute", antwort: "„Sie haben zwei Löhne gegeben. Die stehen jetzt oben auf der Liste.“ Jemand in der ersten Reihe weint, und es ist in Ordnung.", ruf: 2, spaeter: { monate: 5, von: "Dr. Anton Haas", betreff: "Das nächste Werk", text: "Die Halle läuft, und die Schicht fragt nach Ihnen. Ich habe hier noch eine zweite, in schlechterem Zustand.", auftrag: { titel: "Zweites Sanierungsgutachten", faktor: 1.4 } } },
          { text: "Hinausgehen und die Wahrheit in drei Sätzen sagen", antwort: "Kein Applaus. Aber alle gehen zur Umkleide statt nach Hause.", ruf: 1 },
          { text: "Haas eine E-Mail an alle schreiben lassen", antwort: "Die E-Mail kommt um 18:04 Uhr. Am Tor hat niemand Empfang.", ruf: -1 },
        ],
      },
    },
  },
  {
    id: "turnaround-der-sohn",
    kind: "turnaround",
    person: { name: "Kilian Rauch", rolle: "Juniorchef", figur: "m4" },
    titel: "Der Junior hat einen Plan",
    lage: "Kilian Rauch, 29, hat drei Nächte nicht geschlafen und 64 Folien gebaut. Er will die Firma seines Vaters zurückkaufen. Der Insolvenzverwalter gibt ihm zehn Minuten, mit dir als Prüfer.",
    vorab: "Du hast alle 64 Folien gelesen. Folie 51 ist die einzige, die zählt: drei Kunden mit unterschriebener Zusage.",
    start: "folien",
    knoten: {
      folien: {
        art: "wahl",
        sagt: "„Also, Folie eins, die Geschichte unseres Hauses …“ Der Verwalter schaut auf die Uhr.",
        wege: [
          { text: "„Kilian, springen Sie auf Folie 51.“", nur: "vorab", antwort: "Drei Unterschriften, 1,9 Millionen im Jahr. Der Verwalter legt die Uhr weg.", ruf: 1, merkt: "zusagen", dann: "geld" },
          { text: "„Vergessen Sie die Folien. Wer kauft bei Ihnen, und hat er unterschrieben?“", antwort: "Er wühlt in der Tasche und zieht drei zerknitterte Blätter heraus.", merkt: "zusagen", dann: "geld" },
          { text: "Ihn ausreden lassen", antwort: "Nach zehn Minuten ist er bei Folie 14. „Danke“, sagt der Verwalter. Das war es fast.", dann: "geld" },
        ],
      },
      geld: {
        art: "zahl",
        sagt: "„Ich habe 180.000 Euro. Mehr leiht mir niemand. Wie viel davon biete ich für die Firma?“",
        von: 20,
        bis: 180,
        schritt: 20,
        start: 180,
        einheit: "Tausend Euro",
        stufen: [
          { bis: 60, antwort: "Der Verwalter lacht nicht einmal. „Der Schrott bringt mehr.“", ruf: -1 },
          { bis: 120, antwort: "„Und der Rest?“ – „Ist der Lohn für die ersten zwei Monate.“ Der Verwalter streckt die Hand aus.", honorar: 0.2, ruf: 1, spaeter: { monate: 6, von: "Kilian Rauch", betreff: "Sechs Monate, und wir leben", text: "Ohne die 60.000, die ich behalten sollte, wären wir im zweiten Monat weg gewesen. Wir liefern jetzt an {firma}, zum Freundschaftspreis, so lange ich hier etwas zu sagen habe.", firma: { grossMargin: 0.02, axes: { finance: 4 } }, ruf: 1 } },
          { bis: 180, antwort: "Er bekommt den Zuschlag und umarmt dich. Auf dem Firmenkonto sind danach null Euro.", spaeter: { monate: 3, von: "Dr. Anton Haas", betreff: "Zweite Insolvenz Rauch", text: "Kein Geld für den ersten Lohn. Der junge Mann hat alles in den Kaufpreis gesteckt. Hat ihm das niemand gesagt?", ruf: -2 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Konzern
  {
    id: "corporate-drei-tueren",
    kind: "corporate",
    person: { name: "Stefan Krämer", rolle: "Einkauf, Brenner Konzern", figur: "m1" },
    titel: "Wer entscheidet hier eigentlich?",
    lage: "Vier Tage, drei Abteilungen und ein Pilotprojekt, das seit einem Jahr „kurz vor Start“ ist. {person} holt dich am Empfang ab und sagt im Aufzug: „Offiziell sind alle dafür.“",
    vorab: "Im Organigramm steht die Freigabe bei niemandem. Im Protokoll vom letzten Mai steht handschriftlich ein Name: Dr. Selma Aydin, Recht.",
    start: "tueren",
    knoten: {
      tueren: {
        art: "umsehen",
        text: "Vor der großen Runde kannst du noch an ein paar Türen klopfen.",
        zeit: 2,
        blicke: [
          { ort: "Recht, 4. Stock", text: "Dr. Aydin: „Mich hat nie jemand gefragt. Ich habe zwei Sätze zu ändern, dann ist es durch.“", merkt: "recht" },
          { ort: "IT, Untergeschoss", text: "„Wenn das kommt, machen wir es nachts und ohne Budget. Wie immer.“", merkt: "it" },
          { ort: "Vorstandssekretariat", text: "„Der Vorstand hat am Freitag eine Rede über Innovation. Ihm fehlt noch ein Beispiel.“", merkt: "rede" },
          { ort: "Kantine", text: "Linsensuppe. Am Nebentisch wettet jemand, dass der Pilot nie startet." },
        ],
        dann: "runde",
      },
      runde: {
        art: "wahl",
        sagt: "Elf Leute am Tisch. „Wir sollten das noch einmal grundsätzlich betrachten“, sagt jemand.",
        wege: [
          { text: "„Dr. Aydin hat zwei Sätze. Wenn wir die heute ändern, startet der Pilot am Montag.“", nur: "recht", antwort: "Alle schauen Dr. Aydin an. Sie hat die zwei Sätze schon ausgedruckt. {person} grinst in den Kaffee.", honorar: 0.3, ruf: 1, waerme: 12, dann: "danach" },
          { text: "„Der Vorstand braucht bis Freitag ein Beispiel für seine Rede. Wollen Sie eins sein?“", nur: "rede", antwort: "Plötzlich reden alle über Uhrzeiten statt über Grundsätze.", honorar: 0.2, waerme: 8, dann: "danach" },
          { text: "„Wer im Raum kann das heute entscheiden? Bitte die Hand heben.“", antwort: "Keine Hand. Dann lacht jemand, und dann reden zum ersten Mal alle ehrlich.", ruf: 1, dann: "danach" },
          { text: "Einen Zeitplan mit vier Phasen vorschlagen", antwort: "Großes Einverständnis. Der nächste Termin ist in sieben Wochen.", waerme: -4 },
        ],
      },
      danach: {
        art: "wahl",
        sagt: "{person} bringt dich zum Ausgang. „Sagen Sie mal, Sie haben doch selbst Beteiligungen. Wäre da nicht etwas für uns dabei?“",
        wege: [
          { text: "„Ja, aber das müssen Sie ausschreiben. Sonst schadet es uns beiden.“", antwort: "{person} nickt anerkennend. „Genau das wollte ich hören.“", waerme: 6, ruf: 1, spaeter: { monate: 4, von: "Brenner Konzern, Einkauf", betreff: "Ausschreibung entschieden", text: "Fünf Angebote, sauber verglichen. {firma} hat gewonnen, und niemand kann etwas dagegen sagen.", firma: { revenuePct: 0.09, topCustomer: 0.03 } } },
          { text: "„Ich schicke Ihnen heute Abend ein Angebot.“", antwort: "Das geht schnell. Vielleicht zu schnell.", merkt: "schnell", spaeter: { monate: 4, von: "Brenner Konzern, Compliance", betreff: "Interne Prüfung", text: "Ein Auftrag ohne Ausschreibung an die Firma des eigenen Beraters: Wir haben ihn gestoppt und {firma} für ein Jahr gesperrt.", firma: { revenuePct: -0.04, trust: -5 }, ruf: -2 } },
          { text: "„Heute bin ich nur für den Piloten hier.“", antwort: "Ein fester Händedruck, etwas länger als nötig.", waerme: 4 },
        ],
      },
    },
  },
  {
    id: "corporate-der-skeptiker",
    kind: "corporate",
    person: { name: "Dr. Selma Aydin", rolle: "Vorstand Recht, Brenner Konzern", figur: "f6" },
    titel: "Der Vorstand, der nichts glaubt",
    lage: "Vier Startups stellen sich vor. Dr. Aydin schreibt nicht mit. Nach dem dritten sagt sie laut: „Alles Spielzeug.“ Das vierte Team steht schon in der Tür.",
    vorab: "Letztes Jahr hat der Konzern 800.000 Euro an ein Startup verloren, das über Nacht verschwand. Aydin hat damals den Vertrag unterschrieben.",
    start: "spielzeug",
    knoten: {
      spielzeug: {
        art: "wahl",
        sagt: "„Nennen Sie mir einen Grund, warum ich Leuten vertrauen soll, die jünger sind als mein Auto.“",
        wege: [
          { text: "„Müssen Sie nicht. Zahlen Sie nur, was geliefert ist. Dann kann niemand mit 800.000 Euro verschwinden.“", nur: "vorab", antwort: "Sie legt den Stift hin. Zum ersten Mal an diesem Tag schaut sie dich an statt die Uhr.", ruf: 2, honorar: 0.2, dann: "stufen" },
          { text: "„Wer hat Sie denn schon einmal enttäuscht?“", antwort: "Ein sehr kurzer Blick. „800.000 Euro. Voriges Jahr.“ Jetzt weißt du, worum es geht.", merkt: "vorab", dann: "stufen" },
          { text: "„Weil Ihre Konkurrenz es schon tut.“", antwort: "„Dann soll sie.“ Das Argument hat sie heute schon viermal gehört.", dann: "stufen" },
        ],
      },
      stufen: {
        art: "zahl",
        sagt: "„Nehmen wir an, ich mache es. Wie viel zahle ich vor der ersten Lieferung?“",
        von: 0,
        bis: 100,
        schritt: 5,
        start: 50,
        einheit: "Prozent",
        stufen: [
          { bis: 5, antwort: "Das vierte Team rechnet kurz und schüttelt den Kopf. „Dann sind wir vor der Lieferung pleite.“" },
          { bis: 30, antwort: "„20 Prozent, der Rest gegen Beweis.“ Sie schreibt zum ersten Mal mit. Das Team nickt.", honorar: 0.15, ruf: 1, spaeter: { monate: 4, von: "Dr. Selma Aydin", betreff: "Geliefert", text: "Pünktlich, vollständig, und mein Auto ist immer noch älter. Ich möchte den Vertrag als Muster für den ganzen Konzern. Schreiben Sie ihn mit mir.", auftrag: { titel: "Mustervertrag für Startups", faktor: 1.3 } } },
          { bis: 100, antwort: "„Haben Sie mir gerade nicht zugehört?“ Die Runde ist beendet.", ruf: -1, honorar: -0.1 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Beirat auf Zeit
  {
    id: "board-der-senior",
    kind: "board",
    person: { name: "Wilhelm Lorenz", rolle: "Gründer, 78", figur: "m2" },
    titel: "Der Stuhl am Kopfende",
    lage: "Die Übergabe war im Januar. Heute, im dritten Beiratstag, sitzt Wilhelm Lorenz wieder am Kopfende. Seine Tochter Judith, die Geschäftsführerin, hat sich an die Seite gesetzt.",
    vorab: "Im Protokoll vom Januar steht: „Herr Lorenz senior scheidet aus dem Tagesgeschäft aus.“ Er hat seitdem 14 Bestellungen selbst unterschrieben.",
    start: "stuhl",
    knoten: {
      stuhl: {
        art: "wahl",
        sagt: "„Fangen wir an“, sagt der Senior. „Punkt eins: Ich habe die neue Lackieranlage gestoppt.“ Judith schaut auf ihre Hände.",
        wege: [
          { text: "„Herr Lorenz, würden Sie mit mir kurz den Platz tauschen?“", antwort: "Niemand atmet. Er sieht dich an, dann Judith, dann den Stuhl. Er steht auf.", ruf: 2, dann: "gang" },
          { text: "„14 Unterschriften seit Januar. Wer führt die Firma, laut Vertrag?“", nur: "vorab", antwort: "Er wird rot, Judith wird größer. „Meine Tochter“, sagt er schließlich, sehr leise.", honorar: 0.15, ruf: 1, dann: "gang" },
          { text: "„Frau Lorenz, warum wollten Sie die Anlage?“", antwort: "Sie redet erst zu dir, dann zu ihm. Es sind die besten fünf Minuten des Tages.", ruf: 1, dann: "gang" },
          { text: "„Dann gehen wir zu Punkt zwei.“", antwort: "Judith kündigt am Abend. Nicht dir, sondern ihrem Vater.", spaeter: { monate: 2, von: "Judith Lorenz", betreff: "Ich bin raus", text: "Ich habe gehofft, dass jemand am Tisch etwas sagt. Dafür waren Sie da. Ich gehe zur Konkurrenz.", ruf: -2 } },
        ],
      },
      gang: {
        art: "wahl",
        sagt: "In der Pause steht der Senior am Fenster. „Ich habe die Firma in einer Garage angefangen. Was mache ich montags?“",
        wege: [
          { text: "„Was konnten Sie immer besser als alle anderen?“", antwort: "„Lehrlinge“, sagt er sofort. Judith, die zugehört hat: „Die Lehrwerkstatt steht seit drei Jahren leer.“", honorar: 0.2, spaeter: { monate: 5, von: "Judith Lorenz", betreff: "Vater kommt jetzt um sechs", text: "Elf Lehrlinge, und keiner darf ihn Chef nennen. Die Lackieranlage läuft. Bitte bleiben Sie unserem Beirat erhalten.", ruf: 1, auftrag: { titel: "Beirat, zweites Jahr", faktor: 1.3 } } },
          { text: "„Reisen. Sie haben es sich verdient.“", antwort: "Er lächelt höflich. Am Montag steht er um sechs im Werk." },
          { text: "„Das muss Ihre Familie klären, nicht der Beirat.“", antwort: "„Die Familie redet nicht. Deshalb gibt es ja den Beirat.“", ruf: -1 },
        ],
      },
    },
  },
  {
    id: "board-das-testament",
    kind: "board",
    person: { name: "Judith Lorenz", rolle: "Geschäftsführerin", figur: "f6" },
    titel: "Drei Geschwister, eine Stimme zu wenig",
    lage: "Judith führt, ihre Brüder halten zusammen 60 Prozent. Heute wollen sie die Gewinne ausschütten, alle, 2,4 Millionen. Judith braucht das Geld für eine neue Linie.",
    vorab: "In der Satzung, §11: Mit einer Zweidrittelmehrheit wird ausgeschüttet. Die Brüder haben 60 Prozent. Es reicht nicht, und offenbar weiß es keiner.",
    start: "abstimmung",
    knoten: {
      abstimmung: {
        art: "wahl",
        sagt: "„Stimmen wir ab“, sagt der ältere Bruder und hebt schon die Hand.",
        wege: [
          { text: "„§11 verlangt zwei Drittel. Sie haben 60 Prozent.“", nur: "vorab", antwort: "Die Hand bleibt in der Luft. Der jüngere Bruder zieht die Satzung zu sich und liest, mit dem Finger auf der Zeile.", ruf: 1, honorar: 0.15, merkt: "recht", dann: "summe" },
          { text: "„Bevor die Hände oben sind: Wofür brauchen Sie das Geld?“", antwort: "Der Ältere will ein Boot. Der Jüngere sagt erst nichts, dann: „Ich bin geschieden. Ich muss das Haus auszahlen.“", merkt: "haus", ruf: 1, dann: "summe" },
          { text: "Schweigen, es ist ihre Firma", antwort: "Drei Hände, zwei dafür. Judith packt zusammen, ohne jemanden anzusehen.", spaeter: { monate: 5, von: "Judith Lorenz", betreff: "Die Linie steht jetzt woanders", text: "Ohne die neue Linie ging der Auftrag nach Polen. Und die Abstimmung war nicht einmal gültig. Haben Sie die Satzung gelesen?", ruf: -2 } },
        ],
      },
      summe: {
        art: "zahl",
        sagt: "Judith schaut dich an. „Machen Sie einen Vorschlag. Wie viel schütten wir aus?“",
        von: 0,
        bis: 2.4,
        schritt: 0.2,
        start: 1.2,
        einheit: "Millionen Euro",
        stufen: [
          { bis: 0.3, antwort: "„Dann verkaufe ich meine Anteile“, sagt der Jüngere. Er meint es ernst.", ruf: -1 },
          { bis: 1.1, antwort: "Das Haus ist bezahlt, die Linie auch, das Boot wird kleiner. Drei Hände gehen hoch, alle gleichzeitig.", honorar: 0.25, ruf: 1, spaeter: { monate: 5, von: "Judith Lorenz", betreff: "Die Linie läuft", text: "Und meine Brüder waren bei der Eröffnung. Beide. Für unsere Steuerung haben wir {firma} ausgewählt.", firma: { revenuePct: 0.06, topCustomer: -0.02 } } },
          { bis: 2.4, antwort: "Die Brüder sind zufrieden. Judith streicht auf ihrem Plan eine ganze Seite durch.", honorar: -0.05 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Podcast
  {
    id: "podcast-die-alte-geschichte",
    kind: "podcast",
    person: { name: "Nico Falk", rolle: "Moderation „Gründerzeit“", figur: "m3" },
    titel: "Minute 41",
    lage: "Vierzig Minuten lief es wie unter Freunden. Dann dreht Nico Falk ein Blatt um. „Ich habe mit jemandem gesprochen, der dich von früher kennt.“ Das rote Licht brennt weiter.",
    vorab: "Du hast drei alte Folgen gehört: Falk stellt die harte Frage immer in Minute 41. Wer ausweicht, wird nicht geschnitten.",
    start: "blatt",
    knoten: {
      blatt: {
        art: "wahl",
        sagt: "„Dein erster Mitarbeiter sagt, du hast ihn am Telefon entlassen. Am Geburtstag seiner Tochter. Stimmt das?“",
        wege: [
          { text: "„Ja. Es war falsch, und ich habe mich nie entschuldigt. Das hole ich heute nach.“", antwort: "Falk sagt sechs Sekunden lang nichts. Im Podcast ist das eine Ewigkeit.", ruf: 2, dann: "abspann" },
          { text: "„Minute 41. Ich habe mich gefragt, was es bei mir wird.“", nur: "vorab", antwort: "Er lacht laut. Dann wartet er, und jetzt musst du trotzdem antworten.", merkt: "witz", dann: "nochmal" },
          { text: "„Daran erinnere ich mich nicht.“", antwort: "„Er schon“, sagt Falk. Dann spielt er die Sprachnachricht ab.", ruf: -2, dann: "abspann" },
          { text: "„Das kommentiere ich nicht.“", antwort: "Er nickt und lässt die Stille drin. Man wird sie überall hören.", ruf: -1, dann: "abspann" },
        ],
      },
      nochmal: {
        art: "wahl",
        sagt: "„Gut vorbereitet. Aber stimmt es?“",
        wege: [
          { text: "„Ja. Und ich weiß sogar noch, wie die Tochter heißt.“", antwort: "Du nennst den Namen. Falk schaltet das Blatt um, auf dem die nächste Frage stand, und legt es weg.", ruf: 2, dann: "abspann" },
          { text: "„Fast. Es war der Tag danach.“", antwort: "„Das macht es besser?“, fragt er. Nein.", ruf: -1, dann: "abspann" },
        ],
      },
      abspann: {
        art: "wahl",
        sagt: "Das Licht geht aus. „Willst du noch etwas rausschneiden?“",
        wege: [
          { text: "„Nein. Lass alles drin.“", antwort: "Er schaut dich an, als hätte er die Frage noch nie so beantwortet bekommen.", ruf: 1, spaeter: { monate: 2, von: "Nico Falk", betreff: "1,2 Millionen", text: "Unsere meistgehörte Folge. Drei Bewerbungen für {firma} sind sogar hier bei uns gelandet, ich leite sie weiter.", firma: { team: 2, morale: 5, axes: { management: 4 } }, ruf: 1 } },
          { text: "„Minute 41 bitte.“", antwort: "Er schneidet sie heraus und erwähnt in der Anmoderation, dass du darum gebeten hast.", ruf: -1 },
        ],
      },
    },
  },
  {
    id: "podcast-die-wette",
    kind: "podcast",
    person: { name: "Nico Falk", rolle: "Moderation „Gründerzeit“", figur: "m3" },
    titel: "Eine Wette vor Zuhörern",
    lage: "Falk hat eine neue Rubrik: Jeder Gast gibt eine Prognose ab, mit Datum. In einem halben Jahr wird abgerechnet, öffentlich. Vor ihm liegt eine Kasse aus Blech.",
    vorab: "Du hast die Zahlen der Branche gelesen: Die letzten vier Jahre lag das Wachstum zwischen 3 und 6 Prozent.",
    start: "prognose",
    knoten: {
      prognose: {
        art: "zahl",
        sagt: "„Der deutsche Mittelstand, Umsatz in sechs Monaten. Wie viel Prozent plus? Und bitte kein ‚es kommt darauf an‘.“",
        von: -10,
        bis: 20,
        schritt: 1,
        start: 10,
        einheit: "Prozent",
        stufen: [
          { bis: -1, antwort: "„Ein Schwarzseher!“ Falk freut sich, das gibt Kommentare.", ruf: 1, spaeter: { monate: 6, von: "Nico Falk", betreff: "Abrechnung", text: "Plus 4 Prozent. Deine Prognose lief zehn Minuten lang als Klingelton durch die Folge.", ruf: -2 } },
          { bis: 7, antwort: "„Langweilig“, sagt er. „Also wahrscheinlich richtig.“", spaeter: { monate: 6, von: "Nico Falk", betreff: "Abrechnung", text: "Plus 4 Prozent. Du warst von elf Gästen am nächsten dran. Die Blechkasse gehört dir, und alle haben es gehört.", ruf: 2, geld: 0.5 } },
          { bis: 20, antwort: "„Das nenne ich Optimismus!“ Er schreibt die Zahl groß auf die Tafel.", ruf: 1, spaeter: { monate: 6, von: "Nico Falk", betreff: "Abrechnung", text: "Plus 4 Prozent. Du wolltest mehr. Die Zuhörer haben dir einen Glückskeks geschickt.", ruf: -1 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Nachhaltigkeit
  {
    id: "esg-der-stromzaehler",
    kind: "esg",
    person: { name: "Heiko Brandt", rolle: "Werkleiter, Kunststoffwerk Brandt", figur: "m5" },
    titel: "Halle 3 brummt",
    lage: "Niemand weiß, wie viel Strom die Maschinen brauchen. Heiko Brandt zuckt mit den Schultern: „Steht auf der Rechnung.“ Es ist Sonntag, die Produktion ruht. Halle 3 brummt trotzdem.",
    vorab: "Auf der Stromrechnung: Der Verbrauch am Sonntag ist fast so hoch wie am Montag.",
    start: "suche",
    knoten: {
      suche: {
        art: "umsehen",
        text: "Du gehst dem Brummen nach. Bald schließt der Pförtner ab.",
        zeit: 2,
        blicke: [
          { ort: "Druckluft", text: "Es zischt. An sieben Stellen, wenn man genau hinhört. Seit Jahren.", merkt: "luft" },
          { ort: "Trockner", text: "Alle vier laufen auf 80 Grad. Leer.", merkt: "trockner" },
          { ort: "Abfallcontainer", text: "Sortenreiner Kunststoff, der entsorgt wird. Der Nachbar kauft genau den ein.", merkt: "abfall" },
          { ort: "Büro", text: "Ein Ordner „Umwelt“. Darin ein einziges Blatt, von 2016." },
        ],
        dann: "chef",
      },
      chef: {
        art: "wahl",
        sagt: "„Und?“, fragt Brandt. „Ich brauche nur den Bericht. Hübsch, mit Blättern drauf.“",
        wege: [
          { text: "„Ihre Trockner heizen sonntags leere Luft. Schalten Sie sie jetzt ab, ich schreibe die Uhrzeit auf.“", nur: "trockner", antwort: "Er legt den Schalter selbst um. Das Brummen hört auf. „41.000 Euro im Jahr“, sagst du in die Stille.", honorar: 0.3, ruf: 1, dann: "bericht" },
          { text: "„Hören Sie das Zischen? Das sind sieben Lecks. Eine Dichtung kostet vier Euro.“", nur: "luft", antwort: "Er hört es zum ersten Mal seit Jahren. Danach kann er nicht mehr aufhören.", honorar: 0.2, ruf: 1, dann: "bericht" },
          { text: "„Ihren Abfall kauft der Nachbar. Gehen wir rüber.“", nur: "abfall", antwort: "Zwei Männer, die sich seit elf Jahren nicht grüßen, geben sich die Hand über einem Container.", honorar: 0.2, ruf: 1, dann: "bericht" },
          { text: "„Gern, mit Blättern drauf.“", antwort: "Der Bericht wird sehr hübsch.", spaeter: { monate: 4, von: "Prüfstelle", betreff: "Beanstandung", text: "Im Bericht des Kunststoffwerks Brandt stimmt keine einzige Zahl mit der Stromrechnung überein. Als Verfasser sind Sie genannt.", ruf: -2 } },
        ],
      },
      bericht: {
        art: "wahl",
        sagt: "„Schreiben Sie auch rein, dass wir das vorher nicht wussten?“ Es ist ihm unangenehm.",
        wege: [
          { text: "„Ja. Mit Datum und Schalter. Das ist der einzige Teil, den jemand liest.“", antwort: "Er überlegt. „Dann aber mit Foto vom Schalter.“", ruf: 1, spaeter: { monate: 4, von: "Heiko Brandt", betreff: "Der Schalter hängt gerahmt im Flur", text: "Drei Kunden haben den Bericht gelobt, wegen des Schalters. Meine Schwägerin hat ein größeres Werk und noch mehr Schalter.", auftrag: { titel: "Zweites Werk, zweiter Bericht", faktor: 1.6 } } },
          { text: "„Das lassen wir weg.“", antwort: "Er ist erleichtert. Der Bericht ist korrekt und wird nie wieder geöffnet." },
        ],
      },
    },
  },
  {
    id: "esg-der-zulieferer",
    kind: "esg",
    person: { name: "Petra Brandt", rolle: "Einkauf, Kunststoffwerk Brandt", figur: "f1" },
    titel: "Das zu billige Granulat",
    lage: "Petra Brandt zeigt dir stolz ihren neuen Lieferanten: 22 Prozent billiger, Zertifikat inklusive. Das Siegel auf dem Papier ist ein wenig unscharf.",
    vorab: "Du hast die Nummer des Siegels unterwegs nachgeschlagen. Sie gehört einer Käserei im Allgäu.",
    start: "siegel",
    knoten: {
      siegel: {
        art: "pruefen",
        text: "Sie reicht dir das Zertifikat. Welche Zeile macht dich stutzig?",
        zeilen: ["Aussteller: Institut für Werkstoffe, Aachen", "Geprüft nach der aktuellen Fassung der Norm", "Gültig vom 31. Februar an, drei Jahre", "Werk: Halle 2, Gewerbepark Süd", "Unterschrift: Leitung Prüflabor"],
        falsch: 2,
        richtig: { antwort: "„Der 31. … oh.“ Sie setzt sich auf einen Sack Granulat. 40 Tonnen davon liegen hinter ihr.", ruf: 1, merkt: "falsch", dann: "tonnen" },
        daneben: { antwort: "„Das habe ich auch erst gedacht, aber das passt“, sagt sie. Beim Hinausgehen fällt dein Blick doch noch auf das Datum: 31. Februar.", merkt: "falsch", dann: "tonnen" },
      },
      tonnen: {
        art: "wahl",
        sagt: "„Zwölf Tonnen sind schon verbaut. In Kinderstühlen.“ Sie flüstert fast.",
        wege: [
          { text: "„Heute noch testen lassen, und bis dahin geht kein Stuhl raus.“", antwort: "Das Labor arbeitet über Nacht. Das Granulat ist harmlos, der Lieferant trotzdem Geschichte.", honorar: 0.15, ruf: 1, spaeter: { monate: 3, von: "Petra Brandt", betreff: "Der andere hat nicht getestet", text: "Unser Konkurrent hatte denselben Lieferanten und musste 9.000 Stühle zurückrufen. Seine Kunden sind jetzt bei uns. Danke, von Herzen.", geld: 0.4, ruf: 1 } },
          { text: "„Rufen Sie die Kunden selbst an, bevor es jemand anderes tut.“", antwort: "Elf Anrufe. Beim vierten hört ihre Stimme auf zu zittern. Kein Kunde springt ab.", ruf: 2, tage: 1 },
          { text: "„Lieferant wechseln, und kein Wort darüber.“", antwort: "Sie nickt schnell. Zu schnell.", honorar: 0.2, spaeter: { monate: 3, von: "Verbraucherschutz", betreff: "Anhörung", text: "Eine Mitarbeiterin hat uns informiert, dass gefälschte Zertifikate bekannt waren und verschwiegen wurden. Ihr Name steht im Vermerk.", geld: -1.2, ruf: -3 } },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Firmenverkauf
  {
    id: "mna-der-letzte-prozentpunkt",
    kind: "mna",
    person: { name: "Eberhard Kling", rolle: "Verkäufer, 40 Jahre Firmenchef", figur: "m2" },
    titel: "Er will gar nicht verkaufen",
    lage: "Der Preis steht, der Notar hat die Urkunde vor sich. Eberhard Kling dreht seit zehn Minuten den Füller in der Hand. Der Käufer schaut auf die Uhr.",
    vorab: "In seinem Lebenslauf: 40 Jahre Firma, verwitwet, keine Kinder. Im Vertrag steht, dass der Firmenname nach einem Jahr verschwindet.",
    start: "fueller",
    knoten: {
      fueller: {
        art: "wahl",
        sagt: "„Der Preis ist noch zu niedrig“, sagt Kling. Es ist das dritte Mal, und jedes Mal war es ein anderer Grund.",
        wege: [
          { text: "„Es geht nicht um den Preis. Es geht um den Namen am Tor, oder?“", nur: "vorab", antwort: "Er legt den Füller hin. „Sie hat ihn gemalt. Meine Frau. 1984.“ Niemand sagt etwas.", ruf: 2, merkt: "name", dann: "kaeufer" },
          { text: "Um eine Pause bitten und mit ihm vor die Tür gehen", antwort: "Er raucht seit Jahren zum ersten Mal. „Wenn der Name weg ist, war ich nie da.“", merkt: "name", waerme: 3, dann: "kaeufer" },
          { text: "„Noch 200.000 Euro mehr, und Sie unterschreiben?“", antwort: "„Ja. Nein. Ich weiß nicht.“ Der Käufer klappt die Mappe zu.", dann: "kaeufer" },
          { text: "„Herr Kling, Sie haben es zugesagt.“", antwort: "Er unterschreibt. Dann steht er auf und geht, ohne jemandem die Hand zu geben.", honorar: 0.1, ruf: -1 },
        ],
      },
      kaeufer: {
        art: "wahl",
        sagt: "„Also, was braucht er?“, fragt der Käufer. „Ich habe um vier einen Flug.“",
        wege: [
          { text: "„Der Name bleibt am Tor, zehn Jahre. Das kostet Sie nichts und spart Ihnen einen Prozess.“", nur: "name", antwort: "„Wenn es weiter nichts ist.“ Kling unterschreibt mit einer Hand und wischt sich mit der anderen über das Gesicht.", honorar: 0.35, ruf: 1, spaeter: { monate: 4, von: "Eberhard Kling", betreff: "Das Tor ist frisch gestrichen", text: "Der Neue hat das Schild restaurieren lassen. Ein alter Freund von mir will auch verkaufen und fragt nur nach Ihnen.", auftrag: { titel: "Zweiter Firmenverkauf", faktor: 1.5 } } },
          { text: "„Ein halbes Jahr als Berater, zwei Tage die Woche.“", antwort: "Kling denkt nach. „Dienstag und Donnerstag.“ Der Käufer schreibt es dazu.", honorar: 0.15 },
          { text: "„Mehr Geld.“", antwort: "Der Käufer nimmt den Flug um vier.", honorar: -0.3, ruf: -1 },
        ],
      },
    },
  },
  {
    id: "mna-die-klausel",
    kind: "mna",
    person: { name: "Dr. Helena Vogt", rolle: "Kanzlei Vogt & Partner", figur: "f5" },
    titel: "Seite 61",
    lage: "Drei Uhr nachts, die vierte Fassung des Kaufvertrags. Dr. Vogt schiebt dir Seite 61 hin. „Die Gegenseite hat etwas geändert und nicht markiert. Ich finde es nicht mehr. Sie?“",
    vorab: "Du hast die dritte Fassung noch auf dem Schoß gehabt. Die Haftung des Verkäufers war dort auf 10 Prozent des Preises begrenzt.",
    start: "seite",
    knoten: {
      seite: {
        art: "pruefen",
        text: "Welche Zeile wurde heimlich geändert?",
        zeilen: ["Der Kaufpreis beträgt 8.400.000 Euro.", "Der Verkäufer haftet bis zur Höhe des vollen Kaufpreises.", "Ansprüche verjähren nach 18 Monaten.", "Der Verkäufer darf drei Jahre lang nicht im Wettbewerb arbeiten.", "Es gilt deutsches Recht."],
        falsch: 1,
        richtig: { antwort: "„Voller Kaufpreis!“ Sie ist hellwach. „In der letzten Fassung waren es 10 Prozent.“", honorar: 0.25, ruf: 1, merkt: "haftung", dann: "anruf" },
        daneben: { antwort: "Sie vergleicht Wort für Wort. „Nein, das stand schon so.“ Um vier findet sie es selbst: die Haftung.", dann: "anruf" },
      },
      anruf: {
        art: "wahl",
        sagt: "„8,4 Millionen Haftung für einen Mann von 69 Jahren. Was machen wir damit?“",
        wege: [
          { text: "„Um neun vor allen laut vorlesen. Und dann warten.“", antwort: "Der Anwalt der Gegenseite wird sehr rot. „Ein Versehen.“ Danach gibt er in drei anderen Punkten nach.", honorar: 0.2, ruf: 1, spaeter: { monate: 3, von: "Dr. Helena Vogt", betreff: "Er hat recht behalten", text: "Der Käufer wollte tatsächlich die volle Haftung ziehen, wegen eines undichten Dachs. Es blieb bei 10 Prozent. Der Verkäufer schickt Ihnen Wein. Ich schicke Ihnen das hier.", geld: 0.3, ruf: 1 } },
          { text: "„Jetzt anrufen. Drei Uhr nachts zeigt, dass wir es ernst meinen.“", antwort: "Es klingelt lange. Die Stimme am anderen Ende ist erschreckend wach. Sie haben auf euren Anruf gewartet." },
          { text: "„Still zurückändern und nicht markieren.“", antwort: "Sie sieht dich an. „Das machen wir hier nicht.“", ruf: -1 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Hauptrede
  {
    id: "keynote-die-erste-reihe",
    kind: "keynote",
    person: { name: "Carla Winter", rolle: "Programmleitung, Wirtschaftsgipfel", figur: "f6" },
    titel: "Eine Stunde vor der Rede",
    lage: "Carla Winter klopft an die Garderobe. In der ersten Reihe sitzt heute der Chef von Oststahl. Vor einer Stunde kam die Meldung: Er schließt zwei Werke. Deine Rede heißt „Verantwortung“.",
    vorab: "Du hast die Meldung im Wagen gelesen, auch den letzten Absatz: Oststahl zahlt im selben Jahr die höchste Dividende seiner Geschichte.",
    start: "garderobe",
    knoten: {
      garderobe: {
        art: "wahl",
        sagt: "„Sein Büro bittet Sie, das Thema auszulassen. Er ist unser größter Geldgeber.“ Es ist ihr peinlich.",
        wege: [
          { text: "„Sagen Sie ihm, dass ich es anspreche. Er soll es nicht erst im Saal erfahren.“", antwort: "Sie nickt langsam. „Das ist fair.“ Zehn Minuten später bleibt sein Platz trotzdem besetzt.", ruf: 1, merkt: "gewarnt", dann: "buehne" },
          { text: "„In Ordnung, ich lasse es aus.“", antwort: "Zweitausend Leute warten auf einen Satz, der nicht kommt. Du merkst es bei jeder Pause.", honorar: 0.2, ruf: -2 },
          { text: "„Das entscheide ich auf der Bühne.“", antwort: "„Bitte nicht“, sagt sie. Dann geht das Licht aus.", dann: "buehne" },
        ],
      },
      buehne: {
        art: "wahl",
        sagt: "Zweitausend Gesichter, die Presse links, er in der Mitte. Du legst das Manuskript weg.",
        wege: [
          { text: "„Zwei Werke schließen und die höchste Dividende der Geschichte: Beides ist erlaubt. Zusammen ist es eine Schande.“", nur: "vorab", antwort: "Drei Sekunden nichts. Dann steht die letzte Reihe auf, dann die davor. Er bleibt sitzen.", ruf: 4, spaeter: { monate: 3, von: "Betriebsrat Oststahl", betreff: "Ein Werk bleibt", text: "Nach Ihrer Rede ging es zwei Wochen durch alle Zeitungen. Ein Werk bleibt offen, 640 Leute. Oststahl bestellt bei Ihren Firmen nie wieder etwas, das sollten Sie wissen.", ruf: 2 } },
          { text: "„Hier vorn sitzt jemand, der heute etwas Schweres getan hat. Ich würde gern hören, warum.“", nur: "gewarnt", antwort: "Er steht auf. Ohne Mikrofon, ohne Zettel. Es wird das ehrlichste Gespräch, das diese Bühne je gesehen hat.", ruf: 3, spaeter: { monate: 3, von: "Büro des Vorsitzenden, Oststahl", betreff: "Persönlich", text: "Sie hätten mich zerlegen können. Stattdessen durfte ich reden. Wir vergeben einen Auftrag neu, und ich habe {firma} auf die Liste gesetzt.", firma: { revenuePct: 0.1, topCustomer: 0.04 } } },
          { text: "Über Verantwortung im Allgemeinen reden", antwort: "Freundlicher Applaus. In der Presse steht: „Eine Rede, die niemandem wehtat.“" },
        ],
      },
    },
  },
  {
    id: "keynote-der-versprecher",
    kind: "keynote",
    person: { name: "Tarek Mansour", rolle: "Wirtschaftsblatt", figur: "m6" },
    titel: "Das Zitat für morgen",
    lage: "Die Rede ist vorbei, der Applaus war lang. Am Bühnenrand wartet Tarek Mansour mit offenem Notizbuch. „Einen Satz brauche ich noch. Der kommt auf Seite eins.“",
    vorab: "Unterwegs hast du seine letzten drei Texte gelesen. Er kürzt gern: Aus „Wenn nichts passiert, wird es schwer“ wird „Es wird schwer“.",
    start: "satz",
    knoten: {
      satz: {
        art: "wahl",
        sagt: "„Sie haben gesagt, viele Firmen seien zu bequem. Welche meinen Sie?“",
        wege: [
          { text: "„Meine eigenen. Deshalb weiß ich, wovon ich rede.“", antwort: "Er schreibt, streicht, schreibt noch einmal. „Das ist besser als alles, was ich hatte.“", ruf: 2, dann: "freigabe" },
          { text: "Einen Satz sagen, den man nicht kürzen kann: „Bequem ist, wer fragt, wen ich meine.“", nur: "vorab", antwort: "Er lacht und klappt das Buch zu. „Sie haben mich gelesen.“", ruf: 2, dann: "freigabe" },
          { text: "Drei Namen nennen", antwort: "Er schreibt sehr sauber mit. Zu sauber.", ruf: 1, spaeter: { monate: 2, von: "Kanzlei Sturm", betreff: "Unterlassung", text: "Eine der drei Firmen verlangt Widerruf und Kosten. Ihr Satz stand auf Seite eins, ohne den Zusammenhang.", geld: -0.5, ruf: -1 } },
          { text: "„Das war allgemein gemeint.“", antwort: "Er klappt das Notizbuch zu. Auf Seite eins steht am nächsten Tag jemand anderes." },
        ],
      },
      freigabe: {
        art: "wahl",
        sagt: "„Wollen Sie den Text vor dem Druck sehen?“",
        wege: [
          { text: "„Nein. Schreiben Sie, was Sie gesehen haben.“", antwort: "Er sieht kurz überrascht aus. Der Text wird gut, und fair.", ruf: 1, spaeter: { monate: 3, von: "Tarek Mansour", betreff: "Porträt", text: "Die Redaktion möchte ein großes Porträt. Ich habe gesagt, dass Sie nicht gegenlesen wollen. Jetzt wollen es alle.", ruf: 2 } },
          { text: "„Nur mein Zitat, bitte.“", antwort: "„In Ordnung.“ Es kommt um 21 Uhr und stimmt Wort für Wort." },
          { text: "„Ja, den ganzen Text.“", antwort: "Er schickt ihn, du änderst elf Stellen, er druckt keine davon.", ruf: -1 },
        ],
      },
    },
  },
  // ------------------------------------------------------------------ Andere Kontinente
  {
    id: "fern-newyork",
    kind: "dd",
    stadt: "newyork",
    person: { name: "Evelyn Carter", rolle: "Hudson Pension Partners", figur: "f2" },
    titel: "Eine Milliarde, 41. Stock",
    lage: "Neun Leute, ein sehr langer Tisch, unten der Hudson. Evelyn Carter verwaltet die Renten von 300.000 Lehrerinnen und Lehrern. Sie will eine Milliarde in den deutschen Mittelstand stecken, in einem Jahr.",
    vorab: "Du hast es im Flugzeug überschlagen: Eine Milliarde in einem Jahr wären 40 Firmen. Es stehen aber nur etwa 25 gute im Jahr zum Verkauf.",
    start: "tisch",
    knoten: {
      tisch: {
        art: "wahl",
        sagt: "„Alle hier sagen mir, das sei ein großartiger Markt. Warum fühle ich mich nicht besser?“",
        wege: [
          { text: "„Weil es im Jahr nur 25 gute Firmen gibt und Sie 40 kaufen müssten. 15 davon wären schlecht.“", nur: "vorab", antwort: "Sie dreht sich zu den acht anderen um. „Warum steht das nicht in Ihren Unterlagen?“", honorar: 0.3, ruf: 2, dann: "tempo" },
          { text: "„Weil niemand hier jemals mit einem Gründer am Küchentisch saß.“", antwort: "Gelächter, dann Nachdenken. „Erzählen Sie mir von so einem Küchentisch.“", ruf: 1, dann: "tempo" },
          { text: "„Sie sollten sich besser fühlen. Die Zahlen sind hervorragend.“", antwort: "„Das war der neunte Mensch heute.“ Sie schaut auf den Fluss.", honorar: -0.1 },
        ],
      },
      tempo: {
        art: "zahl",
        sagt: "„Dann sagen Sie mir: Über wie viele Jahre verteile ich die Milliarde?“",
        von: 1,
        bis: 10,
        schritt: 1,
        start: 2,
        einheit: "Jahre",
        stufen: [
          { bis: 2, antwort: "„Das ist, was die anderen auch sagen.“ Ihr Blick wird wieder höflich." },
          { bis: 6, antwort: "Sie schreibt die Zahl auf und kreist sie ein. „Und wer sagt mir jedes Jahr, welche 25 die guten sind?“ Alle schauen dich an.", honorar: 0.25, ruf: 1, spaeter: { monate: 4, von: "Evelyn Carter", betreff: "Die erste der fünfundzwanzig", text: "Wir haben Ihre Empfehlung beschlossen. {firma} steht als erster Partner auf unserer Liste. Und Sie fliegen bitte noch einmal zu uns.", firma: { revenuePct: 0.08, trust: 5 }, auftrag: { titel: "Jahresgespräch im 41. Stock", faktor: 1.2 } } },
          { bis: 10, antwort: "„In zehn Jahren bin ich in Rente. Meine Lehrerinnen auch.“" },
        ],
      },
    },
  },
  {
    id: "fern-dubai",
    kind: "keynote",
    stadt: "dubai",
    person: { name: "Khalid Al Mansoori", rolle: "Staatsfonds", figur: "m6" },
    titel: "Der leere Platz neben dir",
    lage: "Nach der Eröffnungsrede wirst du zu einem Tisch geführt, an dem ein Platz frei ist. Daneben sitzt Khalid Al Mansoori, er entscheidet über mehr Geld als manche Regierung. Er schenkt dir selbst Kaffee ein.",
    vorab: "Du hast über die Etikette gelesen: Wer beim ersten Kaffee über Geld spricht, bekommt keinen zweiten.",
    start: "kaffee",
    knoten: {
      kaffee: {
        art: "wahl",
        sagt: "„Sie haben über Unternehmer gesprochen, die nicht verkaufen wollen. Mein Großvater war so einer.“",
        wege: [
          { text: "„Was hat er gemacht?“", antwort: "„Perlen. Dann kam Japan mit der Zuchtperle, und in fünf Jahren war alles vorbei.“ Er erzählt eine halbe Stunde. Dann schenkt er nach.", ruf: 1, merkt: "zweiter", dann: "zweiter" },
          { text: "Den Kaffee trinken, warten und zuhören", nur: "vorab", antwort: "Er lächelt über die Tasse. Der zweite Kaffee kommt, ohne dass er gefragt hat.", ruf: 1, merkt: "zweiter", dann: "zweiter" },
          { text: "„Ich habe eine Firma, die perfekt zu Ihrem Fonds passt.“", antwort: "„Meine Leute werden sich melden.“ Seine Leute melden sich nicht." },
        ],
      },
      zweiter: {
        art: "wahl",
        sagt: "„Was hätten Sie meinem Großvater geraten? Vorher, meine ich.“",
        wege: [
          { text: "„Einen kleinen Teil in das zu stecken, was ihn umbringen kann.“", antwort: "Er stellt die Tasse sehr langsam ab. „Das machen wir seit zwanzig Jahren. Sie sind der Erste, der es so sagt.“", ruf: 2, spaeter: { monate: 4, von: "Büro Al Mansoori", betreff: "Eine Einladung und ein Auftrag", text: "Seine Exzellenz erinnert sich an den Satz mit dem Großvater. Er möchte, dass {firma} ein Projekt am Golf übernimmt.", firma: { revenuePct: 0.12, topCustomer: 0.04 } } },
          { text: "„Rechtzeitig zu verkaufen.“", antwort: "„Das hat ihm damals auch jemand geraten. Er hat ihn hinausgeworfen.“ Er lacht, und du lachst mit.", ruf: 1 },
          { text: "„Dagegen kann man nichts tun.“", antwort: "„Doch“, sagt er freundlich. Das Gespräch ist zu Ende." },
        ],
      },
    },
  },
  {
    id: "fern-singapur",
    kind: "board",
    stadt: "singapur",
    person: { name: "Grace Tan", rolle: "Älteste Tochter, Reederei Tan & Söhne", figur: "f5" },
    titel: "Tan & Söhne",
    lage: "Vier Geschwister, 31 Schiffe, kein Testament. Die Söhne sitzen vorn, Grace Tan sitzt hinten. Sie führt die Reederei seit elf Jahren. Auf dem Schild vor ihr steht „Assistenz“.",
    vorab: "Im Jahresbericht hast du nach Unterschriften gesucht: Alle 212 Charterverträge der letzten elf Jahre tragen dieselbe. G. Tan.",
    start: "schild",
    knoten: {
      schild: {
        art: "wahl",
        sagt: "„Wir haben Sie geholt, um unter uns dreien die Leitung zu verteilen“, sagt der älteste Bruder.",
        wege: [
          { text: "„212 Verträge, eine Unterschrift. Warum sitzt sie hinten?“", nur: "vorab", antwort: "Man hört die Klimaanlage. Der jüngste Bruder steht auf, nimmt seinen Stuhl und stellt ihn neben Grace.", ruf: 2, honorar: 0.2, dann: "loesung" },
          { text: "„Ich möchte erst mit jedem von Ihnen allein sprechen. Mit allen vieren.“", antwort: "Drei Gespräche dauern zehn Minuten. Das vierte dauert drei Stunden, und danach weißt du alles.", tage: 1, ruf: 1, dann: "loesung" },
          { text: "Einen Plan für drei Brüder vorschlagen", antwort: "Er wird einstimmig angenommen. Grace schreibt das Protokoll.", spaeter: { monate: 4, von: "Reederei Tan & Söhne", betreff: "Vier Schiffe liegen fest", text: "Frau Tan hat uns verlassen und eine eigene Reederei gegründet. Mit ihr gingen 140 der 212 Verträge. Wir hätten uns einen Hinweis gewünscht.", ruf: -3 } },
        ],
      },
      loesung: {
        art: "wahl",
        sagt: "Grace Tan spricht zum ersten Mal. „Ich will niemandem etwas wegnehmen. Aber ich will nicht mehr Assistenz heißen.“",
        wege: [
          { text: "„Sie führen, Ihre Brüder beaufsichtigen. Und das Schild am Haus wird neu gemacht.“", antwort: "„Tan & Geschwister“, sagt der Jüngste. Der Älteste schweigt lange. Dann nickt er.", honorar: 0.3, ruf: 2, spaeter: { monate: 5, von: "Grace Tan", betreff: "32 Schiffe", text: "Das zweiunddreißigste ist getauft. Es heißt nicht nach meinem Vater. {firma} liefert die Ausrüstung für die nächsten vier.", firma: { revenuePct: 0.1, topCustomer: 0.03 } } },
          { text: "„Teilen Sie die Flotte durch vier.“", antwort: "Gerecht, und das Ende der Reederei. Alle vier wissen es.", honorar: -0.1 },
          { text: "„Gründen Sie neu. Allein.“", antwort: "Sie lächelt ganz kurz. Die Brüder haben es auch gehört.", ruf: 1, honorar: -0.2 },
        ],
      },
    },
  },
  {
    id: "fern-tokio",
    kind: "talk",
    stadt: "tokio",
    person: { name: "Kenji Watanabe", rolle: "Handelshaus Marunouchi", figur: "m3" },
    titel: "Sein Schweigen dauert elf Sekunden",
    lage: "Nach dem Vortrag eine Reihe von Verbeugungen, dann ein kleiner Raum mit Kenji Watanabe und zwei Tassen Tee. Du hast ihm eine Zusammenarbeit vorgeschlagen. Er sagt nichts. Du zählst die Sekunden.",
    vorab: "Im Reiseführer für Geschäftsleute stand ein Satz, den du unterstrichen hast: „Wer das Schweigen bricht, macht das erste Zugeständnis.“",
    start: "schweigen",
    knoten: {
      schweigen: {
        art: "wahl",
        sagt: "Watanabe schaut in seine Tasse. Neun. Zehn. Elf.",
        wege: [
          { text: "Weiter schweigen", antwort: "Bei Sekunde 24 hebt er den Kopf. „Sie hatten einen guten Lehrer“, sagt er auf Deutsch.", ruf: 2, merkt: "geduld", dann: "karte" },
          { text: "„Wir könnten auch beim Preis noch etwas tun.“", antwort: "Er verbeugt sich leicht. Du hast gerade mit dir selbst verhandelt.", honorar: -0.15, dann: "karte" },
          { text: "„Habe ich etwas Falsches gesagt?“", antwort: "„Nein, nein.“ Er lächelt. Jetzt ist es höflich, und das ist schlechter.", dann: "karte" },
        ],
      },
      karte: {
        art: "wahl",
        sagt: "Zum Abschied reicht er dir seine Karte, mit beiden Händen.",
        wege: [
          { text: "Mit beiden Händen nehmen, lesen und eine Frage zum Namen stellen", antwort: "Das Zeichen bedeutet „Fähre“. Sein Urgroßvater hat Leute über den Fluss gebracht. Er bleibt noch eine Stunde.", ruf: 1, spaeter: { monate: 5, von: "Kenji Watanabe", betreff: "Eine Fähre", text: "Wir haben lange überlegt, wie es sich gehört. Unser Haus vertreibt {firma} ab dem Frühjahr in Japan.", firma: { revenuePct: 0.11, topCustomer: -0.02 }, ruf: 1 } },
          { text: "Einstecken und deine eigene geben", antwort: "Er sieht zu, wie seine Karte in deiner Hosentasche verschwindet." },
          { text: "Ein Foto davon machen, damit nichts verloren geht", antwort: "Praktisch gedacht. Der Assistent schaut zu Boden.", ruf: -1 },
        ],
      },
    },
  },
];
