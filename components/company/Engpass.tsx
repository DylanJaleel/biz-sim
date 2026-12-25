"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import type { EngpassView } from "@/lib/game/engpass";

// Woran das Wachstum gerade hängt. Jede Aufgabe wird anders gelöst: verteilen, auswählen, die falsche
// Zahl finden, überzeugen oder einen Preis setzen.

export function Engpass({ view: v, revision, daysLeft, bis }: { view: EngpassView; revision: number; daysLeft: number; bis: string }) {
  const felder = v.verteilen?.felder.length ?? 0;
  const [teile, setTeile] = useState<number[]>(() => Array.from({ length: felder }, () => 0));
  const [wahl, setWahl] = useState<number | null>(v.preis ? 0 : null);
  const vergeben = teile.reduce((a, b) => a + b, 0);
  const rest = (v.verteilen?.summe ?? 0) - vergeben;
  const fertig = v.verteilen ? rest === 0 : wahl !== null;
  const setze = (i: number, d: number) => setTeile((l) => l.map((x, k) => (k === i ? Math.max(0, Math.min(x + d, x + (d > 0 ? rest : 0))) : x)));
  return (
    <div className="eng" role="group" aria-labelledby="eng-titel">
      <p className="eyebrow">Daran hängt das Wachstum</p>
      <h3 id="eng-titel">{v.titel}</h3>
      <p>{v.text}</p>
      {v.sagt && (
        <blockquote>
          <p>{v.sagt.text}</p>
          <cite>{v.sagt.wer}</cite>
        </blockquote>
      )}
      <h4>{v.frage}</h4>
      {v.verteilen && (
        <>
          <ul className="eng__felder">
            {v.verteilen.felder.map((f, i) => (
              <li key={f.name}>
                <div>
                  <b>{f.name}</b>
                  <span>{f.befund}</span>
                </div>
                <div className="eng__zaehler">
                  <button type="button" aria-label={`Weniger für ${f.name}`} disabled={teile[i] === 0} onClick={() => setze(i, -1)}>
                    −
                  </button>
                  <output aria-label={`${f.name}: ${teile[i]}`}>{teile[i]}</output>
                  <button type="button" aria-label={`Mehr für ${f.name}`} disabled={rest === 0} onClick={() => setze(i, 1)}>
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className={rest === 0 ? "is-gut" : "muted"}>{rest === 0 ? `Alle ${v.verteilen.summe} ${v.verteilen.einheit} verteilt.` : `Noch ${rest} zu verteilen.`}</p>
        </>
      )}
      {v.zeilen && (
        <div className="eng__tabelle" role="radiogroup" aria-label={v.frage}>
          <p aria-hidden="true">
            <span />
            <span>vor einem Jahr</span>
            <span>heute</span>
          </p>
          {v.zeilen.map((z, i) => (
            <button key={z.was} type="button" role="radio" aria-checked={wahl === i} onClick={() => setWahl(i)}>
              <span>{z.was}</span>
              <span>{z.vorher}</span>
              <b>{z.heute}</b>
            </button>
          ))}
        </div>
      )}
      {v.wahl && (
        <div className="eng__wahl" role="radiogroup" aria-label={v.frage}>
          {v.wahl.map((o, i) => (
            <button key={i} type="button" role="radio" aria-checked={wahl === i} onClick={() => setWahl(i)}>
              {o.titel && <b>{o.titel}</b>}
              <span>{o.text}</span>
            </button>
          ))}
        </div>
      )}
      {v.preis && wahl !== null && (
        <div className="eng__preis">
          <input type="range" min={0} max={v.preis.stufen.length - 1} step={1} value={wahl} onChange={(e) => setWahl(Number(e.target.value))} aria-label="Nachlass" aria-valuetext={`${v.preis.stufen[wahl]!.nachlass} % Nachlass`} />
          <dl>
            <div>
              <dt>Nachlass</dt>
              <dd>{v.preis.stufen[wahl]!.nachlass} %</dd>
            </div>
            <div>
              <dt>Ein Kunde zahlt statt 100 €</dt>
              <dd>{100 - v.preis.stufen[wahl]!.nachlass} €</dd>
            </div>
            <div>
              <dt>Er kostet euch</dt>
              <dd>{v.preis.kosten} €</dd>
            </div>
            <div>
              <dt>Von 100 Kunden bleiben</dt>
              <dd>{v.preis.stufen[wahl]!.bleiben}</dd>
            </div>
          </dl>
        </div>
      )}
      <p className="muted small">
        {v.einsatz} Entscheide bis Ende {bis}.
      </p>
      <ActionButton action={{ type: "engpass", startupId: v.startupId, antwort: v.verteilen ? teile : [wahl ?? 0] }} revision={revision} days={1} variant="primary" disabled={!fertig || daysLeft < 1}>
        So machen wir es
      </ActionButton>
    </div>
  );
}
