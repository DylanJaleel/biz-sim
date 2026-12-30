import type { MarkenLogo } from "@/lib/game/marke";
import { firmenLogo, hausfarbe, hausname, ZEICHENBREITE } from "@/lib/firmen-logo";
import { MARKENFARBEN, ZEICHEN } from "@/lib/marke-zeichen";
import { SCHRIFT } from "./logo-schrift";

interface Firma {
  name: string;
  sector: string;
  /** Trägt die Firma ganz deinen Namen, dann auch dein Zeichen. */
  eigen?: MarkenLogo | null;
}

/** Das Zeichen einer Firma wie ein App-Symbol: hell auf der Hausfarbe, `weiss` umgekehrt für dunklen Grund, `blass` ohne Feld für farbige Flächen. */
export function FirmenZeichen({ name, sector, eigen, art, className }: Firma & { art?: "weiss" | "blass"; className?: string }) {
  const l = firmenLogo(name, sector);
  const pfad = eigen ? ZEICHEN[eigen.zeichen].pfad : l.zeichen;
  const haus = eigen ? MARKENFARBEN[eigen.farbe].wert : hausfarbe(name);
  const blass = art === "blass";
  const farbe = blass ? "currentColor" : art === "weiss" ? haus : "#f7f4ee";
  return (
    <svg className={className} viewBox="-30 -30 60 60" aria-hidden="true" focusable="false">
      {!blass && <rect x={-30} y={-30} width={60} height={60} rx={13} fill={art === "weiss" ? "#fff" : haus} />}
      {pfad ? (
        <path d={pfad} fill={farbe} fillRule="evenodd" transform={blass ? "scale(1.3)" : undefined} />
      ) : (
        <text y={blass ? 17 : 13.5} textAnchor="middle" fontSize={blass ? 48 : 38} fill={farbe} className={SCHRIFT[l.schrift]}>
          {l.gross[0]}
        </text>
      )}
    </svg>
  );
}

/** Eine deiner Firmen oder, ohne Branche, ein Kunde: Der bekommt nur den Schriftzug. */
export type Schild = Omit<Firma, "sector"> & { sector?: string };

/** Schilder an Häusern: wo sie im Bild (1600 × 900) sitzen, der Fassade folgend. Höhe der Schrift in Bildpunkten. */
const KONZERN = { matrix: "matrix(0.86 -0.281 0 1 636 191)", hoehe: 40, breite: 330 };
const PLATZ: Record<string, { matrix: string; hoehe: number; breite: number }> = {
  // An der Fassade über dem Vordach, rechts vom Laternenmast. Gilt für das Schlussbild aller Filme mit dieser Kamera.
  "/welt/ganz-maybach-konzern.webp": KONZERN,
  "/welt/ganz-gls-konzern.webp": KONZERN,
  "/welt/ganz-kolonne3-konzern.webp": KONZERN,
  "/welt/ganz-kolonne5-konzern.webp": KONZERN,
  // Dieselbe Fassade in den Abendfilmen der übrigen Wagen.
  "/welt/vorplatz-konzern-abend.webp": { matrix: "matrix(0.97 -0.172 0 1 575 158)", hoehe: 40, breite: 420 },
  // Auf dem Band über dem Eingang.
  "/welt/vorplatz-mittel.webp": { matrix: "matrix(1 -0.0135 0 1 682 379)", hoehe: 21, breite: 420 },
  // Auf der Dachkante, von der Ecke nach hinten.
  "/welt/vor-mittel.webp": { matrix: "matrix(0.97 0.236 0 1 318 73)", hoehe: 22, breite: 420 },
};

/** Der leuchtende Schriftzug einer Firma an ihrem Haus. Ohne ausgemessenen Platz bleibt das Haus, wie es ist. */
export function HausSchild({ bild, name, sector, eigen }: Schild & { bild: string }) {
  const p = PLATZ[bild];
  if (!p) return null;
  const l = sector === undefined ? { gross: hausname(name), schrift: firmenLogo(name, "").schrift, zeichen: undefined } : firmenLogo(name, sector);
  const text = eigen ? eigen.name.toLocaleUpperCase("de-DE") : l.gross;
  const schrift = eigen ? "weit" : l.schrift;
  const pfad = eigen ? ZEICHEN[eigen.zeichen].pfad : l.zeichen;
  const spat = schrift === "weit" ? 0.14 : 0.03;
  const zeichen = pfad ? p.hoehe * 1.5 : 0;
  const px = Math.min(p.hoehe, (p.breite - zeichen) / (text.length * (ZEICHENBREITE[schrift] + spat)));
  return (
    <div className="szene__flaeche" aria-hidden="true">
      <svg className="hausschild" viewBox="0 0 1600 900">
        <g transform={p.matrix}>
          {pfad && <path d={pfad} fillRule="evenodd" transform={`translate(${p.hoehe * 0.5} ${-px * 0.36}) scale(${p.hoehe / 38})`} />}
          <text x={zeichen} fontSize={px} letterSpacing={spat * px} className={SCHRIFT[schrift]}>
            {text}
          </text>
        </g>
      </svg>
    </div>
  );
}
