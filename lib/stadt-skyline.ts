// Wo im Stadtbild dein eigener Bau steht: links, oben, Breite, Höhe in Prozent. Erzeugt von stadt_rein.py.
export const SKYLINE: Record<string, Partial<Record<"baustelle" | "haus" | "turm", readonly [number, number, number, number]>>> = {
  wien: { baustelle: [55.84, 20.38, 6.054, 7.818], haus: [55.84, 22.223, 4.834, 5.975], turm: [55.84, 17.206, 8.496, 10.992] },
  hamburg: { baustelle: [77.247, 56.909, 8.464, 11.822], haus: [77.247, 59.219, 8.217, 9.512], turm: [77.247, 52.916, 8.892, 15.815] },
  koeln: { baustelle: [89.965, 55.573, 8.947, 11.539], haus: [89.965, 57.78, 7.458, 9.332], turm: [89.965, 51.764, 10.035, 15.348] },
  berlin: { baustelle: [76.309, 41.253, 6.567, 8.669], haus: [76.309, 43.155, 6.388, 6.767], turm: [76.309, 37.977, 6.877, 11.946] },
  frankfurt: { baustelle: [52.87, 48.605, 7.647, 9.991], haus: [52.87, 50.745, 6.145, 7.85], turm: [52.87, 44.917, 10.789, 13.679] },
  muenchen: { baustelle: [52.201, 70.562, 9.197, 13.577], haus: [52.201, 73.043, 7.317, 11.096], turm: [52.201, 66.263, 13.02, 17.876] },
  london: { baustelle: [77.526, 73.961, 9.058, 14.454], haus: [77.526, 76.592, 7.307, 11.823], turm: [77.526, 69.404, 12.924, 19.011] },
  paris: { baustelle: [35.649, 50.926, 6.753, 9.82], haus: [35.732, 53.019, 5.364, 7.726], turm: [35.505, 47.313, 9.516, 13.432] },
};

/** Dasselbe für den Blick beim Landen, nur wo man bauen kann. */
export const ANFLUG_BAU: Record<string, Partial<Record<"haus" | "turm", readonly [number, number, number, number]>>> = {
  "ankunft-wien": { haus: [70.656, 38.725, 10.69, 7.967], turm: [70.656, 28.116, 10.89, 18.576] },
  "ankunft-hamburg": { haus: [82.052, 51.086, 9.168, 7.054], turm: [82.052, 42.506, 9.375, 15.634] },
  "ankunft-berlin": { haus: [69.433, 58.103, 11.45, 8.474], turm: [69.433, 47.713, 11.567, 18.864] },
  "ankunft-frankfurt": { haus: [53.309, 60.475, 12.488, 10.471], turm: [53.309, 47.562, 12.559, 23.384] },
  "ankunft-muenchen": { haus: [11.999, 80.299, 34.219, 19.701], turm: [11.255, 50.232, 34.963, 49.768] },
};
