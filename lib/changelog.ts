import { BUYOUT_REPUTATION, CORPORATE_REPUTATION, FAMILY_OFFICE_REPUTATION, FUND_REPUTATION, LIFESTYLE_REPUTATION, REPUTATION_GAIN_STEPS } from "./game/config";
import { CONSORTIUM } from "./game/consortium";
import { FERN_RUF } from "./game/gigs";
import { ESTATE_WORTH, KINDS, PREMIUM_WORTH, premiumUnlocked } from "./game/estate";
import { netWorth } from "./game/engine";
import { FOUNDATION } from "./game/legacy";
import { BIG_MANDATE_REPUTATION } from "./game/mandate-big";
import { shouldAutoStartTour, UNLOCKS } from "./game/onboarding";
import { RIVAL_REPUTATION } from "./game/rivals";
import { GRAY, grayOpen } from "./game/grauzone";
import { reporters, RESULTS } from "./game/results";
import { scoutBlocker } from "./game/scout";
import { STANDORT } from "./game/standort-regeln";
import { rang } from "./game/ruf";
import { holdingsOf } from "./game/tax";
import type { GameState, WhatsNewState } from "./game/types";
import { VILLA } from "./game/villa";
import { KOLONNE } from "./game/kolonne";
import { FUND_NEXT_INVESTED, STUDIO_EXITS, STUDIO_REPUTATION } from "./game/venture-config";

// „Das ist neu“: Was bei jedem Update dazugekommen ist. Neues Release IMMER OBEN eintragen
// (neueste zuerst, die id ist das Datum und muss sich als Text sortieren lassen: JJJJ-MM-TT, optional mit Zusatz wie 2026-10-31-fonds).
// Das Popup zeigt bestehenden Spielern beim ersten Öffnen alles, was sie noch nicht gesehen
// haben (höchstens die letzten drei Releases); neue Spiele sehen es nicht. Die Seite /neu zeigt
// die ganze Geschichte. Gespeichert wird nur die zuletzt gesehene id (state.whatsNew.seen).

export interface ReleaseItem {
  title: string;
  /** Ein bis zwei kurze Sätze. */
  text: string;
  /** Wohin „Ansehen“ führt; ohne Angabe gibt es keinen Knopf. */
  href?: string;
  /** Der Weg dorthin, z. B. „Menü › Meine Firmen › Portfolio“. */
  where: string;
  /** Hinweis, ab wann es offen ist: Text wie „ab Ruf 75“, solange es gesperrt ist, sonst null. Ohne Funktion gibt es keinen Hinweis. */
  unlock?: (state: GameState) => string | null;
  /** Ganz neue Funktion (true) oder Verbesserung (false). */
  isNew: boolean;
}

export interface Release {
  id: string;
  /** Datum als JJJJ-MM-TT. */
  date: string;
  title: string;
  items: ReleaseItem[];
}

const mio = (n: number) => `${(n / 1_000_000).toLocaleString("de-DE")} Mio. €`;
const reputationLock = (needed: number) => (state: GameState) => (rang(state) >= needed ? null : `ab Ruf ${needed}`);
const unlockOf = (id: string) => {
  const u = UNLOCKS.find((x) => x.id === id);
  if (!u) throw new Error(`Unbekannte Freischaltung: ${id}`);
  return u.reputation;
};
const steps = REPUTATION_GAIN_STEPS;
const anlagenLock = (state: GameState) => (premiumUnlocked(state, netWorth(state)) ? null : `ab ${mio(PREMIUM_WORTH)} Vermögen oder mit Family Office`);
const percent = (factor: number) => `${Math.round(factor * 100)} %`;

