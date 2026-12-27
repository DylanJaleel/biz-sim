// Die modellierten Städte: wo die Kamera steht (dieselben Werte wie beim Rechnen des Bilds, scratch: stadt.py)
// und welche Adressen es gibt. Daraus ergibt sich, wo eine Nadel im Bild sitzt.

export type PlatzArt = "firma" | "haus" | "hotel" | "bau" | "termin";
export interface Platz {
  name: string;
  lon: number;
  lat: number;
}
interface StadtOrt {
  id: string;
  name: string;
  /** Mitte des Modells in Grad, Kamera und Blickziel in Metern davon, Brennweite in mm (Sensor 36 mm). */
  mitte: [number, number];
  cam: [number, number, number];
  ziel: [number, number, number];
  linse: number;
  text: string;
  /** Büroadressen für Firmen und Termine. */
  buero: Platz[];
  /** Wohn- und Geschäftsviertel, wie sie bei den Immobilien heißen. */
  viertel: Platz[];
  hotel: Platz[];
  /** Wo du bauen kannst. An der ersten Adresse steht dein Turm später im Bild. */
  bau: Platz[];
}
const P = (name: string, lon: number, lat: number): Platz => ({ name, lon, lat });

export const STADT_BILD = { b: 2560, h: 1440 } as const;

