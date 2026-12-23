"use client";

import Link from "next/link";
import { useState } from "react";
import type { Blatt, Schirm } from "@/lib/heim";
import type { MonitorView } from "@/lib/monitor-view";

// Die Monitore auf dem Schreibtisch, mit echten Werten. Aus der Ferne liest du die Lage ab,
// ein Klick rückt dich heran, dann lässt sich alles darauf bedienen.

function Kurve({ werte, b, h }: { werte: number[]; b: number; h: number }) {
  if (werte.length < 2) return null;
  const lo = Math.min(...werte);
  const weite = Math.max(...werte) - lo || 1;
  const punkte = werte.map((v, i) => `${((i / (werte.length - 1)) * b).toFixed(1)},${(h - 6 - ((v - lo) / weite) * (h - 12)).toFixed(1)}`);
  return (
    <svg width={b} height={h} viewBox={`0 0 ${b} ${h}`} aria-hidden="true">
      <polygon points={`0,${h} ${punkte.join(" ")} ${b},${h}`} />
      <polyline points={punkte.join(" ")} />
    </svg>
  );
}

const NAME: Record<Blatt, string> = { vermoegen: "Vermögen", boerse: "Börse", firmen: "Firmen", termine: "Termine", post: "Post", immobilien: "Immobilien" };
const LEER: Partial<Record<Blatt, string>> = { firmen: "Noch keine Firma im Portfolio.", termine: "Diesen Monat steht nichts an.", post: "Alles gelesen.", immobilien: "Dir gehört noch keine Immobilie." };

export function Monitor({ nr, schirm, view, nah, onNah, ref }: { nr: number; schirm: Schirm; view: MonitorView; nah: boolean; onNah: (nr: number, nah: boolean) => void; ref: (el: HTMLDivElement | null) => void }) {
  const [blatt, setBlatt] = useState<Blatt>(schirm.blaetter[0]!);
  const breit = schirm.w - 80;
  return (
    <div ref={ref} className={`monitor${nah ? " is-nah" : ""}${schirm.w < 900 ? " monitor--schmal" : schirm.w > 1200 ? " monitor--weit" : ""}`} style={{ width: schirm.w, height: schirm.h }}>
      <div className="monitor__kopf" role="group" aria-label="Ansicht" inert={!nah}>
        {schirm.blaetter.map((b) => (
          <button key={b} type="button" aria-pressed={blatt === b} onClick={() => setBlatt(b)}>
            {NAME[b]}
          </button>
        ))}
        {nah && (
          <button type="button" className="monitor__zu" onClick={() => onNah(nr, false)}>
            Zurücklehnen
          </button>
        )}
      </div>
      <div className="monitor__blatt" inert={!nah}>
        <Seite blatt={blatt} view={view} breit={breit} />
      </div>
      {!nah && <button type="button" className="monitor__ran" onClick={() => onNah(nr, true)} aria-label={`Monitor ${schirm.blaetter.map((b) => NAME[b]).join(" und ")} heranholen`} />}
    </div>
  );
}

function Seite({ blatt, view, breit }: { blatt: Blatt; view: MonitorView; breit: number }) {
  if (blatt === "vermoegen")
    return (
      <>
        <p className="monitor__gross">
          <b>{view.vermoegen.wert}</b>
          <span className={view.vermoegen.ton}>{view.vermoegen.seit}</span>
        </p>
        <Kurve werte={view.vermoegen.kurve} b={breit} h={230} />
        <dl>
          {view.vermoegen.posten.map((p) => (
            <div key={p.name}>
              <dt>{p.name}</dt>
              <dd className={p.ton}>{p.wert}</dd>
            </div>
          ))}
        </dl>
      </>
    );
  if (blatt === "boerse")
    return (
      <>
        <p className="monitor__lage">
          {view.markt.lage}: {view.markt.schlagzeile}
        </p>
        <ul>
          {view.markt.zeilen.map((z) => (
            <li key={z.id}>
              <Link href="/boerse" className="monitor__kurs">
                <b>{z.name}</b>
                <Kurve werte={z.kurve} b={180} h={48} />
                <span className={z.ton}>{z.kurs}</span>
                <span>{z.wert}</span>
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  const zeilen: { id: string; titel: string; zeile: string; href: string; wert?: string; licht?: string }[] = blatt === "firmen" ? view.firmen : view[blatt];
  if (zeilen.length === 0) return <p className="monitor__leer">{LEER[blatt]}</p>;
  return (
    <ul>
      {zeilen.map((z) => (
        <li key={z.id}>
          <Link href={z.href} className={z.licht ? "has-licht" : undefined}>
            {z.licht && <i data-licht={z.licht} />}
            <span>
              <b>{z.titel}</b>
              <small>{z.zeile}</small>
            </span>
            {z.wert && <span>{z.wert}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
