import type { KreisId } from "@/lib/game/kreise-texte";

/** Wo der Abend jedes Kreises stattfindet. */
export const KREIS_BILD = { luxemburg: "bibliothek", berlin: "loft-leer", mosel: "weinkeller", ring: "garage" } as const satisfies Record<KreisId, string>;
