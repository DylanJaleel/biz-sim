"use client";

import { useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { kostenText, type Anreise } from "@/lib/reise";
import type { GameAction } from "@/lib/game/types";
import { WELT } from "@/lib/welt";
import { Reise } from "./Reise";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

const NOTARIAT = { name: "Notariat", bild: WELT.notar };

interface SignButtonProps {
  action: GameAction;
  revision: number;
  /** Womit du anreist; ohne Angabe („Welt“ aus) wird direkt unterschrieben. */
  weg?: Anreise;
  /** Was auf dem Tisch liegt, z. B. der Firmenname. */
  vertrag: string;
  days: number;
  disabled?: boolean;
  children: React.ReactNode;
}

/**
 * Ein Vertrag wird nicht weggeklickt: Anreise, Tisch beim Notar, dann die
 * Unterschrift. Die Aktion läuft erst dort und wird wie immer auf dem Server
 * geprüft; die Anreise selbst kostet nichts extra.
 */
export function SignButton({ action, revision, weg, vertrag, days, disabled, children }: SignButtonProps) {
  const { play, pending, error, clearError } = usePlay(revision);
  const [schritt, setSchritt] = useState<"aus" | "reise" | "tisch">("aus");
  const zu = () => {
    setSchritt("aus");
    clearError();
  };
  return (
    <span className="action">
      <button type="button" className="btn btn--primary" disabled={disabled || pending} aria-busy={pending} onClick={() => (weg ? setSchritt("reise") : play(action))}>
        <span>{children}</span>
        <span className="btn__days">{days === 1 ? "1 Tag" : `${days} Tage`}</span>
      </button>
      {error && schritt === "aus" && (
        <span className="action__error" role="alert">
          {error}
        </span>
      )}
      {weg && schritt === "reise" && (
        <Reise
          jet={weg.jet}
          ziel={NOTARIAT}
          mittel={weg.mittel}
          zubringer={weg.zubringer}
          wagen={weg.wagen}
          kosten={kostenText(weg.mittel, weg.name)}
          unterlagen={`Der Vertrag zu ${vertrag}. Noch einmal Preis, Garantien und deinen Anteil lesen.`}
          onDone={() => setSchritt("tisch")}
        />
      )}
      {schritt === "tisch" && (
        <Vollbild label="Beim Notar" onEscape={zu}>
          <Szene bild={WELT.notar} />
          <section className="welt-tafel" aria-label="Unterschrift">
            <small>Beim Notar</small>
            <h2>{vertrag}</h2>
            <p>Der Vertrag liegt vor dir. Mit der Unterschrift gilt er.</p>
            {error && (
              <p className="action__error" role="alert">
                {error}
              </p>
            )}
            <div className="welt-tafel__tun">
              <button type="button" className="btn btn--primary" disabled={disabled || pending} aria-busy={pending} onClick={() => play(action)} autoFocus>
                {pending ? "Wird beurkundet…" : "Unterschreiben"}
              </button>
              <button type="button" className="btn" disabled={pending} onClick={zu}>
                Noch nicht
              </button>
            </div>
          </section>
        </Vollbild>
      )}
    </span>
  );
}
