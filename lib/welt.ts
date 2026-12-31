import type { Figur } from "./game/fall-regeln";
import { ohneLack } from "./game/lack";
import { ANFLUG_BAU } from "./stadt-skyline";
// Szenenbilder der „Welt um den Laptop“, alle selbst modelliert: public/welt/<name>.webp
// (und .mp4). Nur eintragen, was als Datei existiert. Was noch auf public/boardroom
// zeigt, wird nirgends eingeblendet (siehe modelliert).

/** Ein Panorama-Streifen, der einmal rundherum geht. Lage in Prozent der Bildhöhe, so dass sein Horizont auf Augenhöhe liegt. */
export interface Landschaft {
  img: string;
  /** Dauer einer ganzen Runde. */
  sekunden: number;
  oben: number;
  hoehe: number;
  /** Breite durch Höhe des Streifens. */
  seiten: number;
}

/** Fahrt vor dem Fenster als Endlosfilm, mit der Kamera des Raums gerechnet. */
export interface Aussicht {
  /** Erstes Bild, steht bis der Film läuft und bei „weniger Bewegung“. */
  img: string;
  film: string;
  /** Links, oben, Breite, Höhe in Prozent des Bildes. */
  lage: readonly [number, number, number, number];
}

export interface WeltBild {
  /** Leer, solange die Szene noch nicht modelliert ist: dann bleibt der Hintergrund dunkel. */
  img: string;
  /** 2 bis 4 Sekunden, stumm; läuft einmal, das Standbild bleibt. */
  clip?: string;
  /** Der Clip schließt nahtlos an sich selbst an und läuft weiter. */
  endlos?: true;
  /** Landschaft, die hinter den durchsichtigen Fenstern des Bildes vorbeizieht. */
  draussen?: Landschaft;
  aussicht?: Aussicht;
  /** Der Bildschirm an der Wand, in Prozent des Bildes: links, oben, breit, hoch. Er zeigt den echten Termin. */
  wand?: readonly [number, number, number, number];
  /** Was sich auf dem Glas dieses Bildschirms spiegelt: Lampen und Fenster des Raums, eigens gerechnet. */
  glanz?: string;
  /** Kein Gerät, sondern Projektion auf Leinwand oder Wand: ohne Rand und ohne Spiegelung. */
  beamer?: boolean;
  /** Zwei Bildschirme neben dem großen, ausgeschaltet im Bild. Ihr Inhalt kommt aus dem Spielstand. */
  seiten?: readonly [WeltBild["wand"], WeltBild["wand"]];
  /** Derselbe Ort mit der Kamera der Wagenfilme: Hier rollt dein Wagen vor. */
  vorplatz?: string;
  /** Wer dir gegenübersitzt oder was du gebaut hast, passgenau über dem Bild: Bild und Lage in Prozent (links, oben, breit, hoch). */
  sitz?: { img: string; lage: readonly [number, number, number, number] };
  /** Fensterrahmen des Jets, der sich jedem Bildschirm anpasst: Du siehst die Stadt aus deinem Fenster. */
  rahmen?: string;
  /** Kleiner Bildschirm an der Kabinenwand, der deine Strecke zeigt: seine vier Ecken im Bild mit 1920 × 1080. */
  strecke?: string;
  alt: string;
}

/** Selbst modellierte Szene, kein älteres Bild aus public/boardroom. */
export const modelliert = (bild: WeltBild) => bild.img.startsWith("/welt/");

/** Bildschirm der Sitzungsräume: genau mittig über dem Tisch, über den Köpfen. */
const SCHIRM = [33.35, 9.01, 33.31, 33.36] as const;

