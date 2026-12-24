"use client";

import { useState } from "react";
import { NACHFRAGEN, type Absatz, type KlauselId } from "@/lib/game/urkunde-regeln";

/** Links der Handschlag, darunter der Wortlaut: Wer eine Abweichung findet, fragt nach, und der Notar ändert sie. */
export function Urkunde({ absaetze, gefragt, onFragen }: { absaetze: Absatz[]; gefragt: KlauselId[]; onFragen: (id: KlauselId) => void }) {
  const [offen, setOffen] = useState<KlauselId>(absaetze[0]!.id);
  const uebrig = NACHFRAGEN - gefragt.length;
  return (
    <>
      <p>Der Notar liest vor. Vergleiche jeden Absatz mit dem, was ihr vereinbart habt. Mit der Unterschrift gilt der Wortlaut.</p>
      <ol className="urkunde__liste">
        {absaetze.map((a) => {
          const war = gefragt.includes(a.id);
          const auf = offen === a.id;
          return (
            <li key={a.id} className={auf ? "is-auf" : undefined}>
              <button type="button" aria-expanded={auf} onClick={() => setOffen(a.id)}>
                <b>{a.titel}</b>
                <span>Vereinbart: {a.vereinbart}</span>
                {war && <em>{a.stimmt ? "Stimmt" : "Geändert"}</em>}
              </button>
              {auf && (
                <div>
                  <blockquote>{a.text}</blockquote>
                  {war ? (
                    <p className="urkunde__antwort" role="status">
                      {a.antwort}
                    </p>
                  ) : (
                    <button type="button" className="btn btn--sm" disabled={uebrig === 0} onClick={() => onFragen(a.id)}>
                      Hier nachfragen
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="urkunde__rest">{uebrig === 0 ? "Alle schauen auf die Uhr. Mehr Nachfragen sind nicht drin." : `Noch ${uebrig === 1 ? "eine Nachfrage" : `${uebrig} Nachfragen`}.`}</p>
    </>
  );
}
