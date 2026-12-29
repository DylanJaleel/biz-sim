// Die Wand im Bild: Abbildung von Metern auf der Wand (y nach hinten, z nach oben) auf das Bild 1600 × 900.
// Kommt aus der 3D-Szene (r/wand_lage.json).
const H = [313.9807264, -6.0057575, 5.8531095, 137.8596583, -368.1908243, 1045.1005299, 0.3246851, -0.0075072, 1] as const;
export const WAND_FLAECHE = { von: -0.1, bis: 18.3, unten: 0.1, oben: 3.1 } as const;

export function aufWand(y: number, z: number): [number, number] {
  const w = H[6] * y + H[7] * z + H[8];
  return [(H[0] * y + H[1] * z + H[2]) / w, (H[3] * y + H[4] * z + H[5]) / w];
}

/** SVG-Matrix für ein kleines Feld um diesen Punkt, eine Einheit ist ein Zentimeter. */
export function feldMatrix(y: number, z: number): string {
  const e = 0.12;
  const [u, v] = aufWand(y, z);
  const [ru, rv] = aufWand(y + e, z);
  const [lu, lv] = aufWand(y - e, z);
  const [ou, ov] = aufWand(y, z + e);
  const [nu, nv] = aufWand(y, z - e);
  const t = 200 * e;
  return `matrix(${[(ru - lu) / t, (rv - lv) / t, (nu - ou) / t, (nv - ov) / t, u, v].map((n) => n.toFixed(4)).join(" ")})`;
}

/** Felder der Wand: Reihen versetzt, dein Zeichen an jeder dritten Stelle. `logo` −1 ist deins. */
export function felder(firmen: number): { y: number; z: number; logo: number }[] {
  const folge: number[] = [];
  for (let i = 0; i < Math.max(1, firmen); i++) {
    if (i % 2 === 0) folge.push(-1);
    if (i < firmen) folge.push(i);
  }
  const out: { y: number; z: number; logo: number }[] = [];
  const reihen = 6;
  const hoehe = (WAND_FLAECHE.oben - WAND_FLAECHE.unten) / reihen;
  const breite = 0.86;
  for (let r = 0; r < reihen; r++)
    for (let i = 0; ; i++) {
      const y = WAND_FLAECHE.von + (r % 2) * (breite / 2) + i * breite;
      if (y > WAND_FLAECHE.bis - breite / 2) break;
      out.push({ y, z: WAND_FLAECHE.oben - (r + 0.5) * hoehe, logo: folge[(i + r * 2) % folge.length]! });
    }
  return out;
}
