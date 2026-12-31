import { ohneLack } from "./game/lack";
import type { Stil } from "./game/villa-texte";
import type { EigenId, HausId, MoebelDef, Platz } from "./game/wohnen";
import type { Blick } from "./rundblick";

// Dein Zuhause, im Penthouse oder in einem deiner Häuser: vier modellierte Räume und die Garage darunter mit Rundblick. Die Winkel der Dinge kommen aus
// derselben 3D-Szene wie die Bilder (Länge 0 = Norden, −90 = Westen).

export const RAUM_IDS = ["schlafen", "arbeiten", "wohnen", "eingang", "garage"] as const;
export type RaumId = (typeof RAUM_IDS)[number];

/** Was du an einem Ort tun kannst: in einen Raum gehen oder etwas in die Hand nehmen. */
export type Griff = { geh: RaumId } | { nimm: "zeitung" | "handy" | "mappe" | "aufzug" | "bericht" | "einrichten" | "wand" } | { abend: "tisch" | "keller" | "training" | "akten" | "kamin" | "personal" } | { href: string } | { wagen: string };

export interface Ding {
  name: string;
  lon: number;
  lat: number;
  griff: Griff;
  /** Nur auf dieser Ebene der Garage. */
  ebene?: number;
}

export interface Raum {
  name: string;
  start: Blick;
  dinge: Ding[];
  /** Breitengrade des Bildes, wenn sie von HEIM_LAT abweichen. */
  lat?: [number, number];
}

/** Breitengrade, die jedes Raumbild abdeckt. */
export const HEIM_LAT: [number, number] = [-48, 38];
export const HEIM_FOV = 70;

/** Die Garage hat drei runde Ebenen, die Stellplätze zählen vom Lichthof aus gegen den Uhrzeigersinn. Unten steht die Kolonne, sie braucht drei Plätze. */
export const EBENEN: { name: string; plaetze: readonly string[] }[] = [
  { name: "Ebene 1", plaetze: ["coupe", "cabrio", "super", "sian", "urus", "suv", "gls", "maybach", "ghost"] },
  { name: "Ebene 2", plaetze: ["kompakt", "rs5", "m4", "neunelf", "db11", "kombi", "elektro", "", "laferrari"] },
  { name: "Ebene 3", plaetze: ["", "", "p918", "", "kolonne", "", "one1"] },
];
/** Der Stellplatz eines Wagens; beide Kolonnen teilen sich die unterste Ebene. */
export function stellplatz(wagen: string): { ebene: number; platz: number } | null {
  const id = wagen.startsWith("kolonne") ? "kolonne" : ohneLack(wagen);
  // Freie Plätze heißen "": Ohne Namen gibt es keinen Wagen, sonst sucht eine leere Ebene ein Bild, das es nicht gibt.
  const ebene = id ? EBENEN.findIndex((e) => e.plaetze.includes(id)) : -1;
  return ebene < 0 ? null : { ebene, platz: EBENEN[ebene]!.plaetze.indexOf(id) };
}
const PLATZ_BREITE = 34.5;
export const platzMitte = (i: number) => 138 - PLATZ_BREITE * i;
/** So viele Stellplätze ist das Bild breit. */
const BREIT: Record<string, number> = { kolonne3: 3, kolonne5: 3 };
/** Der Ausschnitt des Raumbilds mit diesem Wagen: klein fürs Raumbild, groß für die Nähe. */
export function wagenFeld(wagen: string): { klein: string; gross: string; lon: [number, number]; lat: [number, number] } | null {
  const p = stellplatz(wagen);
  if (!p) return null;
  const halb = (PLATZ_BREITE / 2) * (BREIT[wagen] ?? 1);
  return { klein: `/heim/garage-wagen-${wagen}-k.webp`, gross: `/heim/garage-wagen-${wagen}.webp`, lon: [platzMitte(p.platz) - halb, platzMitte(p.platz) + halb], lat: [-21, 7] };
}

