import { ohneLack } from "./game/lack";
import type { HausId } from "./game/wohnen";
import { WELT, type WeltBild } from "./welt";

// Vom Wagen in die Maschine: Dein Wagen rollt vor, jemand öffnet die Tür, du steigst ein.
// Wagen und Türen sind freigestellte Filme, deshalb passt jeder Wagen vor jede Maschine.

/** Wagen, deren Vorfahrt am Mittag fertig gerechnet ist. Fehlt einer, beginnt die Szene dort an der Tür. */
export const ROLLT: readonly string[] = ["m4", "cabrio", "db11", "suv", "rs5", "coupe", "neunelf", "urus", "super", "kombi", "maybach", "elektro", "gls", "sian", "kompakt", "ghost"];

/** Wagen mit neuem Film im Abendlicht. Ihre Ankunft spielt vor den ausgebauten Schauplätzen, ein neuer Wagen ohne Film noch am Mittag. */
export const ABEND: readonly string[] = ["maybach", "suv", "ghost", "super", "cabrio", "neunelf", "urus", "gls", "laferrari", "p918", "one1", "sian", "coupe", "db11", "m4", "elektro", "rs5", "kombi", "kompakt"];
/** Die Kolonne gibt es nur im Abendlicht; wo der Schauplatz noch fehlt, stehst du gleich vor der Tür. */
export const KOLONNE_DA: readonly string[] = ["kolonne3", "kolonne5"];
/** Schauplätze, die es schon im Abendlicht gibt; sonst fährt auch ein neuer Wagen vor die alte Kulisse. */
export const ABEND_ORT: readonly string[] = ["platz-jet", "platz-challenger", "platz-g700", "platz-heli", "einfahrt-stadt", "einfahrt-provence", "einfahrt-land", "einfahrt-modern", "einfahrt-toskana", "vorplatz-klein", "vorplatz-mittel", "vorplatz-konzern", "vorplatz-konzern-dj"];

/** Schauplätze mit eigener Anfahrt: durchs Tor oder über den Vorplatz, das letzte Bild ist die Kulisse für den Wagen. */
export const ANFAHRT: readonly string[] = ["einfahrt-stadt", "einfahrt-provence", "einfahrt-land", "einfahrt-modern", "einfahrt-toskana", "vorplatz-klein", "vorplatz-mittel", "vorplatz-konzern", "vorplatz-konzern-dj"];

/** Ankünfte, die am Stück gerechnet sind: Straße, Wagen und Haus fahren in einem Film, nichts ist freigestellt. */
export const GANZ: readonly string[] = ["kolonne3-konzern", "kolonne3-konzern-dj", "kolonne5-konzern", "kolonne5-konzern-dj", "maybach-konzern", "maybach-konzern-dj", "gls-konzern", "gls-konzern-dj"];

/** Die Kamerafahrt vor der Ankunft, wenn es sie gibt. */
export interface Anfahrt {
  bild: WeltBild;
  film: string;
  voll: true;
}

const anfahrt = (ort: string, neu: boolean, alt: string): Anfahrt | undefined => (neu && ANFAHRT.includes(ort) ? { bild: { img: `/welt/anfahrt-${ort}.webp`, alt }, film: `/welt/anfahrt-${ort}.mp4`, voll: true } : undefined);

/** Bild und Wagenfilm müssen dasselbe Licht haben: entweder beide neu oder beide alt. */
function licht(ort: string, wagen?: string): { platz: string; rollt?: string; neu: boolean } {
  const kolonne = wagen !== undefined && KOLONNE_DA.includes(wagen);
  const neu = ABEND_ORT.includes(ort) && (!wagen || kolonne || ABEND.includes(ohneLack(wagen)));
  return { platz: `/welt/${ort}${neu ? "-abend" : ""}.webp`, rollt: wagen && (neu || ROLLT.includes(wagen)) ? `/welt/rollt-${wagen}${neu ? "-abend" : ""}.mp4` : undefined, neu };
}

/** Maschinen, deren Vorfeld fertig ist. */
export const BEREIT: readonly Maschine[] = ["jet", "challenger", "g700", "heli"];

