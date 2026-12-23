"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { etappen, type Mittel, type Ziel } from "@/lib/reise";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

interface ReiseProps {
  ziel: Ziel;
  mittel: Mittel;
  /** Der Wagen, den du selbst fährst: Er fährt vorbei. */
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
  /** Was unterwegs auf Telefon oder Laptop passiert. So lange fährt der Wagen weiter. */
  children?: React.ReactNode;
}

/**
 * Eine Reise als kurzer Film im Vollbild: ein paar Szenen, dann `onDone`.
 * Ein Tipp aufs Bild springt zur nächsten Szene, „Überspringen“ ans Ziel.
 * Wird erst nach einem Klick eingeblendet, also nie auf dem Server.
 */
export function Reise({ ziel, mittel, wagen, jet, fern, kosten, unterlagen, onDone, children }: ReiseProps) {
  const szenen = useMemo(() => etappen(mittel, ziel, wagen, jet, fern), [mittel, ziel, wagen, jet, fern]);
  const [i, setI] = useState(0);
  const fertig = useRef(false);
  const etappe = szenen[Math.min(i, szenen.length - 1)];

  const ende = useCallback(() => {
    if (fertig.current) return;
    fertig.current = true;
    onDone();
  }, [onDone]);

  const weiter = useCallback(() => (i < szenen.length - 1 ? setI(i + 1) : ende()), [i, szenen.length, ende]);

  const beschaeftigt = Boolean(etappe?.unterlagen && children);
  useEffect(() => {
    if (beschaeftigt) return;
    const timer = setTimeout(weiter, etappe?.ms ?? 0);
    return () => clearTimeout(timer);
  }, [weiter, etappe?.ms, beschaeftigt]);

  if (!etappe) return <Vollbild label={`Unterwegs nach: ${ziel.name}`} onEscape={ende}>{null}</Vollbild>;
  const danach = szenen[i + 1]?.bild;

  return (
    <Vollbild label={`Unterwegs nach: ${ziel.name}`} onEscape={ende}>
      <Szene key={i} bild={etappe.bild} schleife={beschaeftigt} />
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
      {!beschaeftigt && <button type="button" className="reise__weiter" onClick={weiter} tabIndex={-1} aria-hidden="true" />}
      <p className="reise__kosten">{kosten}</p>
      {beschaeftigt && children}
      {etappe.unterlagen && unterlagen && !beschaeftigt && (
        <aside className="reise__akte" aria-label="Unterlagen">
          <small>Unterlagen</small>
          <p>{unterlagen}</p>
        </aside>
      )}
      <div className={beschaeftigt ? "reise__leiste reise__leiste--leise" : "reise__leiste"}>
        <b aria-live="polite">{etappe.text}</b>
        <span className="reise__punkte" aria-hidden="true">
          {szenen.map((_, n) => (
            <i key={n} className={n <= i ? "is-on" : undefined} />
          ))}
        </span>
        <button type="button" className="gbtn" onClick={ende} autoFocus={!beschaeftigt}>
          Überspringen
        </button>
      </div>
    </Vollbild>
  );
}
