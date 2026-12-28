"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { etappen, type Mittel, type Ziel } from "@/lib/reise";
import type { Figur } from "@/lib/game/fall-regeln";
import { mitBegleitung } from "@/lib/welt";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

interface ReiseProps {
  ziel: Ziel;
  mittel: Mittel;
  /** Welcher Jet dich fliegt. */
  jet?: string;
  /** Auf einen anderen Kontinent. */
  fern?: boolean;
  /** Entfernung: Je weiter, desto länger dauert die Fahrt. */
  km?: number;
  /** Wo es losgeht. */
  von?: string;
  /** Dein eigener Jet mit deinem Zeichen am Leitwerk. */
  zeichen?: boolean;
  /** Zum ersten Mal dorthin: Die Strecke lässt sich nicht abkürzen. */
  neu?: boolean;
  /** Kleine Einblendung, was die Fahrt kostet (siehe kostenText). */
  kosten: string;
  /** Wer mitfliegt: sitzt dir in der Kabine gegenüber. */
  begleitung?: { name: string; figur: Figur };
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
export function Reise({ ziel, mittel, jet, fern, km, von, neu, zeichen, kosten, begleitung, unterlagen, onDone, children }: ReiseProps) {
  const szenen = useMemo(() => etappen(mittel, ziel, jet, fern, km, neu === false, zeichen), [mittel, ziel, jet, fern, km, neu, zeichen]);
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

  // Unterwegs bei der ersten Reise dorthin; was sich gerade meldet, hat Vorrang.
  const fest = Boolean(neu && etappe?.unterlagen && !beschaeftigt);
  if (!etappe) return <Vollbild label={`Unterwegs nach: ${ziel.name}`} onEscape={ende}>{null}</Vollbild>;
  const danach = szenen[i + 1] && mitBegleitung(szenen[i + 1].bild, begleitung?.figur);

  return (
    <Vollbild label={`Unterwegs nach: ${ziel.name}`} onEscape={ende}>
      <Szene key={i} bild={mitBegleitung(etappe.bild, begleitung?.figur, begleitung?.name)} schleife={beschaeftigt} flug={{ text: ziel.name.includes(", ") ? `nach ${ziel.name.split(", ").at(-1)}` : `zum ${ziel.name}`, km }} />
      {danach && (
        // Die nächste Szene lädt schon mit, damit der Schnitt ohne Lücke kommt.
        <div hidden key={danach.img}>
          {/* eslint-disable @next/next/no-img-element -- static, pre-sized WebP */}
          <img src={danach.img} alt="" />
          {danach.sitz && <img src={danach.sitz.img} alt="" />}
          {danach.rahmen && <img src={danach.rahmen} alt="" />}
          {danach.draussen && <img src={danach.draussen.img} alt="" />}
          {/* eslint-enable @next/next/no-img-element */}
          {danach.aussicht && <video src={danach.aussicht.film} preload="auto" muted />}
          {danach.clip && <video src={danach.clip} preload="auto" muted />}
        </div>
      )}
      {!beschaeftigt && !fest && <button type="button" className="reise__weiter" onClick={weiter} tabIndex={-1} aria-hidden="true" />}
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
        {etappe.unterlagen && km && von ? (
          <span className="reise__strecke">
            {von}
            <i key={String(beschaeftigt)} aria-hidden="true" style={{ animationDuration: `${etappe.ms}ms`, animationPlayState: beschaeftigt ? "paused" : "running" }} />
            {km.toLocaleString("de-DE")} km
          </span>
        ) : (
          <span className="reise__punkte" aria-hidden="true">
            {szenen.map((_, n) => (
              <i key={n} className={n <= i ? "is-on" : undefined} />
            ))}
          </span>
        )}
        {fest ? (
          <small>Erste Reise dorthin</small>
        ) : (
          <button type="button" className="gbtn" onClick={neu && szenen.slice(i + 1).some((e) => e.unterlagen) ? weiter : ende} autoFocus={!beschaeftigt}>
            Überspringen
          </button>
        )}
      </div>
    </Vollbild>
  );
}