export const RAEUME: Record<RaumId, Raum> = {
  schlafen: {
    name: "Schlafzimmer",
    start: { lon: -38, lat: -5, fov: HEIM_FOV },
    dinge: [
      { name: "Handy", lon: -64.5, lat: -11, griff: { nimm: "handy" } },
      { name: "Training", lon: 74, lat: 1, griff: { abend: "training" } },
      { name: "Wohnzimmer", lon: 117, lat: 0.5, griff: { geh: "wohnen" } },
    ],
  },
  arbeiten: {
    name: "Arbeitszimmer",
    start: { lon: -90, lat: -8, fov: HEIM_FOV },
    dinge: [
      { name: "Zeitung", lon: -133.8, lat: -21.6, griff: { nimm: "zeitung" } },
      { name: "Monatsbericht", lon: -114, lat: -17, griff: { nimm: "bericht" } },
      { name: "Laptop öffnen", lon: -90, lat: -25.5, griff: { href: "/" } },
      { name: "Handy", lon: -59, lat: -26.1, griff: { nimm: "handy" } },
      { name: "Terminmappe", lon: -41.6, lat: -20, griff: { nimm: "mappe" } },
      { name: "Deine Vitrine", lon: -6.28, lat: 22.2, griff: { nimm: "wand" } },
      { name: "Aktenregal", lon: -160, lat: 3, griff: { abend: "akten" } },
      { name: "Wohnzimmer", lon: 103.5, lat: 2.3, griff: { geh: "wohnen" } },
    ],
  },
  wohnen: {
    name: "Wohnzimmer",
    start: { lon: 40, lat: -3, fov: HEIM_FOV },
    dinge: [
      { name: "Einrichten", lon: 40, lat: -9, griff: { nimm: "einrichten" } },
      { name: "Kamin", lon: 126, lat: -11, griff: { abend: "kamin" } },
      { name: "Esstisch", lon: 145, lat: -2, griff: { abend: "tisch" } },
      { name: "Weinkeller", lon: 158, lat: 6, griff: { abend: "keller" } },
      { name: "Schlafzimmer", lon: -55.4, lat: -2.6, griff: { geh: "schlafen" } },
      { name: "Arbeitszimmer", lon: -162.8, lat: -0.9, griff: { geh: "arbeiten" } },
      { name: "Eingang", lon: 176, lat: 3, griff: { geh: "eingang" } },
    ],
  },
  eingang: {
    name: "Eingang",
    start: { lon: 150, lat: -3, fov: HEIM_FOV },
    dinge: [
      { name: "Aufzug", lon: 180, lat: -4.1, griff: { nimm: "aufzug" } },
      { name: "Autoschlüssel", lon: -85.9, lat: -8.1, griff: { geh: "garage" } },
      { name: "Personal", lon: 136, lat: -5, griff: { abend: "personal" } },
      { name: "Wohnzimmer", lon: 14, lat: 1, griff: { geh: "wohnen" } },
      { name: "Arbeitszimmer", lon: -31.5, lat: -2.8, griff: { geh: "arbeiten" } },
    ],
  },
  garage: {
    name: "Garage",
    start: { lon: 0, lat: -3, fov: 56 },
    dinge: [
      ...EBENEN.flatMap((e, ebene) => e.plaetze.flatMap((id, i): Ding[] => (id ? [{ name: id, lon: platzMitte(i), lat: id === "kolonne" ? 4 : 1.5, griff: { wagen: id }, ebene }] : []))),
      { name: "Fahrer, Jet und Autohaus", lon: -166, lat: -4, griff: { href: "/fuhrpark" } },
      { name: "Nach oben", lon: 163, lat: 1, griff: { geh: "eingang" } },
    ],
    lat: [-38, 32],
  },
};

/** Häuser empfangen dich in der hohen Halle mit Treppe statt am Aufzug. */
const HALLE: Raum = {
  name: "Halle",
  start: { lon: 4, lat: 2, fov: HEIM_FOV },
  dinge: [
    { name: "Treppe zum Schlafzimmer", lon: 0.5, lat: 2.1, griff: { geh: "schlafen" } },
    { name: "Autoschlüssel", lon: 67.5, lat: -8.6, griff: { geh: "garage" } },
    { name: "Personal", lon: 100, lat: -2, griff: { abend: "personal" } },
    { name: "Wohnzimmer", lon: 155.5, lat: -1.8, griff: { geh: "wohnen" } },
    { name: "Haustür", lon: 179, lat: -0.5, griff: { nimm: "aufzug" } },
    { name: "Arbeitszimmer", lon: -157.1, lat: -1.8, griff: { geh: "arbeiten" } },
  ],
};

/** Im selbst gebauten Haus entscheidet der Stil über die Räume und der Bauplatz über die Aussicht. */
export type Selbstbau = `${Stil}-${EigenId}`;
export type Wohnsitz = HausId | "penthouse" | Selbstbau;
/** Wo du wohnst, so wie die Bilder es brauchen. */
export const wohnsitzVon = (lives: HausId | undefined, eigen: { id: EigenId; stil: Stil } | undefined): Wohnsitz => (eigen ? `${eigen.stil}-${eigen.id}` : (lives ?? "penthouse"));
/** Häuser mit eigenen Räumen; die übrigen teilen sich die Räume mit Garten. */
export const EIGENE: Wohnsitz[] = ["stadt", "land"];
/** Was vor den Fenstern liegt: im Penthouse die Skyline, in den Häusern der Garten, beides am Tag oder am Abend. */
const aussicht = (haus: Wohnsitz, abend: boolean) => (abend ? "abend-" : "") + (haus === "penthouse" ? "" : EIGENE.includes(haus) ? `${haus}-` : "garten-");

/** Der Raum, wie er in diesem Haus aussieht. */
export function raumIn(haus: Wohnsitz, raum: RaumId): Raum {
  return raum === "eingang" && haus !== "penthouse" ? HALLE : RAEUME[raum];
}

