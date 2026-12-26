"use client";

/** Der laufende Kurs: ganze Nacht auf der Breite, die Höhe wächst mit dem Ausschlag. */
export function Kursbild({ vorher, jetzt, laenge, start, ein, richtung, spanne }: { vorher: number[]; jetzt: number[]; laenge: number; start: number; ein?: number; richtung?: 1 | -1; spanne: number }) {
  const W = 1000;
  const H = 420;
  const alle = [...vorher, ...jetzt];
  const lo = Math.min(start * (1 - spanne * 0.25), ...alle) * 0.995;
  const hi = Math.max(start * (1 + spanne * 0.25), ...alle) * 1.005;
  const x = (i: number) => (i / Math.max(1, laenge - 1)) * W;
  const y = (v: number) => 12 + (1 - (v - lo) / (hi - lo)) * (H - 24);
  const punkte = alle.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const letzter = alle.at(-1)!;
  const hoch = ein ? (letzter - ein) * (richtung ?? 1) >= 0 : letzter >= start;
  const farbe = hoch ? "#35c48d" : "#ff6b5e";
  const preis = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: v < 100 ? 1 : 0, minimumFractionDigits: v < 100 ? 1 : 0 });
  const marken = [0.1, 0.5, 0.9].map((t) => lo + (hi - lo) * t);
  return (
    <div className="nacht__bild">
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {marken.map((v) => (
        <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="#ffffff14" vectorEffect="non-scaling-stroke" />
      ))}
      <line x1={0} x2={W} y1={y(start)} y2={y(start)} stroke="#ffffff55" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
      {ein && <line x1={0} x2={W} y1={y(ein)} y2={y(ein)} stroke="#f0b429" vectorEffect="non-scaling-stroke" />}
      <polygon points={`0,${H} ${punkte} ${x(alle.length - 1).toFixed(1)},${H}`} fill={farbe} opacity={0.12} />
      <polyline points={punkte} fill="none" stroke={farbe} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
      <div className="nacht__achse" aria-hidden="true">
        {marken.filter((v) => Math.abs(y(v) - y(letzter)) > H * 0.09).map((v) => (
          <span key={v} style={{ top: `${(y(v) / H) * 100}%` }}>
            {preis(v)}
          </span>
        ))}
        <b style={{ top: `${(y(letzter) / H) * 100}%`, background: farbe }}>{preis(letzter)}</b>
      </div>
    </div>
  );
}
