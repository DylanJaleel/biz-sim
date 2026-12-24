"use client";

import Link from "next/link";
import { useState } from "react";
import { eur } from "@/components/game/format";
import type { AbschlussZeile } from "@/lib/bilanz-view";

const KURZ = 6;
const ART = { alle: "Alle", gewinn: "Mit Gewinn", verlust: "Mit Verlust" } as const;
type Filter = keyof typeof ART;
const passt = (z: AbschlussZeile, f: Filter) => f === "alle" || (f === "gewinn" ? z.gewinn >= 0 : z.gewinn < 0);
const mal = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: v >= 10 ? 0 : 1 })}×`;
const plus = (v: number) => `${v >= 0 ? "+" : "−"}${eur(Math.abs(v))}`;

/** Was aus deinen früheren Beteiligungen geworden ist: erst das Ergebnis, dann die einzelnen Fälle. */
export function Bilanz({ zeilen, titel = "Deine Bilanz" }: { zeilen: AbschlussZeile[]; titel?: string }) {
  const [filter, setFilter] = useState<Filter>("alle");
  const [beste, setBeste] = useState(false);
  const [alle, setAlle] = useState(false);
  const summe = (k: "einsatz" | "erloes") => zeilen.reduce((n, z) => n + z[k], 0);
  const [einsatz, erloes] = [summe("einsatz"), summe("erloes")];
  const top = zeilen.reduce((a, b) => (b.gewinn > a.gewinn ? b : a));
  const gut = zeilen.filter((z) => z.gewinn >= 0).length;
  const da = zeilen.filter((z) => passt(z, filter));
  const liste = beste ? [...da].sort((a, b) => b.gewinn - a.gewinn) : da;
  const weite = Math.max(1, ...zeilen.map((z) => Math.abs(z.gewinn)));
  return (
    <section className="panel bilanz" aria-labelledby="bilanz">
      <div className="bilanz__kopf">
        <h2 id="bilanz" className="panel__title">
          {titel}
        </h2>
        <p className="muted">
          {zeilen.length} abgeschlossen, {gut} mit Gewinn
        </p>
      </div>
      <dl className="bilanz__summe">
        <div>
          <dt>Eingesetzt</dt>
          <dd>{eur(einsatz)}</dd>
        </div>
        <div>
          <dt>Zurückbekommen</dt>
          <dd>{eur(erloes)}</dd>
        </div>
        <div>
          <dt>Gewinn vor Steuern</dt>
          <dd className={erloes >= einsatz ? "pos" : "neg"}>{plus(erloes - einsatz)}</dd>
        </div>
        <div>
          <dt>Bester Deal</dt>
          <dd>
            {top.name} <small>{plus(top.gewinn)}</small>
          </dd>
        </div>
      </dl>
      {zeilen.length > KURZ && (
        <div className="bilanz__wahl" role="group" aria-label="Auswahl">
          {(Object.keys(ART) as Filter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {ART[f]} <small>{zeilen.filter((z) => passt(z, f)).length}</small>
            </button>
          ))}
          <button type="button" aria-pressed={beste} onClick={() => setBeste(!beste)}>
            Größte zuerst
          </button>
        </div>
      )}
      <ul className="bilanz__liste">
        {(alle ? liste : liste.slice(0, KURZ)).map((z) => (
          <li key={z.id}>
            <Link href={`/firma/${z.id}`}>
              <span>
                <b>{z.name}</b>
                <small>
                  {z.art}, {z.wann}
                </small>
              </span>
              <span className="bilanz__geld">
                {eur(z.einsatz)} <i aria-label="wurden zu">→</i> {eur(z.erloes)}
              </span>
              <span className="bilanz__balken" aria-hidden="true">
                <i className={z.gewinn < 0 ? "is-minus" : undefined} style={{ width: `${Math.max(2, Math.sqrt(Math.abs(z.gewinn) / weite) * 100)}%` }} />
              </span>
              <span className={`bilanz__plus ${z.gewinn >= 0 ? "pos" : "neg"}`}>
                <b>{plus(z.gewinn)}</b>
                <small>{z.faktor === null ? "ohne eigenes Geld" : z.erloes < 1 ? "alles verloren" : mal(z.faktor)}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {liste.length > KURZ && (
        <button type="button" className="btn" onClick={() => setAlle(!alle)}>
          {alle ? "Weniger zeigen" : `Alle ${liste.length} zeigen`}
        </button>
      )}
    </section>
  );
}
