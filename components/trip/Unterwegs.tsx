"use client";

import { useState } from "react";
import type { Unterwegs as Anlass } from "@/lib/game/unterwegs";
import { Verlauf } from "./Verlauf";

/** Was oben steht und wie die Knöpfe heißen: ablehnen, annehmen, beenden. */
const ART = {
  anruf: ["ruft an", "Ablehnen", "Annehmen", "Auflegen"],
  mail: ["Neue Mail", "Später", "Öffnen", "Zuklappen"],
  nachricht: ["Neue Nachricht", "Später", "Öffnen", "Einstecken"],
  persoenlich: ["spricht dich an", "Jetzt nicht", "Zuhören", "Weiterfahren"],
} as const;

/** Telefon oder Laptop auf der Fahrt: Jemand braucht dich, und die Antwort wirkt. */
export function Unterwegs({ anlass, onFertig }: { anlass: Anlass; onFertig: (zuege?: number[]) => void }) {
  const [zuege, setZuege] = useState<number[] | null>(null);
  const p = anlass.person;
  const [art, ab, an, ende] = ART[anlass.medium];
  return (
    <aside className={`geraet geraet--${anlass.medium === "mail" ? "laptop" : "telefon"}`} aria-label={`${p.name}: ${art}`}>
      <header className="geraet__kopf">
        {anlass.medium !== "mail" && (
          <i className="geraet__bild" style={{ backgroundImage: `url(/welt/leute/${p.figur}-neutral.webp)` }} />
        )}
        <div>
          <small>{art}</small>
          <b>{p.name}</b>
          <span>{p.rolle}</span>
        </div>
      </header>
      {zuege === null ? (
        <>
          <p>{anlass.lage}</p>
          <div className="geraet__tasten">
            <button type="button" className="geraet__ab" onClick={() => onFertig()}>
              {ab}
            </button>
            <button type="button" className="geraet__an" onClick={() => setZuege([])} autoFocus>
              {an}
            </button>
          </div>
        </>
      ) : (
        <Verlauf
          fall={anlass}
          zuege={zuege}
          onZug={setZuege}
          frei={0}
          gelesen={false}
          ende={
            <button type="button" className="btn btn--primary" onClick={() => onFertig(zuege)}>
              {ende}
            </button>
          }
        />
      )}
    </aside>
  );
}
