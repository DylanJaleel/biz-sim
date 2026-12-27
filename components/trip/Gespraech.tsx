"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { usePlay } from "@/components/game/usePlay";
import { Freisteller } from "@/components/welt/Freisteller";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";
import type { Mitkommen } from "@/lib/game/begleitung";
import { gibtZuSehen, spiele, zuZweit, type Fall } from "@/lib/game/fall-regeln";
import { vorDerTuer } from "@/lib/vorfeld";
import type { WeltBild } from "@/lib/welt";
import { Verlauf } from "./Verlauf";

interface Props {
  revision: number;
  gigId: string;
  travel: string;
  ort: string;
  /** Das Haus von außen, bis du eintrittst. */
  ankunft: WeltBild;
  /** Der Wagen, mit dem du gekommen bist: Er rollt vor das Haus. */
  wagen?: string;
  raum: WeltBild;
  wand: ReactNode;
  fall: Fall;
  frei: number;
  gelesen: boolean;
  /** Was unterwegs entschieden wurde. */
  unterwegs?: number[];
  /** Wer mitkommen könnte, die passende Person zuerst. */
  team: Mitkommen[];
  /** Schon auf dem Vorfeld entschieden (leer: allein). Sonst wählst du vor der Tür. */
  vorgewaehlt?: string;
}

/** Eingabetaste reicht, ohne dass der Text darüber wegrollt. */
const ruhigerFokus = (el: HTMLButtonElement | null) => el?.focus({ preventScroll: true });

/** Ein Termin vor Ort: erst vor dem Haus, dann stehst du jemandem gegenüber. */
export function Gespraech({ revision, gigId, travel, ort, ankunft, wagen, raum, wand, fall: allein, frei, gelesen: unterlagen, unterwegs, team, vorgewaehlt }: Props) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [zuege, setZuege] = useState<number[] | null>(null);
  const [mit, setMit] = useState(vorgewaehlt ?? team.find((t) => t.passt && !t.sperre)?.id ?? "");
  const vor = vorDerTuer(ankunft, wagen);
  // Erst rollt der Wagen aus, dann kommt der Text.
  const [steht, setSteht] = useState(!vor);
  const dabei = team.find((t) => t.id === mit);
  const fall = dabei && !dabei.still ? zuZweit(allein) : allein;
  const gelesen = unterlagen || !!dabei?.passt;
  return (
    <Vollbild label={`${fall.titel}: ${ort}`} onEscape={() => router.push("/schreibtisch?raum=eingang")}>
      {zuege === null ? (
        vor ? (
          <Freisteller bild={vor.platz} film={vor.rollt} vorher={vor.vorher} onEnde={() => setSteht(true)} neben={steht} />
        ) : (
          <Szene key="haus" bild={ankunft} />
        )
      ) : (
        <Szene key="raum" bild={raum} fahrt={false} wand={wand} />
      )}
      {zuege && <Mensch id={fall.person.figur} laune={spiele(fall, zuege, gelesen).laune} />}
      {!steht && (
        <>
          <button type="button" className="reise__weiter" onClick={() => setSteht(true)} tabIndex={-1} aria-hidden="true" />
          <div className="reise__leiste">
            <b>{ort}</b>
            <button type="button" className="gbtn" onClick={() => setSteht(true)} autoFocus>
              Aussteigen
            </button>
          </div>
        </>
      )}
      {steht && (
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
                  <b>{unterlagen || !dabei ? "Unterwegs gelesen" : `${dabei.name} hat dich eingewiesen`}</b>
                  {fall.vorab}
                </p>
              ) : (
                <p className="gespraech__klein">Unterwegs war keine Zeit zum Lesen. Mit Fahrer, Zug oder Jet kommst du vorbereitet an, oder mit jemandem, der sich auskennt.</p>
              )}
              {vorgewaehlt === undefined && team.length > 0 && <Dabei team={team} mit={mit} onMit={setMit} sehen={gibtZuSehen(allein)} />}
              <button type="button" className="btn btn--primary" onClick={() => setZuege([])} ref={ruhigerFokus}>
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
      )}
    </Vollbild>
  );
}

/** Wer mit hineingeht. Vorgeschlagen ist, wer sich dort auskennt. */
function Dabei({ team, mit, onMit, sehen }: { team: Mitkommen[]; mit: string; onMit: (id: string) => void; sehen: boolean }) {
  const p = team.find((t) => t.id === mit);
  const nutzen = !p ? "Allein siehst du nur, was du selbst siehst." : p.still ? `${p.warum}.` : `${p.warum}. ${sehen ? "Zu zweit seht ihr einen Ort mehr." : "Läuft es gut, gibt es 1 Ruf mehr."}`;
  return (
    <fieldset className="dabei">
      <legend>Wer kommt mit?</legend>
      <div>
        {[...team.filter((t) => !t.sperre).slice(0, 5), null].map((t) => (
          <label key={t?.id ?? ""}>
            <input type="radio" name="dabei" checked={mit === (t?.id ?? "")} onChange={() => onMit(t?.id ?? "")} />
            <span>{t?.name ?? "Niemand"}</span>
          </label>
        ))}
      </div>
      <p>
        {nutzen}
        {p && " Danach ist die Reisezeit für diesen Monat weg."}
      </p>
    </fieldset>
  );
}
