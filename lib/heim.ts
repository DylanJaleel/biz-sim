import type { HausId, Platz } from "./game/wohnen";
import type { Blick } from "./rundblick";

// Dein Zuhause, im Penthouse oder in einem deiner Häuser: vier modellierte Räume und die Garage darunter mit Rundblick. Die Winkel der Dinge kommen aus
// derselben 3D-Szene wie die Bilder (Länge 0 = Norden, −90 = Westen).

export const RAUM_IDS = ["schlafen", "arbeiten", "wohnen", "eingang", "garage"] as const;
export type RaumId = (typeof RAUM_IDS)[number];

/** Was du an einem Ort tun kannst: in einen Raum gehen oder etwas in die Hand nehmen. */
export type Griff = { geh: RaumId } | { nimm: "zeitung" | "handy" | "mappe" | "aufzug" | "bericht" | "einrichten" } | { href: string } | { wagen: string };

export interface Ding {
  name: string;
  lon: number;
  lat: number;
  griff: Griff;
}

export interface Raum {
  name: string;
  start: Blick;
  dinge: Ding[];
  /** Lage im Grundriss, in Prozent des Bildes: links, oben, Breite, Höhe. Die Garage liegt darunter. */
  plan?: [number, number, number, number];
  /** Breitengrade des Bildes, wenn sie von HEIM_LAT abweichen. */
  lat?: [number, number];
}

/** Breitengrade, die jedes Raumbild abdeckt. */
export const HEIM_LAT: [number, number] = [-48, 38];
export const HEIM_FOV = 70;

/** Die Stellplätze der runden Garage, vom Lichthof aus gegen den Uhrzeigersinn. */
export const STELLPLAETZE = ["coupe", "cabrio", "super", "sian", "urus", "suv", "gls", "maybach", "ghost"] as const;
const PLATZ_BREITE = 34.5;
export const platzMitte = (i: number) => 138 - PLATZ_BREITE * i;
/** Längengrade eines Stellplatzes: von der Mitte des einen Pfeilers bis zum nächsten. */
export const platzFeld = (i: number): [number, number] => [platzMitte(i) - PLATZ_BREITE / 2, platzMitte(i) + PLATZ_BREITE / 2];

export const RAEUME: Record<RaumId, Raum> = {
  schlafen: {
    name: "Schlafzimmer",
    start: { lon: -38, lat: -5, fov: HEIM_FOV },
    dinge: [
      { name: "Handy", lon: -64.5, lat: -11, griff: { nimm: "handy" } },
      { name: "Wohnzimmer", lon: 117, lat: 0.5, griff: { geh: "wohnen" } },
    ],
    plan: [10, 5, 30, 20],
  },
  arbeiten: {
    name: "Arbeitszimmer",
    start: { lon: -90, lat: -8, fov: HEIM_FOV },
    dinge: [
      { name: "Zeitung", lon: -133.8, lat: -21.6, griff: { nimm: "zeitung" } },
      { name: "Monatsbericht", lon: -68, lat: 5, griff: { nimm: "bericht" } },
      { name: "Handy", lon: -59, lat: -26.1, griff: { nimm: "handy" } },
      { name: "Terminmappe", lon: -41.6, lat: -20, griff: { nimm: "mappe" } },
      { name: "Wohnzimmer", lon: 103.5, lat: 2.3, griff: { geh: "wohnen" } },
    ],
    plan: [8, 46, 32, 24],
  },
  wohnen: {
    name: "Wohnzimmer",
    start: { lon: 40, lat: -3, fov: HEIM_FOV },
    dinge: [
      { name: "Einrichten", lon: 40, lat: -9, griff: { nimm: "einrichten" } },
      { name: "Schlafzimmer", lon: -55.4, lat: -2.6, griff: { geh: "schlafen" } },
      { name: "Arbeitszimmer", lon: -162.8, lat: -0.9, griff: { geh: "arbeiten" } },
      { name: "Eingang", lon: 176, lat: 3, griff: { geh: "eingang" } },
    ],
    plan: [41, 5, 49, 65],
  },
  eingang: {
    name: "Eingang",
    start: { lon: 150, lat: -3, fov: HEIM_FOV },
    dinge: [
      { name: "Aufzug", lon: 180, lat: -4.1, griff: { nimm: "aufzug" } },
      { name: "Autoschlüssel", lon: -85.9, lat: -8.1, griff: { geh: "garage" } },
      { name: "Wohnzimmer", lon: 14, lat: 1, griff: { geh: "wohnen" } },
      { name: "Arbeitszimmer", lon: -31.5, lat: -2.8, griff: { geh: "arbeiten" } },
    ],
    plan: [6, 71, 89, 23],
  },
  garage: {
    name: "Garage",
    start: { lon: 0, lat: -3, fov: 56 },
    dinge: [
      ...STELLPLAETZE.map((id, i): Ding => ({ name: id, lon: platzMitte(i), lat: 1.5, griff: { wagen: id } })),
      { name: "Fahrer, Jet und kleinere Wagen", lon: -166, lat: -4, griff: { href: "/fuhrpark" } },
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
    { name: "Wohnzimmer", lon: 155.5, lat: -1.8, griff: { geh: "wohnen" } },
    { name: "Haustür", lon: 179, lat: -0.5, griff: { nimm: "aufzug" } },
    { name: "Arbeitszimmer", lon: -157.1, lat: -1.8, griff: { geh: "arbeiten" } },
  ],
  plan: RAEUME.eingang.plan,
};

export type Wohnsitz = HausId | "penthouse";
/** Was vor den Fenstern liegt: im Penthouse die Skyline, in den Häusern der Garten, beides am Tag oder am Abend. */
const aussicht = (haus: Wohnsitz, abend: boolean) => (abend ? "abend-" : "") + (haus === "penthouse" ? "" : "garten-");

/** Der Raum, wie er in diesem Haus aussieht. */
export function raumIn(haus: Wohnsitz, raum: RaumId): Raum {
  return raum === "eingang" && haus !== "penthouse" ? HALLE : RAEUME[raum];
}

export function raumBasis(raum: RaumId, haus: Wohnsitz = "penthouse", abend = false): string {
  if (raum === "garage") return "/heim/garage-";
  if (raum === "eingang" && haus !== "penthouse") return "/heim/halle-";
  return `/heim/${aussicht(haus, abend)}${raum}-`;
}

/** Ausschnitt mit einem Möbelstück, der im Wohnzimmer über das Raumbild gelegt wird. */
export const moebelBild = (id: string, haus: Wohnsitz, abend = false) => `/heim/moebel/${aussicht(haus, abend)}${id}.webp`;
/** Längen- und Breitengrade der Ausschnitte im Wohnzimmer. */
const MOEBEL_FELD: Record<Platz, { lon: [number, number]; lat: [number, number] }> = {
  sofa: { lon: [4, 100], lat: [-48, 8] },
  sessel: { lon: [78, 112], lat: [-26, 6] },
  lampe: { lon: [-20, 14], lat: [-26, 22] },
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

export function raumAus(wert: string | string[] | undefined): RaumId {
  return RAUM_IDS.find((r) => r === wert) ?? "arbeiten";
}
