import { useId } from "react";

// Diagramme im Petrol-Stil: reines SVG, maßstabsgetreu, Nulllinie unten. Die
// Farben kommen aus den Klassen in app/design.css (.chart …), nie aus Werten hier.

const W = 600;
const PAD = { l: 58, r: 16, t: 38, b: 28 };

/** Rundet die Skala auf eine glatte Obergrenze mit etwa n Teilstrichen. */
export function niceScale(max: number, n = 4): { step: number; top: number } {
  const safe = max > 0 ? max : 1;
  const raw = safe / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  return { step, top: Math.ceil(safe / step - 1e-9) * step };
}

function Tip({ x, y, text }: { x: number; y: number; text: string }) {
  const w = text.length * 6.3 + 16;
  const cx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x));
  return (
    <g className="tip" aria-hidden="true">
      <rect x={cx - w / 2} y={y - 32} width={w} height={22} rx={7} />
      <text x={cx} y={y - 17} textAnchor="middle">
        {text}
      </text>
    </g>
  );
}

function YGrid({ top, step, ih, fmt }: { top: number; step: number; ih: number; fmt: (v: number) => string }) {
  const lines: React.ReactNode[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) {
    const y = PAD.t + ih * (1 - v / top);
    lines.push(
      <g key={v}>
        <line className={v === 0 ? "base" : "grid"} x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} />
        <text x={PAD.l - 8} y={y + 4} textAnchor="end">
          {fmt(v)}
        </text>
      </g>,
    );
  }
  return <>{lines}</>;
}

/** Wertverlauf als Linie mit sanfter Fläche; der letzte Punkt trägt die Marke. */
export function LineChart({ x, y, fmt, tipFmt, label, height = 230 }: { x: string[]; y: number[]; fmt: (v: number) => string; tipFmt?: (v: number) => string; label: string; height?: number }) {
  if (y.length === 0) return null;
  const ih = height - PAD.t - PAD.b;
  const iw = W - PAD.l - PAD.r;
  const { top, step } = niceScale(Math.max(...y));
  const X = (i: number) => PAD.l + 14 + (i * (iw - 28)) / Math.max(1, x.length - 1);
  const Y = (v: number) => PAD.t + ih * (1 - Math.max(0, v) / top);
  const pts = y.map((v, i) => [X(i), Y(v)] as const);
  const d = "M" + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("L");
  const last = pts[pts.length - 1]!;
  const every = Math.ceil(x.length / 12);
  return (
    <svg className="dchart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      <YGrid top={top} step={step} ih={ih} fmt={fmt} />
      <path className="ar" d={`${d}L${last[0]},${PAD.t + ih}L${pts[0]![0]},${PAD.t + ih}Z`} />
      <path className="ln" d={d} />
      <circle className="hi" cx={last[0]} cy={last[1]} r={5.5} />
      <Tip x={last[0]} y={last[1]} text={(tipFmt ?? fmt)(y[y.length - 1]!)} />
      {x.map((l, i) =>
        i % every === 0 || i === x.length - 1 ? (
          <text key={i} x={X(i)} y={height - 8} textAnchor="middle">
            {l}
          </text>
        ) : null,
      )}
    </svg>
  );
}

/** Säulen; die hervorgehobene (standardmäßig die letzte) trägt das gestreifte Muster. */
export function BarChart({ x, y, fmt, tipFmt, label, height = 230, hi }: { x: string[]; y: number[]; fmt: (v: number) => string; tipFmt?: (v: number) => string; label: string; height?: number; hi?: number }) {
  const uid = useId();
  if (y.length === 0) return null;
  const on = hi ?? y.length - 1;
  const ih = height - PAD.t - PAD.b;
  const iw = W - PAD.l - PAD.r;
  const { top, step } = niceScale(Math.max(...y));
  const slot = iw / x.length;
  const bw = Math.min(slot * 0.6, 46);
  const R = 8;
  const pid = `st${uid.replace(/:/g, "")}`;
  return (
    <svg className="dchart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      <defs>
        <pattern id={pid} patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
          <rect className="stbg" width="7" height="7" />
          <line className="stln" x1="1" y1="0" x2="1" y2="7" />
        </pattern>
      </defs>
      <YGrid top={top} step={step} ih={ih} fmt={fmt} />
      {y.map((v, i) => {
        const bx = PAD.l + slot * i + (slot - bw) / 2;
        const bh = (ih * Math.max(0, v)) / top;
        const by = PAD.t + ih - bh;
        return (
          <g key={i}>
            <rect className={i === on ? "bar on" : "bar"} x={bx} y={by} width={bw} height={bh} rx={Math.min(R, bh / 2)} style={i === on ? { fill: `url(#${pid})` } : undefined} />
            <text x={bx + bw / 2} y={height - 8} textAnchor="middle">
              {x[i]}
            </text>
            {i === on && <Tip x={bx + bw / 2} y={by} text={(tipFmt ?? fmt)(v)} />}
          </g>
        );
      })}
    </svg>
  );
}

