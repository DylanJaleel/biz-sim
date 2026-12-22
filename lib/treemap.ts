// Flächenkarte: teilt ein Rechteck nach Gewicht in möglichst quadratische Felder (squarified treemap).

export interface Feld<T> {
  item: T;
  /** Lage in denselben Einheiten wie die Gesamtfläche. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** `minShare`: kleinstes Gewicht als Anteil am größten, damit auch kleine Posten antippbar bleiben. */
export function flaechenkarte<T>(items: T[], gewicht: (item: T) => number, breite: number, hoehe: number, minShare = 0): Feld<T>[] {
  if (items.length === 0) return [];
  const max = Math.max(...items.map(gewicht), 0);
  const boden = max > 0 ? max * minShare : 1;
  const rest = items.map((item) => ({ item, g: Math.max(gewicht(item), boden) })).sort((a, b) => b.g - a.g);
  const skala = (breite * hoehe) / rest.reduce((s, r) => s + r.g, 0);
  const out: Feld<T>[] = [];
  let [x, y, w, h] = [0, 0, breite, hoehe];
  while (rest.length > 0) {
    const kurz = Math.min(w, h);
    /** Schlechtestes Seitenverhältnis, wenn die nächsten n Posten eine Reihe bilden. */
    const verzerrung = (n: number) => {
      const dicke = rest.slice(0, n).reduce((s, r) => s + r.g * skala, 0) / kurz;
      return Math.max(...rest.slice(0, n).map((r) => Math.max((r.g * skala) / dicke / dicke, (dicke * dicke) / (r.g * skala))));
    };
    let n = 1;
    while (n < rest.length && verzerrung(n + 1) <= verzerrung(n)) n++;
    const reihe = rest.splice(0, n);
    const dicke = reihe.reduce((s, r) => s + r.g * skala, 0) / kurz;
    let o = 0;
    for (const r of reihe) {
      const l = (r.g * skala) / dicke;
      out.push(w >= h ? { item: r.item, x, y: y + o, w: dicke, h: l } : { item: r.item, x: x + o, y, w: l, h: dicke });
      o += l;
    }
    if (w >= h) [x, w] = [x + dicke, w - dicke];
    else [y, h] = [y + dicke, h - dicke];
  }
  return out;
}
