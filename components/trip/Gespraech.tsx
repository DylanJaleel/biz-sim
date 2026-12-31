"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { usePlay } from "@/components/game/usePlay";
import { HausSchild, type Schild } from "@/components/marke/FirmenZeichen";
import { Freisteller } from "@/components/welt/Freisteller";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";
import type { Mitkommen } from "@/lib/game/begleitung";
import type { KolonnenGroesse } from "@/lib/game/kolonne";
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
  /** Deine eigene Firma: Ihr Name hängt am Haus. */
  schild?: Schild;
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
  vorgewaehlt?: string[];
  /** So viele Leute können mit hinein. */
  plaetze: number;
  /** Du bist geflogen, und am Ziel hat die Kolonne gewartet. */
  kolonne?: KolonnenGroesse;
  /** Weitere eigene Wagen, die mit zum Flugzeug gefahren sind. */
  zug: string[];
}

/** Eingabetaste reicht, ohne dass der Text darüber wegrollt. */
const ruhigerFokus = (el: HTMLButtonElement | null) => el?.focus({ preventScroll: true });

/** Ein Termin vor Ort: erst vor dem Haus, dann stehst du jemandem gegenüber. */
export function Gespraech({ revision, gigId, travel, ort, ankunft, wagen, schild, raum, wand, fall: allein, frei, gelesen: unterlagen, unterwegs, team, vorgewaehlt, plaetze, kolonne, zug }: Props) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [zuege, setZuege] = useState<number[] | null>(null);
  const [mit, setMit] = useState<string[]>(vorgewaehlt ?? team.filter((t) => t.passt && !t.sperre).slice(0, 1).map((t) => t.id));
  const vor = vorDerTuer(ankunft, wagen);
  // Erst rollt der Wagen aus, dann kommt der Text.
  const [steht, setSteht] = useState(!vor);
  // Im ganzen Film bewegt sich die Kamera: Die Leuchtschrift geht erst an, wenn sie steht.
  const [ruht, setRuht] = useState(false);
  const gruppe = team.filter((t) => mit.includes(t.id));
  const augen = gruppe.filter((t) => !t.still).length;
  const fall = augen > 0 ? zuZweit(allein, augen) : allein;
  // Wer sich auskennt, hat dich auf dem Weg eingewiesen.
  const dabei = gruppe.find((t) => t.passt);
  const gelesen = unterlagen || !!dabei;
  return (
    <Vollbild label={`${fall.titel}: ${ort}`} onEscape={() => router.push("/schreibtisch?raum=eingang")}>
      {zuege === null ? (
        vor ? (
          <Freisteller bild={vor.platz} film={vor.rollt} voll={vor.voll} vorher={vor.vorher} onEnde={() => {
              setRuht(true);
              // Wagen und Name am Haus stehen kurz frei, bevor die Karte kommt: Auf Tablet und Telefon deckt sie einen Teil zu.
              setTimeout(() => setSteht(true), 1800);
            }} neben={steht}>
            {schild && (!vor.voll || ruht) && <HausSchild bild={vor.platz.img} {...schild} />}
          </Freisteller>
        ) : (
          <Szene key="haus" bild={ankunft} schild={schild && <HausSchild bild={ankunft.img} {...schild} />} />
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
        <section className={zuege === null && vor ? "gespraech gespraech--ankunft" : "gespraech"}>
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
              {vorgewaehlt === undefined && team.length > 0 && <Dabei team={team} mit={mit} onMit={setMit} sehen={gibtZuSehen(allein)} plaetze={plaetze} />}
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
                  <button type="button" className="btn btn--primary" disabled={pending} onClick={() => play({ type: "gig", gigId, travel, zuege, ...(unterwegs ? { unterwegs } : {}), ...(mit[0] ? { mit: mit[0] } : {}), ...(mit.length > 1 ? { dazu: mit.slice(1) } : {}), ...(kolonne ? { kolonne } : {}), ...(zug.length > 0 ? { wagen: zug } : {}) })}>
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

/** Wer mit hineingeht. Vorgeschlagen ist, wer sich dort auskennt. Mit der Kolonne können es mehrere sein. */
function Dabei({ team, mit, onMit, sehen, plaetze }: { team: Mitkommen[]; mit: string[]; onMit: (ids: string[]) => void; sehen: boolean; plaetze: number }) {
  const gruppe = team.filter((t) => mit.includes(t.id));
  const p = gruppe[0];
  const mehrere = plaetze > 1;
  const augen = gruppe.filter((t) => !t.still).length;
  const nutzen = !p
    ? "Allein siehst du nur, was du selbst siehst."
    : gruppe.length === 1
      ? p.still
        ? `${p.warum}.`
        : `${p.warum}. ${sehen ? "Zu zweit seht ihr einen Ort mehr." : "Läuft es gut, gibt es 1 Ruf mehr."}`
      : sehen
        ? `Gemeinsam seht ihr ${augen === 1 ? "einen Ort" : `${augen} Orte`} mehr.`
        : "Läuft es gut, gibt es 1 Ruf mehr, und alle lernen dabei.";
  return (
    <fieldset className="dabei">
      <legend>{mehrere ? `Wer kommt mit? Platz für ${plaetze}` : "Wer kommt mit?"}</legend>
      <div>
        {[...team.filter((t) => !t.sperre).slice(0, mehrere ? 7 : 5), ...(mehrere ? [] : [null])].map((t) => (
          <label key={t?.id ?? ""}>
            <input
              type={mehrere ? "checkbox" : "radio"}
              name="dabei"
              checked={t ? mit.includes(t.id) : mit.length === 0}
              disabled={mehrere && !!t && !mit.includes(t.id) && mit.length >= plaetze}
              onChange={() => onMit(!t ? [] : !mehrere ? [t.id] : mit.includes(t.id) ? mit.filter((x) => x !== t.id) : [...mit, t.id])}
            />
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
