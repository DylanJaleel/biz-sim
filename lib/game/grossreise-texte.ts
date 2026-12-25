import type { Figur } from "./fall-regeln";

// Texte der großen Reisen: vier Ziele, je fünf Gesprächspartner, fünf Zwischenfälle. Regeln: grossreise.ts.
// Platzhalter: {firma}, {umsatz} (im Jahr), {wachstum} (im Jahr), {marge}, {kunde} (Anteil des größten Kunden).

export type ReiseZiel = "newyork" | "dubai" | "tokio" | "singapur";
export type VorfallId = "nebel" | "rivale" | "technik" | "anruf" | "einladung";

/** Was über die Firma stimmen muss, damit ein Satz trägt. */
export type Fakt = "waechst" | "verdient" | "breit" | "gross";

export interface ReiseWeg {
  text: string;
  /** Wirkung auf das Vertrauen der Gegenseite, wenn der Satz trägt. */
  plus: number;
  antwort: string;
  /** Ohne diesen Fakt fällt der Satz durch. */
  braucht?: Fakt;
  sonst?: { minus: number; antwort: string };
}

export interface Treffen {
  id: string;
  name: string;
  rolle: string;
  figur: Figur;
  /** Name der Szene in lib/welt.ts. */
  raum: "konzern" | "cafe" | "bibliothek" | "presse-foyer" | "verhandlung" | "kanzlei" | "loft-leer" | "besprechung" | "weinkeller" | "halle";
  lage: string;
  sagt: string;
  /** Steht im Dossier: Wer unterwegs gelesen hat, weiß es. */
  tipp: string;
  wege: [ReiseWeg, ReiseWeg, ReiseWeg];
}

export interface ReiseZielDef {
  id: ReiseZiel;
  name: string;
  grund: string;
  /** Was du mitbringst, wenn es klappt. */
  bringt: string;
  gastgeber: string;
  treffen: Treffen[];
}

