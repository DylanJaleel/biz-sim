"use client";

import { eur } from "@/components/game/format";
import { WomitWahl } from "@/components/game/WomitWahl";
import type { AnreiseView } from "@/lib/anreise-view";

/** Hinfahren oder nicht: zeigt beides mit Preis und Wirkung. Liegt der Ort in der Nähe, fährst du einfach hin. */
export function VorOrt({ v, frage, value, onChange, revision }: { revision: number; v: AnreiseView; frage: string; value: boolean; onChange: (hin: boolean) => void }) {
  return (
    <fieldset className="vorort" role="radiogroup" aria-label={frage}>
      <legend>{frage}</legend>
      <button type="button" role="radio" aria-checked={value} disabled={v.sperre !== null} onClick={() => onChange(true)}>
        <b>
          {v.nah ? "Selbst hingehen" : "Hinfahren"}
          {!v.nah && `, ${eur(v.kosten)}`}
        </b>
        <small>
          {v.nah ? `${v.ort} liegt bei dir um die Ecke` : `${v.ort}, ${v.km.toLocaleString("de-DE")} km, ${v.womit}, ${v.tage === 0 ? "ohne Reisetag" : v.tage === 1 ? "1 Reisetag" : `${v.tage} Reisetage`}`}
          {v.geplant && ", liegt auf deiner Route"}
        </small>
        <small>{v.sperre ?? v.bringt}</small>
      </button>
      <button type="button" role="radio" aria-checked={!value} onClick={() => onChange(false)}>
        <b>{v.ohne.titel}</b>
        <small>{v.ohne.text}</small>
      </button>
      {value && v.auswahl && <WomitWahl v={v.auswahl} revision={revision} />}
    </fieldset>
  );
}
