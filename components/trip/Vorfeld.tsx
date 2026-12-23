"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Figur } from "@/lib/game/fall-regeln";
import { vorfahrtBilder, type Vorfahrt } from "@/lib/vorfeld";
import { Freisteller } from "@/components/welt/Freisteller";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";

export interface Begleitung {
  id: string;
  name: string;
  /** Was die Person besonders gut kann. */
  kann: string;
  figur: Figur;
}

interface Props {
  fahrt: Vorfahrt;
  /** Name der Maschine und was der Flug kostet. */
  kosten: string;
  team: Begleitung[];
  /** Was es bringt, zu zweit zu fliegen. */
  nutzen: string;
  /** `mit` ist die Kennung der Begleitung oder leer. */
  onAbflug: (mit: string) => void;
}

type Schritt = "vorfahrt" | "tuer" | "wahl" | "rein";
const TEXT: Record<Schritt, string> = { vorfahrt: "Dein Wagen rollt aufs Vorfeld", tuer: "Die Tür geht auf", wahl: "Wer steigt mit ein?", rein: "Einsteigen" };

/** Vorfahrt, offene Tür, Begleitung, Einsteigen. Ein Tipp aufs Bild geht einen Schritt weiter. */
export function Vorfeld({ fahrt, kosten, team, nutzen, onAbflug }: Props) {
  const b = useMemo(() => vorfahrtBilder(fahrt), [fahrt]);
  const waehlen = team.length > 0;
  const [schritt, setSchritt] = useState<Schritt>(b.rollt ? "vorfahrt" : b.tuerFilm ? "tuer" : waehlen ? "wahl" : "rein");
  const [mit, setMit] = useState("");
  const nachTuer = useCallback(() => setSchritt(waehlen ? "wahl" : "rein"), [waehlen]);
  const zurTuer = useCallback(() => setSchritt("tuer"), []);
  const einsteigen = (id: string) => {
    setMit(id);
    setSchritt("rein");
  };
  useEffect(() => {
    if (schritt !== "rein") return;
    const t = setTimeout(() => onAbflug(mit), 1500);
    return () => clearTimeout(t);
  }, [schritt, mit, onAbflug]);

  return (
    <Vollbild label="Auf dem Vorfeld" onEscape={() => (schritt === "wahl" || !waehlen ? onAbflug("") : setSchritt("wahl"))}>
      {schritt === "vorfahrt" && b.rollt && <Freisteller key="v" bild={b.platz} film={b.rollt} onEnde={zurTuer} />}
      {schritt === "tuer" && b.tuerFilm && <Freisteller key="t" bild={b.blick} film={b.tuerFilm} onEnde={nachTuer} />}
      {(schritt === "wahl" || schritt === "rein") && (
        <div className={schritt === "rein" ? "einstieg is-rein" : "einstieg"}>
          <Szene bild={b.blick} fahrt={false} />
        </div>
      )}
      {schritt === "vorfahrt" && (
        // Was gleich kommt, lädt schon mit.
        <div hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
          <img src={b.blick.img} alt="" />
          <video src={b.tuerFilm} preload="auto" muted />
        </div>
      )}
      {schritt === "wahl" ? (
        <>
          <ul className="empfang" aria-label="Wer steigt mit ein?">
            {team.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => einsteigen(t.id)}>
                  <Mensch id={t.figur} laune={0} className="empfang__mensch" />
                  <b>{t.name}</b>
                  <span>{t.kann}</span>
                </button>
              </li>
            ))}
          </ul>
          <section className="tischrede vorfeld__frage" aria-label="Begleitung">
            <p>{nutzen}</p>
            <h2>{TEXT.wahl}</h2>
            <button type="button" className="btn" onClick={() => einsteigen("")}>
              Allein fliegen
            </button>
          </section>
        </>
      ) : (
        <>
          <button type="button" className="reise__weiter" onClick={schritt === "vorfahrt" ? zurTuer : schritt === "tuer" ? nachTuer : () => onAbflug(mit)} tabIndex={-1} aria-hidden="true" />
          <p className="reise__kosten">{kosten}</p>
          <div className="reise__leiste">
            <b aria-live="polite">{TEXT[schritt]}</b>
            <button type="button" className="gbtn" onClick={() => (schritt === "rein" ? onAbflug(mit) : waehlen ? setSchritt("wahl") : onAbflug(""))} autoFocus>
              Überspringen
            </button>
          </div>
        </>
      )}
    </Vollbild>
  );
}