export const REISEZIELE: ReiseZielDef[] = [
  {
    id: "newyork",
    name: "New York",
    grund: "Kapital für eine deiner Firmen",
    bringt: "Ein Investor steigt mit frischem Geld ein. Das Geld geht in die Kasse der Firma, dein Anteil sinkt etwas.",
    gastgeber: "Hudson Pension Partners",
    treffen: [
      {
        id: "ny-ausschuss", name: "Grace Whitfield", rolle: "Anlageausschuss, Hudson Pension Partners", figur: "f3", raum: "konzern",
        lage: "41. Stock. Sechs Leute, zwölf Minuten, und niemand hat Kaffee angeboten.",
        sagt: "„Wir sehen heute neun Firmen. Warum sollten wir uns an {firma} erinnern?“",
        tipp: "Der Ausschuss will zuerst eine Zahl hören und erst danach die Geschichte.",
        wege: [
          { text: "„{umsatz} Umsatz, {wachstum} Wachstum im Jahr. Den Rest erkläre ich in zwei Sätzen.“", plus: 15, antwort: "Jemand schreibt mit. „Zwei Sätze. Gern.“", braucht: "waechst", sonst: { minus: -5, antwort: "Sie rechnet nach. „Das ist kein Wachstum, das ist Wetter.“" } },
          { text: "„Lassen Sie mich mit der Gründung anfangen. Das war 1987 …“", plus: -8, antwort: "Nach der dritten Minute schaut der Erste auf sein Telefon." },
          { text: "„Weil wir Geld verdienen: {marge} Rohmarge, und davon bleibt etwas übrig.“", plus: 11, antwort: "„Altmodisch“, sagt sie. Es klingt wie ein Lob.", braucht: "verdient", sonst: { minus: -8, antwort: "Sie blättert zur letzten Seite. „Hier steht ein Verlust.“" } },
        ],
      },
      {
        id: "ny-bank", name: "Marcus Bell", rolle: "Bankhaus an der Park Avenue", figur: "m3", raum: "bibliothek",
        lage: "Dunkles Holz, dicke Teppiche. Er redet leise, damit man sich vorbeugt.",
        sagt: "„Unter Freunden: Was ist die Schwäche von {firma}?“",
        tipp: "Er kennt die Antwort schon. Er testet, ob du sie auch kennst.",
        wege: [
          { text: "„Unser größter Kunde macht {kunde} vom Umsatz. Daran arbeiten wir seit einem Jahr.“", plus: 14, antwort: "Er nickt langsam. „Das stand auch in meinen Unterlagen.“" },
          { text: "„Ehrlich gesagt: Wir sind zu perfektionistisch.“", plus: -11, antwort: "Er lächelt höflich und schaut auf die Uhr." },
          { text: "„Kein Kunde ist so groß, dass sein Abschied uns umwirft. Es fehlt nur an Tempo.“", plus: 13, antwort: "„Dafür gibt es Geld“, sagt er.", braucht: "breit", sonst: { minus: -12, antwort: "Er schiebt dir ein Blatt hin. Darauf steht der Name deines größten Kunden, zweimal unterstrichen." } },
        ],
      },
      {
        id: "ny-gruenderin", name: "Dana Reyes", rolle: "hat zwei Firmen an die Börse gebracht", figur: "f6", raum: "cafe",
        lage: "Ein Café in Brooklyn, laut und eng. Sie hat genau einen Kaffee lang Zeit.",
        sagt: "„Alle wollen mein Geld. Was willst du?“",
        tipp: "Sie investiert nur, wenn sie gebraucht wird. Lob langweilt sie.",
        wege: [
          { text: "„Dein Adressbuch. Du kennst drei Leute, die {firma} kaufen müssten.“", plus: 14, antwort: "Sie zückt das Telefon. „Vier.“" },
          { text: "„Ich bewundere, was du aufgebaut hast.“", plus: -6, antwort: "„Danke. Das stand auch in der Zeitung.“" },
          { text: "„Dein Geld. Aber zu meinem Preis.“", plus: 6, antwort: "Sie lacht. „Wenigstens ehrlich.“" },
        ],
      },
      {
        id: "ny-anwalt", name: "Robert Klein", rolle: "Kanzlei der Gegenseite", figur: "m5", raum: "kanzlei",
        lage: "48 Seiten Entwurf, gelbe Zettel an elf Stellen.",
        sagt: "„Meine Mandanten hätten gern ein Vetorecht bei jeder Einstellung über 200.000 Dollar.“",
        tipp: "Solche Wünsche stehen in jedem Entwurf. Ernst gemeint ist nur der Punkt, auf den er zweimal zurückkommt.",
        wege: [
          { text: "„Nein. Aber jeden Monat Zahlen, pünktlich am zehnten.“", plus: 13, antwort: "Er streicht den Absatz, ohne aufzusehen. „Damit können wir leben.“" },
          { text: "„Einverstanden, solange es schnell geht.“", plus: -7, antwort: "Er wirkt fast enttäuscht. Beim nächsten Punkt verlangt er mehr." },
          { text: "„Dann fliege ich wieder nach Hause.“", plus: 3, antwort: "Lange Stille. „Setzen Sie sich bitte wieder.“ Es bleibt kühl." },
        ],
      },
      {
        id: "ny-dinner", name: "Evelyn Marsh", rolle: "Stiftung mit neun Milliarden Dollar", figur: "f2", raum: "presse-foyer",
        lage: "Ein Empfang im Museum. Hinter ihr warten schon die Nächsten.",
        sagt: "„Alle erzählen mir, wie schnell sie wachsen. Wie alt soll {firma} werden?“",
        tipp: "Die Stiftung denkt in Jahrzehnten. Ein schneller Verkauf schreckt sie ab.",
        wege: [
          { text: "„Älter als ich. Ich will sie nicht verkaufen, ich will sie übergeben.“", plus: 14, antwort: "Sie dreht den Wartenden den Rücken zu. „Erzählen Sie weiter.“" },
          { text: "„In fünf Jahren sind Sie mit dem Dreifachen draußen.“", plus: -9, antwort: "„Und dann muss ich mir etwas Neues suchen“, sagt sie. Der Nächste bitte." },
          { text: "„So alt, wie die Kunden sie lassen.“", plus: 7, antwort: "Ein kleines Lächeln. „Das hat hier noch niemand gesagt.“" },
        ],
      },
    ],
  },
  {
    id: "dubai",
    name: "Dubai",
    grund: "Ein Staatsfonds kauft dir Anteile ab",
    bringt: "Der Fonds kauft dir ein Fünftel deiner Anteile an einer Firma ab. Das Geld gehört dir oder deiner Holding.",
    gastgeber: "Al Noor Holding",
    treffen: [
      {
        id: "du-empfang", name: "Khalid Al Noor", rolle: "leitet die Beteiligungen des Fonds", figur: "m2", raum: "konzern",
        lage: "Drei Räume weiter wartet schon eine Delegation. Er schenkt dir trotzdem selbst Kaffee ein.",
        sagt: "„Wie war Ihr Flug? Und wie geht es Ihrer Familie?“",
        tipp: "Beim ersten Kaffee spricht niemand über Geld. Wer es doch tut, wird höflich verabschiedet.",
        wege: [
          { text: "Dir Zeit lassen, erzählen und nach seiner fragen", plus: 15, antwort: "Zwanzig Minuten über Pferde, Söhne und Schulen. Dann sagt er von selbst: „Und nun zu {firma}.“" },
          { text: "„Gut, danke. Ich habe die Zahlen von {firma} dabei.“", plus: -9, antwort: "Er legt die Mappe zur Seite. „Sicher. Meine Leute sehen sich das an.“" },
          { text: "„Lang. Ihr Terminal ist eindrucksvoll.“", plus: 4, antwort: "„Wir haben es in drei Jahren gebaut.“ Er ist stolz darauf." },
        ],
      },
      {
        id: "du-analyst", name: "Leila Haddad", rolle: "prüft für den Fonds", figur: "f4", raum: "verhandlung",
        lage: "Sie hat deinen Jahresabschluss ausgedruckt und mit drei Farben bearbeitet.",
        sagt: "„{umsatz} Umsatz. Für uns ist das klein. Warum sollten wir uns damit beschäftigen?“",
        tipp: "Der Fonds kauft lieber wenige große Anteile. Kleine Firmen brauchen einen Grund, warum sie groß werden.",
        wege: [
          { text: "„Klein ist in der Branche niemand sonst mit diesem Umsatz.“", plus: 13, antwort: "Sie gleicht die Zahl ab. „Stimmt. Platz zwei liegt weit dahinter.“", braucht: "gross", sonst: { minus: -9, antwort: "Sie dreht den Bildschirm zu dir. Dort stehen elf größere Wettbewerber." } },
          { text: "„Weil sie mit {wachstum} im Jahr wächst. In drei Jahren zahlen Sie mehr.“", plus: 14, antwort: "Der grüne Stift kommt zum Einsatz.", braucht: "waechst", sonst: { minus: -8, antwort: "„Mit dieser Zahl dauert das länger als drei Jahre“, sagt sie." } },
          { text: "„Fangen Sie klein an. Mit einem Fünftel meiner Anteile lernen Sie uns kennen.“", plus: 9, antwort: "„So machen wir das oft“, sagt sie und legt den roten Stift weg." },
        ],
      },
      {
        id: "du-berater", name: "Sir Alan Pryce", rolle: "berät den Fonds seit zwanzig Jahren", figur: "m5", raum: "bibliothek",
        lage: "Er bittet dich in einen Nebenraum und schließt die Tür.",
        sagt: "„Gegen eine kleine Provision auf mein Konto in Genf ginge das alles viel schneller.“",
        tipp: "Der Fonds hat letztes Jahr zwei Berater wegen Provisionen entlassen. Vielleicht ist das ein Test.",
        wege: [
          { text: "„Ich zahle Rechnungen, keine Gefallen. Schicken Sie mir eine an die Firma.“", plus: 14, antwort: "Er lacht, und zwar erleichtert. „Khalid hat gewettet, dass Sie das sagen.“" },
          { text: "„Wie viel genau?“", plus: -16, antwort: "Er notiert sich etwas. Am Abend ist Khalid sehr förmlich." },
          { text: "Aufstehen und gehen", plus: 5, antwort: "Auf dem Flur hält er dir die Tür auf. „Schade um den Kaffee.“" },
        ],
      },
      {
        id: "du-werft", name: "Mariam Saif", rolle: "will die Technik im eigenen Land haben", figur: "f1", raum: "halle",
        lage: "Eine Halle, so neu, dass noch Folie auf den Schaltern klebt.",
        sagt: "„Geld haben wir. Wir wollen lernen. Kommt {firma} auch hierher?“",
        tipp: "Ausbildung zählt hier mehr als Rendite. Leere Versprechen merkt man sich lange.",
        wege: [
          { text: "„Zehn Ihrer Leute kommen für ein Jahr zu uns. Danach reden wir über ein Werk.“", plus: 14, antwort: "Sie zählt schon Namen auf." },
          { text: "„Selbstverständlich, in sechs Monaten steht hier eine Fertigung.“", plus: -10, antwort: "„Das haben vor Ihnen vier andere gesagt.“ Sie zeigt auf vier leere Hallen." },
          { text: "„Nein. Aber ich sage Ihnen, wer dafür der Richtige wäre.“", plus: 8, antwort: "„Ein Nein“, sagt sie. „Wie erfrischend.“" },
        ],
      },
      {
        id: "du-abend", name: "Omar Rahimi", rolle: "Familie mit Hotels in elf Ländern", figur: "m6", raum: "presse-foyer",
        lage: "Ein Abend auf der Terrasse, zweihundert Gäste, der Turm blinkt.",
        sagt: "„Der Fonds bietet Ihnen zu wenig. Ich zahle mehr, wenn Sie heute Abend zusagen.“",
        tipp: "Er und Khalid sind verschwägert. Was du hier sagst, weiß der Fonds beim Frühstück.",
        wege: [
          { text: "„Ich bin bei Khalid im Wort. Wenn das endet, rufe ich Sie zuerst an.“", plus: 15, antwort: "Er hebt das Glas. Am nächsten Morgen begrüßt dich Khalid mit Umarmung." },
          { text: "„Wie viel mehr?“", plus: -8, antwort: "Er nennt keine Zahl. Beim Frühstück fragt Khalid, wie der Abend war." },
          { text: "„Bieten Sie doch zusammen.“", plus: 9, antwort: "„Mit meinem Schwager?“ Er lacht so laut, dass sich Leute umdrehen." },
        ],
      },
    ],
  },
  {
    id: "tokio",
    name: "Tokio",
    grund: "Ein Handelshaus als Vertriebspartner",
    bringt: "Das Handelshaus verkauft die Produkte deiner Firma in Asien. Sie wächst zwölf Monate schneller, und ihr Markt wird größer.",
    gastgeber: "Handelshaus Marunouchi",
    treffen: [
      {
        id: "to-karte", name: "Kenji Morita", rolle: "Direktor, Handelshaus Marunouchi", figur: "m4", raum: "besprechung",
        lage: "Vier Leute verbeugen sich. Morita hält dir seine Karte mit beiden Händen hin.",
        sagt: "„Es ist uns eine Ehre. Bitte, nehmen Sie Platz.“",
        tipp: "Karte mit beiden Händen nehmen, lesen, vor sich auf den Tisch legen. Nie einstecken.",
        wege: [
          { text: "Die Karte mit beiden Händen nehmen, lesen und vor dich legen", plus: 14, antwort: "Eine Bewegung geht durch die Reihe. Jemand holt den besseren Tee." },
          { text: "Einstecken und deine über den Tisch schieben", plus: -9, antwort: "Niemand sagt etwas. Das ist das Problem." },
          { text: "„Die Ehre ist meinerseits. Wo soll ich sitzen?“", plus: 7, antwort: "Er weist auf den Platz weit weg von der Tür. Den für Gäste." },
        ],
      },
      {
        id: "to-stille", name: "Akiko Sano", rolle: "entscheidet über neue Lieferanten", figur: "f5", raum: "konzern",
        lage: "Du hast {firma} vorgestellt. Seit vierzig Sekunden sagt niemand etwas.",
        sagt: "„Hm. Das ist … schwierig.“",
        tipp: "„Schwierig“ heißt nein zu diesem Vorschlag, nicht nein zu dir. Die Stille gehört zum Gespräch.",
        wege: [
          { text: "Schweigen und warten", plus: 14, antwort: "Nach zwei Minuten sagt sie: „Mit kleineren Mengen am Anfang ginge es vielleicht.“" },
          { text: "„Ich kann beim Preis noch etwas machen.“", plus: -7, antwort: "Sie notiert es. Nun weiß sie, dass der erste Preis nicht stimmte." },
          { text: "„Welcher Teil wäre einfacher?“", plus: 10, antwort: "Sie berät sich leise. „Die Menge“, sagt sie dann." },
        ],
      },
      {
        id: "to-qualitaet", name: "Hiroshi Tanabe", rolle: "prüft Qualität seit 31 Jahren", figur: "m1", raum: "halle",
        lage: "Er hat ein Muster von {firma} zerlegt und die Teile nach Größe sortiert.",
        sagt: "„Hier ist ein Kratzer. Zwei Millimeter. Wie kommt er dorthin?“",
        tipp: "Er will keine Entschuldigung. Er will wissen, wie ihr Fehler findet.",
        wege: [
          { text: "„Das weiß ich nicht. In einer Woche schreibe ich Ihnen, wie und warum es nicht mehr passiert.“", plus: 15, antwort: "Er wickelt das Teil in ein Tuch und gibt es dir mit. Das ist ein Ja." },
          { text: "„Das ist beim Transport passiert.“", plus: -8, antwort: "Er zeigt auf die unversehrte Verpackung." },
          { text: "„Bei {marge} Marge können wir uns einen besseren Endtest leisten. Er kommt.“", plus: 10, antwort: "„Ab wann?“ Er schreibt das Datum auf.", braucht: "verdient", sonst: { minus: -5, antwort: "„Wovon bezahlt?“, fragt er. Er hat auch die Bilanz gelesen." } },
        ],
      },
      {
        id: "to-abendessen", name: "Kenji Morita", rolle: "lädt nach dem Termin zum Essen ein", figur: "m4", raum: "weinkeller",
        lage: "Neun Plätze, eine Theke. Morita ist zum ersten Mal ohne Krawatte.",
        sagt: "„Im Büro sagen wir, was höflich ist. Hier fragen wir. Warum wirklich Japan?“",
        tipp: "Am Abend wird entschieden. Eine ehrliche Antwort ist hier mehr wert als eine gute.",
        wege: [
          { text: "„Weil {firma} in Europa zu bequem geworden ist. Ihr verzeiht nichts, das brauchen wir.“", plus: 15, antwort: "Er übersetzt es für die anderen. Alle lachen, dann gießen sie dir nach." },
          { text: "„Der Markt hat 125 Millionen Menschen.“", plus: -4, antwort: "„Das steht im Lexikon“, sagt er freundlich." },
          { text: "„Weil wir überall wachsen, wo man uns lässt.“", plus: 10, antwort: "„Dann lassen wir Sie“, sagt der Älteste an der Theke.", braucht: "waechst", sonst: { minus: -6, antwort: "Er wiegt den Kopf. „Ihre Zahlen erzählen es anders.“" } },
        ],
      },
      {
        id: "to-junior", name: "Yui Nakano", rolle: "baut den Onlinehandel des Hauses auf", figur: "f6", raum: "loft-leer",
        lage: "Sie ist dreißig Jahre jünger als alle anderen und hat das eigentliche Budget.",
        sagt: "„Die Herren wollen Kataloge drucken. Ich will in acht Wochen verkaufen. Können Sie das?“",
        tipp: "Sie braucht einen schnellen kleinen Erfolg, damit die Älteren sie machen lassen.",
        wege: [
          { text: "„Drei Produkte, eine Stadt, acht Wochen. Dann zeigen Sie denen die Zahlen.“", plus: 14, antwort: "Sie tippt schon. „Osaka“, sagt sie. „In Osaka schauen sie nicht so genau hin.“" },
          { text: "„Das ganze Sortiment, sofort.“", plus: -6, antwort: "„Das wollte der Letzte auch.“" },
          { text: "„Das bespreche ich mit Herrn Morita.“", plus: -9, antwort: "Ihr Gesicht schließt sich. Hier warst du gerade bei der Richtigen." },
        ],
      },
    ],
  },
  {
    id: "singapur",
    name: "Singapur",
    grund: "Bessere Einkaufspreise für eine deiner Firmen",
    bringt: "Eine Reederfamilie öffnet ihre Lieferkette. Deine Firma kauft dauerhaft günstiger ein, die Marge steigt.",
    gastgeber: "Reederei Tan & Söhne",
    treffen: [
      {
        id: "si-patriarch", name: "Tan Wei Lun", rolle: "führt die Reederei in zweiter Generation", figur: "m5", raum: "konzern",
        lage: "Vom Fenster aus sieht man vierzig seiner Schiffe. Er kennt jedes beim Namen.",
        sagt: "„Mein Vater hatte ein Boot. Was hatte Ihrer?“",
        tipp: "Er macht Geschäfte mit Familien, nicht mit Firmen. Angeberei erkennt er sofort.",
        wege: [
          { text: "Ehrlich erzählen, wo du angefangen hast", plus: 15, antwort: "Er hört zu, ohne ein einziges Mal auf die Uhr zu sehen." },
          { text: "„Meine Holding hält heute Beteiligungen in mehreren Ländern.“", plus: -7, antwort: "„Ich habe nach Ihrem Vater gefragt.“" },
          { text: "„Keins. Aber er hat jede Rechnung am selben Tag bezahlt.“", plus: 12, antwort: "Er schlägt auf den Tisch. „Wie meiner!“" },
        ],
      },
      {
        id: "si-tochter", name: "Tan Mei", rolle: "rechnet nach, was der Vater verspricht", figur: "f6", raum: "verhandlung",
        lage: "Der Vater ist gegangen. Jetzt geht es um Container, Zölle und Zahlungsziele.",
        sagt: "„{firma} macht {umsatz} im Jahr. Für einen guten Preis brauche ich feste Mengen.“",
        tipp: "Sie gibt mehr Rabatt für Verlässlichkeit als für Größe.",
        wege: [
          { text: "„Feste Menge für ein Jahr, bezahlt in zehn Tagen.“", plus: 14, antwort: "Sie rechnet kurz. „Dann rede ich mit meinem Vater nicht mehr über den Preis, sondern über den Hafen.“" },
          { text: "„Die Mengen kommen, wenn der Preis stimmt.“", plus: -5, antwort: "„Das sagen die, die nicht wiederkommen.“" },
          { text: "„Wir sind groß genug, dass sich ein eigener Container im Monat lohnt.“", plus: 12, antwort: "Sie sieht nach. „Zwei sogar.“", braucht: "gross", sonst: { minus: -7, antwort: "„Das wäre ein halb leerer Container“, sagt sie. „Den bezahlen dann Sie.“" } },
        ],
      },
      {
        id: "si-makler", name: "Victor Lim", rolle: "Zwischenhändler", figur: "m3", raum: "cafe",
        lage: "Er hat dich im Hotel abgepasst. Sein Anzug ist teurer als dein Flug.",
        sagt: "„Die Tans sind langsam. Bei mir haben Sie die Ware morgen, zehn Prozent billiger, ohne Papierkram.“",
        tipp: "Ohne Papiere heißt: ohne Prüfzeichen. Der Zoll in Hamburg kennt seinen Namen.",
        wege: [
          { text: "„Ohne Papiere kaufe ich nicht einmal eine Kaffeemaschine.“", plus: 13, antwort: "Er zuckt mit den Schultern. Am Nachbartisch faltet jemand die Zeitung zusammen: der Fahrer der Tans." },
          { text: "„Schicken Sie mir ein Muster.“", plus: -9, antwort: "Das Muster kommt. Die Nachricht, dass du ihn getroffen hast, ist schneller." },
          { text: "„Ich bin bei Familie Tan zu Gast.“", plus: 10, antwort: "Bei dem Namen steht er auf und entschuldigt sich." },
        ],
      },
      {
        id: "si-bruder", name: "Tan Jun", rolle: "der Bruder, der verkaufen will", figur: "m6", raum: "bibliothek",
        lage: "Er spricht leise und schaut zweimal zur Tür.",
        sagt: "„Die Familie ist zerstritten. Wenn Sie mir helfen, bekommen Sie den besseren Vertrag von mir.“",
        tipp: "Jeder Bruder hat eine Stimme, der Vater hat drei.",
        wege: [
          { text: "„Ich helfe gern. Aber Ihr Vater erfährt es von uns beiden, heute noch.“", plus: 14, antwort: "Er wird blass, dann nickt er. Der Vater dankt dir später mit einem Satz." },
          { text: "„Was genau stellen Sie sich vor?“", plus: -10, antwort: "Beim Abendessen sitzt du plötzlich am anderen Ende des Tisches." },
          { text: "„Das ist eine Sache Ihrer Familie.“", plus: 7, antwort: "„Ja“, sagt er nach einer Weile. „Das ist es wohl.“" },
        ],
      },
      {
        id: "si-hafen", name: "Priya Raman", rolle: "leitet das Lager am Hafen", figur: "f1", raum: "halle",
        lage: "35 Grad, Gabelstapler überall. Sie drückt dir eine Warnweste in die Hand.",
        sagt: "„Die da oben machen Verträge. Ich muss es verladen. Was nervt an euren Lieferungen?“",
        tipp: "Die Familie fragt sie vor jedem neuen Vertrag. Sie ist die eigentliche Prüfung.",
        wege: [
          { text: "„Sagen Sie es mir. Wir haben noch nie jemanden gefragt, der sie auspackt.“", plus: 15, antwort: "Zehn Minuten über falsche Paletten. Am Ende grinst sie: „Der Nächste, den ich empfehle.“" },
          { text: "„An unseren? Nichts, soweit ich weiß.“", plus: -7, antwort: "Sie führt dich wortlos zu einer schiefen Palette mit deinem Aufkleber." },
          { text: "„Wahrscheinlich die Etiketten.“", plus: 9, antwort: "„Die Etiketten!“, ruft sie einem Kollegen zu. „Er weiß es selbst!“" },
        ],
      },
    ],
  },
];

