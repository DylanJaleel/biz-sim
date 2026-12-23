"use client";

import { useEffect, useRef, useState } from "react";
import { offen, spiele, type Fall, type Knoten, type Wirkung } from "@/lib/game/fall-regeln";
import type { Delta } from "@/lib/game/types";

const vorzeichen = (v: number) => (v > 0 ? "+" : "−") + Math.abs(v).toLocaleString("de-DE");

const firma = (d: Delta): { text: string; gut: boolean }[] => {
  const f: { text: string; gut: boolean }[] = [];
  if (d.cash) f.push({ text: `Firmenkasse ${vorzeichen(d.cash)} €`, gut: d.cash > 0 });
  if (d.revenuePct) f.push({ text: `Umsatz ${vorzeichen(Math.round(d.revenuePct * 1000) / 10)} %`, gut: d.revenuePct > 0 });
  if (d.grossMargin) f.push({ text: `Marge ${vorzeichen(Math.round(d.grossMargin * 1000) / 10)} Punkte`, gut: d.grossMargin > 0 });
  if (d.opex) f.push({ text: `Kosten im Monat ${vorzeichen(d.opex)} €`, gut: d.opex < 0 });
  if (d.trust) f.push({ text: `Vertrauen ${vorzeichen(d.trust)}`, gut: d.trust > 0 });
  if (d.morale) f.push({ text: `Stimmung ${vorzeichen(d.morale)}`, gut: d.morale > 0 });
  const achsen = Object.values(d.axes ?? {}).reduce((a: number, v) => a + (v ?? 0), 0);
  if (achsen) f.push({ text: achsen > 0 ? "Firma wird stärker" : "Firma wird schwächer", gut: achsen > 0 });
  return f;
};


/** Was der letzte Zug sofort bewegt hat. */
function folgen(w: Wirkung | undefined): { text: string; gut: boolean | null }[] {
  if (!w) return [];
  const f: { text: string; gut: boolean | null }[] = [];
  if (w.honorar) f.push({ text: `Honorar ${vorzeichen(Math.round(w.honorar * 100))} %`, gut: w.honorar > 0 });
  if (w.ruf) f.push({ text: `Ruf ${vorzeichen(w.ruf)}`, gut: w.ruf > 0 });
  if (w.waerme) f.push({ text: `Beziehung ${vorzeichen(w.waerme)}`, gut: w.waerme > 0 });
  if (w.tage) f.push({ text: w.tage > 0 ? "1 Tag länger" : "1 Tag früher fertig", gut: w.tage < 0 });
  if (w.jetzt) f.push(...firma(w.jetzt));
  if (w.spaeter) f.push({ text: "Das wird Folgen haben", gut: null });
  return f;
}

interface VerlaufProps {
  fall: Fall;
  zuege: number[];
  onZug: (zuege: number[]) => void;
  frei: number;
  gelesen: boolean;
  /** Was am Ende steht: der Knopf zum Gehen. */
  ende: React.ReactNode;
}

/** Ein Gespräch Zug um Zug: was gesagt wurde, was es bewirkt hat, was du jetzt tun kannst. */
export function Verlauf({ fall, zuege, onZug, frei, gelesen, ende }: VerlaufProps) {
  const oben = useRef<HTMLDivElement>(null);
  const stand = spiele(fall, zuege, gelesen);
  const letzte = stand.verlauf.at(-1);
  const davor = stand.verlauf.at(-2);
  const n = zuege.length;
  // Nach einem Gesprächszug zeigen, was er bewirkt hat; beim Umsehen gibt es nichts zu zeigen.
  const bewegt = letzte?.wer === "person" ? folgen(stand.wirkungen.at(-1)) : [];

  useEffect(() => {
    oben.current?.parentElement?.scrollTo(0, 0);
    oben.current?.focus({ preventScroll: true });
  }, [n]);

  return (
    <div className="verlauf" ref={oben} tabIndex={-1} aria-live="polite">
      {letzte && (
        <div className="gespraech__antwort">
          {davor?.wer === "du" && letzte.wer === "person" && <p className="gespraech__du">{davor.text}</p>}
          <p>{letzte.text}</p>
          {bewegt.length > 0 && (
            <ul className="gespraech__folgen">
              {bewegt.map((f) => (
                <li key={f.text} className={f.gut === null ? "" : f.gut ? "is-gut" : "is-schlecht"}>
                  {f.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {stand.knoten ? <Zug key={n} k={stand.knoten} merkt={stand.merkt} gesehen={stand.gesehen} frei={frei} onZug={(z) => onZug([...zuege, z])} /> : ende}
    </div>
  );
}

function Zug({ k, merkt, gesehen, frei, onZug }: { k: Knoten; merkt: string[]; gesehen: number[]; frei: number; onZug: (z: number) => void }) {
  const [wert, setWert] = useState(k.art === "zahl" ? k.start : 0);
  if (k.art === "wahl")
    return (
      <>
        <h2 className="gespraech__sagt">{k.sagt}</h2>
        <div className="gespraech__wege">
          {k.wege.map((w, i) =>
            offen(w, merkt) ? (
              <button key={i} type="button" className={w.nur ? "is-wissen" : undefined} disabled={(w.tage ?? 0) > frei} onClick={() => onZug(i)}>
                {w.text}
                {w.nur && <small>Weil du es weißt</small>}
                {(w.tage ?? 0) > 0 && <small>{(w.tage ?? 0) > frei ? "Dafür fehlt dir ein Tag" : "Kostet einen Tag"}</small>}
              </button>
            ) : null,
          )}
        </div>
      </>
    );
  if (k.art === "umsehen") {
    const rest = k.zeit - gesehen.length;
    return (
      <>
        <h2 className="gespraech__sagt">{k.text}</h2>
        <div className="gespraech__orte">
          {k.blicke.map((b, i) => (
            <button key={i} type="button" disabled={gesehen.includes(i)} onClick={() => onZug(i)}>
              {b.ort}
            </button>
          ))}
        </div>
        <p className="gespraech__klein">
          {rest === 1 ? "Noch Zeit für eines davon." : `Zeit für ${rest} davon.`}
          {gesehen.length > 0 && (
            <button type="button" className="gespraech__link" onClick={() => onZug(-1)}>
              Genug gesehen
            </button>
          )}
        </p>
      </>
    );
  }
  if (k.art === "zahl")
    return (
      <>
        <h2 className="gespraech__sagt">{k.sagt}</h2>
        <output className="gespraech__zahl">
          {wert.toLocaleString("de-DE")} <small>{k.einheit}</small>
        </output>
        <input type="range" aria-label={k.einheit} min={k.von} max={k.bis} step={k.schritt} value={wert} onChange={(e) => setWert(Number(e.target.value))} />
        <button type="button" className="btn btn--primary" onClick={() => onZug(wert)}>
          Das sage ich
        </button>
      </>
    );
  return (
    <>
      <h2 className="gespraech__sagt">{k.text}</h2>
      <ol className="gespraech__papier">
        {k.zeilen.map((z, i) => (
          <li key={i}>
            <button type="button" onClick={() => onZug(i)}>
              {z}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="gespraech__link" onClick={() => onZug(-1)}>
        Hier ist alles in Ordnung
      </button>
    </>
  );
}
