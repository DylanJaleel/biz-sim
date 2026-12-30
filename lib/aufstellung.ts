import LAGE from "./aufstellung-lage.json";
import LAGE_INNEN from "./aufstellung-lage-innen.json";
import { ohneLack } from "./game/lack";

// Mehrere Wagen in einem Bild: Jeder ist einzeln mit derselben Kamera und demselben Licht gerechnet
// (public/welt/reihe/<id>-<platz>.webp) und steht auf einem festen Platz vor der Kulisse.
// Zu sehen ist genau, wer dazugehört, nicht mehr und nicht weniger.

/** Flache Wagen nach vorn, hohe nach hinten. Wer in der Liste an Stelle n steht, kommt nie weiter hinten als auf Platz n. */
export const REIHE: readonly string[] = ["laferrari", "p918", "one1", "super", "cabrio", "coupe", "sian", "neunelf", "db11", "m4", "rs5", "elektro", "kompakt", "kombi", "ghost", "maybach", "urus", "suv", "gls"];

/** Die Plätze von hinten nach vorn: So verdeckt der vordere Wagen den hinteren. */
const TIEFE = [18, 17, 14, 12, 16, 13, 15, 10, 8, 7, 9, 11, 5, 4, 3, 6, 2, 0, 1];

/** Kulissen, die es schon gibt: Flugzeuge und die Orte aus dem Fuhrpark. */
export const KULISSE: readonly string[] = ["g700", "challenger", "jet", "stadt", "land", "provence", "modern", "toskana", "penthouse", "halle"];
/** Drinnen gibt es dieselben Wagen im Licht des Raums (public/welt/reihe-innen). */
const INNEN: readonly string[] = ["penthouse", "halle"];
export const kulisse = (ort: string): string | undefined => (KULISSE.includes(ort) ? `/welt/reihe/platz-${ort}.webp` : undefined);

export interface Aufgestellt {
  id: string;
  img: string;
  /** Links, oben, Breite, Höhe in Prozent des 16:9-Bildes. */
  lage: readonly number[];
}

/** Stellt diese Wagen an diesem Ort auf, von hinten nach vorn. Die Schlüssel dürfen eine Farbe tragen („gls-blau“). */
export function aufstellung(ids: readonly string[], ort = ""): Aufgestellt[] {
  const da = REIHE.flatMap((r) => ids.find((id) => ohneLack(id) === r) ?? []);
  const innen = INNEN.includes(ort);
  const plaetze = (innen ? LAGE_INNEN : LAGE) as unknown as Record<string, Record<string, readonly number[]> | undefined>;
  return da
    .flatMap((schluessel, platz) => {
      const id = ohneLack(schluessel);
      const lage = plaetze[id]?.[platz];
      return lage ? [{ id, platz, img: `/welt/${innen ? "reihe-innen" : "reihe"}/${schluessel}-${platz}.webp`, lage }] : [];
    })
    .sort((a, b) => TIEFE.indexOf(a.platz) - TIEFE.indexOf(b.platz))
    .map(({ id, img, lage }) => ({ id, img, lage }));
}
