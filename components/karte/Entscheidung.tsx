"use client";

import { useEffect, useRef, useState } from "react";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { aussicht, BUDGETS, chanceWort, landOf, landWort, WEGE, type StandortBudget, type StandortLeitung, type StandortWeg } from "@/lib/game/standort-regeln";
import type { KarteVorschlag } from "@/lib/karte-view";

/** Wohin, wie, mit wie viel Geld und mit wem: Die Rechnung läuft bei jeder Wahl mit. */
export function Entscheidung({ v, stadt, onStadt, revision, onFertig }: { v: KarteVorschlag; stadt: string | null; onStadt: (id: string) => void; revision: number; onFertig: () => void }) {
  const [weg, setWeg] = useState<StandortWeg>("aufbau");
  const [budget, setBudget] = useState<StandortBudget>(1);
  const [leitung, setLeitung] = useState<StandortLeitung>("intern");
  const { play, pending, error } = usePlay(revision);
  const blatt = useRef<HTMLElement>(null);
  useEffect(() => {
    blatt.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);
  const wahl = v.staedte.find((s) => s.id === stadt) ?? v.staedte[0]!;
  const firma = { metrics: v.firma.metrics, names: { city: v.firma.city } as never };
  const plan = { land: wahl.land, stadt: wahl.id, weg, budget, leitung };
  const a = aussicht(firma, plan);
  return (
    <section className="plan" ref={blatt} aria-label={`${v.firma.name}: neuer Standort`}>
      <div className="plan__wahl">
        <h2>{v.firma.name}: Wohin?</h2>
        <div className="plan__laender">
          {v.laender.map((id) => {
            const l = landOf(id);
            return (
              <fieldset key={id}>
                <legend>{l.name}</legend>
                <p>
                  {l.dafuer}. <span>Aber: {l.dagegen}.</span>
                </p>
                {l.staedte.map((s) => (
                  <label key={s.id} className={wahl.id === s.id ? "ist-an" : ""}>
                    <input type="radio" name={`stadt-${v.id}`} checked={wahl.id === s.id} onChange={() => onStadt(s.id)} />
                    <b>{s.name}</b>
                    <small>{s.text}</small>
                  </label>
                ))}
              </fieldset>
            );
          })}
        </div>
        <fieldset className="plan__reihe">
          <legend>Wie?</legend>
          {(Object.keys(WEGE) as StandortWeg[]).map((w) => (
            <label key={w} className={weg === w ? "ist-an" : ""}>
              <input type="radio" name={`weg-${v.id}`} checked={weg === w} onChange={() => setWeg(w)} />
              <b>{WEGE[w].name}</b>
              <small>{WEGE[w].text}</small>
            </label>
          ))}
        </fieldset>
        <fieldset className="plan__reihe">
          <legend>Mit wie viel Geld?</legend>
          {BUDGETS.map((b, i) => (
            <label key={b.name} className={budget === i ? "ist-an" : ""}>
              <input type="radio" name={`budget-${v.id}`} checked={budget === i} onChange={() => setBudget(i as StandortBudget)} />
              <b>{b.name}</b>
              <small>{eur(aussicht(firma, { ...plan, budget: i as StandortBudget }).kosten)}</small>
            </label>
          ))}
        </fieldset>
        <fieldset className="plan__reihe plan__reihe--zwei">
          <legend>Wer leitet?</legend>
          {(["intern", "lokal"] as const).map((l) => (
            <label key={l} className={leitung === l ? "ist-an" : ""}>
              <input type="radio" name={`leitung-${v.id}`} checked={leitung === l} onChange={() => setLeitung(l)} />
              <b>{l === "intern" ? "Jemand aus der Firma" : `Jemand ${landWort(wahl.land, "aus")}`}</b>
              <small>{l === "intern" ? "Kennt das Produkt und die Kollegen" : "Kennt Sprache, Kunden und Behörden"}</small>
            </label>
          ))}
        </fieldset>
      </div>
      <div className="plan__rechnung" aria-live="polite">
        <p className="plan__chance">
          <b className={a.guete >= 50 ? "ist-gut" : a.guete >= 38 ? "ist-mittel" : "ist-schlecht"}>{chanceWort(a.guete)}</b>
          <span>
            {wahl.ort}, {landOf(wahl.land).name}
          </span>
        </p>
        <dl>
          <div>
            <dt>Kostet die Firma</dt>
            <dd>{eur(a.kosten)}</dd>
          </div>
          <div>
            <dt>Davon sofort</dt>
            <dd>{eur(a.sofort)}</dd>
          </div>
          <div>
            <dt>Dann jeden Monat</dt>
            <dd>{eur(a.rate)}</dd>
          </div>
          <div>
            <dt>Eröffnung nach</dt>
            <dd>etwa {a.dauer} Monaten</dd>
          </div>
          <div>
            <dt>Mehr Umsatz im Monat</dt>
            <dd>bis {eur(a.ziel)}</dd>
          </div>
        </dl>
        <ul>
          {a.gruende.map((g) => (
            <li key={g.text}>
              <span>{g.text}</span>
              <b className={g.punkte > 0 ? "ist-gut" : "ist-schlecht"}>
                {g.punkte > 0 ? "+" : "−"}
                {Math.abs(g.punkte)}
              </b>
            </li>
          ))}
        </ul>
        {a.blocker && <p className="plan__stopp">{a.blocker}</p>}
        <div className="ort__tun">
          <button type="button" className="btn btn--primary" disabled={pending || !!a.blocker} onClick={() => play({ type: "standort", move: "gruenden", id: v.id, ...plan }, onFertig)}>
            <span>{pending ? "Wird beschlossen …" : `${wahl.ort} freigeben`}</span>
            <span className="btn__days">1 Tag</span>
          </button>
          <button type="button" className="btn" disabled={pending} onClick={() => play({ type: "standort", move: "ablehnen", id: v.id }, onFertig)}>
            Ablehnen
          </button>
        </div>
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
