"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { LUX_LEITUNG, LUX_REGELN, type LuxLeitung } from "@/lib/game/luxemburg-regeln";
import type { KarteSitz } from "@/lib/karte-view";

const WER: LuxLeitung[] = ["treuhand", "vorort", "senior"];

/** Die Holding in Luxemburg: wer sie führt, was der Sitz spart und ob er eine Prüfung übersteht. */
export function Sitz({ s, revision, frei }: { s: KarteSitz; revision: number; frei: number }) {
  const [wechseln, setWechseln] = useState(!s.substanz);
  return (
    <article className="ort">
      <header>
        <h2>{s.name}</h2>
        <p>{s.substanz ? `Luxemburg, geführt von ${s.chef}` : "Luxemburg, bisher nur ein Briefkasten"}</p>
      </header>
      {s.anlass && (
        <div className="ort__anlass">
          <b>{s.anlass.art === "pruefung" ? "Das Finanzamt prüft" : "Versammlung"}: Du wirst gebraucht</b>
          <p>{s.anlass.art === "pruefung" ? `Es geht um ${eur(s.gespart)}. Fährst du nicht, sitzt ${s.chef} dort allein.` : "Nur in diesem Monat. Was ihr beschließt, zählt bei der nächsten Prüfung."}</p>
          <div className="ort__tun">
            <Link className="btn btn--primary" href={`/auftrag/${s.anlass.gigId}`}>
              <span>Hinreisen</span>
              <span className="btn__days">{frei > 0 ? "1 Tag" : "keine Tage frei"}</span>
            </Link>
          </div>
        </div>
      )}
      {s.substanz ? (
        <>
          <div className="ort__bau">
            <p>
              <b className={`ist-${s.stufe}`}>Nachweis {s.nachweis}</b> <span>Ab {LUX_REGELN.haelt} von 100 erkennt das Finanzamt den Sitz an, heute sind es {s.punkte}</span>
            </p>
            <progress max={100} value={s.punkte} aria-label="Nachweis, dass in Luxemburg entschieden wird" />
          </div>
          <dl>
            <div>
              <dt>Gesparte Steuer, noch ungeprüft</dt>
              <dd>{eur(s.gespart)}</dd>
            </div>
            <div>
              <dt>Büro und Leitung</dt>
              <dd>{eur(s.monat)} im Monat</dd>
            </div>
            <div>
              <dt>Wert der Holding</dt>
              <dd>{eur(s.depot)}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p>Ohne Büro und Geschäftsführung zählt das Finanzamt die Zinsen, Mieten und Kursgewinne dieser Holding zu deinen eigenen. Wer soll sie dort führen?</p>
      )}
      {wechseln ? (
        <ul className="sitz__wahl">
          {WER.map((w) => {
            const l = LUX_LEITUNG[w];
            const ist = s.substanz && s.leitung === w;
            return (
              <li key={w}>
                <b>
                  {l.name} <small>{eur(l.monat)} im Monat</small>
                </b>
                <p>
                  {l.dafuer}. {l.dagegen}.
                </p>
                {ist ? (
                  <small>So ist es heute</small>
                ) : (
                  <ActionButton action={{ type: "luxemburg", move: "leitung", holdingId: s.id, wer: w }} revision={revision} size="sm" variant={w === "vorort" && !s.substanz ? "primary" : undefined}>
                    {`Einstellen, ${eur(l.monat * 2)} einmalig`}
                  </ActionButton>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <button type="button" className="btn btn--sm" onClick={() => setWechseln(true)} disabled={!!s.anlass}>
          Leitung wechseln
        </button>
      )}
      {s.log.length > 0 && (
        <ol className="ort__log">
          {s.log.map((l, i) => (
            <li key={i}>
              <small>{l.wann}</small> {l.text}
            </li>
          ))}
        </ol>
      )}
      <div className="ort__tun">
        <Link className="btn btn--sm" href="/holding/struktur">
          Zur Struktur
        </Link>
        {s.substanz && s.anlass?.art !== "pruefung" && (
          <ActionButton action={{ type: "luxemburg", move: "aufgeben", holdingId: s.id }} revision={revision} size="sm" variant="ghost">
            Büro schließen
          </ActionButton>
        )}
      </div>
    </article>
  );
}
