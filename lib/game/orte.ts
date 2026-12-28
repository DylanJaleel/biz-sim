// Echte Orte: Koordinaten für die Karte und die Entfernungen. Ohne weitere Abhängigkeiten.

export interface Ort {
  name: string;
  lon: number;
  lat: number;
}

const O = (name: string, lon: number, lat: number): Ort => ({ name, lon, lat });

export const ORTE_LISTE: Ort[] = [
  O("Köln", 6.96, 50.94), O("Wuppertal", 7.18, 51.26), O("Düsseldorf", 6.78, 51.23), O("Essen", 7.01, 51.46), O("Leverkusen", 6.98, 51.03),
  O("Hamburg", 9.99, 53.55), O("Berlin", 13.4, 52.52), O("Frankfurt", 8.68, 50.11), O("München", 11.58, 48.14), O("Bremen", 8.8, 53.08),
  O("Kiel", 10.13, 54.32), O("Hannover", 9.73, 52.37), O("Münster", 7.63, 51.96), O("Leipzig", 12.37, 51.34), O("Dresden", 13.74, 51.05),
  O("Erfurt", 11.03, 50.98), O("Nürnberg", 11.08, 49.45), O("Erlangen", 11.0, 49.6), O("Regensburg", 12.1, 49.02), O("Augsburg", 10.9, 48.37),
  O("Rosenheim", 12.13, 47.86), O("Karlsruhe", 8.4, 49.01), O("Mannheim", 8.47, 49.49), O("Stuttgart", 9.18, 48.78), O("Freiburg", 7.85, 48.0), O("Siegen", 8.02, 50.87),
  O("Wien", 16.37, 48.21), O("Graz", 15.44, 47.07), O("Zürich", 8.54, 47.38), O("Luzern", 8.31, 47.05), O("Basel", 7.59, 47.56),
  O("Amsterdam", 4.9, 52.37), O("Rotterdam", 4.48, 51.92), O("Paris", 2.35, 48.86), O("Lyon", 4.84, 45.76), O("Mailand", 9.19, 45.46), O("Bologna", 11.34, 44.49),
  O("Madrid", -3.7, 40.42), O("Lissabon", -9.14, 38.72), O("Barcelona", 2.17, 41.39), O("Warschau", 21.01, 52.23), O("Breslau", 17.04, 51.11), O("Prag", 14.42, 50.08), O("Brünn", 16.61, 49.2),
  O("Kopenhagen", 12.57, 55.68), O("Aarhus", 10.2, 56.16), O("London", -0.13, 51.51), O("Manchester", -2.24, 53.48),
  O("Gordes", 5.2, 43.91), O("Marbella", -4.89, 36.51), O("Val d’Orcia", 11.55, 43.07), O("Bergisches Land", 7.3, 51.0), O("Monaco", 7.42, 43.74), O("Palma", 2.65, 39.57), O("Port d’Andratx", 2.38, 39.54), O("Kitzbühel", 12.39, 47.45), O("Porto Cervo", 9.54, 41.14), O("Luxemburg", 6.13, 49.61), O("Davos", 9.84, 46.8), O("Winningen", 7.51, 50.32), O("Nürburgring", 6.94, 50.34),
];

/** Die Städte auf anderen Kontinenten, nach Stadt-Kennung aus travel.ts. */
export const FERN_ORTE: Record<string, Ort> = { newyork: O("New York", -74.01, 40.71), dubai: O("Dubai", 55.27, 25.2), singapur: O("Singapur", 103.82, 1.35), tokio: O("Tokio", 139.69, 35.69) };

const NACH_NAME = new Map([...ORTE_LISTE, ...Object.values(FERN_ORTE)].map((o) => [o.name, o]));
const DEUTSCH = ORTE_LISTE.slice(0, 26);

/** Erfundene Städte aus den Geschichten liegen immer an derselben Stelle: nahe einer echten deutschen Stadt. */
export function ortVon(name: string): Ort {
  const echt = NACH_NAME.get(name);
  if (echt) return echt;
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const nah = DEUTSCH[h % DEUTSCH.length]!;
  return { name, lon: nah.lon + ((h >> 5) % 9) / 20 - 0.2, lat: nah.lat + ((h >> 9) % 9) / 26 - 0.15 };
}

