"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Mitkommen } from "@/lib/game/begleitung";
import { vorfahrtBilder, type Vorfahrt } from "@/lib/vorfeld";
import { aufstellung, kulisse } from "@/lib/aufstellung";
import { Aufstellung } from "@/components/welt/Aufstellung";
import { Filmfolge } from "@/components/welt/Freisteller";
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
  /** Was für so viele Leute am Ziel zusätzlich bereitsteht. */
  amZiel: (leute: number) => string | null;
  /** Die Kennungen aller, die mitkommen. */
  onAbflug: (mit: string[]) => void;
}

type Schritt = "vorfahrt" | "reihe" | "tuer" | "wahl" | "rein";
const TEXT: Record<Schritt, string> = { vorfahrt: "Dein Wagen rollt aufs Vorfeld", reihe: "Deine Wagen an der Maschine", tuer: "Die Tür geht auf", wahl: "Wer steigt mit ein?", rein: "Einsteigen" };

/** Vorfahrt, offene Tür, Begleitung, Einsteigen. Ein Tipp aufs Bild geht einen Schritt weiter. */
export function Vorfeld({ fahrt, kosten, team, nutzen, plaetze, amZiel, onAbflug }: Props) {
  const b = useMemo(() => vorfahrtBilder(fahrt), [fahrt]);
  // Vorfahrt und Tür laufen in einer Fläche, damit der Schnitt nicht springt.
  // Fahren mehrere Wagen vor, zeigt jeder kurz, dass er kommt; deiner ist der letzte, aus ihm steigst du aus.
  const folge = useMemo(() => [...b.zug.map((film) => ({ bild: b.platz, film, bis: 2.2 })), ...(b.rollt ? [{ bild: b.platz, film: b.rollt }] : []), ...(b.tuerFilm ? [{ bild: b.blick, film: b.tuerFilm }] : [])], [b]);
  const [wagen, setWagen] = useState(0);
  const waehlen = team.length > 0;
  // Kommst du mit mehreren Wagen, siehst du sie danach alle zusammen vor der Maschine.
  const alle = [fahrt.wagen, ...(fahrt.zug ?? [])];
  const reihe = (fahrt.zug?.length ?? 0) > 0 && kulisse(fahrt.maschine) !== undefined && aufstellung(alle).length > 1;
  const [schritt, setSchritt] = useState<Schritt>(b.rollt ? "vorfahrt" : reihe ? "reihe" : b.tuerFilm ? "tuer" : waehlen ? "wahl" : "rein");
  const [mit, setMit] = useState<string[]>([]);
  const nachTuer = useCallback(() => setSchritt(waehlen ? "wahl" : "rein"), [waehlen]);
  const zurTuer = useCallback(() => setSchritt(b.tuerFilm ? "tuer" : waehlen ? "wahl" : "rein"), [b.tuerFilm, waehlen]);
  const nachVorfahrt = useCallback(() => (reihe ? setSchritt("reihe") : zurTuer()), [reihe, zurTuer]);
  useEffect(() => {
    if (schritt !== "reihe") return;
    const t = setTimeout(zurTuer, 3600);
    return () => clearTimeout(t);
  }, [schritt, zurTuer]);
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
        <Filmfolge folge={folge} stelle={schritt === "tuer" ? folge.length - 1 : wagen} onEnde={schritt === "vorfahrt" && wagen < b.zug.length ? () => setWagen(wagen + 1) : schritt === "vorfahrt" ? nachVorfahrt : nachTuer} />
      )}
      {/* Schon während der Vorfahrt da, damit alle Bilder geladen sind, wenn die Reihe erscheint. */}
      {reihe && (schritt === "vorfahrt" || schritt === "reihe") && (
        <div hidden={schritt !== "reihe"}>
          <Aufstellung ort={fahrt.maschine} wagen={alle} voll alt={`Deine ${alle.length} Wagen vor der Maschine`} />
        </div>
      )}
      {(schritt === "wahl" || schritt === "rein") && (
        <div className={schritt === "rein" ? "einstieg is-rein" : "einstieg"}>
          <Szene bild={b.blick} fahrt={false} />
        </div>
      )}
      {schritt === "wahl" ? (
        <section className="mitflug" aria-label="Begleitung">
          <h2>{TEXT.wahl}</h2>
          <p>{nutzen}</p>
          <ul>
            {team.map((t) => (
              <li key={t.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={mit.includes(t.id)}
                    disabled={plaetze > 1 && !mit.includes(t.id) && mit.length >= plaetze}
                    onChange={() => setMit(mit.includes(t.id) ? mit.filter((x) => x !== t.id) : plaetze > 1 ? [...mit, t.id] : [t.id])}
                  />
                  <span>
                    <b>{t.name}</b>
                    {t.warum}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mitflug__los">
            {amZiel(mit.length) && <p>{amZiel(mit.length)}</p>}
            <button type="button" className="btn btn--primary" onClick={() => einsteigen(mit)}>
              {mit.length > 0 ? `Mit ${mit.length === 1 ? "einer Person" : `${mit.length} Leuten`} fliegen` : "Allein fliegen"}
            </button>
          </div>
        </section>
      ) : (
        <>
          <button type="button" className="reise__weiter" onClick={schritt === "vorfahrt" ? nachVorfahrt : schritt === "reihe" ? zurTuer : schritt === "tuer" ? nachTuer : () => onAbflug(mit)} tabIndex={-1} aria-hidden="true" />
          <p className="reise__kosten">{kosten}</p>
          <div className="reise__leiste">
            <b aria-live="polite">{schritt === "vorfahrt" && (b.zug.length > 0 || fahrt.wagen.startsWith("kolonne")) ? "Deine Kolonne rollt aufs Vorfeld" : TEXT[schritt]}</b>
            <button type="button" className="gbtn" onClick={() => (schritt === "rein" ? onAbflug(mit) : waehlen ? setSchritt("wahl") : onAbflug([]))} autoFocus>
              Überspringen
            </button>
          </div>
        </>
      )}
    </Vollbild>
  );
}