export function raumBasis(raum: RaumId, haus: Wohnsitz = "penthouse", abend = false): string {
  if (raum === "garage") return "/heim/garage-";
  if (raum === "eingang" && haus !== "penthouse") return "/heim/halle-";
  return `/heim/${aussicht(haus, abend)}${raum}-`;
}

/** Name und Bild eines Möbelstücks in diesem Haus: Was von Anfang an steht, sieht in Häusern mit eigenen Räumen anders aus. */
export function moebelIn(haus: Wohnsitz, m: Pick<MoebelDef, "id" | "platz" | "name" | "von" | "dabei">): { name: string; von: string; bild: string } {
  const eigen = m.dabei && (m.platz === "sofa" || m.platz === "sessel") && haus !== "penthouse" && EIGENE.includes(haus);
  return eigen ? { name: "Einrichtung des Hauses", von: "Gehört zum Haus", bild: `/boardroom/einrichtung-${haus.split("-")[0]}-${m.platz}.webp` } : { name: m.name, von: m.von, bild: `/boardroom/${m.id}.webp` };
}

/** Ausschnitt mit einem Möbelstück, der im Wohnzimmer über das Raumbild gelegt wird. */
export const moebelBild = (id: string, haus: Wohnsitz, abend = false) => `/heim/moebel/${aussicht(haus, abend)}${id}.webp`;
/** Längen- und Breitengrade der Ausschnitte in ihrem Raum. */
const MOEBEL_FELD: Record<Platz, { lon: [number, number]; lat: [number, number] }> = {
  sofa: { lon: [4, 100], lat: [-48, 8] },
  sessel: { lon: [78, 112], lat: [-26, 6] },
  lampe: { lon: [-20, 14], lat: [-26, 22] },
  arbeit: { lon: [-146, -34], lat: [-26, 34] },
};
/** Der Bogen der Arco reicht weit über den Platz der Leuchte hinaus. */
export const moebelFeld = (id: string, platz: Platz) => (id === "lampe-arco" ? { ...MOEBEL_FELD.lampe, lon: [-20, 38] as [number, number] } : MOEBEL_FELD[platz]);

/** Der Laptop im Arbeitszimmer: Mitte und die vier Ecken seines Bildschirms. */
export const LAPTOP = {
  mitte: { lon: -90, lat: -13.7 },
  ecken: [
    [-99, -7.9],
    [-81, -7.9],
    [-80.4, -19.4],
    [-99.6, -19.4],
  ],
} as const;

export type Blatt = "vermoegen" | "boerse" | "firmen" | "termine" | "post" | "immobilien" | "ki";
export interface Schirm {
  w: number;
  h: number;
  /** Ecken des Bildschirms im Raum: oben links, oben rechts, unten rechts, unten links. */
  ecken: readonly [Ecke, Ecke, Ecke, Ecke];
  /** Was darauf läuft; bei mehreren lässt es sich umschalten. */
  blaetter: Blatt[];
}
export type Ecke = readonly [lon: number, lat: number];

/** Die Bildschirme je Arbeitsplatz. Die Ecken stammen aus derselben 3D-Szene wie die Bilder. */
export const SCHIRME: Record<string, Schirm[]> = {
  "arbeit-duo": [
    { w: 1760, h: 1024, blaetter: ["vermoegen", "boerse", "firmen", "ki"], ecken: [[-130.85, 4.67], [-104.13, 4.97], [-104.13, -10.93], [-130.85, -10.28]] },
    { w: 1760, h: 1024, blaetter: ["termine", "post", "immobilien"], ecken: [[-75.87, 4.97], [-49.15, 4.67], [-49.15, -10.28], [-75.87, -10.93]] },
  ],
};

/** Die Vitrine über dem Sideboard, wo sonst das Gemälde hängt: 3,20 m breit, bündig auf dem Möbel. */
export const WAND = {
  spalten: 8,
  zeilen: 4,
  w: 1976,
  h: 1144,
  ecken: [[-32.75, 19.13], [22.94, 20.8], [22.94, -10.69], [-32.75, -9.78]] as readonly Ecke[],
};

/** Blick, mit dem dieser Bildschirm die Fläche füllt, egal ob breit oder hochkant. */
export function vorSchirm({ ecken }: { ecken: readonly (readonly [number, number])[] }, breiteDurchHoehe: number, rand = 1.36): Blick {
  const lons = ecken.map((e) => e[0]);
  const lats = ecken.map((e) => e[1]);
  const [l, r, u, o] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const quer = (2 * Math.atan(Math.tan((((r - l) / 2) * 1.1 * Math.PI) / 180) / breiteDurchHoehe) * 180) / Math.PI;
  return { lon: (l + r) / 2, lat: (u + o) / 2, fov: Math.max((o - u) * rand, quer) };
}

export function raumAus(wert: string | string[] | undefined): RaumId {
  return RAUM_IDS.find((r) => r === wert) ?? "arbeiten";
}