export const WELT = {
  garage: { img: "/welt/garage.webp", alt: "Dein Wagen in der Tiefgarage" },
  "fahrt-fahrer": { img: "/welt/fahrt-fahrer.webp", clip: "/welt/fahrt-fahrer.mp4", alt: "Rückbank der Limousine, der Fahrer fährt" },
  vorfeld: { img: "/welt/vorfeld.webp", alt: "Der Wagen fährt aufs Vorfeld bis an den Jet" },
  abheben: { img: "/welt/abheben.webp", clip: "/welt/abheben.mp4", alt: "Der Jet hebt ab" },
  "challenger-abheben": { img: "/welt/challenger-abheben.webp", clip: "/welt/challenger-abheben.mp4", alt: "Dein schwarzer Challenger hebt ab" },
  "abheben-dj": { img: "/welt/abheben-dj.webp", clip: "/welt/abheben-dj.mp4", alt: "Dein Jet hebt ab, dein Zeichen am Leitwerk" },
  "challenger-abheben-dj": { img: "/welt/challenger-abheben-dj.webp", clip: "/welt/challenger-abheben-dj.mp4", alt: "Dein schwarzer Challenger hebt ab, dein Zeichen am Leitwerk" },
  "g700-abheben-dj": { img: "/welt/g700-abheben-dj.webp", clip: "/welt/g700-abheben-dj.mp4", alt: "Dein G700 hebt ab, dein Zeichen am Leitwerk" },
  "kabine-jet": { img: "/welt/kabine-jet.webp", strecke: "1053,214 1196,218 1196,307 1053,305", alt: "Kabine des Jets mit deinen Unterlagen" },
  "heli-abheben": { img: "/welt/heli-abheben.webp", clip: "/welt/heli-abheben.mp4", alt: "Der Hubschrauber hebt ab" },
  "heli-kabine": { img: "/welt/heli-kabine.webp", alt: "Kabine des Hubschraubers, unten zieht das Land vorbei" },
  "g700-vorfeld": { img: "/welt/g700-vorfeld.webp", alt: "Der Wagen hält auf dem Vorfeld neben dem Gulfstream G700" },
  "g700-abheben": { img: "/welt/g700-abheben.webp", clip: "/welt/g700-abheben.mp4", alt: "Der G700 hebt ab" },
  "g700-kabine": { img: "/welt/g700-kabine.webp", alt: "Blick aus deinem Sessel im G700: gegenüber ein Ledersessel, dahinter die Lounge" },
  "g700-suite": { img: "/welt/g700-suite.webp", alt: "Deine Suite im Heck des G700, das Bett ist gemacht" },
  "g700-tisch": { img: "/welt/g700-tisch.webp", alt: "Gedeckter Esstisch über den Wolken" },
  tisch: { img: "/welt/tisch.webp", alt: "Dein gedeckter Esstisch am Abend, dahinter Kaminfeuer und Skyline" },
  "tisch-garten": { img: "/welt/tisch-garten.webp", alt: "Dein gedeckter Esstisch am Abend, dahinter Kaminfeuer und der beleuchtete Garten" },
  deck: { img: "/welt/deck.webp", alt: "Das Achterdeck deiner Yacht am Abend: Sofas um einen Teaktisch, dahinter Meer und Küste" },
  zug: { img: "/welt/zug.webp", draussen: { img: "/welt/band-land.webp", sekunden: 36, oben: -12.5, hoehe: 83, seiten: 9 }, alt: "Dein Platz im Zug, draußen zieht das Land vorbei" },
  "ankunft-newyork": { img: "/welt/ankunft-newyork.webp", alt: "Landeanflug auf New York: Midtown am East River im Abendlicht, das Empire State Building ist angestrahlt" },
  "ankunft-dubai": { img: "/welt/ankunft-dubai.webp", alt: "Landeanflug auf Dubai: Der Burj Khalifa im Abendlicht, dahinter geht die Sonne über dem Golf unter" },
  "ankunft-tokio": { img: "/welt/ankunft-tokio.webp", alt: "Landeanflug auf Tokio: Der Tokyo Tower leuchtet, am Horizont steht der Fuji" },
  "ankunft-singapur": { img: "/welt/ankunft-singapur.webp", alt: "Landeanflug auf Singapur: Marina Bay Sands und die leuchtenden Supertrees in der Dämmerung" },
  "ankunft-hamburg": { img: "/welt/ankunft-hamburg.webp", alt: "Landeanflug auf Hamburg: Elbphilharmonie und Speicherstadt im Abendlicht" },
  "ankunft-koeln": { img: "/welt/ankunft-koeln.webp", alt: "Landeanflug auf Köln: Der Dom am Rhein im Abendlicht, davor die Hohenzollernbrücke" },
  "ankunft-berlin": { img: "/welt/ankunft-berlin.webp", alt: "Landeanflug auf Berlin: Die Stadt leuchtet, darüber ragt der Fernsehturm" },
  "ankunft-frankfurt": { img: "/welt/ankunft-frankfurt.webp", alt: "Landeanflug auf Frankfurt: Die Türme der Banken im Abendlicht, davor der Main" },
  "ankunft-muenchen": { img: "/welt/ankunft-muenchen.webp", alt: "Landeanflug auf München: Frauenkirche und Altstadt im Abendlicht" },
  "ankunft-london": { img: "/welt/ankunft-london.webp", alt: "Landeanflug auf London: Tower Bridge, die Türme der City und The Shard" },
  "ankunft-paris": { img: "/welt/ankunft-paris.webp", alt: "Landeanflug auf Paris: Der Eiffelturm an der Seine im Abendlicht" },
  "ankunft-zuerich": { img: "/welt/ankunft-zuerich.webp", alt: "Landeanflug auf Zürich: Der See im Abendlicht, dahinter Grossmünster und Fraumünster an der Limmat" },
  "ankunft-wien": { img: "/welt/ankunft-wien.webp", alt: "Landeanflug auf Wien: Der Stephansdom im Flutlicht, dahinter Rathaus und Votivkirche" },
  "ankunft-mailand": { img: "/welt/ankunft-mailand.webp", alt: "Landeanflug auf Mailand: Der Dom im Flutlicht, am Horizont die Türme der Porta Nuova" },
  "ankunft-madrid": { img: "/welt/ankunft-madrid.webp", alt: "Landeanflug auf Madrid: Palacio Real und Almudena leuchten über den Gärten" },
  linienflug: { img: "/welt/linienflug.webp", draussen: { img: "/welt/band-wolken.webp", sekunden: 150, oben: 5, hoehe: 68, seiten: 10 }, alt: "Dein Platz im Linienflug, unter dir die Wolken" },
  grossraum: { img: "/welt/grossraum.webp", alt: "Im Großraumbüro, zwischen den Schreibtischen wachsen Pflanzen" },
  "vor-klein": { img: "/welt/vor-klein.webp", vorplatz: "/welt/vorplatz-klein.webp", alt: "Ein kleiner Betrieb, davor Parkplätze" },
  "vor-mittel": { img: "/welt/vor-mittel.webp", vorplatz: "/welt/vorplatz-mittel.webp", alt: "Ein Bürohaus in der Innenstadt" },
  "vor-konzern": { img: "/welt/vor-konzern.webp", vorplatz: "/welt/vorplatz-konzern.webp", alt: "Eine Konzernzentrale am Abend" },
  sitzung: { img: "/welt/raum-saal.webp", wand: SCHIRM, glanz: "/welt/glanz-saal.webp", alt: "Sitzungssaal mit Lamellenwand, sechs Leute sitzen am Tisch und warten auf dich" },
  quartal: { img: "/welt/raum-quartal.webp", wand: [34.44, 17.11, 31.12, 31.12], glanz: "/welt/glanz-quartal.webp", seiten: [[17.84, 17.11, 16.3, 31.12], [65.9, 17.11, 16.3, 31.12]], alt: "Großer Raum mit gebogenen Tischen, dein Team sitzt vor der Bildschirmwand" },
  besprechung: { img: "/welt/raum-hell.webp", wand: SCHIRM, glanz: "/welt/glanz-hell.webp", alt: "Heller Besprechungsraum mit Eichenwand, vier Leute sitzen am Tisch" },
  verhandlung: { img: "/welt/raum-lang.webp", wand: SCHIRM, glanz: "/welt/glanz-lang.webp", alt: "Langer Tisch mit acht Leuten, vier auf jeder Seite, dahinter der Bildschirm" },
  konzern: { img: "/welt/raum-konzern.webp", wand: [34.46, 12.07, 31.08, 31.13], glanz: "/welt/glanz-konzern.webp", alt: "Konzernraum im Hochhaus, Ringleuchten über dem Tisch, fünf Leute vor der Skyline" },
  loft: { img: "/welt/raum-loft.webp", wand: [35.89, 14.38, 28.22, 28.26], beamer: true, alt: "Besprechung im Loft eines Startups: weißer Ziegel, Glasdach, vier Leute am Eichentisch" },
  betrieb: { img: "/welt/raum-betrieb.webp", wand: [36.64, 18.28, 26.72, 26.75], beamer: true, alt: "Besprechungszimmer im Betrieb, der Beamer wirft den Termin auf die Betonwand" },
  kanzlei: { img: "/welt/raum-kanzlei.webp", wand: [35.44, 15.15, 29.12, 29.16], glanz: "/welt/glanz-kanzlei.webp", alt: "Kanzlei mit dunklem Holz, Lichtdecke und Bücherwand, vier Leute am Steintisch" },
  halle: { img: "/welt/halle.webp", alt: "In der Werkhalle zwischen den Maschinen" },
  weinkeller: { img: "/welt/weinkeller.webp", alt: "Gewölbekeller des Weinguts: Eichenfässer links und rechts, in der Mitte ein langer Tisch mit Kerzen" },
  bibliothek: { img: "/welt/bibliothek.webp", alt: "Bibliothek mit beleuchteten Bücherwänden und einem großen Holztisch" },
  "loft-leer": { img: "/welt/loft-leer.webp", alt: "Loft in Berlin mit weißem Ziegel und Glasdach" },
  cafe: { img: "/welt/cafe.webp", alt: "Am Tisch im Café" },
  notar: { img: "/welt/notar.webp", alt: "Am Tisch beim Notar: drei Leute, die Urkunde mit Siegel liegt vor dir" },
  // Zahlentag und Presse: sobald public/welt/<name>.webp da ist, hier eintragen.
  "laptop-abend": { img: "/welt/abend-tisch.webp", alt: "Der Abend davor: dein Schreibtisch, draußen die Stadt" },
  "laptop-abend-garten": { img: "/welt/abend-tisch-garten.webp", alt: "Der Abend davor: dein Schreibtisch, draußen der Garten" },
  "buehne-saal": { img: "/welt/buehne-pult.webp", alt: "Der volle Saal, bevor du ans Pult gehst" },
  "buehne-pult": { img: "/welt/buehne-pult.webp", alt: "Deine Rede auf dem Pult, dahinter der dunkle, volle Saal" },
  "buehne-rand": { img: "/welt/buehne-rand.webp", alt: "Am Bühnenrand, hinter deinem Gegenüber der dunkle, volle Saal" },
  pruefer: { img: "/welt/pruefer.webp", alt: "Die Wirtschaftsprüfung legt dir den Abschluss vor" },
  "presse-pulk": { img: "/welt/presse-pulk.webp", clip: "/welt/presse-pulk.mp4", endlos: true, alt: "Mikrofone direkt vor dir, dahinter Reporter und Fotografen" },
  "presse-teppich": { img: "/welt/gala-teppich.webp", alt: "Der rote Teppich zur Oper, links und rechts Fotografen" },
  "presse-gang": { img: "/welt/gala-teppich.webp", clip: "/welt/gala-teppich.mp4", alt: "Du gehst über den roten Teppich, um dich herum Blitze" },
  "presse-wand": { img: "/welt/presse-wand.webp", alt: "Eine lange schwarze Wand am roten Teppich, gegenüber hinter dem Seil die Fotografen" },
  "presse-oper": { img: "/welt/presse-oper.webp", alt: "Blick aus deiner Loge: Opernglas und Programm auf der Samtbrüstung, dahinter der rote Vorhang" },
  "presse-foyer": { img: "/welt/presse-foyer.webp", clip: "/welt/presse-foyer.mp4", endlos: true, alt: "Champagner auf einem Marmortisch, dahinter Gäste im Gespräch unter Kronleuchtern" },
} satisfies Record<string, WeltBild>;