export const STAEDTE: StadtOrt[] = [
  {
    id: "hamburg",
    name: "Hamburg",
    mitte: [9.988, 53.547],
    cam: [-900, -2780, 1330],
    ziel: [40, -60, 0],
    linse: 33,
    text: "Elbe, Speicherstadt und Alster",
    buero: [P("Speicherstadt", 9.9905, 53.5437), P("Neustadt", 9.98, 53.5515), P("Jungfernstieg", 9.992, 53.5535), P("Kontorhausviertel", 10.003, 53.548), P("St. Georg", 10.0125, 53.556), P("St. Pauli", 9.966, 53.5505), P("Hammerbrook", 10.02, 53.5475), P("Baumwall", 9.9805, 53.5447), P("Rotherbaum", 9.988, 53.564)],
    viertel: [P("HafenCity", 9.9995, 53.5412), P("Eimsbüttel", 9.957, 53.573), P("Ottensen", 9.925, 53.553), P("Winterhude", 10.01, 53.592), P("Altona", 9.945, 53.55)],
    hotel: [P("Binnenalster", 9.9955, 53.5555), P("Landungsbrücken", 9.971, 53.546)],
    bau: [P("Grasbrook", 9.9985, 53.5388), P("Baakenhafen", 10.0085, 53.5405)],
  },
  {
    id: "koeln",
    name: "Köln",
    mitte: [6.959, 50.94],
    cam: [1900, -2450, 1330],
    ziel: [-120, -160, 0],
    linse: 33,
    text: "Dom, Rhein und Altstadt",
    buero: [P("Rheinauhafen", 6.9645, 50.9275), P("Mediapark", 6.9435, 50.9485), P("Friesenviertel", 6.9445, 50.941), P("Deutz", 6.973, 50.939), P("Altstadt-Nord", 6.957, 50.944), P("Neumarkt", 6.9485, 50.936), P("Belgisches Viertel", 6.936, 50.9385), P("Südstadt", 6.957, 50.9245)],
    viertel: [P("Altstadt", 6.96, 50.937), P("Lindenthal", 6.918, 50.93), P("Ehrenfeld", 6.918, 50.95)],
    hotel: [P("Domplatte", 6.9575, 50.9425)],
    bau: [P("MesseCity Deutz", 6.977, 50.9425)],
  },
  {
    id: "berlin",
    name: "Berlin",
    mitte: [13.393, 52.517],
    cam: [-560, -2950, 1380],
    ziel: [40, -60, 0],
    linse: 33,
    text: "Spree, Fernsehturm und Tiergarten",
    buero: [P("Friedrichstraße", 13.389, 52.514), P("Hackescher Markt", 13.4025, 52.5235), P("Potsdamer Platz", 13.376, 52.5095), P("Alexanderplatz", 13.414, 52.522), P("Kreuzberg", 13.402, 52.503), P("Torstraße", 13.399, 52.529), P("Hauptbahnhof", 13.37, 52.525), P("Leipziger Platz", 13.381, 52.51)],
    viertel: [P("Prenzlauer Berg", 13.42, 52.537), P("Friedrichshain", 13.435, 52.516), P("Charlottenburg", 13.305, 52.516), P("Schöneberg", 13.355, 52.488), P("Mitte", 13.395, 52.5175)],
    hotel: [P("Unter den Linden", 13.383, 52.5165), P("Gendarmenmarkt", 13.3925, 52.513)],
    bau: [P("Molkenmarkt", 13.4095, 52.5155), P("Europacity", 13.3705, 52.529)],
  },
  {
    id: "frankfurt",
    name: "Frankfurt",
    mitte: [8.674, 50.112],
    cam: [820, -2750, 1250],
    ziel: [-60, -20, 40],
    linse: 33,
    text: "Bankenviertel und Main",
    buero: [P("Bankenviertel", 8.6725, 50.1125), P("Taunusanlage", 8.669, 50.1145), P("Bahnhofsviertel", 8.6655, 50.1075), P("Westhafen", 8.659, 50.101), P("Innenstadt", 8.6815, 50.114), P("Messe", 8.6525, 50.112), P("Ostend", 8.7, 50.1105), P("Opernplatz", 8.672, 50.116)],
    viertel: [P("Westend", 8.664, 50.119), P("Sachsenhausen", 8.683, 50.103), P("Nordend", 8.69, 50.123), P("Bockenheim", 8.643, 50.12), P("Niederrad", 8.64, 50.085)],
    hotel: [P("Römerberg", 8.682, 50.1105), P("Gutleut", 8.662, 50.1045)],
    bau: [P("Taunustor", 8.6765, 50.1108), P("Mainufer", 8.688, 50.1065)],
  },
  {
    id: "muenchen",
    name: "München",
    mitte: [11.576, 48.14],
    cam: [760, -2950, 1380],
    ziel: [0, -60, 0],
    linse: 33,
    text: "Frauenkirche, Isar und Englischer Garten",
    buero: [P("Marienplatz", 11.5755, 48.1375), P("Lehel", 11.5865, 48.139), P("Ludwigsvorstadt", 11.561, 48.1365), P("Odeonsplatz", 11.577, 48.1425), P("Gärtnerplatz", 11.5755, 48.1315), P("Königsplatz", 11.5655, 48.146), P("Stachus", 11.5655, 48.139), P("Isartor", 11.582, 48.135)],
    viertel: [P("Glockenbach", 11.57, 48.129), P("Schwabing", 11.585, 48.161), P("Haidhausen", 11.597, 48.131), P("Bogenhausen", 11.605, 48.15), P("Maxvorstadt", 11.57, 48.15)],
    hotel: [P("Maximilianstraße", 11.582, 48.139), P("Lenbachplatz", 11.569, 48.1415)],
    bau: [P("Isarufer", 11.5815, 48.1308), P("Arnulfpark", 11.5535, 48.1425)],
  },
  {
    id: "london",
    name: "London",
    mitte: [-0.092, 51.51],
    cam: [900, -2850, 1300],
    ziel: [-20, -20, 40],
    linse: 33,
    text: "Themse, City und Tower Bridge",
    buero: [P("City", -0.084, 51.5135), P("Bankside", -0.099, 51.5065), P("London Bridge", -0.086, 51.505), P("St. Paul’s", -0.0985, 51.5145), P("Shoreditch", -0.079, 51.524), P("Blackfriars", -0.105, 51.511), P("Moorgate", -0.0885, 51.518), P("Aldgate", -0.074, 51.514)],
    viertel: [P("South Bank", -0.108, 51.5045)],
    hotel: [P("Tower Hill", -0.0785, 51.5095)],
    bau: [P("Bermondsey", -0.077, 51.5025)],
  },
  {
    id: "paris",
    name: "Paris",
    mitte: [2.308, 48.863],
    cam: [-480, -3000, 1380],
    ziel: [-60, -80, 20],
    linse: 33,
    text: "Seine, Eiffelturm und Champs-Élysées",
    buero: [P("Champs-Élysées", 2.306, 48.8695), P("Invalides", 2.3125, 48.859), P("Opéra", 2.331, 48.87), P("Trocadéro", 2.288, 48.8625), P("Madeleine", 2.3245, 48.8695), P("Saint-Germain", 2.33, 48.8565), P("Étoile", 2.296, 48.874), P("Alma", 2.301, 48.865)],
    viertel: [P("7. Arrondissement", 2.306, 48.856)],
    hotel: [P("Place Vendôme", 2.329, 48.8675)],
    bau: [P("Gros-Caillou", 2.3015, 48.86)],
  },
];