export interface VorfallWeg {
  text: string;
  hinweis: string;
}
export const VORFAELLE: Record<VorfallId, { titel: string; text: string; wege: [VorfallWeg, VorfallWeg, VorfallWeg] }> = {
  nebel: {
    titel: "Nebel über {ziel}",
    text: "Der Kapitän meldet sich: Sichtweite unter hundert Meter, der Flughafen nimmt niemanden an. Ihr kreist.",
    wege: [
      { text: "Warten, bis es aufreißt", hinweis: "Kostet kein Geld, aber viel Kraft" },
      { text: "Umleiten und mit dem Hubschrauber weiter", hinweis: "22.000 €, kostet etwas Kraft" },
      { text: "Den ersten Termin absagen", hinweis: "Du landest ausgeruht, hast aber ein Treffen weniger" },
    ],
  },
  rivale: {
    titel: "{rivale} sitzt in derselben Lounge",
    text: "Zwei Tische weiter, mit dem Rücken zu dir. Auf dem Bildschirm steht der Name deines Gastgebers.",
    wege: [
      { text: "Einen Kaffee holen und zuhören", hinweis: "Du erfährst, worauf die Gastgeber achten. Kostet etwas Kraft" },
      { text: "Offen ansprechen", hinweis: "Mit gutem Ruf zieht die andere Seite oft zurück. Klappt es nicht, wirbt sie stärker" },
      { text: "Übersehen", hinweis: "Dann ist die andere Seite vor dir bei den Gastgebern" },
    ],
  },
  technik: {
    titel: "Zwischenlandung mit Folgen",
    text: "Eine Warnleuchte, dann eine Landung, die nicht geplant war. Der Mechaniker spricht von sechs Stunden.",
    wege: [
      { text: "Sofort eine andere Maschine", hinweis: "38.000 €, und du bist pünktlich" },
      { text: "Warten und im Terminal schlafen", hinweis: "Kostet kein Geld, aber viel Kraft" },
      { text: "Den ersten Termin per Video führen", hinweis: "Kostet etwas Vertrauen, aber kaum Kraft" },
    ],
  },
  anruf: {
    titel: "{andere} ruft an",
    text: "Mitten in der Nacht nach deiner Zeit: Bei {andere} steht seit heute Morgen das System still. Niemand traut sich, etwas zu entscheiden.",
    wege: [
      { text: "Selbst am Telefon bleiben, bis es läuft", hinweis: "Kostet viel Kraft. Vertrauen und Stimmung der Firma steigen" },
      { text: "„Ihr entscheidet das. Ich stehe dahinter.“", hinweis: "Die Führung wächst daran, die Stimmung leidet kurz" },
      { text: "Bis morgen warten", hinweis: "Du schläfst. Die Firma verliert Stimmung und etwas Geld" },
    ],
  },
  einladung: {
    titel: "Eine Einladung unter der Hoteltür",
    text: "Handgeschrieben, für heute Abend, zwanzig Uhr. Dein erster Termin ist morgen um acht.",
    wege: [
      { text: "Hingehen", hinweis: "Stärkt das Vertrauen deutlich, kostet aber viel Kraft" },
      { text: "Mit einem persönlichen Brief absagen", hinweis: "Du schläfst aus. Das Vertrauen sinkt kaum" },
      { text: "Kurz vorbeischauen", hinweis: "Von beidem etwas" },
    ],
  },
};
