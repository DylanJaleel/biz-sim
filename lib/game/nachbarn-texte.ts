import type { HausId } from "./wohnen";

// Wer in der Nähe deiner Häuser wohnt und was an den Abenden mit ihnen passiert. Nur Text und Zahlen;
// die Regeln stehen in nachbarn.ts. Am zweiten Abend wissen sie noch, was du am ersten getan hast.

/** Was jemand für dich tut, wenn ihr euch gut kennt. */
export type Gabe = "firma" | "kaeufer" | "kontakt" | "standort" | "kunde" | "grosskunde" | "junge" | "technik" | "leute";

export interface Folge {
  /** Monate, bis sie eintritt. */
  in: number;
  text: string;
  naehe?: number;
  ruf?: number;
  geld?: number;
}

export interface NachbarWahl {
  label: string;
  /** Was es kostet und was es bringen kann, bevor man wählt. */
  text: string;
  antwort: string;
  naehe: number;
  geld?: number;
  ruf?: number;
  /** Was der Abend mit deiner Form macht. */
  form?: number;
  /** Tritt sicher ein, oder mit `chance` die erste und sonst die zweite. */
  folge?: Folge | { chance: number; gut: Folge; schlecht: Folge };
}

export interface NachbarAbend {
  /** Einstieg am zweiten Abend, je nachdem, was du am ersten gewählt hast. */
  auftakt?: [string, string, string];
  frage: string;
  wahl: [NachbarWahl, NachbarWahl, NachbarWahl];
}

export interface NachbarDef {
  id: string;
  haus: HausId;
  name: string;
  female: boolean;
  rolle: string;
  /** Womit die Person dir helfen kann, wenn ihr euch gut kennt. */
  kann: string;
  gabe: Gabe;
  abende: [NachbarAbend, NachbarAbend];
}

