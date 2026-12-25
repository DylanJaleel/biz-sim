"use client";

import { usePlay } from "@/components/game/usePlay";
import { eur } from "@/components/game/format";

/** Privat oder über eine Holding: wer Operating Partner, Assistenz und Pressestelle bezahlt. */
export function Lohnzahler({ revision, jetzt, kosten, privat, holdings }: { revision: number; jetzt: string; kosten: number; privat: number; holdings: { id: string; name: string; geld: number }[] }) {
  const { play, pending, error } = usePlay(revision);
  const wahl = [{ id: "p", name: "Du privat", geld: Math.max(0, privat) }, ...holdings];
  return (
    <div className="lohn">
      <p>
        Operating Partner, Assistenz und Pressestelle kosten {eur(kosten)} im Monat. Sie arbeiten für deine Firmen, also darf eine Holding sie bezahlen. Dort sind die Gehälter Betriebskosten und senken ihre Steuer.
        Fahrer und Hauspersonal bleiben privat.
      </p>
      <div className="lohn__wahl" role="group" aria-label="Wer bezahlt">
        {wahl.map((w) => {
          const monate = Math.floor(w.geld / Math.max(1, kosten));
          return (
            <button key={w.id} type="button" aria-pressed={w.id === jetzt} disabled={pending || w.id === jetzt} onClick={() => play({ type: "privat", move: "lohn", holdingId: w.id })}>
              <b>{w.name}</b>
              <span>{eur(w.geld)} auf dem Konto</span>
              <small>{monate >= 120 ? "Reicht über zehn Jahre" : monate === 0 ? "Reicht keinen Monat" : `Reicht ${monate === 1 ? "einen Monat" : `${monate} Monate`}`}</small>
            </button>
          );
        })}
      </div>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