type Szenenname = keyof typeof WELT;

/** Je Auftragsart: wo du vorfährst und wo du dann stehst oder sitzt. */
const ORTE: Record<string, [Szenenname, Szenenname]> = {
  workshop: ["vor-klein", "betrieb"],
  standort: ["vor-mittel", "grossraum"],
  lux: ["vor-mittel", "kanzlei"],
  dd: ["vor-konzern", "verhandlung"],
  corporate: ["vor-konzern", "konzern"],
  board: ["vor-mittel", "besprechung"],
  bank: ["vor-konzern", "pruefer"],
  mna: ["vor-konzern", "kanzlei"],
  interim: ["vor-klein", "halle"],
  turnaround: ["vor-klein", "halle"],
  esg: ["vor-klein", "halle"],
  expert: ["vor-mittel", "cafe"],
  mentor: ["vor-mittel", "loft"],
  podcast: ["vor-mittel", "cafe"],
  pitch: ["presse-foyer", "buehne-rand"],
  lecture: ["presse-foyer", "buehne-rand"],
  talk: ["presse-foyer", "buehne-rand"],
  keynote: ["presse-foyer", "buehne-rand"],
};

export function vorOrt(auftrag: string): { ankunft: WeltBild; raum: WeltBild } {
  const [ankunft, raum] = ORTE[auftrag] ?? ["vor-mittel", "besprechung"];
  return { ankunft: WELT[ankunft], raum: WELT[raum] };
}

