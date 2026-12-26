"use client";

import { useState } from "react";

// Kursverlauf mit Punkten für alles, was passiert ist: Tippst du einen an, steht darunter, was war.

export interface KursPunkt {
  monat: string;
  kurz: string;
  kurs: number;
  meldungen: { titel: string; text: string; sprung: number; art: string }[];
}

const W = 760;
const H = 300;
const L = 14;
const R = 62;
const T = 16;
const B = 30;
const zahl = (v: number) => v >= 999_500_000 ? `${(v / 1_000_000_000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Mrd.` : v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio.` : v.toLocaleString("de-DE", { minimumFractionDigits: v < 20 ? 2 : 0, maximumFractionDigits: v < 20 ? 2 : 0 });

export function Kurschart({ punkte, einstand, name }: { punkte: KursPunkt[]; einstand: number | null; name: string }) {
  const mitNews = punkte.map((p, i) => (p.meldungen.length > 0 ? i : -1)).filter((i) => i >= 0);
  const [wahl, setWahl] = useState<number | null>(mitNews.at(-1) ?? null);
  if (punkte.length < 2) return <p className="muted">Der Verlauf beginnt mit dem nächsten Monatsabschluss.</p>;
  const alle = [...punkte.map((p) => p.kurs), ...(einstand ? [einstand] : [])];
  const min = Math.min(...alle);
  const max = Math.max(...alle);
  const luft = Math.max((max - min) * 0.12, max * 0.02);
  const X = (i: number) => L + (i * (W - L - R)) / (punkte.length - 1);
  const Y = (v: number) => T + (H - T - B) * (1 - (v - min + luft) / (max - min + 2 * luft));
  const d = punkte.map((p, i) => `${i === 0 ? "M" : "L"}${X(i).toFixed(1)},${Y(p.kurs).toFixed(1)}`).join("");
  const every = Math.max(1, Math.ceil(punkte.length / 9));
  const aktiv = wahl !== null ? punkte[wahl] : undefined;
  return (
    <div className="kurs">
      <svg viewBox={`0 0 ${W} ${H}`} className="kurs__svg" role="img" aria-label={`Kursverlauf ${name}, zuletzt ${zahl(punkte.at(-1)!.kurs)} Euro`}>
        {[0, 1, 2, 3].map((i) => {
          const v = min + ((max - min) * i) / 3;
          return (
            <g key={i}>
              <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} className="kurs__grid" />
              <text x={W - R + 10} y={Y(v) + 4}>
                {zahl(v)}
              </text>
            </g>
          );
        })}
        <path d={`${d}L${X(punkte.length - 1)},${H - B}L${X(0)},${H - B}Z`} className="kurs__flaeche" />
        {einstand !== null && (
          <g>
            <line x1={L} x2={W - R} y1={Y(einstand)} y2={Y(einstand)} className="kurs__einstand" />
            <text x={L + 4} y={Y(einstand) - 7} className="kurs__ein">
              dein Einstand {zahl(einstand)}
            </text>
          </g>
        )}
        <path d={d} className="kurs__linie" />
        {punkte.map((p, i) =>
          i % every === 0 ? (
            <text key={i} x={X(i)} y={H - 8} textAnchor={i === 0 ? "start" : "middle"}>
              {p.kurz}
            </text>
          ) : null,
        )}
        {mitNews.map((i) => {
          const p = punkte[i]!;
          const s = p.meldungen.reduce((n, x) => n + x.sprung, 0);
          return <circle key={i} cx={X(i)} cy={Y(p.kurs)} r={wahl === i ? 8 : 5.5} className={`kurs__punkt ${s > 0.012 ? "is-up" : s < -0.012 ? "is-down" : ""}${wahl === i ? " is-on" : ""}`} />;
        })}
        {mitNews.map((i) => (
          <rect
            key={`t${i}`}
            x={X(i) - 14}
            y={T}
            width={28}
            height={H - T - B}
            className="kurs__treffer"
            role="button"
            tabIndex={0}
            aria-label={`${punkte[i]!.monat}: ${punkte[i]!.meldungen[0]!.titel}`}
            onClick={() => setWahl(i)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setWahl(i))}
          />
        ))}
      </svg>
      {aktiv && (
        <div className="kurs__news" aria-live="polite">
          {aktiv.meldungen.map((x) => (
            <p key={x.titel}>
              <b>{x.titel}</b>
              {Math.abs(x.sprung) >= 0.005 && <span className={x.sprung > 0 ? "pos" : "neg"}> Kurs {(x.sprung * 100).toLocaleString("de-DE", { maximumFractionDigits: 1, signDisplay: "always" })} %</span>}
              <br />
              <span className="muted">
                {x.text} {aktiv.monat}.
              </span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