export type Tuer = "hinten" | "vorn";
/** Fertige Türfilme. Fehlt einer, stehst du gleich vor der Maschine und wählst die Begleitung. */
export const TUEREN: readonly Tuer[] = ["hinten", "vorn"];

/** `jet` ist die weiße Maschine der Jet-Karte, `challenger` dein eigener schwarzer. */
export type Maschine = "jet" | "challenger" | "g700" | "heli";

export interface Vorfahrt {
  maschine: Maschine;
  /** Der Wagen, in dem du sitzt. */
  wagen: string;
  /** Gefahren steigst du hinten aus, selbst gefahren vorn. */
  tuer: Tuer;
  /** Deine weiteren Wagen, sie rollen vor dir aufs Vorfeld. */
  zug?: string[];
}

const NAME: Record<Maschine, string> = { jet: "der Jet", challenger: "dein schwarzer Challenger", g700: "der Gulfstream G700", heli: "der Hubschrauber" };

export function vorfahrtBilder({ maschine, wagen, tuer, zug = [] }: Vorfahrt): { platz: WeltBild; blick: WeltBild; zug: string[]; rollt?: string; tuerFilm?: string } {
  if (!BEREIT.includes(maschine)) {
    const bild = WELT[maschine === "g700" ? "g700-vorfeld" : "vorfeld"];
    return { platz: bild, blick: bild, zug: [] };
  }
  const l = licht(`platz-${maschine}`, wagen);
  const art = l.neu ? "-abend" : "";
  // Alle Wagen brauchen dasselbe Licht wie deiner. Mehr als vier Vorfahrten hintereinander wären zu lang.
  const vorweg = l.rollt ? zug.map((z) => licht(`platz-${maschine}`, z)).flatMap((z) => (z.neu === l.neu && z.rollt ? [z.rollt] : [])) : [];
  return {
    zug: vorweg.slice(0, 4),
    platz: { img: l.platz, alt: `Dein Wagen rollt vor, dahinter steht ${NAME[maschine]}` },
    blick: { img: `/welt/blick-${maschine}${art}.webp`, alt: `Blick aus dem Wagen: ${NAME[maschine]} mit offener Tür` },
    rollt: TUEREN.includes(tuer) ? l.rollt : undefined,
    tuerFilm: TUEREN.includes(tuer) ? `/welt/tuer-${tuer}${art}.mp4` : undefined,
  };
}

/** Vor dem Haus eines Kunden: Dein Wagen rollt auf den Vorplatz und bleibt stehen. */
export function vorDerTuer(ankunft: WeltBild, wagen?: string): { platz: WeltBild; rollt: string; vorher?: Anfahrt; voll?: true } | null {
  if (!ankunft.vorplatz || !wagen) return null;
  const ort = ankunft.vorplatz.slice("/welt/".length, -".webp".length);
  const art = ort.slice("vorplatz-".length);
  const ganz = `${wagen}-${art}`;
  if (GANZ.includes(`${ohneLack(wagen)}-${art}`)) return { platz: { img: `/welt/ganz-${ganz}.webp`, alt: ankunft.alt }, rollt: `/welt/ganz-${ganz}.mp4`, voll: true };
  const l = licht(ort, wagen);
  return l.rollt ? { platz: { img: l.platz, alt: ankunft.alt }, rollt: l.rollt, vorher: anfahrt(ort, l.neu, ankunft.alt) } : null;
}

/** Häuser, deren Einfahrt mit der Kamera der Wagenfilme gerechnet ist. */
export const EINFAHRT: readonly HausId[] = ["stadt", "land", "provence", "modern", "toskana"];

/** Ankunft zuhause: dieselben Wagenfilme, dahinter steht dein Haus. */
export function einfahrtBilder(haus: HausId, name: string, wagen?: string, bild?: string): { platz: WeltBild; rollt?: string; vorher?: Anfahrt } | null {
  if (bild) return { platz: { img: bild, alt: `Vor ${name}` } };
  if (!EINFAHRT.includes(haus)) return null;
  const l = licht(`einfahrt-${haus}`, wagen);
  return { platz: { img: l.platz, alt: `Einfahrt von ${name}` }, rollt: l.rollt, vorher: anfahrt(`einfahrt-${haus}`, l.neu, `Durch das Tor zu ${name}`) };
}
