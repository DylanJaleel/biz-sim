"use client";

import { useId } from "react";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import type { WomitView } from "@/lib/anreise-view";

/** Womit du fährst oder fliegst: eigene Wagen und Jets, Zug, Linie und alles, was du mieten kannst. */
export function WomitWahl({ v, revision }: { v: WomitView; revision: number }) {
  const id = useId();
  const { play, pending, error } = usePlay(revision);
  if (v.wege.length < 2) return null;
  return (
    <p className="womit">
      <label htmlFor={id}>Womit?</label>
      <select id={id} value={v.jetzt} disabled={pending} onChange={(e) => play({ type: "route", move: "womit", id: v.halt, weg: e.target.value })}>
        {v.wege.map((w) => (
          <option key={w.id} value={w.id}>
            {`${w.name} · ${eur(w.kosten)} · ${w.tage === 0 ? "kein Reisetag" : w.tage === 1 ? "1 Reisetag" : `${w.tage} Reisetage`}${w.folge ? ` · ${w.folge}` : ""}${w.bringen ? " · wird gebracht" : ""}`}
          </option>
        ))}
      </select>
      {error && (
        <span className="action__error" role="alert">
          {error}
        </span>
      )}
    </p>
  );
}
