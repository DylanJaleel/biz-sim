"use client";

import { useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { kostenText, type Anreise } from "@/lib/reise";
import type { GameAction } from "@/lib/game/types";
import { WELT } from "@/lib/welt";
import type { Absatz, KlauselId } from "@/lib/game/urkunde-regeln";
import { Reise } from "./Reise";
import { Szene } from "./Szene";
import { Urkunde } from "./Urkunde";
import { Vollbild } from "./Vollbild";

const NOTARIAT = { name: "Notariat", bild: WELT.notar };

interface SignButtonProps {
  action: GameAction;
  revision: number;
  /** Womit du anreist; ohne Angabe („Welt“ aus) wird direkt unterschrieben. */
  weg?: Anreise;
  /** Die Absätze der Urkunde: Wer unterschreibt, hat sie vor sich und kann nachfragen. */
  urkunde?: Absatz[];
  /** Was auf dem Tisch liegt, z. B. der Firmenname. */
  vertrag: string;
  days: number;
  disabled?: boolean;
  children: React.ReactNode;
}

/**
 * Ein Vertrag wird nicht weggeklickt: Anreise, Tisch beim Notar, dann die
 * Unterschrift. Die Aktion läuft erst dort und wird wie immer auf dem Server
 * geprüft. Wer weit weg wohnt, zahlt auch die Reise zum Notar.
 */
export function SignButton({ action, revision, weg, urkunde, vertrag, days, disabled, children }: SignButtonProps) {
  const { play, pending, error, clearError } = usePlay(revision);
  const [schritt, setSchritt] = useState<"aus" | "reise" | "tisch">("aus");
  const [gefragt, setGefragt] = useState<KlauselId[]>([]);
  const zu = () => {
    setSchritt("aus");
    clearError();
  };
  const tage = days + (weg?.tage ?? 0);
  return (
    <span className="action">
      <button type="button" className="btn btn--primary" disabled={disabled || pending} aria-busy={pending} onClick={() => (weg ? setSchritt("reise") : play(action))}>
        <span>{children}</span>
        <span className="btn__days">{tage === 1 ? "1 Tag" : `${tage} Tage`}</span>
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
          kosten={kostenText(weg.mittel, weg.name, weg.kosten)}
          km={weg.km}
          von={weg.von}
          unterlagen={`Der Vertrag zu ${vertrag}. Noch einmal Preis, Garantien und deinen Anteil lesen.`}
          onDone={() => setSchritt("tisch")}
        />
      )}
      {schritt === "tisch" && (
        <Vollbild label="Beim Notar" onEscape={zu}>
          <Szene bild={WELT.notar} />
          <section className={urkunde ? "welt-tafel urkunde" : "welt-tafel"} aria-label="Unterschrift">
            <small>Beim Notar</small>
            <h2>{vertrag}</h2>
            {urkunde ? (
              <Urkunde absaetze={urkunde} gefragt={gefragt} onFragen={(id) => setGefragt((g) => [...g, id])} />
            ) : (
              <p>Der Vertrag liegt vor dir. Mit der Unterschrift gilt er.</p>
            )}
            {error && (
              <p className="action__error" role="alert">
                {error}
              </p>
            )}
            <div className="welt-tafel__tun">
              <button
                type="button"
                className="btn btn--primary"
                disabled={disabled || pending}
                aria-busy={pending}
                onClick={() => play(urkunde && action.type === "acquire" ? { ...action, gefragt } : action)}
                autoFocus={!urkunde}
              >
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