/** Neueste zuerst. */
export const RELEASES: Release[] = [
  {
    id: "2027-06-09-aston",
    date: "2027-06-09",
    title: "Aston Martin DB11 in fünf Farben",
    items: [
      {
        title: "Racing Green, Schwarz, Silber, Blau oder Rot",
        text: "Ab Werk bleibt der DB11 in Racing Green. Beim Kauf ist die Farbe frei, umlackieren geht jederzeit. So steht er in Garage und Hof und rollt zum Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-08-pista",
    date: "2027-06-08",
    title: "Ferrari 488 Pista in vier Farben",
    items: [
      {
        title: "Blau, Schwarz, Silber oder Rot",
        text: "Ab Werk bleibt der Pista blau, jetzt mit tieferem Lack. Die Rennstreifen behält er in jeder Farbe. Beim Kauf ist die Farbe frei, umlackieren geht jederzeit. So steht er in Garage und Hof und rollt zum Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-07-neunelf",
    date: "2027-06-07",
    title: "Porsche 911 in vier Farben",
    items: [
      {
        title: "Silber, Schwarz, Blau oder Rot",
        text: "Ab Werk bleibt der 911 silbern. Beim Kauf ist die Farbe frei, umlackieren geht jederzeit. So steht er in Garage und Hof und rollt zum Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-06-ghost",
    date: "2027-06-06",
    title: "Rolls-Royce Ghost in vier Farben",
    items: [
      {
        title: "Silber, Schwarz, Blau oder Rot",
        text: "Ab Werk bleibt der Ghost silbern. Beim Kauf ist die Farbe frei, umlackieren geht jederzeit. So steht er in Garage und Hof und rollt zum Jet. In der Garage sind auch seine Scheiben jetzt sauber.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-05-superfast",
    date: "2027-06-05",
    title: "Ferrari 812 Superfast in vier Farben",
    items: [
      {
        title: "Rot, Schwarz, Silber oder Blau",
        text: "Ab Werk bleibt er Rennrot, jetzt mit tieferem Lack. Beim Kauf ist die Farbe frei, umlackieren geht jederzeit. So steht er in Garage und Hof und rollt zum Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-04-urus",
    date: "2027-06-04",
    title: "Lamborghini Urus in vier Farben",
    items: [
      {
        title: "Ab Werk tiefschwarz",
        text: "Der Urus kommt jetzt in echtem Tiefschwarz statt Graubraun. Wähle auch Silber, Nachtblau oder Rennrot, alle mit Metallic-Lack. So steht er in Garage und Hof und rollt zum Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-03-sian",
    date: "2027-06-03",
    title: "Lamborghini Sián in fünf Farben",
    items: [
      {
        title: "Grün oder ganz anders",
        text: "Der Sián bleibt ab Werk in seinem Grün. Dazu kommen Tiefschwarz, Silber, Nachtblau und Rennrot, die kupfernen Felgen und die Carbonteile bleiben. So steht er in Garage und Hof und rollt zum Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-02-svj",
    date: "2027-06-02",
    title: "Aventador SVJ in fünf Farben",
    items: [
      {
        title: "Bronze matt oder ganz anders",
        text: "Der SVJ bleibt ab Werk in Bronze matt. Dazu kommen Tiefschwarz, Silber, Nachtblau und Rennrot, die Carbonteile bleiben schwarz. So steht er in Garage und Hof und rollt zum Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-06-01-gls",
    date: "2027-06-01",
    title: "Maybach GLS in vier Farben",
    items: [
      {
        title: "Ein Lack, rundum",
        text: "Der GLS kommt ab Werk jetzt ganz in Silber statt zweifarbig. Wähle auch Tiefschwarz, Nachtblau oder Rennrot: So steht er in Garage und Hof, rollt zum Jet und fährt nachts vor den großen Zentralen vor.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-31-stabil",
    date: "2027-05-31",
    title: "Das Spiel läuft wieder flüssig",
    items: [
      {
        title: "Scrollen und Tippen geht überall",
        text: "Verlassene Seiten und Szenen sperrten unsichtbar das Spiel, vor allem nach deinem Zuhause, nach Fahrten und im Postfach. Sie werden jetzt sofort abgebaut. Schließen und neu öffnen ist nicht mehr nötig.",
        where: "Überall im Spiel",
        isNew: false,
      },
      {
        title: "Bei schlechtem Netz geht es weiter",
        text: "Bricht die Verbindung kurz ab, wartet dein letzter Klick und läuft von selbst weiter. Bisher stürzte die Seite dabei ab.",
        where: "Überall im Spiel",
        isNew: false,
      },
      {
        title: "Auch lange Spiele bleiben schnell",
        text: "Alte Beiratssitzungen speichern nach zwei Jahren nur noch Ergebnis und Folgen, der Fuhrpark lädt nur sichtbare Bilder, und im Notizbuch klappst du Begriffe einzeln auf.",
        where: "Überall im Spiel",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-30-maybach",
    date: "2027-05-30",
    title: "Maybach S-Klasse in vier Farben",
    items: [
      {
        title: "Ein Lack, rundum",
        text: "Die S-Klasse kommt ab Werk jetzt ganz in Silber statt zweifarbig. Wähle auch Tiefschwarz, Nachtblau oder Rennrot: So steht sie in der Garage und auf dem Hof und fährt so bei Nacht vor den großen Zentralen vor.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-29-farben",
    date: "2027-05-29",
    title: "Range Rover in vier Farben",
    items: [
      {
        title: "Farbe wählen, überall sehen",
        text: "Tiefschwarz, Silber, Nachtblau oder Rennrot: Tippst du eine Farbe an, siehst du sie sofort. Lackiert steht er so in der Garage und auf dem Hof und rollt so vor. Beim Kauf ist die Farbe frei.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: true,
      },
      {
        title: "Jedes Haus mit eigener Ankunft",
        text: "In der Toskana, in der Provence und am Gut Eichenhain fährt die Kamera im Abendlicht durchs Tor bis vors Haus, in Marbella von der Straße aufs Tor zu. Danach rollt dein Wagen vor.",
        where: "Wenn du in eines dieser Häuser einziehst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-25-anfahrt",
    date: "2027-05-25",
    title: "Ankunft bei Firmen im Abendlicht",
    items: [
      {
        title: "Auch vor kleinen und mittleren Firmen fährst du vor",
        text: "Wie beim großen Konzern fährt die Kamera erst auf das Gebäude zu, dann rollt dein Wagen vor. Das klappt mit jedem deiner Wagen und auch mit der Kolonne.",
        where: "Bei Terminen vor Ort in Firmen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-23-garage",
    date: "2027-05-23",
    title: "Die neue Garage",
    items: [
      {
        title: "Drei Ebenen, jeder Wagen mit eigenem Platz",
        text: "Alle deine Wagen stehen jetzt sichtbar da, auch LaFerrari, 918 Spyder und One:1. Oben links wechselst du die Ebene und siehst, wie viele Wagen dort stehen.",
        where: "Zuhause, unten auf „Garage“",
        isNew: true,
      },
      {
        title: "Neue Modelle, scharf aus der Nähe",
        text: "Maybach GLS, Maybach S-Klasse, Range Rover, Taycan und E 63 sind neu gebaut. Tippst du einen Wagen an, fährt die Kamera heran und das Bild bleibt scharf.",
        where: "Zuhause, unten auf „Garage“",
        isNew: false,
      },
      {
        title: "Deine Kolonne steht bereit",
        text: "Gehört dir die Kolonne, stehen die schwarzen Escalades auf Ebene 3 nebeneinander. Von dort startest du mit ihr direkt zum Termin.",
        where: "Zuhause, unten auf „Garage“, Ebene 3",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-22-foyer",
    date: "2027-05-22",
    title: "Das Foyer lebt",
    items: [
      {
        title: "Gäste, Gläser, Kronleuchter",
        text: "Im Foyer reden die Gäste miteinander, im Champagner steigen die Perlen auf, und dein Blick bewegt sich leicht mit. Vorher war das ein Standbild.",
        where: "Nach Reden, bei Einladungen auf Reisen und in der Pause am Galaabend",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-21-gls",
    date: "2027-05-21",
    title: "Der GLS kommt bei Nacht",
    items: [
      {
        title: "Ankunft im Maybach GLS",
        text: "Auch mit dem Maybach GLS fährst du vor den großen Zentralen jetzt in einem durchgehenden Nachtfilm vor: nasse Straße, Abendhimmel, Licht aus dem Foyer. Steht der Wagen, geht an der Fassade der Name der Firma an.",
        where: "Bei Terminen in großen Firmen, wenn du mit dem GLS kommst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-20-presse",
    date: "2027-05-20",
    title: "Die Presse vor der Tür lebt",
    items: [
      {
        title: "Blitze und bewegte Kamera",
        text: "Vor der Tür stehst du jetzt mitten im Pulk: Hinten blitzen die Fotografen, die Mikrofone schwanken leicht, dein Blick bewegt sich mit. Vorher war das ein Standbild.",
        where: "Wenn dich die Presse vor der Tür abfängt",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-19-zentrale",
    date: "2027-05-19",
    title: "Große Firmen haben jetzt eine Zentrale",
    items: [
      {
        title: "Deine große Firma empfängt dich groß",
        text: "Besuchst du einen Standort einer eigenen Firma ab 100 Mio. € Wert, fährst du vor eine Zentrale statt vor das mittlere Bürohaus. An der Fassade leuchtet dein Zeichen, wenn die Firma ganz deinen Namen trägt, sonst ihr eigener Name.",
        where: "Bei Terminen an Standorten deiner Firmen",
        isNew: false,
      },
      {
        title: "Der Name am Haus bei jedem Wagen",
        text: "Auch wenn du mit dem Aventador, dem Ghost oder einem anderen Wagen vorfährst, steht jetzt der Name der Firma an der Zentrale. Die Karte mit dem Text kommt im Nachtfilm erst einen Moment später.",
        where: "Bei Terminen in großen Firmen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-18-maybach",
    date: "2027-05-18",
    title: "Der Maybach kommt bei Nacht",
    items: [
      {
        title: "Ankunft im Maybach",
        text: "Vor den großen Zentralen fährst du jetzt in einem durchgehenden Film vor: nasse Straße, Abendhimmel, Licht aus dem Foyer. Steht der Wagen, geht an der Fassade der Name der Firma an.",
        where: "Bei Terminen in großen Firmen, wenn dich der Maybach fährt",
        isNew: false,
      },
      {
        title: "Fünf Escalades vor fremden Häusern",
        text: "Die große Kolonne fährt jetzt auch bei anderen Konzernen im neuen Nachtfilm vor, nicht mehr nur vor deinem eigenen Haus.",
        where: "Bei Terminen mit der Kolonne",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-17-pult",
    date: "2027-05-17",
    title: "Das Pult und das Foyer",
    items: [
      {
        title: "Am Rednerpult",
        text: "Du stehst vor einem dunklen, vollen Saal. Auf dem Pult liegt deine Rede, daneben Füller und Wasserglas. So stehst du jetzt am Zahlentag da. Nach Reden sprechen dich die Leute am Bühnenrand an.",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        isNew: false,
        href: "/presse",
      },
      {
        title: "Champagner im Foyer",
        text: "Auf dem Marmortisch steht der Champagner, dahinter reden die Gäste unter Kronleuchtern. Das siehst du vor Reden, bei Einladungen und in der Pause am Galaabend.",
        where: "Bei Einladungen und Galaabenden",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-16-loge",
    date: "2027-05-16",
    title: "Loge 7",
    items: [
      {
        title: "Dein Platz in der Oper",
        text: "Nach dem Teppich sitzt du in deiner Loge. Vor dir liegen Opernglas und Programm auf dem Samt, dahinter wartet der rote Vorhang.",
        where: "Am Galaabend, wenn du hineingehst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-15-blitzlicht",
    date: "2027-05-15",
    title: "Mitten im Blitzlicht",
    items: [
      {
        title: "Die Presse vor der Tür",
        text: "Die Mikrofone der fünf Zeitungen stehen gestochen scharf vor dir, dahinter Reporter und Blitze in der Nacht. Das siehst du, wenn dich die Presse abfängt, und auf der Pressekonferenz.",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        isNew: false,
        href: "/presse",
      },
      {
        title: "Fünf Wagen bei Nacht",
        text: "Fährst du mit der großen Kolonne vor einer deiner Firmen vor, rollen fünf schwarze Escalade durch die nasse Straße und halten unter deinem Zeichen.",
        where: "Wenn du mit der Kolonne in deiner Firma auftrittst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-05-14-kollektion",
    date: "2027-05-14",
    title: "Deine ganze Kollektion fährt vor",
    items: [
      {
        title: "M4, Taycan, RS 5, E 63 und Golf im Abendlicht",
        text: "Damit rollt jeder Wagen deiner Sammlung sichtbar im Abendlicht vor: am Jet, vor der Stadtvilla und vor der Konzernzentrale.",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
        href: "/fuhrpark",
      },
      {
        title: "Taycan und E 63 überall sauber",
        text: "Seitenscheiben mit Spiegelung und echtes Chrom an der Front, auch im Line-up an der Maschine und in deinen Garagen. Alle Wagen erscheinen im Line-up jetzt gleichzeitig.",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
        href: "/fuhrpark",
      },
    ],
  },
  {
    id: "2027-05-13-abendwagen",
    date: "2027-05-13",
    title: "Drei weitere Wagen im Abendlicht",
    items: [
      {
        title: "Sián, 488 Pista und DB11 am Jet",
        text: "Nimmst du sie mit, rollen sie jetzt sichtbar im Abendlicht vor, auf dem Vorfeld, vor der Stadtvilla und vor der Konzernzentrale.",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
        href: "/fuhrpark",
      },
    ],
  },
  {
    id: "2027-05-12-gala",
    date: "2027-05-12",
    title: "Der rote Teppich bei Nacht",
    items: [
      {
        title: "Ein neuer Gang über den Teppich",
        text: "Auf der Gala gehst du jetzt bei Nacht zwischen dichten Reihen von Fotografen hindurch. Goldene Ständer mit Samtseil halten sie zurück, und bei jedem Schritt blitzen andere Kameras. Danach stehst du vor deiner Logowand.",
        where: "Bei der Gala im April und im Dezember, wenn du eingeladen bist",
        isNew: false,
        href: "/presse",
      },
    ],
  },
  {
    id: "2027-05-11-firmenlogos",
    date: "2027-05-11",
    title: "Jede Firma hat ihr eigenes Logo",
    items: [
      {
        title: "Logo im Portfolio und auf der Firmenseite",
        text: "Dieselben Logos wie auf der Wand am roten Teppich stehen jetzt im Kopf jeder Firma und auf den Kacheln im Portfolio. Firmen, die ganz deinen Namen tragen, zeigen dein Zeichen.",
        where: "Menü › Meine Firmen › Portfolio",
        isNew: false,
        href: "/portfolio",
      },
      {
        title: "Der Name am Haus",
        text: "Besuchst du einen eigenen Standort, etwa zur Eröffnung, leuchtet der Name der Firma über dem Eingang.",
        where: "Beim Vorfahren an einem Standort deiner Firma",
        isNew: false,
        href: "/karte",
      },
    ],
  },
  {
    id: "2027-05-10-logowand",
    date: "2027-05-10",
    title: "Die Wand mit deinen Logos",
    items: [
      {
        title: "Ein Halt vor den Fotografen",
        text: "Am Ende des roten Teppichs steht jetzt eine Wand mit deinem Zeichen und den Logos deiner sieben stärksten Firmen. Kaufst oder verkaufst du, ändert sie sich mit. Vor welchem Logo du stehen bleibst, steht am Morgen in der Zeitung.",
        where: "Beim großen Auftritt in der Oper, jedes Jahr im April und Dezember",
        isNew: true,
        href: "/presse",
      },
      {
        title: "Das Foto hat Folgen",
        text: "Vor dem Logo einer Firma wächst sie vier Monate lang schneller. Vor deinem eigenen Namen wirst du bekannter. Läuft über die Firma eine schlechte Geschichte, heizt das Foto sie an. Was passiert, steht vorher bei jeder Wahl.",
        where: "Beim großen Auftritt, nach dem Gang über den Teppich",
        isNew: false,
        href: "/presse",
      },
    ],
  },
  {
    id: "2027-05-09-vorfahrt",
    date: "2027-05-09",
    title: "Die Hypercars rollen vor",
    items: [
      {
        title: "LaFerrari, 918 und One:1 fahren an den Jet",
        text: "Fährst du mit einem der drei, siehst du ihn jetzt im Abendlicht aufs Vorfeld, vor dein Haus und vor die Firmenzentrale rollen, auch zusammen mit deinen anderen Wagen.",
        where: "Bei jeder Reise mit eigenem Wagen",
        isNew: false,
        href: "/fuhrpark",
      },
    ],
  },
  {
    id: "2027-05-08-hypercars",
    date: "2027-05-08",
    title: "Drei Hypercars für die Sammlung",
    items: [
      {
        title: "LaFerrari, 918 Spyder und One:1",
        text: "Sie stehen in keinem Autohaus. Du kommst über die Warteliste, eine Auktion oder einen Kontakt an sie heran, und wie alle seltenen Modelle gewinnen sie mit den Jahren an Wert. In Garage, Halle und auf den Höfen stehen sie ganz vorn.",
        where: "Menü › Privat › Fuhrpark",
        isNew: true,
        href: "/fuhrpark",
      },
    ],
  },
  {
    id: "2027-05-07-garage",
    date: "2027-05-07",
    title: "Deine Garage und die Sammlerhalle",
    items: [
      {
        title: "Alle Wagen aufgereiht unter dem Penthouse",
        text: "Die Garage am Penthouse und die Sammlerhalle haben ihr großes Bild. Darin stehen genau die Wagen, die du dorthin gestellt hast, im Licht des Raums.",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
        href: "/fuhrpark",
      },
    ],
  },
  {
    id: "2027-05-06-hof",
    date: "2027-05-06",
    title: "Deine Sammlung vor deinem Haus",
    items: [
      { title: "Ein Hof für jedes Haus", text: "Stadtvilla, Landhaus, Provence, Marbella und Toskana zeigen jetzt im großen Bild genau die Wagen, die du dorthin gestellt hast. Holst du einen weiteren dazu, steht er mit auf dem Hof.", where: "Menü › Privat › Fuhrpark", href: "/fuhrpark", isNew: true },
    ],
  },
  {
    id: "2027-05-05-reihe",
    date: "2027-05-05",
    title: "Deine Wagen vor dem Jet",
    items: [
      { title: "Alle zusammen im Bild", text: "Nimmst du mehrere eigene Wagen mit zum Flugzeug, öffnet sich nach der Anfahrt der Blick: Alle stehen aufgereiht vor deiner Maschine, genau die, die du ausgewählt hast.", where: "In der Garage vor einem Flug: weitere Wagen dazunehmen", isNew: true },
    ],
  },
  {
    id: "2027-05-04-ausstieg",
    date: "2027-05-04",
    title: "Der 911 wartet am Jet",
    items: [
      { title: "Aussteigen und selbst fahren", text: "Fährst du nach der Landung selbst, steht jetzt der silberne 911 unten an der Treppe, der Schlüssel wird dir dort übergeben. Mit Fahrer wartet weiter der Maybach GLS.", where: "Wenn du mit dem Jet zu einem Termin fliegst und am Ziel selbst fährst", isNew: false },
    ],
  },
  {
    id: "2027-05-03-ausstieg",
    date: "2027-05-03",
    title: "Aus dem Jet auf das Tarmac",
    items: [
      { title: "Der Blick aus der Jettür", text: "Nach der Landung stehst du in der Tür und schaust die Treppe hinunter: Unten warten dein Fahrer, der Maybach GLS und dein Gepäck. Von dort geht es weiter zum Termin.", where: "Wenn du mit dem Jet zu einem Termin fliegst und dich fahren lässt", isNew: true },
    ],
  },
  {
    id: "2027-05-02-konzern",
    date: "2027-05-02",
    title: "Mit der Kolonne zum Konzern",
    items: [
      { title: "Neuer Film bei fremden Konzernen", text: "Kommst du mit drei Escalades zu einem Konzern, siehst du jetzt auch dort die ganze Fahrt: über die nasse Straße am Abend bis vor den Eingang.", where: "Wenn du mit drei Wagen zu einem Konzern fährst", isNew: false },
    ],
  },
  {
    id: "2027-05-01-kolonne",
    date: "2027-05-01",
    title: "Die Kolonne kommt am Abend an",
    items: [
      { title: "Neuer Film vor deiner Firma", text: "Kommst du mit drei Wagen zu einer großen Firma, die dein Zeichen trägt, fährt die Kamera mit: tief neben dem ersten Escalade über die nasse Straße, bis das Haus mit deinem Zeichen im Bild steht.", where: "Wenn du bei einem Leck mit drei Wagen zu einer Firma mit deinem Zeichen fährst", isNew: false },
    ],
  },
  {
    id: "2027-04-30-plaetze",
    date: "2027-04-30",
    title: "Mit mehreren Wagen zum Jet",
    items: [
      { title: "Weitere Wagen mitnehmen", text: "Fliegst du zu einem Termin, wählst du in der Garage weitere eigene Wagen vom selben Standort dazu. Jeder bringt Leute aus deinem Team mit: im SVJ sitzt eine Person neben dir, im Maybach GLS sind es drei.", where: "Zuhause › Garage, wenn du zu einem Termin aufbrichst", isNew: true, href: "/schreibtisch" },
      { title: "Mit mehreren Leuten fliegen", text: "Am Flugzeug hakst du an, wer mitkommt, im Gulfstream bis zu zwölf Leute. Am Ziel warten dann genug Wagen, der Preis steht vorher da.", where: "Am Flugzeug, vor dem Einsteigen", isNew: true },
      { title: "Gäste achten auf deinen Auftritt", text: "Manchmal fliegt jemand vom Kunden mit. Drei oder mehr eigene Wagen bringen beim Konzern und auf der Bühne 5 % mehr Honorar, beim Familienbetrieb und bei Gründern 5 % weniger.", where: "Zuhause › Garage, wenn du zu einem Termin aufbrichst", isNew: true, href: "/schreibtisch" },
    ],
  },
  {
    id: "2027-04-30-orte",
    date: "2027-04-30",
    title: "Du bestimmst, wo jeder Wagen steht",
    items: [
      { title: "Ein Ort für jeden Wagen", text: "Weise jedem Wagen eines deiner Häuser, das Penthouse oder die Halle zu. Du siehst vorher, was der Transport kostet.", where: "Menü › Privat › Fuhrpark", isNew: true, href: "/fuhrpark" },
      { title: "Alle auf einmal holen", text: "Unter „Wo deine Wagen stehen“ siehst du jeden Ort mit seinen Wagen. Ein Tippen holt alle übrigen dorthin. An deinen Häusern ist jetzt Platz für die ganze Sammlung, an selbst gebauten für 10 Wagen, mit Tiefgarage für 18.", where: "Menü › Privat › Fuhrpark", isNew: true, href: "/fuhrpark" },
    ],
  },
  {
    id: "2027-04-29-haus",
    date: "2027-04-29",
    title: "Jaleel Ventures als Investor",
    items: [
      {
        title: "Dein Haus steht in jeder Firma",
        text: "In Gesellschafterlisten, Abstimmungen, Beiräten und Ranglisten steht jetzt Jaleel Ventures statt „Du“. Auch dein Fonds und dein Syndikat tragen den Namen, in bestehenden und in neuen Firmen.",
        where: "In jeder Firma unter Gesellschafter",
        isNew: false,
      },
      {
        title: "Landeanflug aus deinem Fenster",
        text: "Du sitzt nah am Jetfenster und die Stadt zieht vorbei, das Wahrzeichen mitten im Bild. Köln fliegt schon als Film, die anderen Städte folgen.",
        where: "Bei jedem Flug mit deinem Jet, kurz vor der Landung",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-04-28-zeichen",
    date: "2027-04-28",
    title: "Dein Zeichen am Jet und an der Zentrale",
    items: [
      {
        title: "Das DJ-Zeichen für deine Marke",
        text: "Du kannst dein eigenes Zeichen auswählen. Bleiben Name und Farbe gleich, kostet der Wechsel weder Geld noch Stärke.",
        where: "Menü › Netzwerk und Öffentlichkeit › Deine Marke",
        isNew: true,
        href: "/marke",
      },
      {
        title: "Am Leitwerk, wenn du abhebst",
        text: "Dein Challenger und dein G700 tragen das Zeichen jetzt auch im Startfilm. Dafür muss der Jet auf der Markenseite lackiert sein. Gemietete Maschinen bleiben neutral.",
        where: "Beim Abflug mit deinem eigenen Jet",
        isNew: true,
      },
      {
        title: "Leuchtend an der Fassade",
        text: "Fährst du mit der Kolonne vor eine Firma mit deinem Namen, leuchtet das Zeichen an der Zentrale. Bürotürme mit deinem Schild zeigen es ebenfalls.",
        where: "Bei deinen Firmen und in deinen Immobilien",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-04-27-route",
    date: "2027-04-27",
    title: "Von Ort zu Ort statt jedes Mal nach Hause",
    items: [
      {
        title: "Jeder Flug zählt einzeln",
        text: "Nach einem Termin bist du wirklich dort. Von da geht es zum nächsten Ziel oder nach Hause, jede Strecke mit ihrem Preis. Dein Jet steht am Ort. Steigst du um, zahlst du seinen Leerflug.",
        where: "Nach jedem Termin außerhalb deiner Gegend",
        isNew: true,
      },
      {
        title: "Mit Fahrer oder selbst",
        text: "Das entscheidest du beim Aufbruch für die ganze Reise. Am Ziel wartet ein Maybach GLS mit deinem Fahrer oder ein Porsche 911 für dich allein. Je nach Termin passt der eine oder der andere besser.",
        where: "Bei der Wagenwahl in der Garage, sobald du fliegst",
        isNew: true,
      },
      {
        title: "Höhere Honorare, Kunde zahlt die Reise",
        text: "Ab 100 und noch einmal ab 500 Mio. € Vermögen steigen die Honorare, auf anderen Kontinenten ebenso. Ab 25 Mio. € zahlt der Kunde deinen Flug hin und zurück. Verbindest du Termine, bleibt dir der Rest. Gilt für neue Aufträge ab dem nächsten Monat.",
        where: "Bei jedem Auftrag im Kalender",
        isNew: false,
        href: "/kalender",
      },
    ],
  },
  {
    id: "2027-04-26-ghost",
    date: "2027-04-26",
    title: "Der Rolls-Royce Ghost mit neuer Front",
    items: [
      {
        title: "Poliertes Chrom und klare Scheinwerfer",
        text: "Der Ghost ist neu gerechnet: einzelne Lamellen im Grill, Leuchten hinter klarem Glas und polierte Felgen. So rollt er am Jet, an der Stadtvilla und am großen Firmensitz vor.",
        where: "Bei der Anreise mit dem Ghost aus deinem Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-25-vollbild",
    date: "2027-04-25",
    title: "Szenen ohne Reste im Hintergrund",
    items: [
      {
        title: "Nichts scheint mehr durch",
        text: "Beim Notar, im Jet, vor der Presse und in allen anderen Szenen war oben am Bildschirm noch die Seite dahinter zu sehen und rollte mit. Jetzt steht dort nur noch die Szene.",
        where: "In allen Szenen im Vollbild",
        isNew: false,
      },
      {
        title: "Die Fluganzeige sitzt im Bildschirm",
        text: "Zielort und Flugzeit im Jet lagen wie ein Schild vor dem Bildschirm an der Wand. Jetzt gehören sie zum Bild und bewegen sich mit der Kamera.",
        where: "Auf jeder Reise mit dem Challenger",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-24-maulwurf",
    date: "2027-04-24",
    title: "Jemand redet mit der Presse",
    items: [
      {
        title: "Der Maulwurf",
        text: "Eine Zahl aus eurer Runde steht in der Zeitung. Sammle Beweise, stelle eine Falle, fahre zu der Person und entscheide, was aus ihr wird. Danach warten die Mikrofone. Neun Fälle, etwa alle zwölf bis achtzehn Monate einer.",
        where: "Kommt per Post und liegt dann auf deinem Schreibtisch",
        unlock: (s) => (s.month >= 14 ? null : "ab dem zweiten Jahr"),
        isNew: true,
      },
      {
        title: "Die Kolonne: drei oder fünf schwarze Escalades",
        text: "Kaufen oder je Einsatz mieten. Sie bringt dein halbes Team zum großen Jet, macht Eindruck bei Konzernen, Banken und den ganz Reichen und setzt andere unter Druck. In Familienbetrieben schadet sie, und wer sie zu oft nutzt, wird verspottet.",
        where: "Menü › Privat › Fuhrpark",
        href: "/fuhrpark",
        unlock: (s) => (rang(s) >= KOLONNE.zeigen ? null : `ab Ruf ${KOLONNE.zeigen}`),
        isNew: true,
      },
    ],
  },
  {
    id: "2027-04-23-jettuer",
    date: "2027-04-23",
    title: "Durch die Jettür siehst du jetzt hinein",
    items: [
      {
        title: "Echter Eingang bei allen drei Jets",
        text: "Hinter der offenen Tür war eine Holzwand. Jetzt siehst du die Bordküche mit Kaffeemaschine, das Ledersofa und das Fenster dahinter, beim gemieteten Jet, bei der Challenger und bei der Gulfstream.",
        where: "Beim nächsten Flug auf dem Vorfeld",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-22-gls",
    date: "2027-04-22",
    title: "Der Maybach GLS rollt im Abendlicht vor",
    items: [
      {
        title: "Neue Front für den Maybach GLS",
        text: "Der Grill mit den senkrechten Streben, klare Scheinwerfer mit Lichtleiste und der Stern auf der Haube sind neu gebaut. Der Wagen rollt jetzt auch im Abendlicht vor, am Jet, an der Stadtvilla und am großen Firmensitz.",
        where: "Garage, dann zum nächsten Termin",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-21-flugkosten",
    date: "2027-04-21",
    title: "Fliegen kostet, was es wirklich kostet",
    items: [
      {
        title: "Echte Preise für Jet und Hubschrauber",
        text: "Köln–Frankfurt und zurück: Hubschrauber 3.150 €, Challenger 7.500 €, G700 10.000 €. Darin stecken Flugstunden, Landung und Abfertigung. Fernflüge rechnen nach Kilometern. Gemietet kostet es gut das Doppelte.",
        where: "Bei der Wahl der Anreise zu jedem Termin",
        isNew: false,
      },
      {
        title: "Der Challenger kostet 18 Mio. €",
        text: "So viel zahlt man für einen gebrauchten. Hast du ihn schon, behältst du ihn ohne Nachzahlung. Teure Wege wählt das Spiel nur noch von selbst, wenn sie gegen dein Geld kaum auffallen.",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-20-urus",
    date: "2027-04-20",
    title: "Der Urus fährt vor",
    items: [
      {
        title: "Lamborghini Urus im Abendlicht",
        text: "Dein Urus rollt jetzt in warmer Abendsonne vor: am Jet, an der Stadtvilla und über den Vorplatz am großen Firmensitz. Lack, Tagfahrlicht und Schatten passen zum Licht des Ortes.",
        where: "Bei der Anreise mit dem Urus aus deinem Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-19-neunelf",
    date: "2027-04-19",
    title: "Der 911 fährt vor",
    items: [
      {
        title: "Porsche 911 Turbo S im Abendlicht",
        text: "Dein 911 rollt jetzt in warmer Abendsonne vor: am Jet, an der Stadtvilla und über den Vorplatz am großen Firmensitz. Gelbe Bremssättel, Lack und Schatten passen zum Licht des Ortes.",
        where: "Bei der Anreise mit dem 911 aus deinem Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-18-firmensitz",
    date: "2027-04-18",
    title: "Ankunft am großen Firmensitz",
    items: [
      {
        title: "Über den Vorplatz bis zum Eingang",
        text: "Bei Konzernen, Banken und großen Übernahmen fährst du jetzt über den Platz auf die Zentrale zu: beleuchtete Halle, Fahnen, nasses Pflaster in der Abendsonne. Dann rollt dein Wagen vor.",
        where: "Bei Terminen vor Ort, mit Maybach, Range Rover, Ghost, Aventador SVJ oder 812",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-04-17-achtzwoelf",
    date: "2027-04-17",
    title: "Der 812 fährt vor",
    items: [
      {
        title: "Ferrari 812 im Abendlicht",
        text: "Dein 812 rollt jetzt in warmer Abendsonne bis vor den Jet, mit Spiegelungen im Lack und eigenem Schatten auf dem Beton. Auch an der Stadtvilla fährt er so vor.",
        where: "Bei der Anreise mit dem 812 aus deinem Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-16-gaeste",
    date: "2027-04-16",
    title: "Echtere Gäste am Tisch",
    items: [
      {
        title: "Deine Gäste sitzen sichtbar natürlicher",
        text: "Alle zwölf Gäste haben eine echtere Haut, und ihre Hände liegen richtig auf dem Tisch. An der Miene liest du weiter ab, wie jemand zu dir steht.",
        where: "Zuhause › Wohnzimmer › Abendessen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-15-teppich",
    date: "2027-04-15",
    title: "Roter Teppich als Film",
    items: [
      {
        title: "Du gehst wirklich auf die Oper zu",
        text: "Links und rechts drängen sich die Fotografen, Blitze treffen dich im Vorbeigehen, und jemand ruft nach deiner Begleitung. Danach posierst du kurz vor der Treppe für das Foto.",
        where: "Bei der nächsten Gala, zu der du eingeladen bist",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-14-gesichter",
    date: "2027-04-14",
    title: "Echtere Gesichter",
    items: [
      {
        title: "Dein Team, deine Partner und deine Gegenüber",
        text: "Haut mit Poren, Fältchen und natürlicher Farbe, dazu dichteres Haar. Die Porträts sind überall neu: bei der Begleitung in den Jet, am Verhandlungstisch, in der Quartalsrunde und bei Anrufen unterwegs.",
        where: "Überall, wo du Leuten gegenüberstehst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-13-svj",
    date: "2027-04-13",
    title: "Aventador SVJ im Abendlicht",
    items: [
      {
        title: "Der SVJ rollt neu vor",
        text: "Auf dem Vorfeld und vor deiner Stadtvilla fährt der Aventador SVJ jetzt bei tiefer Sonne vor, und du siehst jede Kante im Lack. Die Fahrt durchs Tor nach Hause gibt es mit ihm jetzt auch.",
        where: "Wenn du mit dem Aventador SVJ zum Jet oder nach Hause fährst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-12-stadtvilla",
    date: "2027-04-12",
    title: "Durchs Tor nach Hause",
    items: [
      {
        title: "Neue Ankunft an der Stadtvilla",
        text: "Das Tor schwingt auf, du fährst hindurch auf dein Haus zu, und dein Wagen rollt vor. Mit Maybach, Range Rover und Ghost läuft das schon, die anderen Wagen und Häuser folgen nach und nach.",
        where: "Wenn du in deiner Stadtvilla ankommst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-11-vorfeld",
    date: "2027-04-11",
    title: "Das Vorfeld im Abendlicht",
    items: [
      {
        title: "Mit dem eigenen Wagen bis an die Maschine",
        text: "Maybach, Range Rover und Ghost rollen jetzt im Abendlicht vor deinen Jet oder Hubschrauber, mit offenem Hangar, Stromwagen und Gepäck dahinter. Die übrigen Wagen folgen nach und nach.",
        where: "Bei jedem Flug, zu dem du mit einem dieser Wagen fährst",
        isNew: false,
      },
      {
        title: "Jemand öffnet dir die Tür",
        text: "Die Tür schwingt auf, und draußen steht deine Maschine im selben Licht wie später beim Start. Wirst du gefahren, steigst du hinten aus, fährst du selbst, vorn.",
        where: "Direkt nach der Vorfahrt",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-10-start",
    date: "2027-04-10",
    title: "Die G700 hebt ab",
    items: [
      {
        title: "Neuer Start für die Langstrecke",
        text: "Auch die G700 startet jetzt mit echter Kamerafahrt im Abendlicht. Damit haben alle Jets und der Hubschrauber den neuen Film.",
        where: "Bei jedem Flug mit der G700",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-09-start",
    date: "2027-04-09",
    title: "Auch der weiße Jet startet im Abendlicht",
    items: [
      {
        title: "Neuer Start für gecharterte Jets",
        text: "Die Kamera fährt neben dem Jet her, bis er die Bahn verlässt. Bisher hatte nur dein schwarzer Challenger diesen Film.",
        where: "Bei jedem Flug mit einem gecharterten Jet",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-08-start",
    date: "2027-04-08",
    title: "Dein Challenger startet wie im Film",
    items: [
      {
        title: "Neuer Start im Abendlicht",
        text: "Die Kamera fährt neben dem Jet her. Er beschleunigt, hebt die Nase und verlässt die Bahn, hinter den Triebwerken flimmert die Luft.",
        where: "Bei jedem Flug mit dem schwarzen Challenger",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-07-start",
    date: "2027-04-07",
    title: "Der Hubschrauber hebt wirklich ab",
    items: [
      {
        title: "Neuer Start im Abendlicht",
        text: "Die Kamera steht jetzt neben dem Landeplatz und geht mit hoch. Der Rotor dreht sich, die Lichter am Boden bleiben zurück, dahinter zieht der Himmel vorbei.",
        where: "Bei jedem Flug mit dem Hubschrauber",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-06-vierstaedte",
    date: "2027-04-06",
    title: "Zürich, Wien, Mailand und Madrid",
    items: [
      {
        title: "Vier neue Städte zum Hineinzoomen",
        text: "Auf der Europakarte gehst du jetzt auch in Zürich, Wien, Mailand und Madrid bis in die Stadt hinein, bei Tag und am Abend. Deine Firmen, Häuser und Hotels stehen dort an ihrer Adresse.",
        where: "Menü › Meine Firmen › Karte",
        isNew: true,
        href: "/karte",
      },
      {
        title: "Landeanflug auf alle elf Städte",
        text: "Auch vor der Landung in Zürich, Wien, Mailand und Madrid siehst du die Stadt im Abendlicht. Baust du in Wien, steht dein Haus oder Turm mit im Bild.",
        where: "Bei jedem Flug in eine dieser Städte",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-05-staedte",
    date: "2027-04-05",
    title: "Dein Bau in der Skyline",
    items: [
      {
        title: "Was du baust, steht in der Stadt",
        text: "Baust du in Hamburg, Berlin, Frankfurt oder München, siehst du auf der Karte erst die Baustelle mit Kränen und später das fertige Haus. Ab 15 Etagen wird es ein Turm. Die Nadel steht genau davor.",
        where: "Menü › Meine Firmen › Karte",
        isNew: true,
        href: "/karte",
      },
      {
        title: "Dein Turm beim Landeanflug",
        text: "Fliegst du in eine Stadt, in der dein eigener Turm steht, siehst du ihn vor der Landung mit in der Skyline.",
        where: "Bei jedem Flug nach Hamburg, Berlin, Frankfurt oder München",
        isNew: true,
      },
      {
        title: "Schärfere Städte von oben",
        text: "Alle sieben Städte zeigen die neuen Wahrzeichen, am Tag und am Abend mit Flutlicht.",
        where: "Auf der Karte, in jeder Stadt",
        isNew: false,
        href: "/karte",
      },
    ],
  },
  {
    id: "2027-04-04-sitzen",
    date: "2027-04-04",
    title: "Richtig sitzen im Jet",
    items: [
      {
        title: "Deine Begleitung lehnt sich an",
        text: "Alle zwölf Personen saßen im Challenger und im G700 vorn auf der Kante. Jetzt sitzen sie tief im Sessel, mit dem Rücken an der Lehne, und nicht mehr alle in derselben Haltung.",
        where: "Bei jedem Flug mit Begleitung",
        isNew: false,
      },
      {
        title: "Auch der Pilot sitzt richtig",
        text: "Im Hubschrauber saß der Pilot zu hoch und zu weit vorn. Jetzt lehnt er am Sitz, die Hand am Steuer.",
        where: "Bei jedem Flug mit dem Hubschrauber",
        isNew: false,
      },
      {
        title: "Dein Flug auf dem Bildschirm",
        text: "Der Bildschirm in der Kabine zeigte immer denselben Flug nach München. Jetzt steht dort dein Ziel und wie lange du fliegst.",
        where: "In der Kabine des Challenger",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-03-landeanflug",
    date: "2027-04-03",
    title: "Landeanflug auf deine Städte",
    items: [
      {
        title: "Du siehst, wo du landest",
        text: "Fliegst du nach Hamburg, Köln, Berlin, Frankfurt, München, London oder Paris, siehst du die Stadt vor der Landung im Abendlicht, mit dem Jet und mit dem Hubschrauber.",
        where: "Bei jedem Flug in eine dieser Städte",
        isNew: true,
      },
      {
        title: "Wahrzeichen genauer gebaut",
        text: "Der Kölner Dom hat Strebepfeiler und Fialen, der Eiffelturm glitzert golden, und Kirchen und Rathäuser stehen abends im Flutlicht.",
        where: "Auf der Karte, in jeder Stadt",
        isNew: false,
        href: "/karte",
      },
    ],
  },
  {
    id: "2027-04-02-jetkabine",
    date: "2027-04-02",
    title: "Du sitzt richtig im Jet",
    items: [
      {
        title: "Neue Kabinen aus deinem Sessel",
        text: "In beiden Jets schaust du jetzt aus deinem eigenen Sessel. Wen du mitnimmst, der sitzt dir gegenüber, und zwar jeder aus deinem Team.",
        where: "Bei jedem Flug mit Jet oder G700",
        isNew: false,
      },
      {
        title: "Videoanrufe auf dem Handy",
        text: "Wer dich unterwegs anruft, ist jetzt auch auf dem kleinen Bildschirm ganz im Bild.",
        where: "Unterwegs, wenn jemand per Video anruft",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-04-01-staedte",
    date: "2027-04-01",
    title: "Deine Städte von oben, neuer Innenraum im Wagen",
    items: [
      {
        title: "Sieben Städte aus echten Kartendaten",
        text: "Hamburg, Köln, Berlin, Frankfurt, München, London und Paris stehen dort, wo sie wirklich stehen. Tippe auf der Karte auf eine Stadt, dann bist du mittendrin.",
        where: "Menü › Meine Firmen › Karte",
        isNew: true,
        href: "/karte",
      },
      {
        title: "Jede Firma hat jetzt eine Adresse",
        text: "Firmen, Häuser, Hotels und Baustellen leuchten an ihrem Platz. Tippst du sie an, siehst du die Zahlen und was gerade ansteht.",
        where: "Auf der Karte, in jeder Stadt",
        isNew: true,
        href: "/karte",
      },
      {
        title: "Was auf dieselbe Reise passt",
        text: "In jeder Stadt steht, welche Termine in der Nähe liegen. Von dort kommst du direkt in die Routenplanung.",
        where: "Auf der Karte, in jeder Stadt",
        isNew: true,
      },
      {
        title: "Fahrt mit Chauffeur",
        text: "Der Innenraum ist ganz neu: helles Leder mit Nähten, Holz, Bildschirme und eine Waldstraße, die wirklich an dir vorbeizieht.",
        where: "Bei jeder Fahrt mit Fahrer",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-31-vitrine",
    date: "2027-03-31",
    title: "Vitrine in der Wand, Begleitung im Jet",
    items: [
      {
        title: "Vitrine im Arbeitszimmer",
        text: "Sie ist fest in die Wand eingebaut, und jedes Fach hat echte Tiefe. Beim Umsehen bleibt sie an ihrem Platz, das alte Gemälde blitzt nicht mehr durch.",
        where: "Zuhause › Arbeitszimmer, rechts vom Schreibtisch",
        isNew: false,
      },
      {
        title: "Deine Begleitung sitzt mit im Jet",
        text: "Nimmst du jemanden im Challenger mit, sitzt die Person dir in der Kabine gegenüber. Ruft unterwegs jemand an, siehst du das Gesicht im Videoanruf.",
        where: "Auf Reisen mit dem Jet",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-30-ankunft",
    date: "2027-03-30",
    title: "Landeanflug auf New York, Dubai, Tokio und Singapur",
    items: [
      { title: "Die Stadt beim Landen", text: "Bevor es vor Ort losgeht, siehst du die Stadt aus der Luft: Midtown in der Abendsonne, den Burj Khalifa vor dem Golf, den Tokyo Tower mit dem Fuji und Marina Bay Sands in der Dämmerung.", where: "Menü › Netzwerk und Öffentlichkeit › Große Reisen", isNew: true, href: "/reisen" },
      { title: "Auch bei Aufträgen", text: "Führt dich ein Auftrag in eine der vier Städte, kommt derselbe Blick kurz vor der Ankunft. Mit einem Tipp geht es direkt weiter.", where: "Bei jedem Flug zu einem Termin in einer dieser Städte", isNew: true },
    ],
  },
  {
    id: "2027-03-29-ki",
    date: "2027-03-29",
    title: "Deine eigene KI",
    items: [
      { title: "Eine Frage im Monat", text: "Welche Aktie ist zu billig? Was stimmt an dieser Firma nicht? Wo knallt es bei dir als Nächstes? Welcher Hinweis der Nachtbörse ist falsch? Sie wertet dafür aus, was in deinem Spiel wirklich passiert.", where: "Menü › Arbeitsplatz › Deine KI", isNew: true, href: "/ki", unlock: (s) => (netWorth(s) >= 10_000_000 ? null : "ab 10 Mio. € Vermögen") },
      { title: "Sie kann sich irren", text: "Am Anfang stimmen etwa 60 % der Antworten, voll ausgebaut etwa 85 %, an der Börse höchstens gut 70 %. Du siehst, wie sicher sie ist und später, ob sie recht hatte.", where: "Unter Antworten auf der Seite deiner KI", isNew: false },
      { title: "Vom Rechner zur Firma", text: "Du baust sie in vier Schritten aus. Ein eigenes Rechenzentrum macht alles ein Drittel billiger. Ist sie gut genug, gründest du sie als Firma aus, verlierst aber deinen Vorsprung.", where: "Unter Ausbau auf der Seite deiner KI", isNew: false },
    ],
  },
  {
    id: "2027-03-28-nacht",
    date: "2027-03-28",
    title: "Deine Vitrine und die Nachtbörse",
    items: [
      { title: "Die Nachtbörse", text: "Abends legen NVIDIA, Tesla und andere ihre Zahlen vor. Du liest die Hinweise, setzt auf steigend oder fallend und siehst den Kurs live. Mehr als deinen Einsatz verlierst du nie. Am Morgen zieht Europa nach. Alles freiwillig.", where: "Menü › Vermögen anlegen › Nachtbörse", isNew: true, href: "/nachtboerse", unlock: (s) => (netWorth(s) >= 5_000_000 ? null : "ab 5 Mio. € Vermögen") },
      { title: "Deine Verkäufe an der Wand", text: "Im Arbeitszimmer hängt jetzt deine Vitrine. Jeder Verkauf steht dort als Block mit Name, Preis und Jahr, je größer, desto edler. Tippst du ihn an, siehst du, was du eingesetzt und verdient hast.", where: "Zuhause, im Arbeitszimmer rechts neben dem Schreibtisch", isNew: true, href: "/schreibtisch" },
      { title: "Sie wächst mit", text: "Neue Stücke leuchten auf, freie Fächer zeigen, was als Nächstes kommt und wie weit du bist. Reicht der Platz nicht mehr, kommt eine weitere Wand dazu.", where: "In der Vitrine im Arbeitszimmer", isNew: false },
    ],
  },
  {
    id: "2027-03-27-sessel",
    date: "2027-03-27",
    title: "Die Stadtvilla ist richtig eingerichtet",
    items: [
      { title: "Sessel schauen zur Runde", text: "Im Wohnzimmer der Stadtvilla standen die Samtsessel mit dem Rücken zum Tisch. Jetzt sitzt man sich gegenüber, tagsüber und am Abend.", where: "Zuhause, wenn du in der Stadtvilla wohnst", isNew: false },
    ],
  },
  {
    id: "2027-03-26-landhaus",
    date: "2027-03-26",
    title: "Gut Eichenhain von innen",
    items: [
      { title: "Eigene Räume im Landhaus", text: "Balken an der Decke, Bruchstein, Ledersofa und ein Kamin mitten im Raum. Draußen liegen Koppel, Buchsgarten und eine Feuerstelle, abends leuchtet alles.", where: "Zuhause, wenn du auf Gut Eichenhain wohnst", href: "/wohnen", isNew: true },
      { title: "Hotels in voller Schärfe", text: "Lobby, Pool, Bar, Suite und alle anderen Ansichten sind neu gerechnet.", where: "Menü › Vermögen anlegen › Hotels", href: "/hotels", isNew: false },
    ],
  },
  {
    id: "2027-03-25-villa",
    date: "2027-03-25",
    title: "Bau dein eigenes Haus",
    items: [
      { title: "Vom Bauplatz bis zum Schlüssel", text: "An der Elbe, auf Mallorca oder in Kitzbühel: Du suchst das Grundstück aus, wählst Stil und Räume und wohnst danach dort. Jeder Ort hat eigene Nachbarn und kurze Wege zu anderen Terminen.", where: "Menü › Privat › Wohnen", href: "/wohnen", isNew: true, unlock: (s) => (rang(s) >= VILLA.ab ? null : `ab Ruf ${VILLA.ab}`) },
      { title: "Rundgang durch den Rohbau", text: "Bevor du die zweite Rate zahlst, gehst du mit dem Polier durch. Drei von fünf Stellen schafft ihr. Was du übersiehst, zahlst du später selbst.", where: "Auf deiner Baustelle, sobald der Rohbau steht", href: "/wohnen", isNew: true },
      { title: "Räume, die etwas bringen", text: "Weinkeller, Spa, Gästehaus, Sitzungssaal, Tiefgarage, Landeplatz oder Pool: Jeder Raum wirkt dort weiter, wo du ihn nutzt, zum Beispiel beim Abendessen oder in der Quartalsrunde.", where: "Beim Entwurf deines Hauses", href: "/wohnen", isNew: true },
    ],
  },
  {
    id: "2027-03-24-hotels",
    date: "2027-03-24",
    title: "Hotels selbst führen",
    items: [
      {
        title: "Dein Haus, deine Preise",
        text: "Statt ein Hotel zu verpachten, führst du es selbst: Direktion einstellen, Preise für volle und ruhige Monate, Service und Ausbau. Palma ist im August voll und im Februar leer, Frankfurt lebt von Messen.",
        where: "Menü › Vermögen anlegen › Hotels",
        href: "/hotels",
        isNew: true,
      },
      {
        title: "Hör auf deine Gäste",
        text: "Klingt eine Bewertung seltsam, stimmt im Haus etwas nicht. Lass an der richtigen Stelle suchen oder fahr selbst hin. Etwa alle paar Monate braucht die Direktion eine Entscheidung von dir, und die Folge kommt später.",
        where: "Auf der Seite deines Hotels",
        isNew: true,
      },
      {
        title: "Name über der Tür und Hotelgruppe",
        text: "Eigener Name oder eine große Marke mit Gebühr und Regeln. Ab drei Häusern mit einem vollen Jahr gründest du eine Gruppe: eine echte Firma, die du verkaufen oder an die Börse bringen kannst.",
        where: "Menü › Vermögen anlegen › Hotels",
        href: "/hotels",
        isNew: true,
      },
      {
        title: "Deine Baustelle in echt",
        text: "Statt der Zeichnung siehst du jetzt die Baustelle selbst: Grube, Rohbau, Kräne und Netze, Glas, das nach oben wächst, und das fertige Haus.",
        where: "Menü › Vermögen anlegen › Bauprojekte",
        href: "/bauen",
        isNew: false,
      },
      {
        title: "Zwölf Wagen neu fotografiert",
        text: "Unter anderem Aventador SVJ, 812, 488 Pista, Sián, 911 Turbo S, DB11, M4, RS 5 und Golf: genauer modelliert und in warmem Licht.",
        where: "Menü › Privat › Fuhrpark",
        href: "/fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-23-immobilien",
    date: "2027-03-23",
    title: "Immobilien neu gerechnet",
    items: [
      {
        title: "Dein Bestand ist nachbewertet",
        text: "Mieten waren zu niedrig, Kosten zu hoch, und Häuser verloren durch Abnutzung fast jeden Zuwachs. Alle deine Objekte, privat und in den Holdings, sind seit dem Kauf neu gerechnet. Ein Brief zeigt vorher und nachher.",
        where: "Menü › Vermögen anlegen › Immobilien",
        isNew: false,
        href: "/immobilien",
      },
      {
        title: "Der Markt folgt dem Zins",
        text: "Ist der Zins hoch, bekommst du für denselben Preis mehr Miete. Kaufst du dann und der Zins fällt, steigt dein Haus im Wert. Vor dem Kauf siehst du, was im Jahr auf dein eigenes Geld herauskommt.",
        where: "Immobilien, Marktplatz",
        isNew: false,
        href: "/immobilien",
      },
      {
        title: "Kein Kredit, der dich später einholt",
        text: "Bei großen Objekten bietet die Bank nur noch so viel Kredit, wie die Miete trägt. Vorher konnte sie schon im ersten Quartal Geld zurückfordern.",
        where: "Immobilien, beim Angebot",
        isNew: false,
        href: "/immobilien",
      },
    ],
  },
  {
    id: "2027-03-22-bauen",
    date: "2027-03-22",
    title: "Du baust selbst",
    items: [
      {
        title: "Vom Grundstück bis zur Eröffnung",
        text: "Ab 5 Mio. € Vermögen kaufst du Bauland in acht Städten, holst dir das Baurecht, wählst Architekt und Ausstattung und führst die Baustelle. Das fertige Haus verkaufst oder vermietest du.",
        where: "Menü › Vermögen anlegen › Bauprojekte",
        isNew: true,
        href: "/bauen",
      },
      {
        title: "Höher bauen, als erlaubt ist",
        text: "In der Bürgeranhörung sagen dir drei Nachbarn, was sie stört. Versprichst du das Richtige, darfst du bis zur Hälfte höher bauen.",
        where: "Bauprojekte, sobald du mehr Etagen beantragst",
        isNew: true,
        href: "/bauen",
      },
      {
        title: "Die Baustelle lebt",
        text: "Firma pleite, falsche Fenster, ein Künstler will deine Fassade: 18 Ereignisse verlangen eine Entscheidung. Sie ändert Kosten, Bauzeit, Qualität und Wert. Was du am Ausbau sparst, kann Jahre später als Rechnung kommen.",
        where: "In deiner Post und beim Projekt",
        isNew: true,
        href: "/bauen",
      },
    ],
  },
  {
    id: "2027-03-21-wagen",
    date: "2027-03-21",
    title: "Range Rover, E 63 und Taycan neu",
    items: [
      {
        title: "Neue Modelle und besserer Lack",
        text: "Der Range Rover sah aus wie ein Block. Jetzt hat er Wabengrill, Schriftzug, echte Felgen und klare Kanten. Auch E 63 und Taycan sind überarbeitet, die übrigen Wagen folgen.",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
        href: "/fuhrpark",
      },
    ],
  },
  {
    id: "2027-03-20-angebote",
    date: "2027-03-20",
    title: "Angebote mit Herkunft",
    items: [
      {
        title: "Acht Wege, höchstens drei Angebote im Monat",
        text: "Nachfolge, Private Equity, Konzernsparte, Startups, Talente, Konsortium, Netzwerk und Krise: Du siehst, welcher Weg offen ist und was die anderen öffnet. Es kommen nur noch die drei, die am besten zu dir passen.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        isNew: true,
        href: "/nachfolge",
      },
      {
        title: "Warum du, was reizt, wo der Haken ist",
        text: "Das steht jetzt über jedem Angebot. Kaufst du auf den Tipp eines Kontakts hin, hat der etwas gut bei dir. In der Krise ist es billiger, gilt aber nur bis zum Monatsende.",
        where: "Auf der Seite jedes Angebots und in der Post",
        isNew: true,
      },
      {
        title: "Nach einem großen Verkauf",
        text: "Sechs Monate lang rufen öfter Leute an, und die größeren Angebote zuerst. Dein Geld im Depot zählt dabei als verfügbar.",
        where: "Post",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-19-fuhrpark",
    date: "2027-03-19",
    title: "Jeder Wagen hat jetzt einen Grund",
    items: [
      {
        title: "Womit du vorfährst, zählt",
        text: "Im Range Rover bist du in der Werkhalle einer von ihnen, im Lamborghini fragt die Bank nach. Der passende Wagen bringt mehr Honorar, Vertrauen oder Ruf, der falsche kostet. Es steht dabei, bevor du losfährst.",
        where: "Bei jedem Termin unter „Womit?“",
        isNew: true,
      },
      {
        title: "Deine Halle",
        text: "Du blätterst durch deine Wagen und siehst Wert, Kilometer und was jeder im Jahr wirklich kostet. Seltene steigen im Wert. Jedes Haus hat eigene Stellplätze, sonst wird der Wagen gebracht.",
        where: "Menü › Privat › Fuhrpark",
        href: "/fuhrpark",
        isNew: true,
      },
      {
        title: "Dein Jet verdient mit",
        text: "Steht er am Boden, vermietest du ihn. In etwa jedem fünften Monat ist er dann weg, und du mietest selbst einen oder holst ihn gegen Entschädigung zurück.",
        where: "Menü › Privat › Fuhrpark",
        href: "/fuhrpark",
        isNew: true,
      },
      {
        title: "Warteliste, Auktion, Dienstwagen",
        text: "Pista, Ghost, SVJ und Sián gibt es nur noch über Warteliste, Auktion oder einen guten Kontakt. Ein Dienstwagen bindet deine Leute. Und dein Fahrer erzählt dir, was er vor fremden Häusern hört.",
        where: "Menü › Privat › Fuhrpark",
        href: "/fuhrpark",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-18-eigentuemer",
    date: "2027-03-18",
    title: "Wem deine Firmen gehören",
    items: [
      {
        title: "Der Beirat folgt den Anteilen",
        text: "Ab 10 % hat jemand einen Sitz, und bei jeder Person steht, warum sie dort sitzt. Mit mehr als der Hälfte der Anteile entscheidest du. Bis zu zwei Fachleute aus deinem Netzwerk kannst du selbst berufen.",
        where: "Firma › Reiter Beirat",
        isNew: false,
      },
      {
        title: "Anteile gezielt kaufen",
        text: "Du siehst, wer gerade verkaufen will und warum. Du wählst die Menge, zahlst sofort oder in drei Raten, auch über die Holding. Alle drei Monate geht ein Kauf je Firma. Ab 95 % findest du den Rest ab.",
        where: "Firma › Reiter Gesellschafter",
        isNew: true,
      },
      {
        title: "Kaufangebote als Verhandlung",
        text: "Oft melden sich mehrere Käufer, jeder mit eigenem Grund. Du verhandelst über Preis, Zahlung, Jobs und ob du 20 % behältst. Dann prüfen sie die Bücher: Was du verschweigst, kann später teuer werden.",
        where: "Post › Kaufangebot öffnen",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-17-marke",
    date: "2027-03-17",
    title: "Dein Name als Marke",
    items: [
      {
        title: "Name und Zeichen",
        text: "Ab 50 Mio. € Vermögen gründest du deine Marke. Dein Schriftzug steht dann auf dem Dach, am Leitwerk deines Jets und auf den Bildschirmen im Sitzungssaal und im Krisenraum.",
        where: "Menü › Netzwerk und Öffentlichkeit › Deine Marke",
        href: "/marke",
        isNew: true,
      },
      {
        title: "Wer trägt ihn?",
        text: "Für jede Firma wählst du: ganz, als Zusatz oder gar nicht. Je stärker dein Name ist, desto schneller wachsen sie, und Häuser mit deinem Schild bringen mehr Miete. Ein Skandal trifft dafür alle zugleich.",
        where: "Menü › Netzwerk und Öffentlichkeit › Deine Marke",
        href: "/marke",
        isNew: true,
      },
      {
        title: "Andere wollen deinen Namen",
        text: "Etwa einmal im Jahr möchte ihn jemand mieten, für eine Uhr, ein Stadion oder eine App. Hör genau hin oder lass prüfen: Nicht jeder meint es ehrlich, und ein Jahr später steht das Ergebnis in der Zeitung.",
        where: "Menü › Arbeitsplatz › Post",
        href: "/post",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-16-angebote",
    date: "2027-03-16",
    title: "Angebote, die zu dir passen",
    items: [
      {
        title: "Bezahlbar statt utopisch",
        text: "Angebote richten sich nach deinen Konten und Depots, nicht mehr nach deinem Vermögen. Sehr große kommen selten und gehen dann mit einem Fonds als Partner. Am Angebot steht, ob dein Geld reicht.",
        where: "Menü › Arbeitsplatz › Post",
        href: "/post",
        isNew: false,
      },
      {
        title: "Echtes Wachstum",
        text: "Familienfirmen wachsen im Mittel rund 8 % im Jahr, Ausnahmen bis 25 %. Junge Firmen halten ihr Tempo zwei bis drei Jahre, auch die, die dir schon gehören. Bei manchen bricht es ein, die Due Diligence warnt dich.",
        where: "In jedem Angebot und auf jeder Firmenseite",
        isNew: false,
      },
      {
        title: "Kein Bietgefecht ohne dich",
        text: "Mitbieter melden sich erst, wenn du eine Firma selbst prüfst. Pre-Seed und Seed kommen nicht mehr in die Post, wenn deine Leute für dich gründen.",
        where: "Menü › Arbeitsplatz › Post",
        href: "/post",
        isNew: false,
      },
      {
        title: "Mehr Luft zwischen allem",
        text: "Karten, Knöpfe und Texte haben überall mehr Abstand, vor allem in Sitzungen und bei Entscheidungen.",
        where: "Auf allen Seiten",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-15-pe",
    date: "2027-03-15",
    title: "Private Equity",
    items: [
      {
        title: "Elf Fonds, die kaufen und verkaufen müssen",
        text: "Du siehst, welche Firmen jeder Fonds besitzt und bis wann er sie loswerden muss. Je knapper die Zeit, desto günstiger. Auch Firmen, die du an einen Fonds verkauft hast, tauchen dort wieder auf.",
        href: "/private-equity",
        where: "Menü › Meine Firmen › Private Equity",
        isNew: true,
      },
      {
        title: "Mit einem Fonds zusammen kaufen",
        text: "Bei Übernahmen ab 15 Mio. € zahlt auf Wunsch ein Fonds 25 oder 40 % mit. Fonds wollen auch bei deinen Firmen einsteigen. Sie stellen Forderungen und wollen nach fünf Jahren wieder hinaus.",
        where: "Auf der Seite jeder Übernahme",
        isNew: true,
      },
      {
        title: "Konzerne von der Börse nehmen",
        text: "Ab 10 % der Aktien kaufst du mit einem Fonds allen anderen ihre Anteile ab, allein geht es ab 50 %. Danach gehört die Firma in dein Portfolio.",
        href: "/private-equity",
        where: "Menü › Meine Firmen › Private Equity",
        isNew: true,
      },
      {
        title: "Sparten aus Konzernen",
        text: "Ungefähr einmal im Jahr verkauft ein Konzern eine Sparte, rund ein Fünftel unter Wert. Dafür entscheidest du über eigene Computer, neuen Namen und eigene Verwaltung.",
        href: "/private-equity",
        where: "Menü › Meine Firmen › Private Equity",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-14-gipfel",
    date: "2027-03-14",
    title: "Die ganz Großen",
    items: [
      {
        title: "Sechs Milliardäre",
        text: "Sie stehen mit dir auf einer Liste und melden sich, wenn du etwas hast, das sie brauchen: gemeinsame Käufe, das Doppelte für deine Firma, eine Wette vor laufender Kamera. Wer dir vertraut, sagt dir die Wahrheit.",
        where: "Menü › Netzwerk und Öffentlichkeit › Rangliste",
        href: "/rangliste",
        isNew: true,
      },
      {
        title: "Mondprojekt",
        text: "Kernfusion, ein Mittel gegen Alzheimer oder eine Rakete, die immer wieder landet. Acht Jahre, vier Tests, meistens ein Scheitern. Gelingt es, ist die Firma Milliarden wert. Ab 500 Mio. € Vermögen.",
        where: "Menü › Vermögen anlegen › Mondprojekt",
        href: "/mondprojekt",
        isNew: true,
      },
      {
        title: "Deine Leute werden groß",
        text: "Wer lange in deinem Team ist, will irgendwann selbst gründen. Du steigst ein, hältst die Person oder sagst Nein. Danach findest du sie unter „Im Blick“ wieder, mit dir oder ohne dich.",
        where: "Kommt per Post, Antwort unter Rangliste, Im Blick",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-13-krisen",
    date: "2027-03-13",
    title: "Krisen und Kundenstimmen",
    items: [
      {
        title: "Krisensitzung",
        text: "Etwa alle zwei Jahre brennt es bei einer deiner Firmen: Hacker, Rückruf, Streik oder ein Spekulant. Du triffst drei Entscheidungen und darfst vorher je eine Person fragen. Nach drei Monaten kommt etwas nach.",
        where: "Kommt per Post, dann im Krisenraum",
        isNew: true,
      },
      {
        title: "Die große Krise",
        text: "Etwa alle acht Jahre ist ein halbes Jahr lang Geld knapp. Kurse fallen, Umsätze auch, dafür kosten Familienfirmen rund 40 % weniger. Du legst fest, wie deine Firmen durchkommen.",
        where: "Kommt per Post, dann im Krisenraum",
        isNew: true,
      },
      {
        title: "Was Kunden sagen",
        text: "Preis, Qualität, Service und Bekanntheit, jeweils mit einem Satz von draußen und dem Grund dahinter. Kippt etwas, verlierst du Umsatz und wählst eine von drei Antworten.",
        where: "In jeder Firma unter Zahlen, vor einem Kauf und in der Quartalsrunde",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-12-indizes",
    date: "2027-03-12",
    title: "Vom SDAX bis zum S&P 500",
    items: [
      {
        title: "Deine Firma in den großen Indizes",
        text: "SDAX, MDAX, DAX, EURO STOXX 50: Viermal im Jahr prüft die Börse, wer groß genug ist. Bei der Aufnahme müssen Fonds kaufen, der Kurs springt, und die Zeitungen schreiben darüber.",
        where: "Auf der Seite einer Firma an der Börse unter „Gesellschafter“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Drinbleiben ist die eigentliche Arbeit",
        text: "Die Latte steigt jedes Jahr. Wird die Firma zu klein, hast du ein Quartal Zeit. Du siehst, wer vor und hinter dir steht, kaufst Aktien zurück oder trittst einen Tag lang vor die großen Fonds.",
        where: "Auf der Seite einer Firma an der Börse unter „Gesellschafter“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Der Weg nach Amerika",
        text: "Ab 10 Mrd. € Börsenwert kannst du den Sitz in die USA verlegen oder dort zukaufen. Dann ist der S&P 500 offen, dafür verlässt die Firma die deutschen Indizes.",
        where: "Auf der Seite einer Firma an der Börse unter „Gesellschafter“",
        href: "/portfolio",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-11-investoren",
    date: "2027-03-11",
    title: "Die großen Investoren",
    items: [
      {
        title: "Sequoia, Andreessen Horowitz und SoftBank klopfen an",
        text: "Acht berühmte Häuser schauen auf deine jungen Firmen. Du siehst ihr Interesse in Punkten, mit jedem Grund. Ab 60 Punkten bieten sie in der nächsten Runde mit, und ein Gespräch hebt das Interesse.",
        where: "Auf der Seite einer jungen Firma unter „Gesellschafter“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Jedes Haus bringt und will etwas anderes",
        text: "Steigt eines ein, schreiben die Zeitungen, und Kunden kommen von selbst. Nach einem Jahr fragt es nach: Wächst die Firma gut, hast du einen Wunsch frei. Wenn nicht, gibst du Gas, verteidigst den Plan oder kaufst es raus.",
        where: "Auf der Seite einer jungen Firma unter „Gesellschafter“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Einladung von Y Combinator",
        text: "Sehr junge Firmen können für drei Monate nach San Francisco. Das bringt Geld, ein besseres Produkt und am Ende einen Auftritt vor hundert Investoren.",
        where: "Kommt per Post, wenn eine kleine Firma schnell wächst",
        href: "/post",
        isNew: true,
      },
      {
        title: "Du wählst die Bank für den Börsengang",
        text: "Berenberg, Deutsche Bank, JPMorgan oder Goldman Sachs: Gebühr, Preis und Käufer sind verschieden. Wer den höchsten Preis holt, bringt auch die ungeduldigsten Aktionäre mit.",
        where: "Auf der Seite einer Firma unter „Gesellschafter“, beim Börsengang",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "BlackRock, Vanguard und Staatsfonds als Aktionäre",
        text: "Bei Firmen an der Börse siehst du jetzt, wem die Aktien im Handel gehören. Je größer die Firma, desto größer die Fonds. Vertrauen sie der Führung, stimmen sie bei Streit mit dir.",
        where: "Auf der Seite einer Firma an der Börse unter „Gesellschafter“",
        href: "/portfolio",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-10-talente",
    date: "2027-03-10",
    title: "Junge Talente und Firmen, die durchstarten",
    items: [
      {
        title: "Im Blick: wer gerade aufsteigt",
        text: "Neben der Rangliste stehen jetzt zehn junge Leute mit eigener Firma. Sie wachsen, scheitern oder werden von anderen gekauft, auch ohne dich. Du kannst dich früh beteiligen.",
        where: "Menü › Netzwerk und Öffentlichkeit › Rangliste",
        href: "/rangliste",
        isNew: true,
      },
      {
        title: "Hol sie in deine Firma",
        text: "Finde heraus, was jemanden antreibt, und wähle das passende Argument. Danach leitet die Person eine Sparte bei dir und bittet dich um Dinge. Aus deinen Antworten ergibt sich, wie frei sie arbeitet und ob sie bleibt.",
        where: "Auf der Rangliste unter „Im Blick“",
        href: "/rangliste",
        isNew: true,
      },
      {
        title: "Kein Deckel mehr beim Wachstum",
        text: "Jede Firma hat jetzt ein Geschäftsmodell. KI-Software kann 20 % im Monat wachsen, ein Betrieb bis zu 25 % im Jahr. Beliebig viele deiner Firmen dürfen gleichzeitig durchstarten.",
        where: "Auf der Seite einer Firma unter „Wachstum“",
        href: "/portfolio",
        isNew: false,
      },
      {
        title: "Aufgaben statt drei Knöpfe",
        text: "Wächst eine Firma schnell, klemmt es irgendwo. Du verteilst Leute, suchst die Zahl, die nicht stimmt, wählst eine Führungskraft, überzeugst einen Kunden oder setzt einen Preis. Die Lösung steckt im Text.",
        where: "Auf der Seite einer Firma unter „Wachstum“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Zukauf eines Wettbewerbers lohnt sich wieder",
        text: "Kaufte eine große Familienfirma einen Wettbewerber, kamen die Kosten sofort und doppelt, der Umsatz erst Monate später. Das fraß den ganzen Gewinn. Jetzt kommt beides zusammen.",
        where: "Auf der Tagesordnung deiner Familienfirmen",
        href: "/portfolio",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-09-stadtvilla",
    date: "2027-03-09",
    title: "Deine Stadtvilla",
    items: [
      {
        title: "Eigene Räume in der Stadtvilla",
        text: "Wohnzimmer, Schlafzimmer und Arbeitszimmer der Stadtvilla sind neu eingerichtet: Sprossenfenster rundum, Kronleuchter, Kamin und ein eigener Garten mit Pool. Wohnst du dort, wachst du ab jetzt in diesen Räumen auf.",
        where: "Menü › Arbeitsplatz › Zuhause",
        href: "/schreibtisch",
        isNew: true,
      },
      {
        title: "Abends leuchtet der Garten",
        text: "Sind alle Tage des Monats verplant, wird es auch in der Stadtvilla dunkel. Der Pool leuchtet, auf der Terrasse brennen Laternen, und deine gekauften Möbel stehen im Licht des Kamins.",
        where: "In deinem Zuhause, sobald der Monat verplant ist",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-08-szene",
    date: "2027-03-08",
    title: "Große Startups",
    items: [
      {
        title: "Runden ab der Series C",
        text: "Acht große Startups wachsen und fallen in deinem Spiel, auch ohne dich. Läuft eine Runde, zeichnest du mit: privat, über eine Holding oder deinen Fonds. Die besten sind überzeichnet, dann brauchst du Türöffner.",
        where: "Menü › Meine Firmen › Große Startups",
        href: "/startups",
        isNew: true,
      },
      {
        title: "Prüfen, mitreden, verkaufen",
        text: "Kläre vorher, ob das Wachstum echt ist und wie lange das Geld reicht. Danach ziehst du in der nächsten Runde mit, verkaufst weiter oder wartest auf den Börsengang. Stürzt ein Star ab, kaufst du den gesunden Kern.",
        where: "Menü › Meine Firmen › Große Startups",
        href: "/startups",
        isNew: true,
      },
      {
        title: "Dein Team sucht auch Startups",
        text: "Im Suchauftrag wählst du jetzt zwischen Familienfirmen und großen Startups. Dein Team trifft die Leute an der Spitze und öffnet dir so die Tür zur nächsten Runde.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        href: "/nachfolge",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-07-reisen",
    date: "2027-03-07",
    title: "Große Reisen",
    items: [
      {
        title: "Vier Ziele, vier Gründe",
        text: "New York bringt Kapital für eine Firma, in Dubai kauft dir ein Staatsfonds Anteile ab, Tokio öffnet Asien, Singapur senkt die Einkaufspreise. Ab 10 Mio. € Vermögen, alle drei Monate.",
        where: "Menü › Netzwerk und Öffentlichkeit › Große Reisen",
        href: "/reisen",
        isNew: true,
      },
      {
        title: "Zeit an Bord",
        text: "Lies das Dossier, rede mit deiner Begleitung oder schlafe. Wer müde landet, überzeugt schlechter. Unterwegs kommt etwas dazwischen, vom Nebel bis zum Rivalen in derselben Lounge.",
        where: "Menü › Netzwerk und Öffentlichkeit › Große Reisen",
        href: "/reisen",
        isNew: true,
      },
      {
        title: "Bekannte Strecken gehen schneller",
        text: "Die erste Reise an einen Ort dauert so lange, wie er entfernt ist. Danach bist du in wenigen Sekunden da.",
        where: "Bei jeder Fahrt zu einem Termin",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-06-ruhm",
    date: "2027-03-06",
    title: "Du wirst bekannt",
    items: [
      {
        title: "Vom Unbekannten zur Legende",
        text: "Käufe, Verkäufe, Artikel und Auftritte machen dich bekannt. Ab 10 Mio. € Vermögen nimmt man dich wahr, ab 500 Mio. € ruft die Politik an, ab 1 Mrd. € bewegt ein Satz von dir Kurse.",
        where: "Menü › Netzwerk und Öffentlichkeit › Bekanntheit",
        href: "/bekanntheit",
        isNew: true,
      },
      {
        title: "Einfluss ausgeben",
        text: "Du empfiehlst eine deiner Firmen, setzt ein Thema in der Politik oder bremst eine schlechte Geschichte. Was daraus wird, siehst du Monate später.",
        where: "Menü › Netzwerk und Öffentlichkeit › Bekanntheit",
        href: "/bekanntheit",
        isNew: true,
      },
      {
        title: "Ruhm hat einen Preis",
        text: "Prominente und Ministerien wollen etwas von dir, Inhaber verlangen mehr, Fremde stehen vor deinem Haus. Du kannst dich auch zurückziehen: Dann kaufst du billiger und hörst Vertrauliches.",
        where: "Menü › Netzwerk und Öffentlichkeit › Bekanntheit",
        href: "/bekanntheit",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-05-vorstand",
    date: "2027-03-05",
    title: "Der Vorstand arbeitet jetzt wirklich für dich",
    items: [
      {
        title: "Weniger Vorlagen, dafür die großen",
        text: "Setzt du in einer Firma ab 100 Mio. € Wert einen Vorstand ein, entscheidet er den Alltag selbst. Etwa zweimal im Jahr legt er dir ein großes Vorhaben vor. Nach sechs Monaten siehst du, was daraus wurde.",
        where: "Auf der Seite der Firma unter „Zahlen“",
        isNew: true,
      },
      {
        title: "Jahresziel mit Bonus",
        text: "Du vereinbarst, wie stark der Umsatz in zwölf Monaten wachsen soll. Gemessen wird an den echten Zahlen. Wer zu oft ein Nein hört oder zu viel leisten soll, geht irgendwann.",
        where: "Auf der Seite der Firma unter „Zahlen“",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-04-stufen",
    date: "2027-03-04",
    title: "Runden selbst anstoßen und G700 mieten",
    items: [
      {
        title: "Wachstumspfad neu",
        text: "Jedes Startup steht jetzt auf der Stufe, die zu seiner Größe passt. Du siehst die Ziele der nächsten Runde und stößt sie selbst an. Sind alle erfüllt, liegt das Angebot meist schon zum Monatsende da.",
        href: "/portfolio",
        where: "Firma öffnen, Bereich Wachstum",
        isNew: true,
      },
      {
        title: "Hebel mit Grund",
        text: "Jeder Wachstumshebel sagt, bei welchem fehlenden Ziel er hilft. Ist der Markt noch fast leer, schlägt dir niemand mehr vor, ihn zu vergrößern.",
        href: "/portfolio",
        where: "Firma öffnen, Bereich Wachstum",
        isNew: false,
      },
      {
        title: "Zahlentag für alle Firmen",
        text: "Bisher war immer die wertvollste Firma dran, jetzt wechseln sie sich ab. Am Abend davor kannst du auch für eine andere sprechen. Du sitzt dabei in deinem eigenen Arbeitszimmer.",
        href: "/presse",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        isNew: false,
      },
      {
        title: "Jet und Hubschrauber mieten",
        text: "Ab 60 Ruf mietest du für lange Strecken einen G700 und bis 300 Kilometer einen Hubschrauber. Bei jedem Termin wählst du, womit du kommst. Jets haben echte Reichweiten: Mit der Jet-Karte bleibst du in Europa.",
        href: "/kalender",
        where: "Bei jedem Termin mit Anreise, Auswahl „Womit?“",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-03-03-kreise",
    date: "2027-03-03",
    title: "Vier Kreise und die Leute darin",
    items: [
      {
        title: "Abende in Luxemburg, Berlin, an der Mosel und am Ring",
        text: "Vier Kreise mit eigenen Leuten. Hinein kommst du über deinen Ruf, einen Bekannten oder weil dir der Ort gehört. Du hörst zu, bittest um etwas oder stellst zwei einander vor.",
        href: "/netzwerk",
        where: "Menü › Netzwerk und Öffentlichkeit › Netzwerk",
        isNew: true,
      },
      {
        title: "Zwei Leute zusammenbringen",
        text: "Du siehst, wer was hat und was sucht. Passt es, folgt nach zwei bis vier Monaten ein Geschäft mit Honorar für dich und Kunden, Technik oder Führung für deine Firmen. Passt es nicht, gibt es Streit.",
        href: "/netzwerk",
        where: "Menü › Netzwerk und Öffentlichkeit › Netzwerk",
        isNew: true,
      },
      {
        title: "Aufstieg und Sturz",
        text: "Leute aus den Kreisen verlieren ihren Posten und fragen dich um Hilfe. Wem du hilfst, der sitzt später vielleicht bei einem Käufer deiner Firma. Wer keine Antwort bekam, vergisst das zwei Jahre lang nicht.",
        href: "/netzwerk",
        where: "Kommt per Post, sobald du die Leute kennst",
        isNew: true,
      },
      {
        title: "Weingut und Rennstall haben einen Zweck",
        text: "Gehört dir der Ort, finden die Abende bei dir statt: Alle vier kommen, ihr habt ein Gespräch mehr, und die Nähe wächst schneller. Den Keller des Weinguts kannst du jetzt betreten.",
        href: "/lebensstil",
        where: "Menü › Privat › Lebensstil",
        isNew: false,
      },
      {
        title: "Fehlendes Geld aufs Depot leihen",
        text: "Reicht das Geld beim Kauf einer Firma oder neuer Anteile nicht, leihst du den Rest direkt dort auf dein Depot, ohne Aktien zu verkaufen. Daneben stehen Zinsen und der Kursverlust, ab dem die Bank sich meldet.",
        href: "/nachfolge",
        where: "Bei jedem Kauf, wenn Geld fehlt",
        isNew: true,
      },
      {
        title: "Jahreszeiten stimmen wieder",
        text: "Yacht, Nachbarn und Sommerfest rechneten mit dem falschen Monat. Die Yacht fährt jetzt wirklich von April bis Oktober.",
        href: "/lebensstil",
        where: "Menü › Privat › Lebensstil",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-02-studio",
    date: "2027-03-02",
    title: "Junge Firmen: Gründerteam und Vorstellungstag",
    items: [
      {
        title: "Gründe mit einem Problem aus deinen Firmen",
        text: "Im Venture Studio steht, was in deinen Firmen Geld kostet. Löst eine neue Firma das Problem, ist deine Firma ihr erster Kunde und spart jeden Monat, sobald der Prototyp läuft.",
        where: "Menü › Meine Firmen › Venture Studio",
        href: "/studio",
        isNew: true,
      },
      {
        title: "Du stellst das Gründerteam zusammen",
        text: "Zwei oder drei Leute mit Stärken und Macken. Manche Paare geraten aneinander. Alle paar Monate wollen sie eine Entscheidung von dir, und manche Folge zeigt sich erst viel später.",
        where: "Menü › Meine Firmen › Venture Studio",
        href: "/studio",
        isNew: true,
      },
      {
        title: "Vorstellungstag im Frühprogramm",
        text: "Zweimal im Jahr zeigen sich die besten jungen Firmen. Du siehst gute und schlechte Zeichen und entscheidest: nachlegen, halten oder verkaufen. Fährst du hin, merkst du mehr.",
        where: "Menü › Meine Firmen › Venture Studio",
        href: "/studio",
        isNew: true,
      },
      {
        title: "Budget nach Vermögen, auch aus dem Fonds",
        text: "Das Frühprogramm richtet sich jetzt nach deinem Vermögen statt nach festen Beträgen. Dein Fonds kann es bezahlen, dann zählt das Geld dort als investiert. Eine Zeile je Jahrgang zeigt, was daraus wurde.",
        where: "Menü › Meine Firmen › Venture Studio",
        href: "/studio",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-03-01-kaeufe",
    date: "2027-03-01",
    title: "Käufe und Verkäufe auf einer Seite",
    items: [
      {
        title: "Dein Deal-Team sucht für dich",
        text: "Du gibst Branche, Größe und Gründlichkeit vor, jemand aus deinem Team geht los. Zu jedem Vorschlag steht, was dafür und was dagegen spricht, und auf Wunsch ist er schon geprüft.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        href: "/nachfolge",
        isNew: true,
      },
      {
        title: "Jeder Vorgang mit dem nächsten Schritt",
        text: "Übernahmen, Zukäufe, Konsortien, Verkäufe und Börsengänge stehen in zwei Listen. Du siehst sofort, was auf dich wartet und bis wann.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        href: "/nachfolge",
        isNew: true,
      },
      {
        title: "Jede Firma kann andere kaufen",
        text: "Du musst keine Plattform mehr ausrufen. Jede Firma mit deiner Mehrheit hat einen Bereich „Zukäufe“: wer zum Verkauf steht, wie gut er passt und was beide zusammen wert wären.",
        where: "Auf der Seite der Firma unter „Zukäufe“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Dein Fonds zieht nach deiner Regel mit",
        text: "Einmal festlegen, wie viel er bei Familienfirmen und bei Startups immer dazugibt. Beim einzelnen Kauf kannst du davon abweichen.",
        where: "Menü › Holding und Steuern › Fonds",
        href: "/fonds",
        isNew: true,
      },
      {
        title: "Kleine Beratungen macht dein Team",
        text: "Ab 25 Mio. € Vermögen kommen nur noch große Mandate zu dir. Nach dem Verkauf darfst du oft selbst in die Firma einsteigen, die du beraten hast.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        href: "/nachfolge",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-28-hype",
    date: "2027-02-28",
    title: "Startups im Hype und Firmen an der Börse, die dir bleiben",
    items: [
      {
        title: "Trends und Hypergrowth",
        text: "Alle zweieinhalb Jahre läuft ein anderer Trend. Trifft ihn eine deiner jungen Firmen, verdoppelt sie sich mehrmals, und Investoren überbieten sich. Es kostet viel Geld, zerrt an der Gründung und kann platzen.",
        where: "Auf der Seite einer jungen Firma unter „Wachstum“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Anteile einzeln verkaufen",
        text: "Nach einer großen Runde verkaufst du ein Zehntel, ein Viertel oder die Hälfte deiner Anteile und bleibst dabei. So wird aus Papierwert Geld.",
        where: "Auf der Seite einer jungen Firma unter „Wachstum“, ab der Serie B",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Mehr als eine Milliarde, ganz ohne Börse",
        text: "Nach der Milliarde kommen weitere Runden, solange Umsatz und Wachstum den Preis tragen. Vom Papierwert zählen jetzt 80 % zu deinem Vermögen, die alte Grenze von 5 Mio. € je Firma ist weg.",
        where: "Auf der Seite einer jungen Firma unter „Wachstum“",
        isNew: false,
      },
      {
        title: "An die Börse gehen und die Firma behalten",
        text: "Du gibst nur ein Viertel oder ein gutes Drittel ab, das Geld arbeitet in der Firma. Danach zählt jedes Quartal: Du gibst den Ausblick vor, und der Kurs reagiert auf die Zahlen.",
        where: "Auf der Seite der Firma unter „Gesellschafter“, ab 80 Mio. € Wert",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Ein eigener Vorstand für große Firmen",
        text: "Ab 100 Mio. € Wert setzt du einen Vorstand für Wachstum, Ertrag oder Zukäufe ein. Er entscheidet selbst, kauft Firmen oder geht in neue Länder und berichtet dir einmal im Jahr.",
        where: "Auf der Seite der Firma unter „Zahlen“",
        href: "/portfolio",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-02-27-konto",
    date: "2027-02-27",
    title: "Du siehst, wohin das Geld deiner Holdings geht",
    items: [
      {
        title: "Kontoauszug für dich und jede Holding",
        text: "Jede Bewegung im Monat steht mit ihrem Grund da. Kurse im Depot stehen getrennt: Fallen sie, ist kein Geld vom Konto geflossen.",
        where: "Auf der Seite Holding unter „Struktur“, ganz oben der Knopf",
        href: "/holding/struktur",
        isNew: true,
      },
      {
        title: "Gewinnrücklage und Einlagen verständlich",
        text: "Du siehst, was du steuerfrei zurückholen kannst, worauf Steuer anfällt, was gebunden ist und wie viel Geld ungenutzt herumliegt.",
        where: "Auf der Seite Holding unter „Struktur“, ganz oben der Knopf",
        href: "/holding/struktur",
        isNew: true,
      },
      {
        title: "Die Holding bezahlt dein Team",
        text: "Operating Partner, Assistenz und Pressestelle gingen bisher immer von deinem Privatgeld ab. Jetzt wählst du, welche Holding sie bezahlt. Dein eigenes Gehalt kann aus mehreren Holdings kommen.",
        where: "Menü › Privat › Privatfinanzen",
        href: "/finanzen",
        isNew: true,
      },
      {
        title: "Wie viel dein Fonds mitzahlt, entscheidest du",
        text: "Beim Kauf einer Firma schiebst du den Betrag deines Fonds selbst. Der nächste Fonds geht jetzt spätestens nach fünf Jahren, auch wenn der alte nicht voll investiert ist.",
        where: "Beim Kauf einer Firma unter „Dein Fonds“",
        href: "/fonds",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-02-26-kassenbuch",
    date: "2027-02-26",
    title: "Jede Zahl hat jetzt einen Grund",
    items: [
      {
        title: "Kassenbuch in jeder Firma",
        text: "Unter „Zahlen“ steht, warum die Kasse gestiegen oder gefallen ist: laufendes Geschäft, Tilgung, Darlehen, Ausschüttung, Zukäufe, Beschlüsse. Die Summe geht immer auf.",
        where: "Auf der Seite deiner Firma unter „Zahlen“",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Der Wert deiner Firma rechnet sich vollständig vor",
        text: "In der Tabelle fehlte das Vertrauen am Markt aus deinen Zahlentagen. Jetzt steht es als eigene Zeile da.",
        where: "Auf der Seite deiner Firma unter „Was den Wert treibt“",
        isNew: false,
      },
      {
        title: "Verkaufte Firmen verschwinden überall",
        text: "Offene Anteilsangebote, Quartalsziele und Aufgaben enden mit dem Verkauf. Keine Firma hat mehr Leute, als sie bezahlen kann.",
        where: "Im ganzen Spiel",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-25-fuehrung",
    date: "2027-02-25",
    title: "Führung im Team und Honorare, die zu dir passen",
    items: [
      {
        title: "Eine Leitung und drei Bereiche",
        text: "Die Leitung der Holding gibt es nur einmal. Darunter führt je eine Person Startups, Mittelstand und Plattformen, macht ihr Team besser und entscheidet kleine Ausgaben selbst.",
        where: "Unter Holding, Reiter „Operating Partner“",
        href: "/holding/team",
        isNew: true,
      },
      {
        title: "In der Quartalsrunde fragt nur noch eine Person für sich",
        text: "Gehalt, Abwerbung oder Beförderung kommen nicht mehr von allen gleichzeitig. Die anderen berichten aus ihren Firmen, und zwar über Verschiedenes.",
        where: "In deiner Terminmappe, einmal im Quartal",
        isNew: false,
      },
      {
        title: "Weniger, aber größere Aufträge",
        text: "Mit wachsendem Vermögen sagt dein Büro kleine Anfragen ab. Ab 25 Mio. € kommen höchstens zwei Aufträge im Monat, ab 100 Mio. € nur noch einer. Das Honorar steigt deutlich.",
        where: "Im Büro unter „Termine und Aufträge“",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-24-ordnung",
    date: "2027-02-24",
    title: "Garage, Plattformen und Frühprogramm",
    items: [
      {
        title: "Mit jedem eigenen Wagen zum Termin",
        text: "In der Garage liegen jetzt alle deine Wagen in einer Leiste, auch Audi, BMW und 911. Im Fuhrpark wählst du deinen Wagen mit „Zu Terminen nehmen“.",
        where: "Menü › Privat › Fuhrpark",
        href: "/fuhrpark",
        isNew: false,
      },
      {
        title: "Mehrere Plattformen",
        text: "Jede Firma, die groß genug ist, kann Plattform werden und andere dazukaufen. Wer dort als Operating Partner sitzt, hilft beim Eingliedern, ist aber keine Bedingung mehr.",
        where: "Menü › Meine Firmen › Portfolio",
        href: "/portfolio",
        isNew: false,
      },
      {
        title: "Das Frühprogramm schreibt dir",
        text: "Jedes Quartal bekommst du einen Bericht: was neu ist, was gescheitert ist und wer auffällt. Dazu gibt es zwei größere Budgets, bis 38 Mio. € im Jahr.",
        where: "Menü › Meine Firmen › Venture Studio",
        href: "/studio",
        isNew: false,
      },
      {
        title: "Große Familienfirmen wachsen glaubwürdiger",
        text: "Mehr Umsatz bringt mehr Leute. Sehr hohe Margen fließen Monat für Monat in neue Stellen und mehr Geschäft. Zusammengelegte Firmen stehen im Monatsabschluss als eine Zeile.",
        where: "Auf der Seite deiner Firma",
        isNew: false,
      },
      {
        title: "Lebensstil aufgeräumt",
        text: "Kunst, Fußballclub und Galas gibt es nicht mehr. Wer etwas davon besaß, hat den vollen Kaufpreis zurück.",
        where: "Menü › Privat › Lebensstil",
        href: "/lebensstil",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-16-boerse",
    date: "2027-02-16",
    title: "Die Börse ist neu",
    items: [
      {
        title: "25 Aktien mit eigenem Geschäft",
        text: "Jede Firma hat Umsatz, Marge und Nachrichten und legt einmal im Quartal Zahlen vor. Auf ihrer Seite siehst du, was den Kurs bewegt hat. Nenn beim Kauf deinen Grund: Nach zwölf Monaten erfährst du, ob du recht hattest.",
        where: "Menü › Vermögen anlegen › Börse",
        href: "/boerse",
        isNew: true,
      },
      {
        title: "Alles auch über die Holding",
        text: "Aktien, Fonds und Tagesgeld kaufst du privat oder mit dem Geld einer Holding.",
        where: "Menü › Vermögen anlegen › Börse",
        href: "/boerse",
        isNew: false,
      },
      {
        title: "Schutz und Kredit",
        text: "Sichere dein Depot gegen einen Einbruch ab oder leih dir Geld darauf, ohne etwas zu verkaufen. Fallen die Kurse zu weit, verlangt die Bank Geld nach. Kommt keins, verkauft sie.",
        where: "Börse, Abschnitt „Schutz und Kredit“",
        isNew: true,
      },
      {
        title: "Bietergefechte und dein Börsengang",
        text: "Fremde bieten für deine Aktien, und bei einer Übernahme kann dich jemand überbieten. Bringst du eine Firma ab 20 Mio. € an die Börse, bleiben deine restlichen Aktien dort sichtbar, und nach der Sperrfrist entscheidest du selbst.",
        where: "Auf der Seite der jeweiligen Aktie",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-02-15-route",
    date: "2027-02-15",
    title: "Dein Monat wird eine Reise",
    items: [
      {
        title: "Route planen",
        text: "Der Kalender zeigt alle Termine mit ihrem Ort auf der Karte. Leg mehrere auf eine Reise, dann teilen sie sich Weg und Reisetag. Allein schaffst du zwei Orte, deine Assistenz plant bis zu sechs.",
        where: "Menü › Arbeitsplatz › Kalender",
        href: "/kalender",
        isNew: true,
      },
      {
        title: "Hinfahren oder per Video",
        text: "Vor Ort stimmst du in Versammlungen einen Zweifler um, Käufer geben beim Nachverhandeln eher nach, und bei Prüfungen fällt dir eine Lücke selbst auf. Viele Aufträge gehen auch am Bildschirm, für 75 % Honorar.",
        where: "Bei Versammlung, Verkauf, Prüfung und im Kalender",
        isNew: false,
      },
      {
        title: "Immobilien besichtigen",
        text: "Fahr vor dem Kauf hin: Findest du einen Mangel, senkt der Verkäufer den Preis. Kaufst du ungesehen, kommt er Monate später als Rechnung.",
        where: "Menü › Vermögen anlegen › Immobilien",
        href: "/immobilien",
        isNew: true,
      },
      {
        title: "Entfernungen zählen überall",
        text: "Der Zahlentag findet am Sitz der Firma statt. Wohnst du weit weg, reist du zur Quartalsrunde nach Köln oder lässt dein Team kommen. Und 900 km im Auto kosten jetzt auch mit einem schnellen Wagen einen Tag.",
        where: "Gilt für jede Anreise",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-14-abschluss",
    date: "2027-02-14",
    title: "Monatsabschluss und Privatgeld",
    items: [
      {
        title: "Der Abschluss in drei Schritten",
        text: "Erst, was dein Vermögen bewegt hat. Dann, wo das Geld liegt: privat, Holdings und Fonds, mit allem, was dazwischen floss. Zuletzt drei Entscheidungen und deine Wege. Am Quartalsende kommen die Ziele dazu, im Dezember das Jahr.",
        where: "Nach jedem „Monat abschließen“",
        isNew: true,
      },
      {
        title: "Dein Privatgeld auf einer Seite",
        text: "Du siehst, wie lange dein Geld reicht und was jedes Haus, jedes Fahrzeug und jede Person im Jahr kostet. Wird es knapp, steht dort, woher der Nachschub kommt.",
        where: "Menü › Privat › Privatfinanzen",
        href: "/finanzen",
        isNew: true,
      },
      {
        title: "Gehalt und Lebensstil",
        text: "Deine Holding zahlt dir auf Wunsch jeden Monat ein Gehalt, die Lohnsteuer siehst du sofort. Und du wählst, wie du lebst: Das ändert, wie Inhaber dir begegnen, wer dich einlädt und was die Presse schreibt.",
        where: "Menü › Privat › Privatfinanzen",
        href: "/finanzen",
        isNew: true,
      },
      {
        title: "Papiere auf dem Verhandlungstisch",
        text: "Die Angebote liegen wieder als Blätter vor dir auf dem Tisch, mit Unterschrift, Füller und deiner Notiz zur Schmerzgrenze.",
        where: "Bei Übernahmen und Konsortien am Verhandlungstisch",
        isNew: false,
      },
      {
        title: "Deine Gäste sitzen mit am Tisch",
        text: "Beim Abendessen sitzen dir jetzt echte Menschen gegenüber. An ihren Gesichtern siehst du, wie der Abend läuft.",
        where: "Zuhause › Wohnzimmer › Abendessen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-13-konsortium",
    date: "2027-02-13",
    title: "Konsortien mit Substanz",
    items: [
      {
        title: "Nachlegen und die Führung übernehmen",
        text: "Du kaufst den Partnern Anteile ab. Ab 20 % sitzt du im Beirat, ab 25 % geht nichts gegen dich, ab 50 % führst du. In einer Krise verkaufen sie billiger, verärgert teurer.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen › Konsortien",
        href: "/nachfolge",
        isNew: true,
      },
      {
        title: "Der Lead bestimmt den Kurs",
        text: "Als Lead steuerst du die Firma auf Wachstum oder auf weniger Schulden. Die Partner merken sich, wenn du über sie hinweg entscheidest.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen › Konsortien",
        href: "/nachfolge",
        isNew: true,
      },
      {
        title: "Zahlen geprüft und Seite neu geordnet",
        text: "Du siehst, woher der Wert kommt und was ein Verkauf heute brächte. Behoben: Dein Fonds bekommt sein Geld beim Ausstieg zurück, und Gebühren fließen dorthin, wo der Anteil liegt.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen › Konsortien",
        href: "/nachfolge",
        isNew: false,
      },
      {
        title: "Aufgeräumter Verhandlungstisch",
        text: "Angebot, Gegenangebot und Schmerzgrenze liegen lesbar nebeneinander, und dir sitzt ein echter Mensch gegenüber. Das gilt auch für Übernahmen und Bietgefechte.",
        where: "Bei jeder Verhandlung",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-12-wachstum",
    date: "2027-02-12",
    title: "Firmen wachsen weiter",
    items: [
      {
        title: "Jede junge Firma zeigt ihre Decke",
        text: "Unter „Wachstum“ siehst du, wie voll der Markt der Firma ist. Wird es eng, meldet sich die Geschäftsführung. Neues Land, neues Produkt oder Zukauf hebt die Decke auf Dauer.",
        where: "Menü › Meine Firmen › Portfolio › Firma › Wachstum",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Unicorn und Börsengang sind erreichbar",
        text: "Die späten Runden verlangen echten Umsatz, dafür entscheidet weniger das Glück. Eine geplatzte Runde wirft zurück, beendet den Weg aber nicht mehr. Börsenreif ist eine Firma schon ab der Serie C.",
        where: "Menü › Meine Firmen › Portfolio › Firma › Wachstum",
        href: "/portfolio",
        isNew: false,
      },
      {
        title: "Mittelstand ausbauen",
        text: "Zwei neue Hebel für deine eigenen Mittelstandsfirmen: Kapazität ausbauen und eine neue Kundengruppe gewinnen. Beide kosten Geld aus der Firmenkasse und bringen dauerhaft mehr Umsatz, wenn sie gelingen.",
        where: "Menü › Meine Firmen › Portfolio › Firma › Zahlen",
        href: "/portfolio",
        isNew: true,
      },
      {
        title: "Monatsabschluss vollständig",
        text: "Honorare aus M&A-Mandaten und das Suchkapital fehlten in deinen Einnahmen und Ausgaben. Jetzt stimmt die Summe.",
        where: "Nach „Monat abschließen“",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-11-saal",
    date: "2027-02-11",
    title: "Voller Saal",
    items: [
      {
        title: "Kein leerer Platz im Saal",
        text: "Am Zahlentag ist der Saal jetzt bis in die Mitte voll besetzt.",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        href: "/presse",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-10-entfernungen",
    date: "2027-02-10",
    title: "Wege, die stimmen",
    items: [
      {
        title: "Alles zählt ab deinem Haus",
        text: "Wohnst du in Italien, ist Köln weit weg: Strecke, Preis, Reisetage und Fahrzeug richten sich jetzt nach deinem Wohnsitz. Das gilt auch für Konferenzen, Fernflüge und den Notar.",
        where: "Menü › Arbeitsplatz › Kalender",
        href: "/kalender",
        isNew: false,
      },
      {
        title: "Du fliegst mit deinem eigenen Jet",
        text: "Der schwarze Challenger steht jetzt auch auf dem Vorfeld und hebt mit dir ab. Den weißen siehst du nur noch mit der Jet-Karte.",
        where: "Auf jeder Reise mit dem Jet",
        isNew: false,
      },
      {
        title: "Die Kasse sagt, wie knapp es ist",
        text: "Verdient eine Firma Geld, steht dort jetzt, für wie viele Tage oder Monate die Kasse reicht. Zinsen und Raten der Bank sind mitgerechnet.",
        where: "Auf jeder Firmenseite unter Zahlen",
        isNew: false,
      },
      {
        title: "Venture Studio aufgeräumt",
        text: "Oben stehen nur noch Firmen im Aufbau, darunter die selbstständigen. Verkaufte Gründungen findest du mit Gewinn oder Verlust in einer eigenen Bilanz.",
        where: "Menü › Meine Firmen › Venture Studio",
        href: "/studio",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-09-schreibtisch",
    date: "2027-02-09",
    title: "Schreibtisch und Presse",
    items: [
      {
        title: "Neue Monitore im Arbeitszimmer",
        text: "Gehäuse aus Aluminium, schwarze Glasfront und ein stabiler Fuß. Darauf laufen weiter deine echten Zahlen. Tipp einen Monitor an, um ihn heranzuholen.",
        where: "Zuhause im Arbeitszimmer",
        isNew: false,
      },
      {
        title: "Vor der Tür wird es eng",
        text: "Reporter halten dir die Mikrofone direkt vors Gesicht, dahinter drängen sich Kameras und Blitzlichter. Alles echte Menschen statt Klötzchen.",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        href: "/presse",
        isNew: false,
      },
      {
        title: "Beim Abendessen stimmt der Tisch",
        text: "Die Stühle stehen im Penthouse und in den Villen jetzt richtig herum am Esstisch.",
        where: "Zuhause, wenn du Gäste einlädst",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-08-weltkarte",
    date: "2027-02-08",
    title: "Startbahn und Weltkarte",
    items: [
      {
        title: "Weltkarte für deine Fernreisen",
        text: "Oben links auf der Karte wechselst du auf „Welt“. Du siehst New York, Dubai, Singapur und Tokio mit Flugweg und Flugzeit, und wer dich gerade dorthin einlädt.",
        href: "/karte",
        where: "Menü › Meine Firmen › Karte",
        isNew: true,
      },
      {
        title: "Abends wird die Karte dunkel",
        text: "Sind alle Tage des Monats verplant, wechselt die Karte in die Nacht. Deine Yacht hat jetzt auch einen Platz darauf, mit den Zielen, die sie anlaufen kann.",
        href: "/karte",
        where: "Menü › Meine Firmen › Karte",
        isNew: false,
      },
      {
        title: "Neuer Start auf der Bahn",
        text: "Beide Jets rollen jetzt auf der Mittellinie einer breiten Startbahn an und heben vor Terminal, Tower und Hangars ab.",
        where: "Bei jeder Reise mit dem Jet",
        isNew: false,
      },
      {
        title: "Neue Gesichter",
        text: "In der Prüfung und im Café sitzen dir jetzt echte Menschen gegenüber, und man sieht ihnen an, ob sie zufrieden oder verstimmt sind.",
        where: "Bei Terminen vor Ort",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-07-luxemburg",
    date: "2027-02-07",
    title: "Deine Holding in Luxemburg lebt",
    items: [
      {
        title: "Wer führt sie?",
        text: "Die Holding steht jetzt auf der Europakarte. Du wählst zwischen Treuhandbüro, eigenem Büro und früherer Bankdirektion. Je besser sich belegen lässt, dass dort entschieden wird, desto sicherer ist der Steuervorteil.",
        where: "Menü › Meine Firmen › Karte",
        href: "/karte",
        isNew: true,
      },
      {
        title: "Versammlung und Steuerprüfung",
        text: "Alle zwei Jahre fährst du zur Versammlung. Und wenn der Sitz viel Steuer spart, kommt das Finanzamt nachsehen. Fällst du durch, zahlst du die Ersparnis mit Zinsen zurück und fängst dort neu an.",
        where: "Auf der Europakarte und in der Terminmappe",
        isNew: true,
      },
      {
        title: "Echte Menschen beim Notar und in der Oper",
        text: "Am Tisch beim Notar, am roten Teppich, in der Oper und im Vortragssaal sitzen keine Klötzchen mehr. Prüfung, Café und Werkhalle folgen.",
        where: "Beim Unterschreiben und bei Presseterminen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-06-notar",
    date: "2027-02-06",
    title: "Beim Notar zählt jedes Wort",
    items: [
      {
        title: "Lies die Urkunde",
        text: "Bei Übernahmen ab 3 Mio. € vergleichst du die Absätze mit dem Handschlag. Manchmal weicht einer ab. Zweimal darfst du nachfragen. Was du übersiehst, holt dich Monate später ein. Kleinere Verträge und Zukäufe kommen per Post.",
        where: "Beim Unterschreiben eines Kaufvertrags",
        isNew: true,
      },
      {
        title: "Weit weg dauert länger",
        text: "Je weiter das Ziel, desto länger bist du unterwegs: ein paar Sekunden im Umkreis, zwanzig bis Tokio. Die erste Reise an einen Ort lässt sich nicht abkürzen, danach schon.",
        where: "Auf dem Weg zu Terminen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-04-vorfahrt",
    date: "2027-02-04",
    title: "Dein Wagen fährt vor",
    items: [
      {
        title: "Ankunft in deinem Haus",
        text: "Ziehst du um, rollt dein Wagen in die Einfahrt: vor die Stadtvilla mit den Hortensien, zwischen Lavendel in der Provence oder ans Tor in Marbella.",
        where: "Menü › Privat › Lebensstil",
        href: "/lebensstil",
        isNew: true,
      },
      {
        title: "Vorfahren beim Kunden",
        text: "Kommst du mit dem eigenen Wagen oder mit Fahrer, hält er vor dem Betrieb, dem Bürohaus oder der Konzernzentrale. Alle 16 Wagen rollen jetzt vor, auch am Jet.",
        where: "Bei Terminen mit dem Auto",
        isNew: true,
      },
      {
        title: "Neues Foyer",
        text: "Vor Vorträgen und auf der Premiere stehst du zwischen richtigen Gästen, unter Kronleuchtern und Marmorsäulen.",
        where: "Bei Vorträgen und Premieren",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-02-02-hubschrauber",
    date: "2027-02-02",
    title: "Hubschrauber, Nachbarn und ein Wochenende auf See",
    items: [
      {
        title: "Airbus H135",
        text: "Für Ziele zwischen 40 und 300 Kilometern, zum Beispiel Frankfurt. Du fährst vor, steigst ein, hebst ab und verlierst keinen Reisetag. Mieten geht ab 60 Ruf, kaufen ab 75. Der eigene kostet pro Flug nur noch einen Bruchteil.",
        where: "Menü › Privat › Fuhrpark",
        href: "/fuhrpark",
        isNew: true,
      },
      {
        title: "Konzernraum im Hochhaus",
        text: "Konzerntermine finden jetzt in einem eigenen Raum statt, mit Ringleuchten, Tischmikrofonen und Blick über die Stadt.",
        where: "Bei Terminen in Konzernen",
        isNew: false,
      },
      {
        title: "Neuer Saal für die Quartalsrunde",
        text: "Acht Leute sitzen dir an zwei geschwungenen Pulten gegenüber. Die Bildschirmwand zeigt links, wer noch dran ist, in der Mitte die Zahlen und rechts, was sonst zählt.",
        where: "Quartalsrunde",
        href: "/quartalsrunde",
        isNew: false,
      },
      {
        title: "Leute rund um deine Häuser",
        text: "In jedem Haus wohnen zwei Nachbarn mit eigener Geschichte. Sie merken sich, was du tust, und wer dir vertraut, hilft einmal im Jahr: mit Firmen, Käufern, Kunden oder Kontakten. Aber nur in der Saison.",
        where: "Zuhause am Esstisch, wenn du in einem Haus wohnst",
        href: "/schreibtisch",
        isNew: true,
      },
      {
        title: "Wochenende an Bord",
        text: "Lade drei bis fünf Leute auf deine Yacht ein. Jeder hat ein Anliegen, das er erst im Gespräch verrät. Wer die Richtigen zusammenbringt, macht Geschäfte, die es an Land nicht gibt.",
        where: "Menü › Privat › Lebensstil",
        href: "/toern",
        unlock: (state) => (state.lifestyle?.yacht ? null : "mit eigener Yacht"),
        isNew: true,
      },
    ],
  },
  {
    id: "2027-02-01-raeume",
    date: "2027-02-01",
    title: "Drei neue Räume für deine Termine",
    items: [
      {
        title: "Loft, Betrieb und Kanzlei",
        text: "Mentoring findet jetzt im Loft eines Startups statt, der Strategie-Workshop im Besprechungszimmer des Betriebs und die Beratung beim Firmenverkauf in einer Kanzlei. Dort sitzen je vier andere Leute mit am Tisch.",
        where: "Bei Terminen vor Ort, etwa Mentoring, Workshop oder Firmenverkauf",
        isNew: true,
      },
      {
        title: "Drei weitere Wagen am Jet",
        text: "Auch der Porsche 911 Turbo S, der Lamborghini Urus und der Aventador SVJ rollen jetzt selbst aufs Vorfeld.",
        where: "Bei Reisen mit dem Jet",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-31-begleitung",
    date: "2027-01-31",
    title: "Jemand kommt mit",
    items: [
      {
        title: "Wer kommt mit?",
        text: "Zu jedem Termin kannst du jemanden mitnehmen, nicht mehr nur im Jet. Vorgeschlagen wird, wer sich dort auskennt. Die Person weist dich ein und sieht vor Ort mehr. Im selben Monat hat sie für keine zweite Reise Zeit.",
        where: "Bei Terminen vor Ort, bevor du eintrittst",
        isNew: true,
      },
      {
        title: "Mehr eigene Wagen am Jet",
        text: "Auch der Audi RS5 und der Ferrari 488 Pista rollen jetzt selbst aufs Vorfeld.",
        where: "Bei Reisen mit dem Jet",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-30-zusammen",
    date: "2027-01-30",
    title: "Firmen zusammenlegen, Konkurrenten kaufen, früh investieren",
    items: [
      {
        title: "Zwei eigene Firmen werden eine",
        text: "Eine kleinere Firma geht in einer größeren auf. Du entscheidest, wie eng und wer danach führt. Nach einigen Monaten siehst du, ob ihr spart oder Kunden verliert. Dafür brauchst du bei beiden drei Viertel der Stimmen.",
        where: "Firma › Gesellschafter › Mit einer deiner Firmen zusammenlegen",
        isNew: true,
      },
      {
        title: "Dein Startup kauft Konkurrenten",
        text: "Jedes Halbjahr stehen drei zur Wahl: einer mit Kunden, einer mit Technik, einer in Not. Bezahlt wird aus der Kasse, mit Anteilen oder mit deinem Geld, auch aus der Holding.",
        where: "Startup › Wachstum › Einen Konkurrenten kaufen",
        isNew: true,
      },
      {
        title: "Frühprogramm: Pre-Seed über dein Team",
        text: "Ein Operating Partner investiert für dich kleine Beträge in Gründungen. Die meisten scheitern. Wer es schafft, kommt zuerst zu dir, 20 % billiger, und der frühe Anteil zählt mit.",
        href: "/studio",
        where: "Menü › Meine Firmen › Venture Studio",
        unlock: (state) => scoutBlocker(state) && "mit Family Office, Operating Partner und Ruf 45",
        isNew: true,
      },
      {
        title: "Vitrine in voller Schärfe",
        text: "Alle 67 Erfolge sind jetzt fertig ausgearbeitet, vom Schlüssel bis zum Einhorn.",
        href: "/vitrine",
        where: "Menü › Privat › Vitrine",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-29-boerse",
    date: "2027-01-29",
    title: "An die Börse, und deine Firmen helfen einander",
    items: [
      {
        title: "Börsengang in vier Etappen",
        text: "Ab 80 Mio. € Wert bringst du jede Firma selbst an die Börse, auch Mittelständler und Gruppen. Du entscheidest über Prüfer, Führung, Geschichte und Preis. Passt etwas nicht zu den Zahlen, springen die Fonds ab.",
        where: "Firma › Gesellschafter › An die Börse bringen",
        isNew: true,
      },
      {
        title: "Hilfe für deine Startups",
        text: "Eine deiner Firmen wird Pilotkunde oder schickt zwei erfahrene Leute. Nach drei Monaten siehst du, ob ein fester Auftrag daraus wird, der Test scheitert oder die Leute nicht zurückwollen.",
        where: "Startup › Wachstum › Hilfe aus deinen Firmen",
        isNew: true,
      },
      {
        title: "Dein Fonds kauft selbst",
        text: "Bei einer Übernahme kann der Fonds bis zu 90 % des Eigenkapitals zahlen. Du legst wenig dazu, führst die Firma weiter und bekommst Carry. Nach Fonds III sind jetzt auch IV und V möglich, bis 1,5 Mrd. €.",
        where: "Kaufvertrag einer Übernahme › Dein Fonds",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-01-28-deals",
    date: "2027-01-28",
    title: "Große Deals und eine neue Vitrine",
    items: [
      {
        title: "Rangliste der Investoren",
        text: "Hier zählt endlich, was du selbst kaufst und verkaufst: Übernahmen, Zukäufe, Konsortien und Verkäufe, auch rückwirkend. Ab Platz 9 am Jahresende rufen Verkäufer großer Firmen direkt bei dir an.",
        where: "Menü › Netzwerk und Öffentlichkeit › Rangliste",
        href: "/rangliste",
        isNew: true,
      },
      {
        title: "Übernahmen ohne Deckel bei 30 Mio. €",
        text: "Die Angebote wachsen jetzt mit deinem Vermögen, bis zu Firmengruppen für mehrere hundert Millionen. Ab 25 Mio. € Vermögen landen keine Pre-Seed-Anfragen mehr bei dir.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        isNew: false,
      },
      {
        title: "Zukäufe selbst suchen",
        text: "Du bestimmst, ob dein Berater Wettbewerber, Lieferanten oder Firmen in neuen Regionen anspricht und wie groß sie sind. Jede Art bringt später etwas anderes. Weitere Plattformen gehen, sobald ein Operating Partner sie führt.",
        where: "Seite deiner Plattform › Selbst suchen lassen",
        isNew: true,
      },
      {
        title: "Firmen selbst verkaufen",
        text: "Du startest ein Bieterverfahren, wann du willst. Jeder Käufer nennt Preis und Grund, und wen du einmal abgelehnt hast, der kommt manchmal mit mehr Geld zurück.",
        where: "Firma › Gesellschafter › Verkaufen",
        isNew: true,
      },
      {
        title: "Eine Vitrine zum Anschauen",
        text: "Alle 67 Auszeichnungen sind eigene Stücke in einem beleuchteten Schrank: Glocke, Schachfiguren, Goldbarren, Globus, Einhorn. Was noch fehlt, siehst du als Umriss.",
        where: "Menü › Privat › Vitrine",
        href: "/vitrine",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-27-tisch",
    date: "2027-01-27",
    title: "Verhandlungsraum und Aston Martin auf dem Vorfeld",
    items: [
      {
        title: "Ein eigener Raum für Due Diligence",
        text: "Bei Gutachten vor Ort sitzen dir jetzt acht Leute an einem langen Tisch gegenüber. Fliegst du hin, rollt nach BMW und Ferrari auch der Aston Martin DB11 bis an den Jet.",
        where: "Büro › Aufträge mit Reise",
        isNew: false,
      },
      {
        title: "Bildschirme, die im Raum hängen",
        text: "Was im Sitzungssaal an der Wand steht, liegt jetzt im Bildschirm: mit Rand, Spiegelung der Lampen und derselben Unschärfe wie der Raum.",
        where: "Quartalsrunde und Termine vor Ort",
        isNew: false,
      },
      {
        title: "Stühle am Esstisch",
        text: "Die Stühle stehen endlich mit dem Sitz zum Tisch, tagsüber, abends und in allen Häusern.",
        href: "/schreibtisch",
        where: "Menü › Arbeitsplatz › Zuhause",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-26-runde",
    date: "2027-01-26",
    title: "Dein Team am Tisch, und Ruf geht nicht mehr verloren",
    items: [
      {
        title: "Quartalsrunde",
        text: "Alle drei Monate sitzt dein Team im Sitzungssaal. Jeder zeigt dir auf dem Bildschirm die Zahlen seiner Firmen und bringt eine Sache mit. Du fragst nach, entscheidest und setzt das Ziel. In der nächsten Runde steht, was daraus geworden ist.",
        href: "/gehaelter",
        where: "Menü › Holding und Steuern › Team & Gehälter",
        unlock: (state) => (state.team.length > 0 ? null : "ab dem ersten Operating Partner"),
        isNew: true,
      },
      {
        title: "Team ohne Obergrenze, Assistenz und Gehaltsliste",
        text: "Stell so viele Leute ein, wie du bezahlen kannst, auch aus den großen Häusern. Eine Assistenz spart dir Tage, legt nahe Reisen zusammen und führt die Liste aller, die du bezahlst.",
        href: "/gehaelter",
        where: "Menü › Holding und Steuern › Team & Gehälter",
        isNew: true,
      },
      {
        title: "Freigeschaltet bleibt freigeschaltet",
        text: "Dein höchster Ruf zählt jetzt für immer. Sinkt er, verlierst du nichts, was offen war. Nur Honorare, Einladungen und Mandatsgrößen richten sich nach heute, und verlorener Ruf kommt schneller zurück.",
        where: "Oben in der Leiste, Pfeil neben dem Vermögen",
        isNew: false,
      },
      {
        title: "Europakarte mit allen Orten, Bilanz im Portfolio",
        text: "Neben der Karte steht jetzt jede Firma, jeder Standort und jedes Haus mit Entfernung und Wert. Im Portfolio siehst du bei abgeschlossenen Beteiligungen, was hineinging und was herauskam.",
        href: "/portfolio",
        where: "Menü › Meine Firmen",
        isNew: false,
      },
      {
        title: "Laptop zeigt, was auf dich wartet",
        text: "Auf dem Laptop im Arbeitszimmer stehen die dringendsten Sachen. Tipp ihn an, dann kommt er näher, und jede Zeile führt direkt dorthin.",
        href: "/schreibtisch",
        where: "Menü › Arbeitsplatz › Zuhause",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-25-tuer",
    date: "2027-01-25",
    title: "Aussteigen am Jet",
    items: [
      {
        title: "Dir wird die Tür aufgemacht",
        text: "Am Flughafen geht die Wagentür auf, und du blickst direkt auf deinen Jet. Mit Fahrer steigst du hinten aus, selbst gefahren vorn. Der BMW M4 und der Ferrari 812 rollen vorher selbst aufs Vorfeld, die anderen Wagen folgen.",
        href: "/schreibtisch",
        where: "Bei jedem Flug mit einem eigenen Jet oder der Jetkarte",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-24-besprechung",
    date: "2027-01-24",
    title: "Ein zweiter Sitzungsraum",
    items: [
      {
        title: "Heller Besprechungsraum für den kleinen Kreis",
        text: "Bei Beiratsterminen im Mittelstand sitzt du jetzt mit vier Leuten in einem hellen Raum. Der große Saal bleibt für Prüfungen und Konzerntermine.",
        href: "/schreibtisch",
        where: "Bei Terminen vor Ort, etwa Beirat",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-23-saal",
    date: "2027-01-23",
    title: "Neuer Sitzungssaal",
    items: [
      {
        title: "Der Sitzungssaal ist neu gebaut",
        text: "Die Leute sitzen jetzt richtig am Tisch, und der große Bildschirm hängt mittig an der Wand. Darauf läuft dein Termin.",
        href: "/schreibtisch",
        where: "Bei Terminen vor Ort, etwa Beirat, Due Diligence oder Konzern",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-22-vorfeld",
    date: "2027-01-22",
    title: "Einsteigen, bitte",
    items: [
      {
        title: "Du stehst wirklich vor deinem Jet",
        text: "Treppe unten, Tür offen, Kabine erleuchtet: Hier wählst du, wer aus deinem Team mitfliegt. Beide Jets sind neu und scharf, der kleinere hat auch einen neuen Start.",
        href: "/schreibtisch",
        where: "Bei jedem Flug mit einem eigenen Jet oder der Jetkarte",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-21-karte",
    date: "2027-01-21",
    title: "Deine Firmen in Europa",
    items: [
      {
        title: "Die Europakarte",
        text: "Alle deine Firmen, Häuser und Standorte liegen an ihrem echten Ort. Du siehst, wie weit es ist und womit sich die Reise lohnt.",
        href: "/karte",
        where: "Menü › Meine Firmen › Karte",
        isNew: true,
      },
      {
        title: "Große Firmen gehen ins Ausland",
        text: "Sie schlagen dir zwei Länder vor, du entscheidest über Stadt, Weg, Budget und Leitung. Der Standort kostet erst Geld, bringt dann Umsatz oder scheitert.",
        href: "/karte",
        where: "Auf der Karte eine Firma antippen",
        unlock: (state) => (state.startups.some((s) => s.status === "active" && !s.corporate && s.metrics.revenue >= STANDORT.umsatz && s.stake >= STANDORT.anteil) ? null : `ab ${STANDORT.umsatz.toLocaleString("de-DE")} € Monatsumsatz einer Firma`),
        isNew: true,
      },
      {
        title: "Man ruft dich nur, wenn es zählt",
        text: "Eröffnung, Krise oder Führungswechsel: Du reist hin, siehst dich um und findest heraus, was wirklich los ist. Davon hängt ab, ob der Standort überlebt.",
        href: "/karte",
        where: "Rote Nadel auf der Karte, auch in der Terminmappe",
        isNew: true,
      },
      {
        title: "Wo du wohnst, zählt jetzt",
        text: "Entfernungen gelten ab deinem Wohnsitz. Rund um dein Haus kostet ein Termin keinen Reisetag, von Marbella aus also Madrid statt Köln.",
        href: "/wohnen",
        where: "Menü › Privat › Wohnen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-20-begegnungen",
    date: "2027-01-20",
    title: "Echte Begegnungen",
    items: [
      {
        title: "Jeder Termin ist ein eigener Fall",
        text: "Du stehst einem Menschen gegenüber, siehst dich um, prüfst, verhandelst. Was du herausfindest, öffnet neue Antworten, und manche Folge kommt erst Monate später.",
        href: "/schreibtisch",
        where: "Zuhause › Aufzug › Termin wählen",
        isNew: true,
      },
      {
        title: "Unterwegs klingelt das Telefon",
        text: "Mit Fahrer, Zug oder Jet erreichen dich Anrufe und Mails aus deinen echten Firmen. Deine Antwort wirkt sofort. E 63, RS 5, M4, Taycan und Range Rover siehst du beim Selbstfahren durch die Stadt ziehen, die anderen folgen.",
        href: "/schreibtisch",
        where: "Auf jeder Fahrt zu einem Termin",
        isNew: true,
      },
      {
        title: "Nimm jemanden im Jet mit",
        text: "Auf dem Vorfeld wählst du, wer aus deinem Team einsteigt. Zu zweit seht ihr vor Ort mehr oder macht mehr Eindruck.",
        href: "/fuhrpark",
        where: "Termin mit Privatjet",
        unlock: (s) => (s.team.length ? null : "sobald du jemanden im Team hast"),
        isNew: true,
      },
      {
        title: "Antworten, die zur Frage passen",
        text: "Am Zahlentag antwortest du mit den echten Zahlen deiner Firma statt mit drei festen Sätzen.",
        href: "/presse",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        unlock: (state) => (reporters(state).length > 0 ? null : `ab Mehrheit oder Führungsrolle bei ${mio(RESULTS.minValue)} Firmenwert`),
        isNew: false,
      },
      {
        title: "Der G700 hebt ab",
        text: "Der Start ist jetzt ein Film: rollen, Nase hoch, über den Flughafen steigen.",
        href: "/fuhrpark",
        where: "Reise mit dem Gulfstream G700",
        isNew: false,
      },
      {
        title: "Monitore wie im Handelsraum",
        text: "Sechs Ansichten mit Verlauf, Kursen, Firmen, Kalender, Post und Immobilien, alles aus deinem Spielstand.",
        href: "/schreibtisch",
        where: "Zuhause › Arbeitszimmer › Monitor antippen",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-12-abende",
    date: "2027-01-12",
    title: "Abende zuhause und lebendige Monitore",
    items: [
      {
        title: "Vier Abende im Monat gehören dir",
        text: "Lade Gäste zum Essen ein, lies Akten am Kamin, ruf jemanden an oder trainiere. Wer fit ist, hat im nächsten Monat einen Arbeitstag mehr, wer sich übernimmt, einen weniger.",
        href: "/schreibtisch",
        where: "Zuhause › Wohnzimmer",
        isNew: true,
      },
      {
        title: "Monitore mit deinen echten Zahlen",
        text: "Vermögen, Börse, Firmen und Termine laufen jetzt live auf dem Schreibtisch. Tipp einen Schirm an, um ihn heranzuholen.",
        href: "/schreibtisch",
        where: "Zuhause › Arbeitszimmer",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-01-11-langstrecke",
    date: "2027-01-11",
    title: "Gulfstream G700",
    items: [
      {
        title: "Ein zweiter Jet für die Langstrecke",
        text: "Der G700 fliegt nonstop bis Singapur. An Bord isst du am Tisch und schläfst in der eigenen Suite, deshalb kostet dich der Flug keinen Tag.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: true,
      },
      {
        title: "Einladungen nach New York, Dubai, Tokio und Singapur",
        text: "Ab dem dritten Jahr rufen Kunden von anderen Kontinenten an. Gut bezahlt und gut für den Ruf.",
        href: "/",
        where: "Büro › Aufträge",
        unlock: (state) => (state.reputation >= FERN_RUF ? null : `ab Ruf ${FERN_RUF}`),
        isNew: true,
      },
    ],
  },
  {
    id: "2027-01-10-ziele",
    date: "2027-01-10",
    title: "Höhere Ziele",
    items: [
      {
        title: "Tombstones bis zehn Milliarden",
        text: "Neue Stücke für Vermögen, Verkäufe und Zukäufe, dazu ein eigenes Regal für Immobilien. Oben siehst du, welche drei Ziele am nächsten sind.",
        href: "/vitrine",
        where: "Büro › Vitrine",
        isNew: true,
      },
      {
        title: "Immobilien-Magnat: Platin, Diamant, Imperium",
        text: "Nach Gold geht es weiter: ab 75 Mio. €, 250 Mio. € und 1 Mrd. € Marktwert deiner Anlageobjekte.",
        href: "/immobilien",
        where: "Menü › Immobilien",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-01-09-abend",
    date: "2027-01-09",
    title: "Abend zuhause",
    items: [
      {
        title: "Wenn deine Tage verplant sind, wird es dunkel",
        text: "Dann brennt zuhause Licht, und draußen leuchtet die Skyline oder der Garten. Schließ den Monat ab, und es ist wieder Morgen.",
        href: "/schreibtisch",
        where: "Zuhause › Wohnzimmer",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-08-haeuser",
    date: "2027-01-08",
    title: "Fünf Häuser und deine Möbel",
    items: [
      {
        title: "Kauf dir ein Haus und zieh ein",
        text: "Stadtvilla, Landhaus, Provence, Marbella oder Toskana mit eigener Landebahn. Wo du wohnst, wachst du auf, und jedes Haus bringt dir etwas anderes.",
        href: "/wohnen",
        where: "Menü › Privat › Wohnen",
        unlock: (s) => (s.reputation >= 45 ? null : "ab Ruf 45"),
        isNew: true,
      },
      {
        title: "Möbel, die im Zimmer stehen",
        text: "Sofas, Sessel und Leuchten vom Camaleonda bis zur Arco. Was du kaufst, steht sofort in deinem Wohnzimmer.",
        href: "/schreibtisch",
        where: "Zuhause › Wohnzimmer › Einrichten",
        isNew: true,
      },
      {
        title: "Autohaus, Yacht, Zug und Linienflug",
        text: "Vier neue Wagen mit Filter nach Bauart, eigene Cockpits für Ferrari 812 und Aston Martin, die Yachten von außen, und im Zug oder Flugzeug zieht die Landschaft am Fenster vorbei.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-06-jetfilm",
    date: "2027-01-06",
    title: "Der Flug als Film",
    items: [
      {
        title: "Vorfeld, Einsteigen, Abheben",
        text: "Der Weg zum Jet läuft jetzt als Film: Der Wagen hält neben der Treppe, du gehst auf die Tür zu, der Jet hebt ab. Ein Tipp springt weiter.",
        href: "/schreibtisch",
        where: "Zuhause › Garage, dann ein Auftrag mit weiter Anreise",
        isNew: true,
      },
      {
        title: "Neue Bilder im Fuhrpark",
        text: "Golf R32, E 63 Kombi und Porsche Taycan stehen jetzt modelliert in deiner Garage, dazu Fahrer, Jet-Karte und eigener Jet.",
        href: "/fuhrpark",
        where: "Menü › Privat › Fuhrpark",
        isNew: false,
      },
      {
        title: "Du siehst, was du kaufst",
        text: "Jede Immobilie zeigt ihr Gebäude statt eines Stadtfotos: Altbau, Hotel, Einkaufszentrum, Quartier und mehr.",
        href: "/immobilien",
        where: "Menü › Vermögen anlegen › Immobilien",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-05-garage",
    date: "2027-01-05",
    title: "Deine Garage",
    items: [
      {
        title: "Die Garage unter dem Penthouse",
        text: "Neun Stellplätze im Kreis, vom Range Rover bis zum Lamborghini Sián. Es steht nur da, was dir gehört. Tipp einen freien Platz an, um den Wagen zu kaufen.",
        href: "/schreibtisch",
        where: "Zuhause › Garage, oder mit dem Aufzug im Eingang",
        isNew: true,
      },
      {
        title: "Selbst fahren oder fahren lassen",
        text: "Such dir den Wagen aus, mit dem du unterwegs bist. In SUVs und Limousinen kann dich dein Fahrer fahren: Du arbeitest hinten und machst mehr Eindruck.",
        href: "/schreibtisch",
        where: "Zuhause › Garage, dann einen deiner Wagen antippen",
        isNew: true,
      },
      {
        title: "Von der Garage bis an den Tisch",
        text: "Zum Auftrag geht es jetzt über die Garage: Wagen wählen, Fahrt, Vorfeld, Einsteigen, Abheben, Kabine, Ankunft. Beim Kunden entscheidest du dann, wie du es angehst.",
        href: "/schreibtisch",
        where: "Zuhause › Aufzug oder Terminmappe",
        isNew: true,
      },
      {
        title: "Geld bewegen an einem Ort",
        text: "Überweisen, einlegen, ausschütten und Depot stehen jetzt in einem eigenen Bereich unter der Struktur statt eng in jeder Spalte.",
        href: "/holding/struktur",
        where: "Menü › Holding und Steuern › Holding › Struktur",
        isNew: false,
        unlock: (s) => (holdingsOf(s).length > 0 ? null : "mit deiner ersten Holding"),
      },
    ],
  },
  {
    id: "2027-01-03-zuhause",
    date: "2027-01-03",
    title: "Dein Zuhause",
    items: [
      {
        title: "Du wachst im Penthouse auf",
        text: "Schlafzimmer, Arbeitszimmer, Wohnzimmer und Eingang sind modelliert. Zieh das Bild, um dich umzusehen, und geh durch die Türen.",
        href: "/schreibtisch",
        where: "Nach dem Login und nach jedem Monatsabschluss",
        isNew: true,
      },
      {
        title: "Das bisherige Spiel lebt im Laptop",
        text: "Im Arbeitszimmer öffnest du den Laptop. „Laptop zuklappen“ oben links bringt dich zurück ins Zimmer. Zeitung, Handy und Terminmappe liegen auf dem Tisch.",
        href: "/schreibtisch",
        where: "Arbeitszimmer, oder „Laptop zuklappen“ in der Kopfleiste",
        isNew: true,
      },
      {
        title: "Portfolio als Karte",
        text: "Jede Firma ist so groß wie dein Anteil wert ist und trägt ihre Ampelfarbe. Oben steht, welche Firma dich heute braucht, daneben der nächste Schritt. Die Liste gibt es weiter.",
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio",
        isNew: false,
      },
    ],
  },
  {
    id: "2027-01-02-ordnung",
    date: "2027-01-02",
    title: "Mehr Ordnung",
    items: [
      {
        title: "Post nach Thema",
        text: "Oben steht, was auf deine Entscheidung wartet, darunter der Rest nach Thema. Alle Infos markierst du mit einem Klick als gelesen.",
        href: "/post",
        where: "Kopfleiste › Post",
        isNew: false,
      },
      {
        title: "Aufgeräumtes Menü",
        text: "Sechs klare Bereiche. Holding, Struktur und Operating Partner sind jetzt ein Eintrag.",
        where: "Kopfleiste › Menü",
        isNew: false,
      },
      {
        title: "Firmenseite mit vier Bereichen",
        text: "Beirat, Zahlen, Wachstum und Gesellschafter statt acht Reitern. Die Kennzahlen bleiben oben stehen.",
        href: "/portfolio",
        where: "Portfolio › Firma",
        isNew: false,
      },
      {
        title: "Laptop zuklappen",
        text: "Aus jeder Seite kommst du mit einem Klick zurück an deinen Schreibtisch.",
        href: "/schreibtisch",
        where: "Kopfleiste, ganz links",
        isNew: true,
      },
    ],
  },
  {
    id: "2027-01-01-runden",
    date: "2027-01-01",
    title: "Echte Runden, Geld zwischen Holdings",
    items: [
      {
        title: "Geld von Holding zu Holding",
        text: "Überweise direkt von einer deiner Holdings an eine andere, auch nach Luxemburg. Ohne Ausschüttung an dich und ohne Steuer: Das Geld ist ein Darlehen.",
        href: "/holding/struktur",
        where: "Holding › Struktur › Geld überweisen",
        isNew: true,
      },
      {
        title: "Runden heißen, was sie sind",
        text: "Pre-Seed, Seed und Serie A richten sich jetzt nach der Bewertung der Firma. Der Wachstumspfad zeigt deine echten Runden, auch bei laufenden Spielen.",
        href: "/portfolio",
        where: "Portfolio › Firma › Wachstum",
        isNew: false,
      },
      {
        title: "Neues Geld bringt Wachstum",
        text: "Das Geld einer Runde bezahlt ein Jahr lang Vertrieb und Produkt. So wachsen junge Firmen in die nächste Stufe hinein, wenn du im Beirat auch entscheidest.",
        href: "/portfolio",
        where: "Portfolio › Firma › Wachstum",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-12-31-presse",
    date: "2026-12-31",
    title: "Zahlentag und Presse",
    items: [
      {
        title: "Du stehst am Pult",
        text: "Einmal im Quartal legt deine wichtigste Firma Zahlen vor: am Abend davor Prognose und Schwächen, dann der volle Saal mit Fragen aus deinen echten Zahlen. Der Wert reagiert auf jede Antwort. Im Februar kommt die Wirtschaftsprüfung.",
        href: "/presse",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        unlock: (state) => (reporters(state).length > 0 ? null : `ab Mehrheit oder Führungsrolle bei ${mio(RESULTS.minValue)} Firmenwert`),
        isNew: true,
      },
      {
        title: "Dein Wort wird gemessen",
        text: "Prognosen treffen drei Monate später auf den echten Umsatz, Zusagen nach sechs Monaten. Glaubwürdigkeit von 0 bis 100 wirkt auf Bewertungen, Zinsen und darauf, was die Zeitungen aus deinen Sätzen machen.",
        href: "/presse",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        isNew: true,
      },
      {
        title: "Fünf Journalisten, Geschichten über Monate",
        text: "Aus Käufen, Sparprogrammen und verfehlten Prognosen werden Gerüchte und Artikel, die Kaufpreise und Vertrauen bewegen. Vor der Tür rufen sechs Reporter zugleich, bei der Premiere zählt, wen du mitbringst. Eine Pressechefin hilft.",
        href: "/presse",
        where: "Menü › Netzwerk und Öffentlichkeit › Presse & Zahlentag",
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-30-welt",
    date: "2026-12-30",
    title: "Die Welt um den Laptop",
    items: [
      {
        title: "Dein Schreibtisch zu Hause",
        text: "Der Laptop zeigt Vermögen, Konto und den letzten Monat. Daneben liegen Zeitung, Terminmappe, Handy und deine Schlüssel. Nach dem Login und dem Monatsabschluss sitzt du hier; im Konto abschaltbar.",
        href: "/schreibtisch",
        where: "Menü › Arbeitsplatz › Zuhause",
        isNew: true,
      },
      {
        title: "Reisen im Vollbild",
        text: "Zum Auftrag fährst oder fliegst du jetzt in kurzen Szenen, mit den Kosten eingeblendet. Alles lässt sich überspringen, bekannte Strecken sind kürzer.",
        where: "Auftrag annehmen › Losfahren",
        isNew: false,
      },
      {
        title: "Zum Signing anreisen",
        text: "Konsortium und Übernahme unterschreibst du beim Notar. Du kommst mit dem Besten aus deinem Fuhrpark, sonst mit dem Zug. Die Anreise kostet nichts extra.",
        where: "Konsortium oder Übernahme › Unterschreiben",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-12-29-zeichnen",
    date: "2026-12-29",
    title: "Anteile über die Holding zeichnen",
    items: [
      {
        title: "Runden und angebotene Anteile",
        text: "In der Gesellschafterversammlung und wenn dir jemand Anteile anbietet, wählst du jetzt, wer zahlt. Hängt die Firma schon unter einer Holding, zahlt sie. Gehört sie dir privat, kann eine Holding übernehmen: Deine Anteile ziehen dann mit um, heute ohne Steuer.",
        where: "Firma › Gesellschafter und Gesellschafterversammlung",
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-29-kaeufer",
    date: "2026-12-29",
    title: "Die Holding kauft Firmen direkt",
    items: [
      {
        title: "Nachfolgen aus der Holding bezahlen",
        text: "Beim Strukturieren wählst du jetzt, wer kauft: du privat oder eine deiner Holdings. Die Holding zahlt direkt von ihrem Konto, ohne Ausschüttung und ohne Steuer. Reicht es nicht, legst du nur den Rest privat ein.",
        where: "Post › Nachfolge › Prüfen und strukturieren",
        isNew: true,
      },
      {
        title: "Auch Prüfung, Startups und Zukäufe",
        text: "Die Wahl gilt auch für die Due Diligence und den Einstieg bei Startups. Zukäufe zahlt die Holding, der die Plattform gehört.",
        where: "Post und Plattform",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-12-28-einlage",
    date: "2026-12-28",
    title: "Privates Geld in die Holding einlegen",
    items: [
      {
        title: "Direkt beim Kauf einlegen",
        text: "Fehlt deiner Holding Geld für ein Konsortium, eine Immobilie, eine Anlage oder ein Aktienpaket, legst du den fehlenden Betrag mit einem Klick von deinem Privatkonto ein. Das kostet keine Steuer und keine Tage.",
        where: "Konsortium, Immobilien, Anlagen, Börse › Wer zahlt",
        isNew: true,
      },
      {
        title: "Einlegen auf der Holding-Seite",
        text: "Jede Holding hat jetzt ein eigenes Feld zum Einlegen, auch wenn ihr Konto leer ist. Bei einer Ausschüttung gehen zuerst die Gewinne raus (mit Steuer), danach kommen deine Einlagen steuerfrei zurück.",
        href: "/holding",
        where: "Menü › Holding",
        isNew: false,
      },
      {
        title: "Zahler beim Unterschreiben wechseln",
        text: "Wer deinen Anteil am Konsortium zahlt, kannst du jetzt noch beim Signing ändern: du privat oder eine deiner Holdings.",
        where: "Konsortium › Signing",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-12-27-momente",
    date: "2026-12-27",
    title: "Mehr Aktion im Monat",
    items: [
      {
        title: "Das Telefon klingelt",
        text: "Ein- bis zweimal im Monat rufen Inhaber, Gründerinnen, Banker, Journalisten oder ein Rivale an, öfter mit mehr Ruf und Vermögen. Du hast 60 Sekunden, danach gilt die vorsichtige Antwort. Mit „Zeitdruck aus“ läuft keine Uhr.",
        href: "/",
        where: "Büro › Heute",
        isNew: true,
      },
      {
        title: "Krisen, Pitch Day und Gespräche am Abend",
        text: "Hackerangriff, Rückruf oder Shitstorm: zwei Entscheidungen oder an den Operating Partner abgeben. Einmal im Quartal pitchen drei Gründer, du stellst je drei Fragen. Nach Gala, Golf oder Davos wählst du noch ein Gespräch.",
        href: "/",
        where: "Büro › Heute",
        isNew: true,
      },
      {
        title: "Börsen-Momente und Bietgefecht live",
        text: "Heiße IPO-Zuteilungen über deine Kontakte und Kurssprünge am Tag der Quartalszahlen. Im Bietgefecht siehst du jetzt, wie nervös der Rivale ist, und kannst dein Gebot halten. Die Ergebnisse stehen im Monatsüberblick.",
        href: "/rangliste",
        where: "Büro › Heute, Übernahme › Bietgefecht",
        unlock: reputationLock(RIVAL_REPUTATION),
        isNew: false,
      },
    ],
  },
  {
    id: "2026-12-26-grauzone",
    date: "2026-12-26",
    title: "Grauzone: schneller Vorteil, lange Spur",
    items: [
      {
        title: "Unmoralische Angebote",
        text: "Ein Beraterhonorar für ein Ja im Beirat, ein Tipp aus dem Aufsichtsrat vor der Meldung, geschönte Zahlen vor dem Verkauf: Die Angebote kommen per Post, klar markiert mit Vorteil und Risiko. Ablehnen bringt etwas Ruf.",
        href: "/akte",
        where: "Menü › Netzwerk und Öffentlichkeit › Akte",
        unlock: (state) => (grayOpen(state) ? null : `ab Monat ${GRAY.fromMonth}`),
        isNew: true,
      },
      {
        title: "Politik, Offshore und Presse-Dossier",
        text: "Lobby-Termin und Spende (legal, schwach) oder ein bezahlter Amtsträger für Fördermittel, Aufträge, Bau und Kartell. Dazu eine Offshore-Gesellschaft mit Selbstanzeige als Ausweg und ein Dossier gegen Rivalen.",
        href: "/akte",
        where: "Akte › Politik, Steuern, Dossier",
        unlock: (state) => (grayOpen(state) ? null : `ab Monat ${GRAY.fromMonth}`),
        isNew: true,
      },
      {
        title: "Spuren, Verfahren und Weiße Weste",
        text: "Jede Abkürzung hinterlässt eine Spur. Fliegt etwas auf: Anwalt wählen, dann Vergleich oder Urteil mit dem Zwei- bis Fünffachen des Vorteils, Ruf- und Mandatsverlust und Sperre, aber kein Game Over. Zehn saubere Jahre bringen die „Weiße Weste“.",
        href: "/akte",
        where: "Akte · Vitrine",
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-24-ddrisiko",
    date: "2026-12-24",
    title: "Due Diligence, die auch für Reiche zählt",
    items: [
      {
        title: "Risiko wächst mit dem Preis",
        text: "Was die Prüfung übersieht, kostet nach dem Kauf einen Anteil am Kaufpreis: Steuern, Klagen und Altlasten unvorbereitet zwei- bis dreimal so viel wie bekannt. Die Übernahme zeigt vorher, wie viel ungeprüftes Risiko noch offen ist.",
        href: "/nachfolge",
        where: "Post › Übernahmeangebot › Übernahme",
        unlock: reputationLock(BUYOUT_REPUTATION),
        isNew: false,
      },
      {
        title: "Bilanzbetrug",
        text: "Etwa jeder zehnte Verkäufer schönt die Bücher, öfter bei auffälliger Marge oder großer Eile. Nur die Financial DD findet es; danach rechnet die Bank neu, und der Covenant wackelt.",
        where: "Übernahme › Prüfung mit der CFO › Finanzen prüfen",
        unlock: reputationLock(BUYOUT_REPUTATION),
        isNew: true,
      },
      {
        title: "Garantien, W&I und Prüfung durchs Team",
        text: "Am Tisch kannst du Garantien verlangen (der Inhaber will mehr), beim Kaufvertrag eine W&I-Versicherung abschließen. Ein Operating Partner übernimmt die Prüfung, ohne deine Tage zu kosten.",
        where: "Übernahme › Verhandlung und Kaufvertrag",
        unlock: reputationLock(BUYOUT_REPUTATION),
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-23-grossdeals",
    date: "2026-12-23",
    title: "Großdeals: Konsortien und strategische Börsenbeteiligungen",
    items: [
      {
        title: "Konsortial-Buyouts",
        text: "Banken und Fonds laden dich zu Übernahmen von 100 bis 800 Mio. € ein. Als Co-Investor zahlst du deinen Anteil, als Lead verhandelst du, bekommst Gebühren und einen Beiratssitz. Dein Fonds kann mitinvestieren, Partner wollen manchmal früher verkaufen.",
        href: "/nachfolge",
        where: "Post › Teaser, dann Nachfolge › Konsortien",
        unlock: (state) =>
          state.reputation < CONSORTIUM.reputation
            ? `ab Ruf ${CONSORTIUM.reputation}`
            : netWorth(state) < CONSORTIUM.worth
              ? `ab ${mio(CONSORTIUM.worth)} Vermögen`
              : null,
        isNew: true,
      },
      {
        title: "Strategische Beteiligungen an der Börse",
        text: "Sechs börsennotierte Firmen, an denen du große Pakete aufbauen kannst. Meldeschwellen gehen in die Zeitung, ab 10 % redet der Vorstand mit dir, ab 15 % gibt es einen Aufsichtsratssitz, ab 30 % ein Pflichtangebot. Bei der Hauptversammlung stimmst du mit.",
        href: "/boerse",
        where: "Menü › Vermögen anlegen › Börse › Strategische Beteiligungen",
        isNew: true,
      },
      {
        title: "Börse neu gestaltet",
        text: "Depotwert als Kurve, Positionen als Karten mit Kursverlauf und eine Merkliste für Aktien, die du beobachten willst.",
        href: "/boerse",
        where: "Menü › Vermögen anlegen › Börse",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-12-23-anlagen",
    date: "2026-12-23",
    title: "Anlagen für große Vermögen: Ankermieter, Infrastruktur, Private Credit",
    items: [
      {
        title: "Große Objekte mit Ankermieter",
        text: "Bürotürme, Logistikparks, Hotels, Shoppingcenter und Stadtquartiere für 20 bis 300 Mio. €. Läuft der Vertrag des Ankermieters aus, verlängert er oder geht; dann helfen Makler oder Umbau. Große Kredite haben eine Mindest-Zinsdeckung.",
        href: "/immobilien",
        where: "Menü › Vermögen anlegen › Immobilien › Marktplatz",
        unlock: anlagenLock,
        isNew: true,
      },
      {
        title: "Windpark, Solarpark, Rechenzentrum",
        text: "Beteiligungen von 10 bis 150 Mio. € mit monatlicher Ausschüttung. Wind- und Sonnenjahre, Strompreis, Technikausfälle und der Großkunde im Rechenzentrum bewegen Ertrag und Wert.",
        href: "/anlagen",
        where: "Menü › Vermögen anlegen › Anlagen",
        unlock: anlagenLock,
        isNew: true,
      },
      {
        title: "Private Credit",
        text: "Darlehen von 2 bis 50 Mio. € zu 7 bis 12 % Zins, mit Sicherheit. Je schlechter die Bonität, desto höher Zins und Ausfallrisiko; fällt ein Darlehen aus, wird die Sicherheit verwertet. Privat Abgeltungsteuer, in der Holding Körperschaftsteuer.",
        href: "/anlagen",
        where: "Menü › Vermögen anlegen › Anlagen",
        unlock: anlagenLock,
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-22-lebensstil",
    date: "2026-12-22",
    title: "Lebensstil: Geld ausgeben, das etwas bewirkt",
    items: [
      {
        title: "Neue Seite Lebensstil",
        text: "Yacht mit Dinner an Bord, Kunstsammlung mit Marktindex und Live-Auktion, Fußballclub mit Saison, Weingut, Rennstall und Charity-Gala. Jeder Kauf hat einen Nutzen und laufende Kosten; die Werte zählen zum Vermögen.",
        href: "/lebensstil",
        where: "Menü › Privat › Lebensstil",
        unlock: (state) => (state.reputation >= LIFESTYLE_REPUTATION ? null : `ab Ruf ${LIFESTYLE_REPUTATION}`),
        isNew: true,
      },
      {
        title: "Protz-Effekt",
        text: "Wer im Jahr mehr als etwa 6 % seines Vermögens in sichtbaren Luxus steckt, steht als „Protz-Investor“ in der Zeitung: Ruf sinkt, in der Familie wird es unruhig. Maßvoller Genuss wird dagegen einmal im Jahr gelobt.",
        href: "/lebensstil",
        where: "Lebensstil › Überblick",
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-21-vermoegen",
    date: "2026-12-21",
    title: "Holding mit Zweck: Familienholding, Konsum über die Holding, Ausland",
    items: [
      {
        title: "Ausschütten an …, sichtbar",
        text: "Geld in deinen Holdings schüttest du jetzt direkt auf der Holding-Seite aus, auch aus der Mittelstand Holding. Das Büro erinnert dich, wenn dort viel Geld liegt.",
        href: "/holding",
        where: "Menü › Holding und Steuern › Holding",
        unlock: (state) => (holdingsOf(state).length > 0 ? null : "mit einer eigenen Holding"),
        isNew: false,
      },
      {
        title: "Familienholding",
        text: "Eine vermögensverwaltende Holding oben, deine anderen Holdings darunter: Ausschüttungen an sie sind zu 95 % steuerfrei. Von dort kaufst du Immobilien oder legst an, Mieten mit erweiterter Kürzung ohne Gewerbesteuer.",
        href: "/holding/struktur",
        where: "Menü › Holding und Steuern › Holding › Struktur › Register-Graph",
        unlock: (state) => (holdingsOf(state).length > 0 ? null : "mit einer eigenen Holding"),
        isNew: true,
      },
      {
        title: "Wer zahlt? Dienstwagen, Jet und Immobilien über die Holding",
        text: "Im Fuhrpark und beim Immobilienkauf wählst du dich oder eine Holding als Zahlerin. Dienstwagen kosten 1 % im Monat, privat genutzter Luxus ist eine verdeckte Gewinnausschüttung, die bei einer Betriebsprüfung auffliegen kann.",
        href: "/fuhrpark",
        where: "Fuhrpark · Immobilien › Marktplatz",
        unlock: (state) => (holdingsOf(state).length > 0 ? null : "mit einer eigenen Holding"),
        isNew: true,
      },
      {
        title: "Wegzug und Luxemburg",
        text: "Wegzug in die Schweiz oder nach Dubai mit Wegzugsteuer in sieben Raten, danach günstigere private Erträge, aber weniger Tage und ein kühleres Netzwerk. Dazu eine Luxemburger Holding, die nur mit Substanz etwas bringt.",
        href: "/holding/struktur",
        where: "Menü › Holding und Steuern › Holding › Struktur › Ausland, legal",
        unlock: (state) => (holdingsOf(state).length > 0 ? null : "mit einer eigenen Holding"),
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-21-runden",
    date: "2026-12-21",
    title: "Finanzierungsrunden, die du selbst erreichst",
    items: [
      {
        title: "Ziele passend zur Größe: Rule of 40",
        text: "Große Firmen müssen nicht mehr wachsen wie ein Seed-Startup: Ab 200.000 € Umsatz im Monat und ab der Serie B zählt auch die Rule of 40 (Wachstum im Jahr plus EBITDA-Marge ab 40 %). Wer schon groß ist, steigt direkt auf Serie-A-Niveau ein.",
        where: "Firmenseite einer jungen Firma › Wachstum",
        isNew: false,
      },
      {
        title: "Wachstumshebel",
        text: "Vertriebsoffensive, Internationalisierung, Produktlaunch, Top-Hire und Acqui-Hire: Jeder Hebel kostet Geld aus der Firmenkasse und Marge, treibt das Wachstum über Monate und kann misslingen. Höchstens zwei laufen gleichzeitig.",
        where: "Firmenseite einer jungen Firma › Wachstum › Wachstumshebel",
        isNew: true,
      },
      {
        title: "Runde selbst anstoßen",
        text: "Sind alle Ziele erfüllt, startest du die nächste Runde mit zwei Monaten Vorlauf, auch ohne großen Ruf. In der Zeit kommen kaum Kaufangebote, und eine Firma, die Geld verdient, verliert bei einer geplatzten Runde nicht den Weg nach oben.",
        where: "Firmenseite einer jungen Firma › Wachstum › Runde vorbereiten",
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-21-fonds",
    date: "2026-12-21",
    title: "Dein Fonds kauft mit: Übernahmen, Zukäufe und größere Folgefonds",
    items: [
      {
        title: "Fonds investiert bei Übernahmen mit",
        text: "Bei Übernahmen im Nachfolge-Programm und am Verhandlungstisch steigt dein Fonds mit bis zur Hälfte des Eigenkapitals ein, zum selben Preis; die Mehrheit bleibt bei dir. Bei Zukäufen zahlt er seinen Anteil an der Plattform. Abwählen geht je Deal.",
        href: "/nachfolge",
        where: "Übernahme strukturieren › Preis und Finanzierung",
        unlock: (state) => (state.fund ? null : `mit eigenem Fonds (ab Ruf ${FUND_REPUTATION})`),
        isNew: true,
      },
      {
        title: "Investitionsausschuss und Folgefonds",
        text: `Fonds-Seite und Monatsüberblick zeigen, wo der Fonds investiert hat, was frei ist und warum Gebühr und Carry bei dir landen, die Erlöse bei den Investoren. Ab ${percent(FUND_NEXT_INVESTED)} investiert wird der nächste Fonds zwei- bis dreimal so groß, Fonds III bis rund 250 Mio. €.`,
        href: "/fonds",
        where: "Menü › Holding und Steuern › Fonds",
        unlock: (state) => (state.fund ? null : `mit eigenem Fonds (ab Ruf ${FUND_REPUTATION})`),
        isNew: false,
      },
    ],
  },
  {
    id: "2026-12-16-steuern",
    date: "2026-12-16",
    title: "Steuern mit Terminen, Holdings als Register-Graph, Steuerberatung",
    items: [
      {
        title: "Steuern & Termine",
        text: "Gewinne kosten Steuern nach deutschem Vorbild: Abgeltungsteuer, Teileinkünfte, Vorauszahlungen, Erklärung bis 31. Juli. Zu spät zahlen kostet Säumniszuschlag, zu spät erklären Verspätungszuschlag. Besteuert wird erst ab jetzt.",
        href: "/steuern",
        where: "Menü › Holding und Steuern › Steuern",
        isNew: true,
      },
      {
        title: "Holding-Struktur als Graph",
        text: "Gründe Holdings, häng Firmen zum Buchwert um und sieh im Register-Graph, wem was gehört. Verkauft die Holding, sind 95 % des Gewinns steuerfrei, das Geld arbeitet dort weiter. Erst die Ausschüttung kostet Abgeltungsteuer.",
        href: "/holding/struktur",
        where: "Menü › Holding und Steuern › Holding › Struktur",
        isNew: true,
      },
      {
        title: "Steuerberatung aus deinem Netzwerk",
        text: "Die Kanzlei gibt deine Erklärungen jedes Jahr im Mai ab, passt die Vorauszahlungen an und spart durch Gestaltung einen Teil der Steuer. Dafür nimmt sie ein Honorar.",
        href: "/steuern",
        where: "Steuern › Erklärung › Steuerberatung beauftragen",
        isNew: true,
      },
    ],
  },
  {
    id: "2026-12-15-design",
    date: "2026-12-15",
    title: "Neues Design",
    items: [
      {
        title: "Helles Petrol-Design im ganzen Spiel",
        text: "Kopfzeile mit Verlauf, weiße Karten, eine Schrift und klare Zahlen. Alle Seiten sehen jetzt gleich aus und lassen sich auf dem Handy und am Rechner gut lesen.",
        where: "Überall, zuerst im Büro",
        isNew: false,
      },
      {
        title: "Büro als Finanz-Dashboard",
        text: "Vermögen mit Zusammensetzung und Verlauf, Handlungsbedarf, Post, Termine und deine Immobilie auf einen Blick. Der klassische Schreibtisch bleibt wählbar.",
        href: "/",
        where: "Büro",
        isNew: false,
      },
      {
        title: "Fuhrpark und Immobilien mit großen Fotos",
        text: "Dein bestes Fahrzeug steht groß im Kopf, Objekte und Wagen kommen als Karten mit Foto und Eckdaten.",
        href: "/fuhrpark",
        where: "Menü, dann Fuhrpark oder Immobilien",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-11-02-pruefung",
    date: "2026-11-02",
    title: "Prüfung mit der CFO, Übernahme am Tisch, neue Konzerne",
    items: [
      {
        title: "Due Diligence mit der CFO",
        text: "Mit Marie Lenz gehst du die neun Schritte einer Prüfung durch und holst für jeden die richtigen Leute an den Tisch. Befunde senken den Preis, Übersehenes kommt später als Krise zurück, eine lückenlose Prüfung verrät die Schmerzgrenze.",
        href: "/post",
        where: "Post › Startup-Angebot oder Übernahme › Due Diligence mit der CFO",
        isNew: true,
      },
      {
        title: "Übernahme am Verhandlungstisch",
        text: "Der Inhaber sitzt dir gegenüber und antwortet in Runden mit Gegenangeboten zu Preis, Verkäuferdarlehen, Earn-out und Zusagen. Gute Laune bringt eine Runde mehr, jede Runde kostet einen Tag. Bietgefecht und Großmandat haben denselben großen Tisch.",
        href: "/nachfolge",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen › Übernahme",
        unlock: reputationLock(BUYOUT_REPUTATION),
        isNew: true,
      },
      {
        title: "Mehrere Konzerne, Amtszeit und Vorsitz",
        text: "Mit wachsendem Ruf fragen bis zu sieben Konzerne an, höchstens drei Mandate gleichzeitig. Nach drei bis fünf Jahren entscheidet die Hauptversammlung über die Wiederwahl, später winkt der Vorsitz. Ein Operating Partner kann ein Mandat für dich übernehmen.",
        href: "/post",
        where: "Post › Anfrage: Mandat im Aufsichtsrat",
        unlock: reputationLock(CORPORATE_REPUTATION),
        isNew: true,
      },
      {
        title: "Plattform-Investor früher erreichbar",
        text: `Plattformen gibt es ab Ruf ${unlockOf("platform")}. Die Stufe erreichst du mit einem Verkauf mit Gewinn oder wenn die Plattform mit zwei Zukäufen das Doppelte deines Eigenkapitals wert ist.`,
        href: "/holding",
        where: "Menü › Holding und Steuern › Holding",
        unlock: reputationLock(unlockOf("platform")),
        isNew: false,
      },
    ],
  },
  {
    id: "2026-11-01-tisch",
    date: "2026-11-01",
    title: "Der Verhandlungstisch",
    items: [
      {
        title: "Verhandlungen am Schreibtisch",
        text: "Bei Großmandaten und im Bietgefecht sitzt du an deinem Schreibtisch, ohne Monitor. Gegenüber sitzt die Gegenseite als gezeichnete Figur, auf dem Tisch liegen Angebot und Gegenangebot.",
        href: "/nachfolge",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        isNew: true,
      },
      {
        title: "Mimik zeigt die Stimmung",
        text: "Die Gegenseite ist erfreut, sachlich, skeptisch, verärgert oder erleichtert. Wer gute Laune hat, gibt dir bei großen Mandaten eine Verhandlungsrunde mehr.",
        href: "/nachfolge",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        unlock: reputationLock(BIG_MANDATE_REPUTATION),
        isNew: false,
      },
      {
        title: "Schmerzgrenze nur, wenn sie bekannt ist",
        text: "Wie weit die Gegenseite höchstens geht, steht auf einem Schild am Tisch. Solange du es nicht weißt, bleibt es verdeckt.",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-11-01-runden",
    date: "2026-11-01",
    title: "Finanzierungsrunden bis zum Börsengang",
    items: [
      {
        title: "Ziele für jede Runde",
        text: "Serie A will Product-Market-Fit sehen, Serie B wiederholbaren Vertrieb, Serie C Skalierung, danach zählt der Weg zum Gewinn. Die Firmenseite zeigt, wie nah die Firma jedem Ziel ist.",
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio",
        isNew: true,
      },
      {
        title: "Runden selbst vorbereiten",
        text: "Zeitplan und Bewertungsvorstellung setzen, Investoren pitchen, ein warmes Intro über das Netzwerk holen. Fehlt wenig, gibt es eine Bridge, fehlt viel, eine Down Round, jeweils mit Begründung.",
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio",
        unlock: reputationLock(unlockOf("rounds")),
        isNew: true,
      },
      {
        title: "Term Sheets verhandeln",
        text: "Vor der Abstimmung verhandelst du Bewertung, Liquidationspräferenz und den Beiratssitz des Leads. Bis zur Serie A kannst du die Runde auch selbst anführen.",
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio",
        unlock: reputationLock(unlockOf("rounds")),
        isNew: true,
      },
      {
        title: "Späte Runden und Börsengang",
        text: `Serie C, D und Pre-IPO führen Growth- und Crossover-Fonds. Ab der Serie D kann die Firma an die Börse; ab Ruf ${unlockOf("ipoPrep")} bereitest du den Börsengang selbst vor.`,
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio",
        unlock: reputationLock(unlockOf("lateRounds")),
        isNew: true,
      },
    ],
  },
  {
    id: "2026-10-31-sitzung",
    date: "2026-10-31",
    title: "Bessere Beiratssitzungen",
    items: [
      {
        title: "Deine Prüfung in der Sitzung",
        text: "Hast du eine Vorlage vom CFO durchrechnen lassen, zeigt die Sitzung, welche Option am meisten bringt und mit welchem Wert. Ohne Prüfung verrät sie nichts.",
        where: "Menü › Meine Firmen › Portfolio › Firma › Beiratssitzung",
        isNew: true,
      },
      {
        title: "Auflagen passend zum Thema",
        text: "Jede Vorlage gehört zu einem Themenfeld wie Finanzierung, Team oder Ausschüttung, mit drei eigenen Auflagen: etwa „Kreditrahmen mit Deckel“ oder „Mindestkasse halten“. Welche passt, folgt aus dem Risiko der Lage.",
        where: "Menü › Meine Firmen › Portfolio › Firma › Auflagen",
        isNew: false,
      },
      {
        title: "Faire Note bei knappen Entscheidungen",
        text: "Liegen alle Optionen nah beieinander, gibt es die Note „Knapp“ statt „Schwach begründet“. Ruf und Vertrauen bewegen sich dann kaum. Der erwartete Wert zeigt nicht mehr bei allen Optionen 0 €.",
        where: "Menü › Meine Firmen › Portfolio › Firma › Beiratssitzung",
        isNew: false,
      },
      {
        title: "Wachstum im Mittelstand als Jahreswert",
        text: "Nachfolge-Angebote und Familienbetriebe zeigen das Wachstum im Jahr. Die meisten wachsen leicht, einige stagnieren, wenige schrumpfen, mit dem Grund im Angebot.",
        href: "/post",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        isNew: false,
      },
    ],
  },
  {
    id: "2026-10-31-fonds",
    date: "2026-10-31",
    title: "Fonds II und III, Venture Studio, Unicorn",
    items: [
      {
        title: "Fonds II und III mit Investoren",
        text: `Ist dein Fonds zu ${Math.round(FUND_NEXT_INVESTED * 100)} % investiert, gehst du auf Roadshow: Investoren prüfen DPI und TVPI. Carry fließt über den Wasserfall des ganzen Fonds, der Investorenbeirat (LPAC) entscheidet Konflikte, Fristen und Gebühren.`,
        href: "/fonds",
        where: "Menü › Holding und Steuern › Fonds",
        unlock: (state) => (state.fund ? null : `ab Ruf ${FUND_REPUTATION} mit eigenem Fonds`),
        isNew: true,
      },
      {
        title: "Venture Studio",
        text: "Gründe eigene Firmen: Idee wählen, CEO holen, Geld in Tranchen an Meilensteinen freigeben. Bis zu zwei gleichzeitig, jede kostet Tage im Monat.",
        href: "/studio",
        where: "Menü › Meine Firmen › Venture Studio",
        unlock: (state) =>
          state.reputation >= STUDIO_REPUTATION && state.exits.filter((e) => e.status === "accepted").length >= STUDIO_EXITS
            ? null
            : `ab Ruf ${STUDIO_REPUTATION} und ${STUDIO_EXITS} Verkäufen`,
        isNew: true,
      },
      {
        title: "Wachstum bis zum Unicorn",
        text: "Schnelle Firmen können Wachstumsrunden bis zur Milliarde holen. Der Papierwert zählt bis zum Verkauf nur zum Teil ins Vermögen; die Firmenseite zeigt beides unter „Wachstum“.",
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio",
        isNew: true,
      },
    ],
  },
  {
    id: "2026-10-30",
    date: "2026-10-30",
    title: "Neues Menü, Rangliste, Immobilien und Stiftung",
    items: [
      {
        title: "Neues Menü, Kopfleiste und Einführung",
        text: "Die Kopfleiste zeigt das Wichtigste auf einen Blick, alles andere liegt im Menü (Taste M, mit Suche). Neue Spieler bekommen eine kurze Tour, die du jederzeit wiederholen kannst.",
        href: "/einfuehrung",
        where: "Kopfleiste › Menü › Hilfe und Konto › Einführung",
        isNew: true,
      },
      {
        title: "Portfolio als Cockpit",
        text: "Jede Beteiligung hat eine Ampel, die Firmen sind nach Typ gruppiert (neu: Fonds), und deine Sortierung wird gemerkt.",
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio",
        isNew: false,
      },
      {
        title: "Mittelstand: Wert aus zwölf Monaten EBITDA",
        text: "Die Bewertung stützt sich auf das EBITDA der letzten zwölf Monate; eine Erklärzeile zeigt, woraus der Wert besteht. Auf der Firmenseite gibt es fünf Hebel zum Eingreifen.",
        href: "/portfolio",
        where: "Menü › Meine Firmen › Portfolio › Firma › Was den Wert treibt",
        unlock: reputationLock(BUYOUT_REPUTATION),
        isNew: false,
      },
      {
        title: "Neuer Monatsüberblick",
        text: "Nach „Monat abschließen“ steht die Summe oben, die Firmen sind nach Wirkung sortiert und zugeklappt, und kurze Bereiche zeigen, was jetzt ansteht.",
        href: "/",
        where: "Kopfleiste › Monat abschließen",
        isNew: true,
      },
      {
        title: "Konzern-Mandat stabiler",
        text: "Konzerne wachsen reifer, ihre Marge bleibt im Branchenband und die Kosten folgen dem Umsatz. Ältere Spielstände wurden dabei korrigiert.",
        href: "/post",
        where: "Post › Anfrage eines Konzerns",
        unlock: (state) => (state.reputation >= CORPORATE_REPUTATION ? null : `ab Ruf ${CORPORATE_REPUTATION}`),
        isNew: false,
      },
      {
        title: "Großmandate",
        text: `Sehr große Verkäufe (${mio(40_000_000)} bis ${mio(200_000_000)} Unternehmenswert) laufen über ein Teaser-Verfahren und drei Verhandlungsrunden.`,
        href: "/nachfolge",
        where: "Menü › Meine Firmen › Nachfolge & Übernahmen",
        unlock: reputationLock(BIG_MANDATE_REPUTATION),
        isNew: true,
      },
      {
        title: "Rangliste und Rivalen",
        text: `Der League Table zeigt dich neben den anderen M&A-Beratern. Ab Ruf ${RIVAL_REPUTATION} tauchen Rivalen auf, die bei Übernahmen gegen dich mitbieten (Bietgefecht).`,
        href: "/rangliste",
        where: "Menü › Netzwerk und Öffentlichkeit › Rangliste",
        unlock: reputationLock(unlockOf("league")),
        isNew: true,
      },
      {
        title: "Ruf steigt langsamer",
        text: `Je höher der Ruf, desto zäher der Zuwachs: ab Ruf ${steps[1].from} zählen nur ${percent(steps[1].factor)} jedes Gewinns, ab ${steps[steps.length - 1]!.from} nur ${percent(steps[steps.length - 1]!.factor)}. Verluste zählen voll.`,
        where: "Kopfleiste › Ruf",
        isNew: false,
      },
      {
        title: "Operating Partner",
        text: "Das Team besteht jetzt aus Operating Partnern, die du Firmen zuweist. Sie bekommen Vergütung und Carry, ihre Passung zur Firma zählt.",
        href: "/holding/team",
        where: "Menü › Holding und Steuern › Holding › Operating Partner",
        unlock: (state) => (state.familyOffice ? null : `ab Family Office (Ruf ${FAMILY_OFFICE_REPUTATION})`),
        isNew: true,
      },
      {
        title: "Holding-Struktur mit Zwischenholding",
        text: "Du siehst, wem was gehört, kannst eine Zwischenholding einziehen und siehst Mitgesellschafter und Banken.",
        href: "/holding/struktur",
        where: "Menü › Holding und Steuern › Holding › Struktur",
        unlock: (state) => (state.familyOffice ? null : `ab Family Office (Ruf ${FAMILY_OFFICE_REPUTATION})`),
        isNew: true,
      },
      {
        title: "Immobilien mit Zinszyklus und Penthouse",
        text: `Kaufe Wohnungen, Häuser und Gewerbe mit Hypothek; der Zinszyklus entscheidet, ob sich das lohnt. Ein Penthouse (ab Ruf ${KINDS.penthouse.reputation}) ersetzt die Büromiete.`,
        href: "/immobilien",
        where: "Menü › Vermögen anlegen › Immobilien",
        unlock: (state) => (netWorth(state) >= ESTATE_WORTH ? null : `ab ${mio(ESTATE_WORTH)} Vermögen`),
        isNew: true,
      },
      {
        title: "Stiftung und Dynastie",
        text: "Gründe eine Stiftung, gib dein Lebenswerk weiter und bereite die Nachfolge in der Familie vor.",
        href: "/stiftung",
        where: "Menü › Privat › Stiftung & Dynastie",
        unlock: (state) =>
          state.familyOffice && state.reputation >= FOUNDATION.reputation && netWorth(state) >= FOUNDATION.worth
            ? null
            : `ab Family Office, Ruf ${FOUNDATION.reputation}, ${mio(FOUNDATION.worth)} Vermögen`,
        isNew: true,
      },
    ],
  },
];

export const LATEST_RELEASE_ID = RELEASES[0]!.id;

/** So viele Releases zeigt das Popup höchstens auf einmal. */
export const MAX_POPUP_RELEASES = 3;

export interface PendingNews {
  /** Ungesehene Releases, neueste zuerst. */
  releases: Release[];
  /** Die id, die beim Schließen gespeichert wird (das neueste Release). */
  latest: string;
}

/**
 * Welche Neuigkeiten dem Spieler beim Öffnen gezeigt werden, oder null.
 * - Neue Spiele (die Einführung steht noch an) sehen nichts; das Beenden der Einführung markiert das neueste Release als gesehen.
 * - Ohne Eintrag im Spielstand (bestehendes Spiel): nur das neueste Release, nicht die ganze Geschichte.
 * - Sonst alles, was neuer ist als `seen`, höchstens die letzten drei.
 */
export function pendingRelease(state: Pick<GameState, "month" | "onboarding" | "whatsNew">, releases: Release[] = RELEASES): PendingNews | null {
  const newest = releases[0];
  if (!newest) return null;
  if (shouldAutoStartTour(state)) return null;
  const seen = state.whatsNew?.seen;
  if (seen === undefined) return { releases: [newest], latest: newest.id };
  const unseen = releases.filter((r) => r.id > seen);
  if (unseen.length === 0) return null;
  return { releases: unseen.slice(0, MAX_POPUP_RELEASES), latest: newest.id };
}

/** Prüft die Eingabe aus dem Browser: nur eine bekannte Release-id geht durch. */
export function parseNewsSeen(input: unknown): string | null {
  if (typeof input !== "string") return null;
  return RELEASES.some((r) => r.id === input) ? input : null;
}

/** Merkt sich die gesehene id und geht nie zurück auf ein älteres Release. */
export function applyNewsSeen(current: WhatsNewState | undefined, id: string): WhatsNewState {
  const seen = current?.seen;
  return { ...current, seen: seen !== undefined && seen >= id ? seen : id };
}

// ---------------------------------------------------------------------------
// Ansicht für die Oberfläche: reine Daten ohne Funktionen
// ---------------------------------------------------------------------------

export interface ReleaseItemView {
  title: string;
  text: string;
  href?: string;
  where: string;
  isNew: boolean;
  /** null: keine Freischaltung nötig; sonst gesperrt (Text) oder offen. */
  unlock: { locked: boolean; label: string } | null;
}

export interface ReleaseView {
  id: string;
  dateLabel: string;
  title: string;
  items: ReleaseItemView[];
}

export function dateLabel(date: string): string {
  return new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T00:00:00Z`));
}

export function releaseViews(releases: Release[], state: GameState): ReleaseView[] {
  return releases.map((r) => ({
    id: r.id,
    dateLabel: dateLabel(r.date),
    title: r.title,
    items: r.items.map((i) => {
      const lock = i.unlock ? i.unlock(state) : undefined;
      return {
        title: i.title,
        text: i.text,
        href: i.href,
        where: i.where,
        isNew: i.isNew,
        unlock: lock === undefined ? null : lock === null ? { locked: false, label: "freigeschaltet" } : { locked: true, label: lock },
      };
    }),
  }));
}
