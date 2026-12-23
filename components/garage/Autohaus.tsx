"use client";

import { useState, type ReactNode } from "react";

export type Bauart = "Sport" | "Limousine" | "SUV" | "Alltag";
interface Eintrag {
  id: string;
  bauart: Bauart;
  preis: number;
  deins: boolean;
  /** Sofort kaufbar: Ruf und Geld reichen. */
  frei: boolean;
  karte: ReactNode;
}

const BAUARTEN: Bauart[] = ["Sport", "Limousine", "SUV", "Alltag"];

/** Das Autohaus: alle Wagen, gefiltert nach Bauart und danach, was du dir gerade leisten kannst. */
export function Autohaus({ wagen }: { wagen: Eintrag[] }) {
  const [bauart, setBauart] = useState<Bauart | null>(null);
  const [nurFrei, setNurFrei] = useState(false);
  const [teuerste, setTeuerste] = useState(false);
  const zeigen = wagen
    .filter((w) => (!bauart || w.bauart === bauart) && (!nurFrei || w.frei || w.deins))
    .sort((a, b) => (teuerste ? b.preis - a.preis : a.preis - b.preis));
  return (
    <>
      <div className="autohaus" role="group" aria-label="Autohaus filtern">
        <button type="button" aria-pressed={bauart === null} onClick={() => setBauart(null)}>
          Alle
        </button>
        {BAUARTEN.map((b) => (
          <button key={b} type="button" aria-pressed={bauart === b} onClick={() => setBauart(bauart === b ? null : b)}>
            {b}
          </button>
        ))}
        <button type="button" aria-pressed={nurFrei} onClick={() => setNurFrei(!nurFrei)}>
          Jetzt kaufbar
        </button>
        <button type="button" aria-pressed={teuerste} onClick={() => setTeuerste(!teuerste)}>
          Teuerste zuerst
        </button>
        <span aria-live="polite">{zeigen.length === 1 ? "1 Wagen" : `${zeigen.length} Wagen`}</span>
      </div>
      <div className="ocards">
        {zeigen.map((w) => (
          <div key={w.id} className="autohaus__karte">
            {w.karte}
          </div>
        ))}
      </div>
      {zeigen.length === 0 && <p className="muted">In dieser Auswahl ist gerade nichts dabei.</p>}
    </>
  );
}
