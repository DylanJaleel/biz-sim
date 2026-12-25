"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import type { peKauf } from "@/lib/game/pe";

/** Auf der Übernahmeseite: wer verkauft und welcher Fonds mitkauft. */
export function PeKauf({ v, id, revision }: { v: NonNullable<ReturnType<typeof peKauf>>; id: string; revision: number }) {
  const [haus, setHaus] = useState(v.partner[0]?.id);
  const p = v.partner.find((x) => x.id === haus) ?? v.partner[0];
  const k = v.verkaeufer;
  return (
    <>
      {k && (
        <section className="panel gip__vorfall pe" aria-labelledby="pe-verk">
          <header>
            <Gesicht figur={k.figur} gross={72} />
            <div>
              <p className="eyebrow">{k.name} verkauft</p>
              <h2 id="pe-verk" className="panel__title">
                Was wurde hier gestrichen?
              </h2>
              <p>{k.haerte >= 0.6 ? `${k.vorname} ist dafür bekannt, vor dem Verkauf hart zu sparen. Der Gewinn sieht dann besser aus, als er ist.` : `${k.vorname} gilt als fair. Fragen kostet trotzdem nur einen Tag.`}</p>
            </div>
          </header>
          {k.gefragt ? (
            <div className="gip__frage">
              <p role="status">{k.befund ? `„Gut, dass du fragst.“ ${k.befund} Der Preis ist entsprechend gesunken.` : "„Nichts, was dir später wehtut.“ Du siehst die Listen selbst durch, und es stimmt."}</p>
            </div>
          ) : (
            <div>
              <ActionButton action={{ type: "pe", move: "gestrichen", firma: id }} revision={revision} days={1}>
                {k.vorname} fragen
              </ActionButton>
            </div>
          )}
        </section>
      )}
      {v.konzern && (
        <section className="panel" aria-labelledby="pe-konz">
          <h2 id="pe-konz" className="panel__title">
            Nach dem Kauf: weg von {v.konzern}
          </h2>
          <p>
            Bis alles geregelt ist, schickt der Konzern jeden Monat eine Rechnung über {eur(v.dienste)}. In etwa acht Monaten entscheidest du über drei Dinge: eigene Computer, neuer Name, eigene Verwaltung.
          </p>
        </section>
      )}
      {!v.sperre && v.partner.length > 0 && (
        <section className="panel pe__teil pe" aria-labelledby="pe-mit">
          <h2 id="pe-mit" className="panel__title">
            {v.dabei ? `${v.dabei.name} kauft ${v.dabei.pct} % mit` : "Einen Fonds mitkaufen lassen"}
          </h2>
          {v.dabei ? (
            <>
              <p>Du brauchst entsprechend weniger eigenes Geld und behältst die Mehrheit. Der Fonds redet mit und will nach fünf Jahren aussteigen.</p>
              <div>
                <ActionButton action={{ type: "pe", move: "mit", firma: id, haus: null }} revision={revision}>
                  Doch allein kaufen
                </ActionButton>
              </div>
            </>
          ) : (
            <>
              <p className="muted">Der Fonds zahlt seinen Teil, du behältst die Mehrheit. Dafür redet er mit und will nach fünf Jahren wieder aussteigen.</p>
              <div className="pe__wahl" role="radiogroup" aria-label="Fonds">
                {v.partner.map((x) => (
                  <button key={x.id} type="button" role="radio" aria-checked={x.id === p?.id} onClick={() => setHaus(x.id)}>
                    <b>{x.name}</b>
                    <span>{x.art}</span>
                  </button>
                ))}
              </div>
              {v.anteile.length === 0 ? (
                <p>Der Verkäufer behält schon einen Anteil. Mit einem Fonds dazu hättest du keine Mehrheit mehr.</p>
              ) : (
                <div className="tal__knoepfe">
                  {v.anteile.map((n) => (
                    <ActionButton key={n} action={{ type: "pe", move: "mit", firma: id, haus: p!.id, pct: n }} revision={revision}>
                      {n} % abgeben, du behältst {v.voll - n} %
                    </ActionButton>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