const LANDUNG: Record<string, keyof typeof WELT> = { "New York": "ankunft-newyork", Dubai: "ankunft-dubai", Tokio: "ankunft-tokio", Singapur: "ankunft-singapur", Hamburg: "ankunft-hamburg", Köln: "ankunft-koeln", Berlin: "ankunft-berlin", Frankfurt: "ankunft-frankfurt", München: "ankunft-muenchen", London: "ankunft-london", Paris: "ankunft-paris", Zürich: "ankunft-zuerich", Wien: "ankunft-wien", Mailand: "ankunft-mailand", Madrid: "ankunft-madrid" };

/** Kabinen, in denen der Platz gegenüber besetzt werden kann. */
const PLATZ = {
  "/welt/kabine-jet.webp": { art: "jet", lage: [19.43, 20.19, 36.25, 79.81] },
  "/welt/g700-kabine.webp": { art: "g700", lage: [19.79, 21.76, 35.62, 78.24] },
} as const;

/** Alle zwölf Figuren sind in beiden Jets gerechnet. */
const FIGUREN: readonly Figur[] = ["f1", "f2", "f3", "f4", "f5", "f6", "m1", "m2", "m3", "m4", "m5", "m6"];
export const BESETZT: Record<"jet" | "g700", readonly Figur[]> = { jet: FIGUREN, g700: FIGUREN };

