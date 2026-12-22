"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { etappen, type Mittel, type Ziel } from "@/lib/reise";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

interface ReiseProps {
  ziel: Ziel;
  mittel: Mittel;
  /** Innenbild bei Zug und Flug. */
  kabine?: string;
  /** Kleine Einblendung, was die Fahrt kostet (siehe kostenText). */
  kosten: string;
  /** Briefing zum Termin, liegt unterwegs kurz daneben. */
  unterlagen?: string;
  onDone: () => void;
}

/** Nur eine Bequemlichkeit je Browser: was schon gefahren wurde, geht schneller. */
function bekannt(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * Eine Reise als kurzer Film im Vollbild: ein paar Szenen, dann `onDone`.
 * Alles überspringbar; bekannte Strecken sind nach dem ersten Mal kürzer.
 * Wird erst nach einem Klick eingeblendet, also nie auf dem Server.
 */
export function Reise({ ziel, mittel, kabine, kosten, unterlagen, onDone }: ReiseProps) {
  const key = `reise:${mittel}:${ziel.name}`;
  const [kennt] = useState(() => bekannt(key));
  const szenen = useMemo(() => etappen(mittel, ziel, kennt, kabine), [mittel, ziel, kennt, kabine]);
  const [i, setI] = useState(0);
  const fertig = useRef(false);
  const etappe = szenen[Math.min(i, szenen.length - 1)];

  const ende = useCallback(() => {
    if (fertig.current) return;
    fertig.current = true;
    try {
      window.localStorage.setItem(key, "1");
    } catch {}
    onDone();
  }, [key, onDone]);

  useEffect(() => {
    const timer = setTimeout(() => (i < szenen.length - 1 ? setI(i + 1) : ende()), etappe?.ms ?? 0);
    return () => clearTimeout(timer);
  }, [i, szenen.length, etappe?.ms, ende]);

  if (!etappe) return null;

  return (
    <Vollbild label={`Unterwegs nach: ${ziel.name}`} onEscape={ende}>
      <Szene key={i} bild={etappe.bild} />
      <p className="reise__kosten">{kosten}</p>
      {etappe.unterlagen && unterlagen && (
        <aside className="reise__akte" aria-label="Unterlagen">
          <small>Unterlagen</small>
          <p>{unterlagen}</p>
        </aside>
      )}
      <div className="reise__leiste">
        <b aria-live="polite">{etappe.text}</b>
        <span className="reise__punkte" aria-hidden="true">
          {szenen.map((_, n) => (
            <i key={n} className={n <= i ? "is-on" : undefined} />
          ))}
        </span>
        <button type="button" className="gbtn" onClick={ende} autoFocus>
          Überspringen
        </button>
      </div>
    </Vollbild>
  );
}
