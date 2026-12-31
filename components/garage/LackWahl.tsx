"use client";

import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import type { Lack } from "@/lib/game/lack";
import { useState } from "react";

/** Farbe wählen: erst antippen, dann mit dem Preis bestätigen. Im Monat des Kaufs ist die Wahl frei. */
export function LackWahl({ id, lack, lacke, kosten, revision, onWahl }: { id: string; lack: Lack; lacke: { id: Lack; name: string; ton: string }[]; kosten: number; revision: number; onWahl?: (lack: Lack) => void }) {
  const { play, pending, error } = usePlay(revision);
  const [wahl, setWahl] = useState<Lack>(lack);
  if (lacke.length < 2) return null;
  const neu = lacke.find((l) => l.id === wahl)!;
  return (
    <fieldset className="lack">
      <legend>Farbe: {neu.name}</legend>
      <div className="lack__toene">
        {lacke.map((l) => (
          <label key={l.id} title={l.name}>
            <input
              type="radio"
              name={`lack-${id}`}
              checked={wahl === l.id}
              onChange={() => {
                setWahl(l.id);
                onWahl?.(l.id);
              }}
            />
            <span style={{ backgroundColor: l.ton }} />
            <b className="sr-only">{l.name}</b>
          </label>
        ))}
        {wahl !== lack && (
          <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "fuhrpark", move: "lack", id, lack: wahl })}>
            {kosten > 0 ? `Lackieren für ${eur(kosten)}` : "Diese Farbe nehmen"}
          </button>
        )}
      </div>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
