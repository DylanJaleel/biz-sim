"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Reise } from "@/components/welt/Reise";
import { gibtZuSehen, zuZweit, type Fall } from "@/lib/game/fall-regeln";
import type { Unterwegs as Anlass } from "@/lib/game/unterwegs";
import type { TravelOption } from "@/lib/game/travel";
import { kostenText } from "@/lib/reise";
import { WELT, type WeltBild } from "@/lib/welt";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";
import { Gespraech } from "./Gespraech";
import { Unterwegs } from "./Unterwegs";

interface Props {
  revision: number;
  gig: { id: string; client: string; days: number };
  stadt: string;
  weg: Pick<TravelOption, "id" | "name" | "mode" | "cost">;
  wagen?: string;
  /** Der Auftrag liegt auf einem anderen Kontinent. */
  fern: boolean;
  ankunft: WeltBild;
  raum: WeltBild;
  /** Steht dort auf dem Bildschirm an der Wand. */
  wand: ReactNode;
  fall: Fall;
  /** Tage, die nach diesem Termin im Monat übrig sind. */
  frei: number;
  /** Unterwegs war Zeit, die Unterlagen zu lesen. */
  gelesen: boolean;
  /** Wer sich auf der Fahrt meldet. */
  anlass: Anlass | null;
  /** Dein Team; im Jet ist Platz für eine Person davon. */
  team: { id: string; name: string }[];
}

/** Von der Garage bis zu den Leuten vor Ort: die Fahrt mit allem, was unterwegs kommt, dann das Gespräch. */
export function Anfahrt({ revision, gig, stadt, weg, wagen, fern, ankunft, raum, wand, fall, frei, gelesen, anlass, team }: Props) {
  const [da, setDa] = useState(false);
  const [zuege, setZuege] = useState<number[]>();
  const [erledigt, setErledigt] = useState(false);
  const amJet = weg.mode === "jet" && team.length > 0;
  // null: Du stehst noch auf dem Vorfeld. "": Du fliegst allein.
  const [mit, setMit] = useState<string | null>(amJet ? null : "");
  const angekommen = useCallback(() => setDa(true), []);
  const ziel = useMemo(() => ({ name: `${gig.client}, ${stadt}` }), [gig.client, stadt]);
  if (mit === null)
    return (
      <Vollbild label="Auf dem Vorfeld" onEscape={() => setMit("")}>
        <Szene bild={WELT[weg.id === "g700" ? "g700-vorfeld" : "vorfeld"]} />
        <section className="welt-tafel" aria-label="Wer fliegt mit?">
          <small>{weg.name}</small>
          <h2>Wer steigt mit ein?</h2>
          <p>{gibtZuSehen(fall) ? "Zu zweit seht ihr vor Ort mehr: ein Blick zusätzlich." : "Zu zweit macht ihr Eindruck: Läuft es gut, gibt es 1 Ruf mehr."}</p>
          <div className="welt-tafel__tun">
            {team.map((t) => (
              <button key={t.id} type="button" className="btn btn--primary" onClick={() => setMit(t.id)}>
                {t.name}
              </button>
            ))}
            <button type="button" className="btn" onClick={() => setMit("")}>
              Allein fliegen
            </button>
          </div>
        </section>
      </Vollbild>
    );
  if (da) return <Gespraech revision={revision} gigId={gig.id} travel={weg.id} ort={ziel.name} ankunft={ankunft} raum={raum} wand={wand} fall={mit ? zuZweit(fall) : fall} frei={frei} gelesen={gelesen} unterwegs={zuege} mit={mit || undefined} />;
  return (
    <Reise ziel={ziel} mittel={weg.mode} wagen={wagen} jet={weg.id} fern={fern} kosten={kostenText(weg.mode, weg.name, weg.cost)} unterlagen={gelesen ? fall.vorab : undefined} onDone={angekommen}>
      {anlass && gelesen && !erledigt && (
        <Unterwegs
          anlass={anlass}
          onFertig={(z) => {
            setZuege(z);
            setErledigt(true);
          }}
        />
      )}
    </Reise>
  );
}