/** Dieselbe Kabine, aber deine Begleitung sitzt dir gegenüber. Am leeren Esstisch des G700 sitzt niemand, ihr sitzt vorn. */
export function mitBegleitung(bild: WeltBild, figur?: Figur, name?: string): WeltBild {
  if (!figur) return bild;
  const b = bild.img === WELT["g700-tisch"].img ? WELT["g700-kabine"] : bild;
  const p = PLATZ[b.img as keyof typeof PLATZ];
  return p && BESETZT[p.art].includes(figur) ? { ...b, sitz: { img: `/welt/sitz/${p.art}-${figur}.webp`, lage: p.lage }, alt: `${b.alt}. ${name ?? "Deine Begleitung"} sitzt dir gegenüber` } : bild;
}

/** Was der Bildschirm in der Kabine über den Flug zeigt. Ohne Strecke (gleich um die Ecke) nur das Ziel. */
export function flugzeit(km = 0): string {
  if (!km) return "";
  const min = Math.round((25 + km / 12.5) / 5) * 5;
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}

/** Städte, die beim Anflug wirklich vorbeiziehen, mit dem Wahrzeichen im Bild. */
export const ANFLUGFILM: readonly string[] = ["Köln"];

/** Mietwagen, die am Ziel an der Jettreppe warten, immer in der Farbe ab Werk: Dafür ist der Blick aus der Tür gerechnet. */
export const AUSSTIEG: readonly string[] = ["gls", "neunelf"];

/** Der Blick aus der Jettür die Treppe hinunter, wenn dieser Wagen dort steht. */
export const ausstiegZu = (wagen?: string): WeltBild | undefined =>
  wagen && AUSSTIEG.includes(ohneLack(wagen)) ? { img: `/welt/ausstieg-${wagen}.webp`, clip: `/welt/ausstieg-${wagen}.mp4`, alt: "Blick aus der Jettür die Treppe hinunter, unten warten Fahrer, Wagen und Gepäck" } : undefined;

/** Der schmale Rahmen eines Jetfensters, durchsichtig in der Mitte. */
export const JETFENSTER = "/welt/jetfenster.webp";

/** Der Blick beim Landen, für Städte, die eigens modelliert sind. Hast du dort gebaut, steht dein Haus mit im Bild. */
export function landeanflug(stadt: string, bau?: "haus" | "turm"): WeltBild | undefined {
  const id = LANDUNG[stadt];
  if (!id) return undefined;
  const lage = bau && ANFLUG_BAU[id]?.[bau];
  if (!lage && ANFLUGFILM.includes(stadt)) {
    const film = `/welt/${id.replace("ankunft", "anflug")}`;
    return { img: `${film}.webp`, clip: `${film}.mp4`, alt: WELT[id].alt };
  }
  return lage ? { ...WELT[id], sitz: { img: `/welt/${id}-${bau}.webp`, lage }, alt: `${WELT[id].alt}. Dein eigener Bau steht mit in der Skyline` } : WELT[id];
}

/** Wer schon sitzend am Esstisch modelliert ist. Fehlt jemand aus der Runde, stehen die Gesichter in den Namensschildern. */
export const AM_TISCH: readonly string[] = ["m1", "m2", "m3", "m4", "m5", "m6", "f1", "f2", "f3", "f4", "f5", "f6"];
