"use client";

import { useState } from "react";
import type { DepotbankView } from "@/lib/game/depotbank";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";

// Schutz und Kredit auf ein Depot, privat oder in einer Holding.

const p1 = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export function Depotbank({ depots, revision }: { depots: DepotbankView[]; revision: number }) {
  const [owner, setOwner] = useState(depots.find((d) => d.ruf)?.owner ?? [...depots].sort((a, b) => b.brutto - a.brutto)[0]!.owner);
  const d = depots.find((x) => x.owner === owner) ?? depots[0]!;
  return (
    <div className="bank">
      {depots.length > 1 && (
        <div className="tafel__filter" role="group" aria-label="Welches Depot">
          {depots.map((x) => (
            <button key={x.owner} type="button" className="btn btn--sm" aria-pressed={x.owner === d.owner} onClick={() => setOwner(x.owner)}>
              {x.name} <small>{eur(x.brutto)}</small>
            </button>
          ))}
        </div>
      )}
      <div className="bank__paar">
        <Schutz key={`s${d.owner}`} d={d} revision={revision} />
        <Kredit key={`k${d.owner}${d.kredit}`} d={d} revision={revision} />
      </div>
    </div>
  );
}

function Schutz({ d, revision }: { d: DepotbankView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [teil, setTeil] = useState(1);
  const summe = Math.round(d.brutto * teil);
  const praemie = Math.round(summe * d.praemie);
  return (
    <article className="card bank__karte">
      <h3>Schutz gegen einen Markteinbruch</h3>
      {d.schutz ? (
        <>
          <p>
            <b>{eur(d.schutz.summe)}</b> sind noch {d.schutz.noch === 1 ? "bis zum Monatsende" : `${d.schutz.noch} Monate`} geschützt.{" "}
            {d.schutz.wert > 0 ? `Heute bekämst du ${eur(d.schutz.wert)} ausgezahlt.` : "Der Markt steht über der Schwelle, der Schutz zahlt im Moment nichts."}
          </p>
          <button type="button" className="btn btn--sm btn--primary" disabled={pending || d.schutz.wert <= 0} onClick={() => play({ type: "depot", move: "einloesen", owner: d.owner })}>
            {d.schutz.wert > 0 ? `${eur(d.schutz.wert)} jetzt auszahlen` : "Zahlt ab 10 % Marktverlust"}
          </button>
        </>
      ) : d.brutto < 10_000 ? (
        <p className="muted">In diesem Depot liegt noch nichts, was sich zu schützen lohnt.</p>
      ) : (
        <>
          <p className="muted">Fällt der ganze Markt in sechs Monaten um mehr als 10 %, zahlt dir die Bank den Rest des Verlusts. Fällt nur eine deiner Aktien, zahlt sie nichts.</p>
          <label className="tko-slider">
            <span className="tko-slider__head">
              <b>{eur(summe)} schützen</b>
              <b>{eur(praemie)} Prämie</b>
            </span>
            <input type="range" min={0.25} max={1} step={0.25} value={teil} onChange={(e) => setTeil(Number(e.target.value))} aria-label="Anteil des Depots" />
          </label>
          <p className="muted small">
            Bei einem Einbruch von 30 % bekämst du {eur(summe * 0.2)}. Die Prämie liegt heute bei {p1(d.praemie)}, in unruhigen Märkten steigt sie.
          </p>
          <button type="button" className="btn btn--sm btn--primary" disabled={pending || d.konto < praemie || summe < 10_000} onClick={() => play({ type: "depot", move: "schutz", owner: d.owner, summe })}>
            {d.konto < praemie ? "Prämie nicht gedeckt" : "Schutz kaufen"}
          </button>
        </>
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

function Kredit({ d, revision }: { d: DepotbankView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const frei = Math.max(0, d.rahmen - d.kredit);
  const [betrag, setBetrag] = useState(Math.round((frei * 0.5) / 1000) * 1000);
  const danach = d.kredit + betrag;
  const puffer = d.rahmen > 0 ? Math.max(0, 1 - danach / (d.rahmen * 1.15)) : 0;
  const zurueck = Math.min(d.kredit, Math.max(0, d.konto));
  return (
    <article className={`card bank__karte${d.ruf ? " is-ruf" : ""}`}>
      <h3>Kredit auf das Depot</h3>
      {d.ruf !== null && (
        <p className="neg">
          <b>Die Bank verlangt {eur(d.ruf)} bis zum Monatsende.</b> Sonst verkauft sie deine Papiere mit Abschlag.
        </p>
      )}
      <div className="trio">
        <div>
          <small>Geliehen</small>
          <b>{eur(d.kredit)}</b>
        </div>
        <div>
          <small>Rahmen</small>
          <b>{eur(d.rahmen)}</b>
        </div>
        <div>
          <small>Zinsen im Jahr</small>
          <b>{p1(d.zins)}</b>
        </div>
      </div>
      {d.puffer !== null && d.ruf === null && <p className="muted small">Deine Kurse können noch um {p1(d.puffer)} fallen, bevor die Bank Geld nachverlangt.</p>}
      {frei >= 1000 ? (
        <>
          <label className="tko-slider">
            <span className="tko-slider__head">
              <b>{eur(betrag)} leihen</b>
              <b>{eur((betrag * d.zins) / 12)} im Monat</b>
            </span>
            <input type="range" min={0} max={frei} step={Math.max(1000, Math.round(frei / 100))} value={betrag} onChange={(e) => setBetrag(Number(e.target.value))} aria-label="Kreditbetrag" />
          </label>
          <p className={`small ${puffer < 0.2 ? "neg" : "muted"}`}>Danach reichen {p1(puffer)} Kursverlust, bis die Bank sich meldet. Verkaufen musst du nichts, Steuern fallen keine an.</p>
        </>
      ) : (
        d.kredit === 0 && <p className="muted small">Die Bank leiht dir Geld, sobald Wertpapiere im Depot liegen: auf Aktien die Hälfte, auf Tagesgeld 90 %.</p>
      )}
      <div className="asset__trade">
        {frei >= 1000 && (
          <button type="button" className="btn btn--sm btn--primary" disabled={pending || betrag < 1000} onClick={() => play({ type: "depot", move: "kredit", owner: d.owner, betrag: Math.min(betrag, frei) })}>
            Geld leihen
          </button>
        )}
        {d.kredit > 0 && (
          <button type="button" className="btn btn--sm" disabled={pending || zurueck < 1} onClick={() => play({ type: "depot", move: "kredit", owner: d.owner, betrag: -zurueck })}>
            {eur(zurueck)} zurückzahlen
          </button>
        )}
      </div>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}
