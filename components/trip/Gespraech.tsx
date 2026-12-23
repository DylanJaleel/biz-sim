"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { usePlay } from "@/components/game/usePlay";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";
import { spiele, type Fall } from "@/lib/game/fall-regeln";
import type { WeltBild } from "@/lib/welt";
import { Verlauf } from "./Verlauf";

interface Props {
  revision: number;
  gigId: string;
  travel: string;
  ort: string;
  /** Das Haus von außen, bis du eintrittst. */
  ankunft: WeltBild;
  raum: WeltBild;
  wand: ReactNode;
  fall: Fall;
  frei: number;
  gelesen: boolean;
  /** Was unterwegs entschieden wurde. */
  unterwegs?: number[];
  /** Wer im Jet mitgeflogen ist. */
  mit?: string;
}

/** Ein Termin vor Ort: erst vor dem Haus, dann stehst du jemandem gegenüber. */
export function Gespraech({ revision, gigId, travel, ort, ankunft, raum, wand, fall, frei, gelesen, unterwegs, mit }: Props) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [zuege, setZuege] = useState<number[] | null>(null);
  return (
    <Vollbild label={`${fall.titel}: ${ort}`} onEscape={() => router.push("/schreibtisch?raum=eingang")}>
      {zuege === null ? <Szene key="haus" bild={ankunft} /> : <Szene key="raum" bild={raum} fahrt={false} wand={wand} />}
      {zuege && <Mensch id={fall.person.figur} laune={spiele(fall, zuege, gelesen).laune} />}
      <section className="gespraech">
        <header className="gespraech__kopf">
          {zuege && <b>{fall.person.name}</b>}
          {zuege && !ort.includes(fall.person.rolle) && <span>{fall.person.rolle}</span>}
          <small>{ort}</small>
        </header>
        {zuege === null ? (
          <>
            <h2>{fall.titel}</h2>
            <p>{fall.lage}</p>
            {gelesen ? (
              <p className="gespraech__notiz">
                <b>Unterwegs gelesen</b>
                {fall.vorab}
              </p>
            ) : (
              <p className="gespraech__klein">Unterwegs war keine Zeit zum Lesen. Mit Fahrer, Zug oder Jet kommst du vorbereitet an.</p>
            )}
            <button type="button" className="btn btn--primary" onClick={() => setZuege([])} autoFocus>
              Eintreten
            </button>
          </>
        ) : (
          <Verlauf
            fall={fall}
            zuege={zuege}
            onZug={setZuege}
            frei={frei}
            gelesen={gelesen}
            ende={
              <>
                <button type="button" className="btn btn--primary" disabled={pending} onClick={() => play({ type: "gig", gigId, travel, zuege, ...(unterwegs ? { unterwegs } : {}), ...(mit ? { mit } : {}) })}>
                  {pending ? "Du verabschiedest dich …" : "Verabschieden"}
                </button>
                {error && (
                  <p className="action__error" role="alert">
                    {error}
                  </p>
                )}
              </>
            }
          />
        )}
      </section>
    </Vollbild>
  );
}