export const stadtOrt = (id: string): StadtOrt | undefined => STAEDTE.find((s) => s.id === id);
export const stadtMitName = (name: string): StadtOrt | undefined => STAEDTE.find((s) => s.name === name);

const rad = Math.PI / 180;
/** Lage im Modell in Metern von der Mitte. */
const lokal = (s: StadtOrt, p: Platz): [number, number] => [(p.lon - s.mitte[0]) * 111_320 * Math.cos(s.mitte[1] * rad), (p.lat - s.mitte[1]) * 110_850];

/** Wo ein Platz im Stadtbild sitzt, in Prozent von links und oben. `rand`: Er liegt außerhalb, die Nadel sitzt am Bildrand. */
export function imBild(s: StadtOrt, p: Platz, hoehe = 25): { x: number; y: number; rand: boolean } {
  const [x, y] = lokal(s, p);
  const v = [s.ziel[0] - s.cam[0], s.ziel[1] - s.cam[1], s.ziel[2] - s.cam[2]] as const;
  const L = Math.hypot(...v);
  const f = v.map((q) => q / L) as [number, number, number];
  const n = Math.hypot(f[0], f[1]);
  const r = [f[1] / n, -f[0] / n] as const;
  const u = [-f[0] * (f[2] / n), -f[1] * (f[2] / n), n] as const;
  const d = [x - s.cam[0], y - s.cam[1], hoehe - s.cam[2]] as const;
  const tief = Math.max(1, d[0] * f[0] + d[1] * f[1] + d[2] * f[2]);
  const k = s.linse / 36 / tief;
  const bx = 50 + 100 * k * (d[0] * r[0] + d[1] * r[1]);
  const by = 50 - (100 * k * (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) * STADT_BILD.b) / STADT_BILD.h;
  const [cx, cy] = [Math.min(95, Math.max(5, bx)), Math.min(92, Math.max(12, by))];
  return { x: cx, y: cy, rand: Math.abs(cx - bx) > 0.5 || Math.abs(cy - by) > 0.5 };
}

/** Jede Adresse wird einmal vergeben, solange es genug gibt. Dieselbe Firma sitzt immer am selben Ort. */
export function verteile(ids: readonly string[], plaetze: readonly Platz[]): Map<string, Platz> {
  const frei = new Set(plaetze.keys());
  const out = new Map<string, Platz>();
  for (const id of ids) {
    let h = 7;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    let i = h % plaetze.length;
    if (frei.size === 0) {
      const p = plaetze[i]!;
      out.set(id, { ...p, lon: p.lon + ((h >> 4) % 7) * 0.0007 - 0.002, lat: p.lat + ((h >> 7) % 7) * 0.0004 - 0.0012 });
      continue;
    }
    while (!frei.has(i)) i = (i + 1) % plaetze.length;
    frei.delete(i);
    out.set(id, plaetze[i]!);
  }
  return out;
}
