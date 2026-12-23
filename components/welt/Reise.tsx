"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { etappen, type Mittel, type Ziel } from "@/lib/reise";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

interface ReiseProps {
  ziel: Ziel;
  mittel: Mittel;
  /** Wer dich zum Jet bringt. */
  zubringer?: "car" | "chauffeur";
  /** Der Wagen, den du selbst fährst: sein Cockpit ist zu sehen. */
  wagen?: string;
  /** Welcher Jet dich fliegt. */
  jet?: string;
  /** Auf einen anderen Kontinent. */
  fern?: boolean;
  /** Kleine Einblendung, was die Fahrt kostet (siehe kostenText). */
  kosten: string;
  /** Briefing zum Termin, liegt unterwegs kurz daneben. */
  unterlagen?: string;
  onDone: () => void;
}

/**
 * Eine Reise als kurzer Film im Vollbild: ein paar Szenen, dann `onDone`.
 * Ein Tipp aufs Bild springt zur nächsten Szene, „Überspringen“ ans Ziel.
 * Wird erst nach einem Klick eingeblendet, also nie auf dem Server.
 */
export function Reise({ ziel, mittel, zubringer, wagen, jet, fern, kosten, unterlagen, onDone }: ReiseProps) {
  const szenen = useMemo(() => etappen(mittel, ziel, zubringer, wagen, jet, fern), [mittel, ziel, zubringer, wagen, jet, fern]);
  const [i, setI] = useState(0);
  const fertig = useRef(false);
  const etappe = szenen[Math.min(i, szenen.length - 1)];

  const ende = useCallback(() => {
    if (fertig.current) return;
    fertig.current = true;
    onDone();
  }, [onDone]);

  const weiter = useCallback(() => (i < szenen.length - 1 ? setI(i + 1) : ende()), [i, szenen.length, ende]);

  useEffect(() => {
    const timer = setTimeout(weiter, etappe?.ms ?? 0);
    return () => clearTimeout(timer);
  }, [weiter, etappe?.ms]);

  if (!etappe) return null;
  const danach = szenen[i + 1]?.bild;

  return (
    <Vollbild label={`Unterwegs nach: ${ziel.name}`} onEscape={ende}>
      <Szene key={i} bild={etappe.bild} />
      {danach && (
        // Die nächste Szene lädt schon mit, damit der Schnitt ohne Lücke kommt.
        <div hidden key={danach.img}>
          {/* eslint-disable @next/next/no-img-element -- static, pre-sized WebP */}
          <img src={danach.img} alt="" />
          {danach.draussen && <img src={danach.draussen.img} alt="" />}
          {/* eslint-enable @next/next/no-img-element */}
          {danach.clip && <video src={danach.clip} preload="auto" muted />}
        </div>
      )}
      <button type="button" className="reise__weiter" onClick={weiter} tabIndex={-1} aria-hidden="true" />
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
