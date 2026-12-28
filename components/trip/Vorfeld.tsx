"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Mitkommen } from "@/lib/game/begleitung";
import { vorfahrtBilder, type Vorfahrt } from "@/lib/vorfeld";
import { Filmfolge } from "@/components/welt/Freisteller";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";

interface Props {
  fahrt: Vorfahrt;
  /** Name der Maschine und was der Flug kostet. */
  kosten: string;
  /** Wer Zeit hat, die passende Person zuerst. */
  team: Mitkommen[];
  /** Was es bringt, zu zweit zu fliegen. */
  nutzen: string;
  /** So viele Leute haben Platz; mit der Kolonne mehr als einer. */
  plaetze: number;
  /** Die Kennungen aller, die mitkommen. */
  onAbflug: (mit: string[]) => void;
}

type Schritt = "vorfahrt" | "tuer" | "wahl" | "rein";
const TEXT: Record<Schritt, string> = { vorfahrt: "Dein Wagen rollt aufs Vorfeld", tuer: "Die Tür geht auf", wahl: "Wer steigt mit ein?", rein: "Einsteigen" };

/** Vorfahrt, offene Tür, Begleitung, Einsteigen. Ein Tipp aufs Bild geht einen Schritt weiter. */
export function Vorfeld({ fahrt, kosten, team, nutzen, plaetze, onAbflug }: Props) {
  const b = useMemo(() => vorfahrtBilder(fahrt), [fahrt]);
  // Vorfahrt und Tür laufen in einer Fläche, damit der Schnitt nicht springt.
  const folge = useMemo(() => [...(b.rollt ? [{ bild: b.platz, film: b.rollt }] : []), ...(b.tuerFilm ? [{ bild: b.blick, film: b.tuerFilm }] : [])], [b]);
  const waehlen = team.length > 0;
  const [schritt, setSchritt] = useState<Schritt>(b.rollt ? "vorfahrt" : b.tuerFilm ? "tuer" : waehlen ? "wahl" : "rein");
  const [mit, setMit] = useState<string[]>([]);
  const nachTuer = useCallback(() => setSchritt(waehlen ? "wahl" : "rein"), [waehlen]);
  const zurTuer = useCallback(() => setSchritt("tuer"), []);
  const einsteigen = (ids: string[]) => {
    setMit(ids);
    setSchritt("rein");
  };
  useEffect(() => {
    if (schritt !== "rein") return;
    const t = setTimeout(() => onAbflug(mit), 1500);
    return () => clearTimeout(t);
  }, [schritt, mit, onAbflug]);

  return (
    <Vollbild label="Auf dem Vorfeld" onEscape={() => (schritt === "wahl" || !waehlen ? onAbflug([]) : setSchritt("wahl"))}>
      {(schritt === "vorfahrt" || schritt === "tuer") && folge.length > 0 && (
        <Filmfolge folge={folge} stelle={schritt === "tuer" ? folge.length - 1 : 0} onEnde={schritt === "vorfahrt" && b.tuerFilm ? zurTuer : nachTuer} />
      )}
      {(schritt === "wahl" || schritt === "rein") && (
        <div className={schritt === "rein" ? "einstieg is-rein" : "einstieg"}>
          <Szene bild={b.blick} fahrt={false} />
        </div>
      )}
      {schritt === "wahl" ? (
        <>
          <ul className="empfang" aria-label="Wer steigt mit ein?">
            {team.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  {...(plaetze > 1 ? { "aria-pressed": mit.includes(t.id) } : {})}
                  disabled={plaetze > 1 && !mit.includes(t.id) && mit.length >= plaetze}
                  onClick={() => (plaetze > 1 ? setMit(mit.includes(t.id) ? mit.filter((x) => x !== t.id) : [...mit, t.id]) : einsteigen([t.id]))}
                >
                  <Mensch id={t.figur} laune={0} className="empfang__mensch" />
                  <b>{t.name}</b>
                  <span>{t.warum}</span>
                </button>
              </li>
            ))}
          </ul>
          <section className="tischrede vorfeld__frage" aria-label="Begleitung">
            <p>{nutzen}</p>
            <h2>{TEXT.wahl}</h2>
            <button type="button" className={mit.length > 0 ? "btn btn--primary" : "btn"} onClick={() => einsteigen(mit)}>
              {mit.length > 0 ? `Mit ${mit.length === 1 ? "einer Person" : `${mit.length} Leuten`} fliegen` : "Allein fliegen"}
            </button>
          </section>
        </>
      ) : (
        <>
          <button type="button" className="reise__weiter" onClick={schritt === "vorfahrt" ? zurTuer : schritt === "tuer" ? nachTuer : () => onAbflug(mit)} tabIndex={-1} aria-hidden="true" />
          <p className="reise__kosten">{kosten}</p>
          <div className="reise__leiste">
            <b aria-live="polite">{schritt === "vorfahrt" && plaetze > 1 ? "Deine Kolonne rollt aufs Vorfeld" : TEXT[schritt]}</b>
            <button type="button" className="gbtn" onClick={() => (schritt === "rein" ? onAbflug(mit) : waehlen ? setSchritt("wahl") : onAbflug([]))} autoFocus>
              Überspringen
            </button>
          </div>
        </>
      )}
    </Vollbild>
  );
}