export const NACHBARN: NachbarDef[] = [
  {
    id: "merkens",
    haus: "stadt",
    name: "Henriette Merkens",
    female: true,
    rolle: "Aufsichtsrätin einer Kölner Privatbank",
    kann: "Kennt jeden, der in Köln entscheidet, und stellt dich vor",
    gabe: "kontakt",
    abende: [
      {
        frage: "„Unsere Philharmonie verliert ihren Hauptsponsor. 40.000 € fehlen, und am Freitag geht das Programm in Druck. Ich frage nicht gern, aber ich frage Sie.“",
        wahl: [
          { label: "Die 40.000 € übernehmen", text: "Kostet 40.000 €. Dein Name steht im Programm", antwort: "Sie notiert etwas in ein kleines Buch. „Das vergesse ich nicht.“", naehe: 22, geld: -40_000, folge: { in: 3, text: "Das Programmheft der Philharmonie ist da. Auf Seite zwei steht dein Name, und in der Pause sprechen dich drei Leute darauf an.", ruf: 1 } },
          { label: "Zwei weitere Geldgeber suchen", text: "Kostet 10.000 € und Mühe. Klappt es nicht, stehst du schlecht da", antwort: "„Mutig. Ich verlasse mich auf Sie.“", naehe: 12, geld: -10_000, folge: { chance: 0.6, gut: { in: 1, text: "Deine beiden Geldgeber haben zugesagt. Henriette Merkens schreibt: „Geld geben können viele. Leute zusammenbringen können wenige.“", naehe: 18 }, schlecht: { in: 1, text: "Einer deiner beiden Geldgeber ist abgesprungen. Die Philharmonie musste ein Konzert streichen, und Henriette Merkens weiß, wer zugesagt hatte.", naehe: -14 } } },
          { label: "Offen absagen", text: "Kostet nichts. Sie schätzt klare Worte, aber die Lücke bleibt", antwort: "„Danke für die ehrliche Antwort. Die meisten melden sich einfach nicht mehr.“", naehe: 4 },
        ],
      },
      {
        auftakt: ["„Das Konzert war ausverkauft. Heute frage ich nichts, heute erzähle ich Ihnen etwas.“", "„Ich habe gesehen, wie Sie arbeiten. Deshalb erzähle ich Ihnen das.“", "„Sie haben damals Nein gesagt. Genau deshalb komme ich jetzt zu Ihnen.“"],
        frage: "Ihr Haus prüft gerade den Kredit eines Unternehmers, den du kennst. Sie nennt keinen Namen, aber du weißt sofort, wer gemeint ist. „Was halten Sie von ihm?“",
        wahl: [
          { label: "Sagen, was du wirklich denkst", text: "Sie wird es nutzen. Er könnte erfahren, von wem es kam", antwort: "Sie hört lange zu und stellt nur eine einzige Frage.", naehe: 18, folge: { chance: 0.7, gut: { in: 2, text: "Henriette Merkens dankt dir. Die Bank hat den Kredit mit mehr Sicherheiten vergeben, und dein Name ist nie gefallen.", naehe: 8 }, schlecht: { in: 2, text: "Der Unternehmer weiß, dass du über ihn gesprochen hast. In Köln macht das die Runde.", ruf: -2 } } },
          { label: "Nur sagen, was öffentlich ist", text: "Sicher für alle. Sie hatte sich mehr erhofft", antwort: "„Das hätte ich auch im Register gefunden.“ Sie lächelt trotzdem.", naehe: 7 },
          { label: "Das Gespräch abbrechen", text: "Kostet dich den Abend. Zeigt, dass Geheimes bei dir geheim bleibt", antwort: "Es wird kurz still. Dann nickt sie. „Gut. Dann kann man Ihnen auch etwas anvertrauen.“", naehe: 14 },
        ],
      },
    ],
  },
  {
    id: "vandenberg",
    haus: "stadt",
    name: "Götz Vandenberg",
    female: false,
    rolle: "Bauunternehmer in dritter Generation",
    kann: "Hört als Erster, wenn im Rheinland eine Firma verkauft wird",
    gabe: "firma",
    abende: [
      {
        frage: "„Ihre neue Gartenmauer steht 40 Zentimeter auf meinem Grundstück. Der Architekt hat sich vermessen. Was machen wir jetzt?“",
        wahl: [
          { label: "Abreißen und neu bauen", text: "Kostet 28.000 €. Die Sache ist danach sauber", antwort: "„Das hat mein Vater auch immer gesagt: Grenze ist Grenze.“ Er schickt dir seine eigenen Leute.", naehe: 20, geld: -28_000 },
          { label: "Ihm den Streifen abkaufen", text: "Kostet 15.000 €. Er könnte sich gedrängt fühlen", antwort: "Er überlegt länger, als dir lieb ist, und schlägt dann ein.", naehe: 9, geld: -15_000 },
          { label: "Auf den Architekten verweisen", text: "Kostet nichts, dauert Monate und läuft über Anwälte", antwort: "„So. Der Architekt also.“ Er trinkt aus und geht.", naehe: -8, folge: { in: 4, text: "Die Versicherung des Architekten hat gezahlt. Götz Vandenberg grüßt wieder, aber nur kurz.", naehe: 6 } },
        ],
      },
      {
        auftakt: ["„Die Mauer steht. Und zwar da, wo sie hingehört.“ Er hat eine Flasche Kölsch mitgebracht.", "„Der Streifen war mir egal. Wie Sie gefragt haben, war mir nicht egal.“", "„Reden wir nicht mehr über die Mauer.“"],
        frage: "Seine Tochter will die Baufirma übernehmen, sein Sohn erwartet es. „Sie haben doch dauernd mit Nachfolgen zu tun. Wem gebe ich sie?“",
        wahl: [
          { label: "Der Tochter, und zwar ganz", text: "Klare Führung. Den Sohn verlierst du damit als Freund", antwort: "Er schaut lange in den Garten. „Das wusste ich eigentlich.“", naehe: 16, folge: { in: 5, text: "Die Tochter führt jetzt die Baufirma und hat den ersten Großauftrag gewonnen. Götz Vandenberg sagt jedem, von wem der Rat kam.", naehe: 10, ruf: 1 } },
          { label: "Beiden je zur Hälfte", text: "Friede am Tisch. Bei Streit blockieren sie sich", antwort: "„Gerecht“, sagt er. Überzeugt klingt er nicht.", naehe: 8, folge: { chance: 0.35, gut: { in: 6, text: "Tochter und Sohn von Götz Vandenberg haben sich aufgeteilt: sie Bau, er Kunden. Es funktioniert.", naehe: 10 }, schlecht: { in: 6, text: "Die Geschwister Vandenberg sprechen nur noch über Anwälte miteinander. Der Vater erinnert sich an deinen Rat.", naehe: -12 } } },
          { label: "Eine Fremdgeschäftsführung empfehlen", text: "Sachlich richtig. In der Familie hört das niemand gern", antwort: "„Ein Fremder im Büro meines Großvaters?“ Er lacht, aber er denkt darüber nach.", naehe: 6 },
        ],
      },
    ],
  },
  {
    id: "wittgen",
    haus: "land",
    name: "Alrun von Wittgen",
    female: true,
    rolle: "Führt einen Forstbetrieb mit 900 Hektar",
    kann: "Ihre Familie ist an einem Dutzend Betrieben beteiligt und empfiehlt dich weiter",
    gabe: "firma",
    abende: [
      {
        frage: "„Drei Ihrer Pferde standen heute früh in meiner Schonung. 200 junge Eichen sind hin. Ich habe sie selbst gepflanzt.“",
        wahl: [
          { label: "Den Schaden zahlen und mitpflanzen", text: "Kostet 9.000 €, einen kalten Samstag und 12 Form", antwort: "Am Samstag steht ihr beide im Matsch. Beim zwanzigsten Loch duzt sie dich.", naehe: 24, geld: -9_000, form: -12 },
          { label: "Das Doppelte überweisen", text: "Kostet 18.000 €, aber keine Zeit", antwort: "„Bäume wachsen nicht schneller, wenn man mehr bezahlt.“ Sie nimmt das Geld trotzdem.", naehe: 8, geld: -18_000 },
          { label: "Die Versicherung einschalten", text: "Kostet nichts. Sie wartet dann auf ein Gutachten", antwort: "„Ein Gutachten. Natürlich.“", naehe: -5 },
        ],
      },
      {
        auftakt: ["„Unsere Eichen sind angewachsen. Fast alle.“", "„Ich habe von Ihrem Geld neu gepflanzt. Man sieht schon etwas.“", "„Das Gutachten kam nach vier Monaten. Reden wir über etwas anderes.“"],
        frage: "Ein Investor will auf dem Hügel zwischen euren Grundstücken acht Windräder bauen. Er braucht euch beide. Für dich wären das 60.000 € im Jahr. „Ich will es nicht. Aber es geht nur zu zweit.“",
        wahl: [
          { label: "Gemeinsam ablehnen", text: "Du verzichtest auf 60.000 € im Jahr. Dafür steht sie danach fest an deiner Seite", antwort: "Sie gibt dir die Hand, wie man es hier bei einem Kauf macht.", naehe: 24 },
          { label: "Weniger Räder, weiter weg", text: "Bringt 30.000 €. Du musst sie überzeugen", antwort: "Ihr sitzt bis Mitternacht über der Karte.", naehe: 8, folge: { chance: 0.6, gut: { in: 3, text: "Vier Windräder, hinter dem Kamm, von keinem Fenster zu sehen. Alrun von Wittgen hat unterschrieben. Deine erste Pacht ist da.", geld: 30_000, naehe: 8 }, schlecht: { in: 3, text: "Der Investor ist abgesprungen, vier Räder waren ihm zu wenig. Übrig bleibt ein Abend mit viel Papier.", naehe: 2 } } },
          { label: "Zustimmen", text: "Bringt sofort 60.000 €. Sie wird jeden Tag darauf schauen", antwort: "„Dann weiß ich Bescheid.“", naehe: -18, geld: 60_000 },
        ],
      },
    ],
  },
  {
    id: "terbrueck",
    haus: "land",
    name: "Konrad Terbrück",
    female: false,
    rolle: "Inhaber eines Maschinenbauers mit 1.400 Leuten",
    kann: "Kauft selbst Firmen und zahlt für gute etwas mehr",
    gabe: "kaeufer",
    abende: [
      {
        frage: "Er ist auf der Jagd gestürzt und sitzt mit Gips an deinem Tisch. „Mein Aufsichtsrat weiß es noch nicht. Der Arzt sagt sechs Wochen, und am Montag kommt der größte Kunde.“",
        wahl: [
          { label: "Ihm zur Ehrlichkeit raten", text: "Schützt ihn vor Gerüchten. Der Montag wird schwer", antwort: "Er ruft noch von deinem Kamin aus den Vorsitzenden an.", naehe: 16, folge: { in: 1, text: "Konrad Terbrücks Kunde hat verlängert. „Ein Chef mit Gips, der Klartext redet, ist mir lieber als einer ohne“, soll er gesagt haben.", naehe: 8 } },
          { label: "Den Kunden für ihn empfangen", text: "Kostet dich einen Vormittag und 3.000 €. Geht es schief, war es deine Idee", antwort: "„Das würden Sie tun?“ Er wirkt zum ersten Mal müde.", naehe: 14, geld: -3_000, folge: { chance: 0.65, gut: { in: 1, text: "Der Kunde von Konrad Terbrück hat sich bei dir im Wohnzimmer wohler gefühlt als im Werk. Der Vertrag ist verlängert.", naehe: 14, ruf: 1 }, schlecht: { in: 1, text: "Der Kunde wollte wissen, warum ein Fremder für Konrad Terbrück spricht. Der Vertrag läuft nur noch ein Jahr.", naehe: -10 } } },
          { label: "Ihm Ruhe verordnen", text: "Freundlich gemeint. Hilft ihm am Montag nicht", antwort: "„Ruhe. Ja, ja.“ Er schaut auf sein Telefon.", naehe: 5 },
        ],
      },
      {
        auftakt: ["„Der Gips ist ab. Und der Aufsichtsrat vertraut mir mehr als vorher.“", "„Ich habe nicht vergessen, wer an dem Montag in der Tür stand.“", "„Ruhe hatte ich keine. Aber den Rat war er wert.“"],
        frage: "„Ich habe 200 Millionen in der Kasse und keine Idee mehr. Meine Bank sagt: Aktien zurückkaufen. Was würden Sie tun?“",
        wahl: [
          { label: "Firmen kaufen, die ihm fehlen", text: "Vielleicht auch einmal eine von deinen. Er merkt, dass du etwas davon hast", antwort: "„Sie sagen das nicht ganz uneigennützig.“ Er grinst. „Aber Sie sagen es mir ins Gesicht.“", naehe: 18 },
          { label: "In die eigenen Werke stecken", text: "Ein Rat ohne eigenen Vorteil", antwort: "Er zeichnet auf die Serviette, wo die neue Halle stehen könnte.", naehe: 15, folge: { in: 8, text: "Konrad Terbrück hat die neue Halle eröffnet. Er hat dir ein Foto der Serviette geschickt, gerahmt.", naehe: 8 } },
          { label: "Der Bank zustimmen", text: "Bequem. Dafür hätte er dich nicht fragen müssen", antwort: "„Hm.“ Das Gespräch wandert zum Wetter.", naehe: 2 },
        ],
      },
    ],
  },
  {
    id: "roux",
    haus: "provence",
    name: "Solange Roux",
    female: true,
    rolle: "Parfümeurin, belieferte lange die großen Häuser in Paris",
    kann: "Öffnet dir in Frankreich Türen, vor denen andere warten",
    gabe: "standort",
    abende: [
      {
        frage: "Sie stellt drei Fläschchen auf den Tisch. „Drei Entwürfe für einen Kunden. Er bezahlt nur einen. Welcher ist es? Und bitte keine Höflichkeit.“",
        wahl: [
          { label: "Der erste: gefällig und leicht", text: "Den würden die meisten kaufen", antwort: "„Ja. Den würden alle kaufen und niemand behalten.“", naehe: 7 },
          { label: "Der dritte: rau, fast unangenehm", text: "Mutig. Sie könnte dich für einen Angeber halten", antwort: "Sie sieht dich zum ersten Mal richtig an. „Der ist für meinen Mann. Er ist im Frühjahr gestorben.“", naehe: 22 },
          { label: "Zugeben, dass du nichts davon verstehst", text: "Ehrlich. Der Abend verliert seinen Faden", antwort: "„Endlich einmal jemand.“ Sie erklärt dir eine Stunde lang, was eine Herznote ist.", naehe: 16 },
        ],
      },
      {
        auftakt: ["„Der Kunde hat den ersten genommen. Sie hatten recht, leider.“", "„Der dritte wird jetzt produziert. 300 Flaschen, mehr nicht.“ Eine steht vor dir.", "„Heute riechen Sie. Ich habe es Ihnen ja beigebracht.“"],
        frage: "Ein Konzern bietet 4 Millionen für ihren Namen. Sie dürfte dann nie wieder unter ihm arbeiten. „Ich bin 71. Sagen Sie etwas.“",
        wahl: [
          { label: "Verkaufen und das Leben genießen", text: "Sicheres Geld. Es ist ihr Name", antwort: "Sie dreht das Glas in der Hand. „Vielleicht.“", naehe: 6 },
          { label: "Den Namen nur verpachten", text: "Weniger Geld, dafür bleibt er ihrer. Du müsstest ihr einen Anwalt zahlen: 12.000 €", antwort: "„Verpachten. Das hat mir niemand gesagt.“ Sie steht auf und umarmt dich.", naehe: 22, geld: -12_000, folge: { in: 4, text: "Solange Roux hat ihren Namen für zehn Jahre verpachtet und bekommt Geld für jede Flasche. In Grasse erzählt man sich, wer ihr den Rat gab.", naehe: 8, ruf: 1 } },
          { label: "Fragen, was sie morgen tun will", text: "Du gibst keinen Rat. Vielleicht braucht sie genau das", antwort: "Sie schweigt lange. „Arbeiten“, sagt sie dann. „Ich will arbeiten.“", naehe: 17 },
        ],
      },
    ],
  },
  {
    id: "marchetti",
    haus: "provence",
    name: "Luc Marchetti",
    female: false,
    rolle: "Früher Handelschef eines Weltkonzerns, heute Olivenbauer",
    kann: "Bringt deine Firmen in Regale, in die sie sonst nicht kommen",
    gabe: "kunde",
    abende: [
      {
        frage: "„Der Fluss ist halb leer. Wenn Sie Ihren Pool füllen, bekommen meine Oliven im August kein Wasser. Erlaubt ist es Ihnen.“",
        wahl: [
          { label: "Den Pool diesen Sommer leer lassen", text: "Kostet 6 Form: kein Schwimmen, und deine Gäste werden fragen", antwort: "„Das hat hier noch keiner getan, der ein Tor vor dem Haus hat.“", naehe: 22, form: -6 },
          { label: "Wasser mit Tankwagen kommen lassen", text: "Kostet 7.500 €. Beide haben, was sie brauchen", antwort: "Er zuckt mit den Schultern. „Auch eine Lösung.“", naehe: 12, geld: -7_500 },
          { label: "Den Pool füllen", text: "Dein gutes Recht", antwort: "„Wie gesagt. Erlaubt ist es.“", naehe: -14, folge: { in: 2, text: "Luc Marchetti hat einen Teil seiner Ernte verloren. Im Dorfladen wird es still, wenn du hereinkommst.", ruf: -1 } },
        ],
      },
      {
        auftakt: ["Er bringt fünf Liter Öl mit. „Von den Bäumen, die Ihr Wasser getrunken haben.“", "„Die Tankwagen haben die halbe Straße geweckt. Die Oliven sagen trotzdem danke.“", "Er setzt sich weit weg von dir."],
        frage: "„30 Jahre habe ich entschieden, was in Europa im Regal steht. Wollen Sie wissen, warum die meisten guten Produkte scheitern?“",
        wahl: [
          { label: "Zuhören und mitschreiben", text: "Kostet nichts. Er redet bis nach Mitternacht", antwort: "„Sie sind zu billig“, sagt er. „Und niemand weiß, wen man anruft, wenn etwas kaputtgeht.“", naehe: 17 },
          { label: "Ihm eine deiner Firmen zeigen", text: "Er urteilt hart. Gefällt sie ihm, spricht er darüber", antwort: "Er blättert, sagt nichts und steckt die Unterlagen ein.", naehe: 12, folge: { chance: 0.6, gut: { in: 2, text: "Luc Marchetti hat angerufen: „Ihre Firma ist besser als ihr Prospekt. Ich habe zwei Leuten davon erzählt.“", naehe: 14 }, schlecht: { in: 2, text: "Luc Marchetti hat deine Unterlagen zurückgeschickt, voller roter Striche. „Fragen Sie mich in einem Jahr noch einmal.“", naehe: -4 } } },
          { label: "Ihm widersprechen", text: "Gute Produkte setzen sich durch, sagst du. Er mag Streit oder geht", antwort: "Er schlägt mit der Hand auf den Tisch und lacht. Ihr streitet zwei Stunden.", naehe: 14 },
        ],
      },
    ],
  },
  {
    id: "ibarra",
    haus: "modern",
    name: "Inés Ibarra",
    female: true,
    rolle: "Leitet das Family Office einer spanischen Hotelfamilie",
    kann: "Sucht für ihre Familie Firmen und zahlt schnell",
    gabe: "kaeufer",
    abende: [
      {
        frage: "„Ihr Tor hat meine Mutter eine halbe Stunde ausgesperrt. Sie ist 84 und wollte nur Orangen bringen.“ Neben ihr steht eine alte Dame mit einem Korb.",
        wahl: [
          { label: "Der Mutter den Torcode geben", text: "Herzlich. Dein Sicherheitsdienst wird fluchen", antwort: "Von da an liegen jeden Freitag Orangen in deiner Küche.", naehe: 24, folge: { chance: 0.75, gut: { in: 2, text: "Die Mutter von Inés Ibarra hat heute nicht nur Orangen gebracht, sondern auch das Rezept für ihre Marmelade. Das bekommt sonst niemand.", naehe: 4 }, schlecht: { in: 2, text: "Die Mutter von Inés Ibarra hat den Torcode dem Gärtner gegeben, der Gärtner seinem Neffen. Es fehlt eine Skulptur aus dem Garten: 18.000 €.", geld: -18_000, naehe: 6 } } },
          { label: "Beide zum Essen hereinbitten", text: "Kostet 400 € und den halben Abend", antwort: "Die Mutter erzählt, wie das erste Hotel 1961 aussah: vier Zimmer, eine Dusche.", naehe: 17, geld: -400 },
          { label: "Blumen schicken lassen", text: "Kostet 200 €. Korrekt, aber aus der Ferne", antwort: "„Sehr aufmerksam“, sagt Inés Ibarra in genau dem Ton, in dem man das sagt.", naehe: 5, geld: -200 },
        ],
      },
      {
        auftakt: ["„Meine Mutter hat gesagt, ich soll Ihnen vertrauen. Das sagt sie sonst über niemanden.“", "„Vier Zimmer, eine Dusche. Sie erzählt es jetzt jedem mit Ihrem Namen.“", "„Die Blumen waren schön.“"],
        frage: "Ihre Familie will ein Hotel verkaufen. Zwei Bieter liegen gleichauf: ein Fonds, der sofort zahlt, und die Belegschaft, die sechs Monate braucht. „Die Familie ist gespalten. Sie sind es nicht.“",
        wahl: [
          { label: "Den Fonds nehmen", text: "Sicher und schnell. Die Leute im Hotel verlieren", antwort: "„Mein Onkel wird sich freuen.“ Sie selbst freut sich nicht.", naehe: 8 },
          { label: "Der Belegschaft die Zeit geben", text: "Anständig. Platzt es, war es dein Rat", antwort: "Sie atmet aus. „Das wollte ich von jemandem hören, der rechnen kann.“", naehe: 14, folge: { chance: 0.6, gut: { in: 6, text: "Die Belegschaft hat das Hotel der Familie Ibarra gekauft. Die Zeitungen in Andalusien schreiben darüber, und Inés Ibarra nennt dich beim Vornamen.", naehe: 14, ruf: 1 }, schlecht: { in: 6, text: "Die Belegschaft hat das Geld nicht zusammenbekommen, der Fonds zahlt jetzt weniger. Der Onkel fragt, wer dazu geraten hat.", naehe: -14 } } },
          { label: "Den Fonds, aber mit Garantien für die Leute", text: "Etwas weniger Geld, dafür Arbeitsplätze für drei Jahre. Verlangt Verhandeln", antwort: "Ihr schreibt die drei Bedingungen noch am Tisch auf.", naehe: 18 },
        ],
      },
    ],
  },
  {
    id: "lindqvist",
    haus: "modern",
    name: "Magnus Lindqvist",
    female: false,
    rolle: "Gründer, hat zwei Softwarefirmen an die Börse gebracht",
    kann: "Seine Kunden werden auch deine Kunden",
    gabe: "kunde",
    abende: [
      {
        frage: "„Meine Uhr ist weg. Seit Ihrem Fest letzte Woche. Ich sage nicht, dass es jemand von Ihren Gästen war.“ Er sagt es aber doch.",
        wahl: [
          { label: "Die Kamerabilder mit ihm ansehen", text: "Offen. Zeigen sie einen Gast, hast du ein Problem", antwort: "Um 23:14 Uhr legt er sie selbst auf den Beckenrand. Ihr müsst beide lachen.", naehe: 22 },
          { label: "Ihm die Uhr ersetzen", text: "Kostet 24.000 €. Sieht großzügig aus oder schuldbewusst", antwort: "Er will das Geld nicht. Dann nimmt er es doch.", naehe: 5, geld: -24_000, folge: { in: 1, text: "Magnus Lindqvist hat seine Uhr im Poolfilter gefunden. Er hat dir das Geld zurücküberwiesen und schämt sich.", geld: 24_000, naehe: 12 } },
          { label: "Deine Gäste verteidigen", text: "Zeigt Rückgrat. Der Abend ist danach vorbei", antwort: "„Verstehe.“ Er geht über die Terrasse.", naehe: -6, folge: { in: 1, text: "Die Uhr lag in Magnus Lindqvists Poolfilter. Er steht mit einer Flasche Wein vor dem Tor und entschuldigt sich.", naehe: 16 } },
        ],
      },
      {
        auftakt: ["„23:14 Uhr“, sagt er zur Begrüßung. Das ist jetzt euer Witz.", "Er trägt die Uhr und hebt den Arm, damit du sie siehst.", "„Diesmal lasse ich die Uhr zu Hause.“"],
        frage: "„Ich habe alles verkauft. Seit einem Jahr spiele ich Padel und werde langsam verrückt. Meine Frau sagt, ich soll nicht wieder gründen.“",
        wahl: [
          { label: "Ihm raten, wieder zu gründen", text: "Er wird dir danken. Seine Frau nicht", antwort: "Er hat die Idee schon. Natürlich hat er sie schon.", naehe: 16 },
          { label: "Ihn bitten, deine Gründer zu beraten", text: "Gut für beide, wenn er sich zurückhalten kann", antwort: "„Einen Tag im Monat“, sagt er. „Höchstens zwei.“", naehe: 15, folge: { in: 3, text: "Magnus Lindqvist war bei einer deiner Gründerinnen. Aus dem einen Tag sind drei geworden, und sie will ihn behalten.", naehe: 10 } },
          { label: "Zu seiner Frau halten", text: "Vielleicht hat sie recht. Hören will er es nicht", antwort: "„Sie auch noch.“ Er schenkt sich nach.", naehe: 4 },
        ],
      },
    ],
  },
  {
    id: "bellandi",
    haus: "toskana",
    name: "Ottavia Bellandi",
    female: true,
    rolle: "Winzerin, Präsidentin des Konsortiums im Val d’Orcia",
    kann: "Ein Anruf von ihr, und in Italien geht es schneller",
    gabe: "standort",
    abende: [
      {
        frage: "„Ihr Jet ist gestern dreimal über meine Kelterei geflogen. In der Lesezeit. Meine Leute verstehen ihr eigenes Wort nicht.“",
        wahl: [
          { label: "Bis zum Ende der Lese nicht mehr vormittags fliegen", text: "Kostet 6.000 € für verlegte Flüge", antwort: "„Das schreiben Sie mir bitte auf.“ Du schreibst es auf.", naehe: 20, geld: -6_000 },
          { label: "Selbst einen Tag mitlesen", text: "Kostet dich den Samstag, deinen Rücken und 14 Form", antwort: "Abends kannst du nicht mehr sitzen. Dafür isst du zum ersten Mal am langen Tisch mit allen.", naehe: 24, form: -14 },
          { label: "Auf die Genehmigung verweisen", text: "Du bist im Recht. Sie sitzt im Gemeinderat", antwort: "„Genehmigungen“, sagt sie, „laufen ab.“", naehe: -12, folge: { in: 5, text: "Die Gemeinde hat eine neue Lärmmessung an deiner Landebahn verlangt. Kosten: 14.000 €.", geld: -14_000 } },
        ],
      },
      {
        auftakt: ["„Sie haben Wort gehalten. Kein Flug vor zwölf.“", "Sie sieht auf deine Hände. „Verheilt. Schade.“", "„Die Messung war in Ordnung. Leider.“"],
        frage: "Der Hagel hat ein Drittel ihrer Trauben zerstört. „Die Bank gibt mir Zeit bis März. Ich brauche keinen Mitleidsblick.“",
        wahl: [
          { label: "Den ganzen Jahrgang vorab kaufen", text: "Kostet 45.000 €. Ob er gut wird, weiß niemand", antwort: "Sie nennt einen Preis, du nickst, und beide wisst ihr, dass er zu niedrig ist.", naehe: 24, geld: -45_000, folge: { chance: 0.55, gut: { in: 10, text: "Wenig Trauben, großer Wein: Ottavia Bellandis Hagel-Jahrgang bekommt 97 Punkte. Dein Anteil ist verkauft.", geld: 82_000, naehe: 6 }, schlecht: { in: 10, text: "Der Hagel-Jahrgang ist dünn geworden. Ottavia Bellandi hat dir einen Teil zurückgezahlt, ohne dass du gefragt hast.", geld: 25_000, naehe: 10 } } },
          { label: "Bei ihrer Bank ein gutes Wort einlegen", text: "Kostet nichts. Dein Name hängt dann mit daran", antwort: "„Das macht mir nichts leichter“, sagt sie. „Aber es macht es möglich.“", naehe: 15 },
          { label: "Ihr zum Verkauf raten", text: "Rechnerisch richtig. Das Gut gehört ihrer Familie seit 1720", antwort: "Sie stellt das Glas ab. „Ich habe Sie um keinen Rat gebeten.“", naehe: -10 },
        ],
      },
    ],
  },
  {
    id: "ferrante",
    haus: "toskana",
    name: "Dario Ferrante",
    female: false,
    rolle: "Baut Verpackungsmaschinen für die halbe Welt",
    kann: "Stellt dir Leute vor, die sonst keine Termine geben",
    gabe: "kontakt",
    abende: [
      {
        frage: "Er landet unangemeldet auf deiner Bahn, mit rauchendem Motor. „Notfall. Und Hunger.“ Sein Pilot sagt leise, dass es kein Notfall war.",
        wahl: [
          { label: "Ihn zum Essen dabehalten", text: "Kostet nichts. Er wird es wieder tun", antwort: "Er kocht selbst. Deine Küche sieht danach aus wie nach einem Unfall.", naehe: 22 },
          { label: "Lachen und ihm die Landegebühr berechnen", text: "Bringt 500 €. Er mag Humor oder ist beleidigt", antwort: "Er zahlt bar und verlangt eine Quittung. „Mit Mehrwertsteuer!“", naehe: 18, geld: 500 },
          { label: "Den Vorfall melden", text: "Vorschrift ist Vorschrift", antwort: "Er hebt die Hände. „Vorschriften! Und das bei Freunden.“", naehe: -10 },
        ],
      },
      {
        auftakt: ["„Diesmal habe ich angerufen!“ Vor vier Minuten.", "Er legt 500 € auf den Tisch, bevor er sich setzt.", "Er ist mit dem Auto gekommen."],
        frage: "Ein Wettbewerber kopiert seine Maschine. „Ich habe Beweise. Aber ich habe sie nicht ganz sauber bekommen. Was mache ich damit?“",
        wahl: [
          { label: "Sie dem Anwalt geben, wie sie sind", text: "Schnell. Fliegt die Herkunft auf, wird es teuer für ihn", antwort: "„Schnell gefällt mir.“", naehe: 8, folge: { chance: 0.45, gut: { in: 4, text: "Dario Ferrante hat vor Gericht gewonnen. Niemand hat gefragt, woher die Unterlagen stammten.", naehe: 12 }, schlecht: { in: 4, text: "Das Gericht hat Dario Ferrantes Beweise nicht zugelassen. In der Zeitung steht, wer ihn beraten haben soll.", ruf: -2, naehe: -6 } } },
          { label: "Neue Beweise auf sauberem Weg besorgen", text: "Dauert Monate. Danach hält es vor jedem Gericht", antwort: "Er flucht auf Italienisch, sehr lange. Dann schreibt er es auf.", naehe: 17, folge: { in: 7, text: "Mit einem sauberen Gutachten hat Dario Ferrante den Wettbewerber zum Vergleich gezwungen. Er landet, diesmal wirklich angemeldet, mit Champagner.", naehe: 10 } },
          { label: "Den Wettbewerber anrufen", text: "Ungewöhnlich. Manchmal reicht ein Gespräch", antwort: "„Anrufen? Ihn?“ Er ist so überrascht, dass er es tut.", naehe: 13 },
        ],
      },
    ],
  },
];

/** Monate im Jahr (1 bis 12), in denen an einem Ort alle da sind. */
export const SAISON: Record<HausId, { monate: number[]; name: string }> = {
  stadt: { monate: [11, 12, 1, 2], name: "Oper und Karneval" },
  land: { monate: [9, 10, 11], name: "Jagdzeit" },
  provence: { monate: [6, 7, 8, 9], name: "Lavendel und Festivals" },
  modern: { monate: [3, 4, 5, 6], name: "Frühling an der Küste" },
  toskana: { monate: [8, 9, 10], name: "Weinlese" },
};
