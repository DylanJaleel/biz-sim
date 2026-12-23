import { WELT, type WeltBild } from "./welt";

// Vom Wagen in die Maschine: Dein Wagen rollt vor, jemand öffnet die Tür, du steigst ein.
// Wagen und Türen sind freigestellte Filme, deshalb passt jeder Wagen vor jede Maschine.

/** Wagen, deren Vorfahrt fertig gerechnet ist. Fehlt einer, beginnt die Szene an der Tür. */
export const ROLLT: readonly string[] = [];

/** Maschinen, deren Vorfeld aus Sicht deines Wagens fertig ist. Bis dahin wählst du die Begleitung vor dem bisherigen Bild. */
export const BEREIT: readonly Maschine[] = [];

export type Tuer = "hinten" | "vorn";
export type Maschine = "jet" | "g700" | "heli";

export interface Vorfahrt {
  maschine: Maschine;
  /** Der Wagen, in dem du sitzt. */
  wagen: string;
  /** Gefahren steigst du hinten aus, selbst gefahren vorn. */
  tuer: Tuer;
}

const NAME: Record<Maschine, string> = { jet: "der Jet", g700: "der Gulfstream G700", heli: "der Hubschrauber" };

export function vorfahrtBilder({ maschine, wagen, tuer }: Vorfahrt): { platz: WeltBild; blick: WeltBild; rollt?: string; tuerFilm?: string } {
  if (!BEREIT.includes(maschine)) {
    const bild = WELT[maschine === "g700" ? "g700-vorfeld" : "vorfeld"];
    return { platz: bild, blick: bild };
  }
  return {
    platz: { img: `/welt/platz-${maschine}.webp`, alt: `Dein Wagen rollt vor, dahinter steht ${NAME[maschine]}` },
    blick: { img: `/welt/blick-${maschine}.webp`, alt: `Blick aus dem Wagen: ${NAME[maschine]} mit offener Tür` },
    rollt: ROLLT.includes(wagen) ? `/welt/rollt-${wagen}.mp4` : undefined,
    tuerFilm: `/welt/tuer-${tuer}.mp4`,
  };
}
