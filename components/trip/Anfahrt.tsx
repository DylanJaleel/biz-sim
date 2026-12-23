"use client";

import { useCallback, useMemo, useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { OrtSzene } from "@/components/welt/OrtSzene";
import { Reise } from "@/components/welt/Reise";
import type { TravelOption } from "@/lib/game/travel";
import type { GigApproach } from "@/lib/game/types";
import { kostenText } from "@/lib/reise";
import type { WeltBild } from "@/lib/welt";

interface Props {
  revision: number;
  gig: { id: string; client: string; days: number };
  stadt: string;
  weg: Pick<TravelOption, "id" | "name" | "mode" | "cost">;
  /** Wie du zum Jet kommst. */
  zubringer: "car" | "chauffeur";
  wagen?: string;
  /** Der Auftrag liegt auf einem anderen Kontinent. */
  fern: boolean;
  ankunft: WeltBild;
  raum: WeltBild;
  brief: string;
  chance: number;
  approaches: { id: GigApproach; label: string; text: string }[];
}

/** Von der Garage bis an den Tisch beim Kunden: erst der Film, dann die Entscheidung vor Ort. */
export function Anfahrt({ revision, gig, stadt, weg, zubringer, wagen, fern, ankunft, raum, brief, chance, approaches }: Props) {
  const [da, setDa] = useState(false);
  const { play, pending, error } = usePlay(revision);
  const angekommen = useCallback(() => setDa(true), []);
  const ziel = useMemo(() => ({ name: `${gig.client}, ${stadt}`, bild: ankunft }), [gig.client, stadt, ankunft]);
  if (!da) return <Reise ziel={ziel} mittel={weg.mode} zubringer={zubringer} wagen={wagen} jet={weg.id} fern={fern} kosten={kostenText(weg.mode, weg.name, weg.cost)} unterlagen={brief} onDone={angekommen} />;
  return (
    <OrtSzene bild={raum} label={`Vor Ort bei ${gig.client}`}>
      <small>
        {gig.client}, {stadt}
      </small>
      <h2>{brief}</h2>
      <p>Wie gehst du es an? Die Wahl entscheidet über Honorar, Tage und Ruf.</p>
      <div className="ort__wahl">
        {approaches.map((a) => (
          <button key={a.id} type="button" disabled={pending} onClick={() => play({ type: "gig", gigId: gig.id, travel: weg.id, approach: a.id })}>
            <b>{a.label}</b>
            <span>{a.text}</span>
            <small>{a.id === "bold" ? `Chance ${chance} %` : a.id === "thorough" ? "1 Tag mehr" : gig.days >= 3 ? "1 Tag weniger" : "Sicher"}</small>
          </button>
        ))}
      </div>
      {pending && <p role="status">Du bist im Termin …</p>}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </OrtSzene>
  );
}
