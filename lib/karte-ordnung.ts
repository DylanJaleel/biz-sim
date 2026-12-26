// Nadeln und Schilder auf der Karte: Jede sucht sich einen freien Platz, damit nichts übereinanderliegt.

export interface Marke {
  /** Mitte der Nadel in Pixeln. */
  x: number;
  y: number;
  /** Durchmesser der Nadel. */
  d: number;
  /** Schild, 0 wenn keins dransteht. */
  b: number;
  h: number;
}
export type Seite = "rechts" | "links" | "unten" | "oben";
export interface Platz {
  dx: number;
  dy: number;
  seite: Seite;
  /** Kein freier Platz fürs Schild: Es erscheint erst, wenn man näher herangeht. */
  ohne?: boolean;
}
type Kasten = readonly [number, number, number, number];

const LUFT = 5;
const SEITEN: readonly Seite[] = ["rechts", "links", "unten", "oben"];
const flaeche = (a: Kasten, b: Kasten) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const nadel = (m: Marke, dx: number, dy: number): Kasten => [m.x + dx - m.d / 2 - 1, m.y + dy - m.d / 2 - 1, m.x + dx + m.d / 2 + 1, m.y + dy + m.d / 2 + 1];

/** Wo das Schild einer Nadel liegt. */
export function schild(m: Marke, p: Platz): Kasten {
  const x = m.x + p.dx;
  const y = m.y + p.dy;
  const r = m.d / 2 + LUFT;
  if (p.seite === "rechts") return [x + r, y - m.h / 2, x + r + m.b, y + m.h / 2];
  if (p.seite === "links") return [x - r - m.b, y - m.h / 2, x - r, y + m.h / 2];
  if (p.seite === "unten") return [x - m.b / 2, y + r, x + m.b / 2, y + r + m.h];
  return [x - m.b / 2, y - r - m.h, x + m.b / 2, y - r];
}

/** Ordnet der Reihe nach: Was vorn steht, bleibt an seinem Ort, spätere weichen aus. `sicht` ist der Ausschnitt, den man zuerst sieht. */
export function ordne(marken: readonly Marke[], sicht: Kasten, belegt: readonly Kasten[] = []): Platz[] {
  // Erst die Nadeln: Liegt eine auf einer früheren, rückt sie so wenig wie möglich zur Seite.
  const feste: Kasten[] = [];
  const orte = marken.map((m) => {
    let best = { dx: 0, dy: 0, k: Infinity };
    for (const r of [0, 14, 22, 30, 38])
      for (let i = 0; i < (r ? 12 : 1); i++) {
        const dx = Math.round(Math.cos((i * Math.PI) / 6) * r);
        const dy = Math.round(Math.sin((i * Math.PI) / 6) * r);
        const n = nadel(m, dx, dy);
        const imBild = m.x > sicht[0] && m.x < sicht[2] && m.y > sicht[1] - 6 && m.y < sicht[3];
        // Unter Bedienknöpfen oder halb hinter dem Rand sieht man eine Nadel nicht.
        const ab = imBild ? (n[2] - n[0]) * (n[3] - n[1]) - flaeche(n, sicht) : 0;
        const k = ([...feste, ...belegt].reduce((s, f) => s + flaeche(f, n), 0) + ab) * 10 + r;
        if (k < best.k) best = { dx, dy, k };
      }
    feste.push(nadel(m, best.dx, best.dy));
    return best;
  });
  // Dann die Schilder: die Seite mit der wenigsten Überdeckung, im Zweifel rechts. Die weiteren Durchgänge kennen auch die späteren.
  const plaetze = orte.map(({ dx, dy }): Platz => ({ dx, dy, seite: "rechts" }));
  for (const runde of [0, 1, 2, 3, 4, 5])
    marken.forEach((m, i) => {
      if (!m.b) return;
      const nadeln = feste.filter((_, j) => j !== i);
      const andere = [...belegt, ...marken.flatMap((q, j) => (q.b && (runde ? j !== i : j < i) ? [schild(q, plaetze[j]!)] : []))];
      const imBild = m.x > sicht[0] && m.x < sicht[2] && m.y > sicht[1] && m.y < sicht[3];
      let k = Infinity;
      let best = plaetze[i]!;
      SEITEN.forEach((seite, n) => {
        const p = { ...plaetze[i]!, seite };
        const s = schild(m, p);
        const ab = imBild ? (s[2] - s[0]) * (s[3] - s[1]) - flaeche(s, sicht) : 0;
        const w = andere.reduce((q, f) => q + flaeche(f, s), 0) + nadeln.reduce((q, f) => q + flaeche(f, s), 0) * 3 + ab * 1.5 + n;
        if (w < k) [k, best] = [w, p];
      });
      plaetze[i] = best;
    });
  // Was sich jetzt noch überdeckt, verliert das Schild, das weiter hinten steht.
  marken.forEach((m, i) => {
    if (!m.b) return;
    const s = schild(m, plaetze[i]!);
    const eng = [...feste.filter((_, j) => j !== i), ...belegt, ...marken.slice(0, i).flatMap((q, j) => (q.b && !plaetze[j]!.ohne ? [schild(q, plaetze[j]!)] : []))].some((f) => flaeche(f, s) > 24);
    if (eng) plaetze[i] = { ...plaetze[i]!, ohne: true };
  });
  return plaetze;
}
