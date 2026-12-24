"use client";

import Link from "next/link";
import { useState } from "react";
import type { KursZeile } from "@/lib/boerse-view";
import { eur } from "@/components/game/format";
import { Spark } from "./Spark";

type Filter = "alle" | "meine" | "guenstig" | "stark" | "dividende";
type Sort = "wert" | "monat" | "jahr" | "bewertung" | "yield";
const KURZ = 10;
const proz = (v: number | null, d = 1) => (v === null ? "–" : `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: d, signDisplay: "exceptZero" })} %`);
const ton = (v: number | null) => (v === null || Math.abs(v) < 0.0005 ? "" : v > 0 ? "pos" : "neg");
const FILTER: { id: Filter; name: string; passt: (z: KursZeile) => boolean }[] = [
  { id: "alle", name: "Alle", passt: () => true },
  { id: "meine", name: "Depot und Merkliste", passt: (z) => z.pct > 0 || z.gemerkt },
  { id: "guenstig", name: "Unter üblicher Bewertung", passt: (z) => z.guenstig },
  { id: "stark", name: "Zuletzt über Erwartung", passt: (z) => z.zahlen !== null && z.zahlen.ist - z.zahlen.erwartet > 0.005 },
  { id: "dividende", name: "Dividende ab 3 %", passt: (z) => z.yield >= 0.03 },
];
const SORT: Record<Sort, (z: KursZeile) => number> = {
  wert: (z) => z.wert * 1000 + z.cap / 1e6,
  monat: (z) => z.monat ?? -9,
  jahr: (z) => z.jahr ?? -9,
  bewertung: (z) => (z.kgv && z.kgvUeblich ? -z.kgv / z.kgvUeblich : -9),
  yield: (z) => z.yield,
};

export function Kurstafel({ zeilen }: { zeilen: KursZeile[] }) {
  const [filter, setFilter] = useState<Filter>("alle");
  const [sort, setSort] = useState<Sort>("wert");
  const [ganz, setGanz] = useState(false);
  const treffer = zeilen.filter(FILTER.find((f) => f.id === filter)!.passt).sort((a, b) => SORT[sort](b) - SORT[sort](a));
  const sicht = ganz ? treffer : treffer.slice(0, KURZ);
  const kopf = (id: Sort, name: string) => (
    <th scope="col" className="n" aria-sort={sort === id ? "descending" : undefined}>
      <button type="button" className={`tafel__sort${sort === id ? " is-on" : ""}`} onClick={() => setSort(id)}>
        {name}
      </button>
    </th>
  );
  return (
    <div className="card tafel">
      <div className="tafel__filter" role="group" aria-label="Aktien filtern">
        {FILTER.map((f) => (
          <button key={f.id} type="button" className="btn btn--sm" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.name} <small>{zeilen.filter(f.passt).length}</small>
          </button>
        ))}
      </div>
      {treffer.length === 0 ? (
        <p className="muted">Gerade passt keine Aktie auf diesen Filter.</p>
      ) : (
        <div className="tblw">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Aktie</th>
                <th scope="col" className="tafel__kurve">
                  12 Monate
                </th>
                <th scope="col" className="n">
                  Kurs
                </th>
                {kopf("monat", "1 Monat")}
                {kopf("jahr", "12 Monate")}
                {kopf("bewertung", "KGV (üblich)")}
                <th scope="col" className="n">
                  Letzte Zahlen
                </th>
                {kopf("yield", "Dividende")}
                {kopf("wert", "Dein Wert")}
              </tr>
            </thead>
            <tbody>
              {sicht.map((z) => {
                const s = z.zahlen ? z.zahlen.ist - z.zahlen.erwartet : null;
                return (
                  <tr key={z.id}>
                    <td>
                      <Link href={`/boerse/${z.id}`}>{z.name}</Link>
                      <br />
                      <small className="muted">
                        {z.sector}
                        {z.eigen ? " · dein Börsengang" : ""}
                        {z.bieter ? " · Kaufangebot" : ""}
                      </small>
                    </td>
                    <td className="tafel__kurve">
                      <Spark values={z.kurve} />
                    </td>
                    <td className="n">{z.price.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</td>
                    <td className={`n ${ton(z.monat)}`}>{proz(z.monat)}</td>
                    <td className={`n ${ton(z.jahr)}`}>{proz(z.jahr, 0)}</td>
                    <td className="n">
                      {z.kgv === null ? "kaum Gewinn" : Math.round(z.kgv)}
                      {z.kgv !== null && z.kgvUeblich !== null && <small className="muted"> ({Math.round(z.kgvUeblich)})</small>}
                    </td>
                    <td className="n">
                      {s === null ? <span className="muted">folgen</span> : <span className={Math.abs(s) < 0.005 ? "" : ton(s)}>{Math.abs(s) < 0.005 ? "wie erwartet" : `${proz(s)} zur Schätzung`}</span>}
                      <br />
                      <small className="muted">{z.naechste === 0 ? "neue am Monatsende" : `neue in ${z.naechste} Mon.`}</small>
                    </td>
                    <td className="n">{z.yield > 0 ? `${(z.yield * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %` : "–"}</td>
                    <td className="n">{z.wert > 0 ? eur(z.wert) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {treffer.length > KURZ && (
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => setGanz(!ganz)}>
          {ganz ? "Weniger zeigen" : `Alle ${treffer.length} zeigen`}
        </button>
      )}
    </div>
  );
}