const rad = Math.PI / 180;
/** Luftlinie in Kilometern. */
export function luftlinie(a: Pick<Ort, "lon" | "lat">, b: Pick<Ort, "lon" | "lat">): number {
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

/** Ab hier liegt ein Ziel auf einem anderen Kontinent: Dorthin geht es nur im Flugzeug. */
export const FERN_AB = 3_000;

/** Weg auf Straße oder Schiene, auf fünf Kilometer gerundet. */
export const wegKm = (a: Pick<Ort, "lon" | "lat">, b: Pick<Ort, "lon" | "lat">) => Math.max(15, Math.round((luftlinie(a, b) * 1.22) / 5) * 5);

// Die Karte: flächentreue Projektion um 10° Ost, 48,5° Nord. Dieselbe Rechnung zeichnet das Kartenbild (scripts/karte.mjs).
const L0 = 10 * rad;
const B0 = 48.5 * rad;
export const KARTE = { x0: -0.262, x1: 0.262, y0: -0.232, y1: 0.171 } as const;

/** Lage auf der Karte in Prozent von links und oben. */
export function aufKarte(o: Pick<Ort, "lon" | "lat">): { x: number; y: number } {
  const l = o.lon * rad - L0;
  const b = o.lat * rad;
  const k = Math.sqrt(2 / (1 + Math.sin(B0) * Math.sin(b) + Math.cos(B0) * Math.cos(b) * Math.cos(l)));
  const x = k * Math.cos(b) * Math.sin(l);
  const y = k * (Math.cos(B0) * Math.sin(b) - Math.sin(B0) * Math.cos(b) * Math.cos(l));
  return { x: (100 * (x - KARTE.x0)) / (KARTE.x1 - KARTE.x0), y: (100 * (KARTE.y1 - y)) / (KARTE.y1 - KARTE.y0) };
}


// Die Weltkarte: Equal-Earth-Projektion um 20° Ost, derselbe Ausschnitt wie das Kartenbild.
const WELT_AUSSCHNITT = { x0: -1.42, x1: 1.78, y0: -1.1815, y1: 1.28 } as const;

/** Lage auf der Weltkarte in Prozent von links und oben. */
export function aufWelt(o: Pick<Ort, "lon" | "lat">): { x: number; y: number } {
  const t = Math.asin((Math.sqrt(3) / 2) * Math.sin(o.lat * rad));
  const nenner = 3 * (1.340264 - 0.243318 * t ** 2 + 0.006251 * t ** 6 + 0.034164 * t ** 8);
  const x = (2 * Math.sqrt(3) * (o.lon - 20) * rad * Math.cos(t)) / nenner;
  const y = t * (1.340264 - 0.081106 * t ** 2 + 0.000893 * t ** 6 + 0.003796 * t ** 8);
  const w = WELT_AUSSCHNITT;
  return { x: (100 * (x - w.x0)) / (w.x1 - w.x0), y: (100 * (w.y1 - y)) / (w.y1 - w.y0) };
}

/** Der kürzeste Flugweg über die Erdkugel, als Zwischenpunkte. */
export function flugweg(a: Pick<Ort, "lon" | "lat">, b: Pick<Ort, "lon" | "lat">, schritte = 40): { lon: number; lat: number }[] {
  const v = (o: Pick<Ort, "lon" | "lat">) => [Math.cos(o.lat * rad) * Math.cos(o.lon * rad), Math.cos(o.lat * rad) * Math.sin(o.lon * rad), Math.sin(o.lat * rad)] as const;
  const [p, q] = [v(a), v(b)];
  const w = Math.acos(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]);
  return Array.from({ length: schritte + 1 }, (_, i) => {
    const [m, n] = [Math.sin((1 - i / schritte) * w) / Math.sin(w), Math.sin((i / schritte) * w) / Math.sin(w)];
    const [x, y, z] = [0, 1, 2].map((k) => m * p[k]! + n * q[k]!) as [number, number, number];
    return { lon: Math.atan2(y, x) / rad, lat: Math.asin(z) / rad };
  });
}