/** Punktdiagramm: ein Punkt je Schritt, gefüllt bis zum Wert. */
export function DotChart({ x, y, step, fmt, tipFmt, label, height = 230 }: { x: string[]; y: number[]; step: number; fmt: (v: number) => string; tipFmt?: (v: number) => string; label: string; height?: number }) {
  if (y.length === 0) return null;
  const ih = height - PAD.t - PAD.b;
  const iw = W - PAD.l - PAD.r;
  const rows = Math.max(1, Math.ceil(Math.max(...y) / step));
  const top = rows * step;
  const tick = step * Math.ceil(rows / 4);
  const slot = iw / x.length;
  const r = Math.min(slot * 0.2, (ih / rows) * 0.34);
  const grid: React.ReactNode[] = [];
  for (let v = 0; v <= top + 1e-9; v += tick) {
    const yy = PAD.t + ih * (1 - v / top);
    grid.push(
      <g key={v}>
        <line className={v === 0 ? "base" : "grid"} x1={PAD.l} x2={W - PAD.r} y1={yy} y2={yy} />
        <text x={PAD.l - 8} y={yy + 4} textAnchor="end">
          {fmt(v)}
        </text>
      </g>,
    );
  }
  return (
    <svg className="dchart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      {grid}
      {y.map((v, i) => {
        const cx = PAD.l + slot * i + slot / 2;
        const lastOne = i === y.length - 1;
        return (
          <g key={i}>
            {Array.from({ length: rows }, (_, k) => {
              const cy = PAD.t + ih * (1 - (k + 0.5) / rows);
              const filled = v >= (k + 0.5) * step;
              return <circle key={k} className={filled ? (lastOne ? "d on hi2" : "d on") : "d"} cx={cx} cy={cy} r={r} />;
            })}
            <text x={cx} y={height - 8} textAnchor="middle">
              {x[i]}
            </text>
            {lastOne && <Tip x={cx} y={PAD.t + ih * (1 - v / top)} text={(tipFmt ?? fmt)(v)} />}
          </g>
        );
      })}
    </svg>
  );
}

export interface HBarRow {
  l: string;
  v: number[];
}

/** Liegende Balken, je Zeile ein oder zwei Werte (zweite Reihe heller). */
export function HBar({ rows, fmt, vfmt, label, hi = -1 }: { rows: HBarRow[]; fmt: (v: number) => string; vfmt?: (v: number) => string; label: string; hi?: number }) {
  const uid = useId();
  if (rows.length === 0) return null;
  const series = rows[0]!.v.length;
  const bh = series > 1 ? 11 : 16;
  const gap = 4;
  const rowH = series * bh + (series - 1) * gap + 18;
  const P = { l: 168, r: 76, t: 8, b: 26 };
  const H = P.t + P.b + rows.length * rowH;
  const iw = W - P.l - P.r;
  const { top, step } = niceScale(Math.max(...rows.flatMap((r) => r.v)));
  const X = (v: number) => P.l + (iw * Math.max(0, v)) / top;
  const pid = `h${uid.replace(/:/g, "")}`;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  return (
    <svg className="dchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <pattern id={pid} patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
          <rect className="stbg" width="7" height="7" />
          <line className="stln" x1="1" y1="0" x2="1" y2="7" />
        </pattern>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line className={v === 0 ? "base" : "grid"} x1={X(v)} x2={X(v)} y1={P.t - 4} y2={H - P.b} />
          <text x={X(v)} y={H - 8} textAnchor="middle">
            {fmt(v)}
          </text>
        </g>
      ))}
      {rows.map((r, i) => {
        const y0 = P.t + i * rowH + 9;
        return (
          <g key={r.l}>
            <text x={P.l - 12} y={y0 + (series * bh + (series - 1) * gap) / 2 + 4} textAnchor="end" className="vl">
              {r.l.length > 26 ? `${r.l.slice(0, 25)}…` : r.l}
            </text>
            {r.v.map((v, j) => {
              const yy = y0 + j * (bh + gap);
              return (
                <g key={j}>
                  <rect className={i === hi ? "bar on" : j === 0 ? "s0" : "s1"} x={P.l} y={yy} width={Math.max(1, X(v) - P.l)} height={bh} rx={5} style={i === hi ? { fill: `url(#${pid})` } : undefined} />
                  <text x={X(v) + 6} y={yy + bh / 2 + 4} className="vl">
                    {(vfmt ?? fmt)(v)}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

/** Halbrund-Anzeige: Wert von max, große Zahl in der Mitte. */
export function Gauge({ value, max, text, label }: { value: number; max: number; text: string; label: string }) {
  const w = 220;
  const h = 132;
  const cx = 110;
  const cy = 114;
  const r = 86;
  const a = Math.PI * (1 - Math.min(1, Math.max(0, value / max)));
  const ex = cx + r * Math.cos(a);
  const ey = cy - r * Math.sin(a);
  return (
    <svg className="dchart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <path className="gtrk" d={`M${cx - r},${cy} A${r},${r} 0 0 1 ${cx + r},${cy}`} />
      <path className="gval" d={`M${cx - r},${cy} A${r},${r} 0 0 1 ${ex.toFixed(1)},${ey.toFixed(1)}`} />
      <text className="gnum" x={cx} y={cy - 14} textAnchor="middle">
        {text}
      </text>
      <text x={cx - r} y={cy + 16} textAnchor="middle">
        0
      </text>
      <text x={cx + r} y={cy + 16} textAnchor="middle">
        {max.toLocaleString("de-DE")}
      </text>
    </svg>
  );
}
