"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import type { RuhmView } from "@/lib/ruhm-view";

/** Jemand will etwas von dir: ein Gesicht, ein Anliegen, deine Antworten mit Preis und Folge. */
export function Vorgang({ v, revision }: { v: NonNullable<RuhmView["vorgang"]>; revision: number }) {
  const [firma, setFirma] = useState(v.firmen[0]?.id ?? "");
  const reich = v.zahler.find((z) => z.cash >= Math.max(...v.wahl.map((w) => w.zahlst ?? 0)));
  const [payer, setPayer] = useState((v.zahler.find((z) => z.id !== "p" && z.id === reich?.id) ?? reich ?? v.zahler[0])?.id ?? "p");
  const zahlt = v.zahler.find((z) => z.id === payer);
  const gewaehlt = v.firmen.find((f) => f.id === firma);
  return (
    <section className="panel ruhm__vorgang" aria-labelledby="vorgang-title">
      <div className="vst-person">
        {v.figur && <Gesicht figur={v.figur} gross={96} />}
        <div>
          <p className="eyebrow">{v.von}</p>
          <h2 id="vorgang-title">{v.titel}</h2>
          <p>{v.text}</p>
        </div>
      </div>
      <ul className="teil__wahl">
        {v.wahl.map((w, i) => {
          const fehlt = w.zahlst && zahlt ? w.zahlst - zahlt.cash : 0;
          const ohneFirma = Boolean(w.firmaWaehlen) && !gewaehlt;
          return (
            <li key={w.id}>
              <strong>{w.label}</strong>
              <span>{w.zahlst ? eur(w.zahlst) : w.firma ? `${eur(w.firma)} aus der Kasse der Firma` : w.firmaWaehlen ? (gewaehlt ? `${gewaehlt.gage} Gage, zahlt die Firma` : "Gage zahlt die Firma") : "kostet kein Geld"}</span>
              <small>{w.folge}</small>
              {w.zahlst && v.zahler.length > 1 ? (
                <label className="ruhm__wahl">
                  Wer kauft
                  <select value={payer} onChange={(e) => setPayer(e.target.value)}>
                    {v.zahler.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}, {eur(z.cash)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {w.firmaWaehlen && v.firmen.length > 0 && (
                <label className="ruhm__wahl">
                  Für welche Firma
                  <select value={firma} onChange={(e) => setFirma(e.target.value)}>
                    {v.firmen.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                        {f.passt ? " (passt gut)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {fehlt > 0 && <small className="is-warn">Dort fehlen {eur(fehlt)}.</small>}
              {ohneFirma && <small className="is-warn">Keine deiner Firmen hat dafür genug in der Kasse.</small>}
              <ActionButton
                action={{ type: "ruhm", move: "antwort", wahl: w.id, ...(w.zahlst && v.zahler.length > 0 ? { payer } : {}), ...(w.firmaWaehlen ? { startupId: firma } : {}) }}
                revision={revision}
                size="sm"
                days={w.tage}
                variant={i === 0 ? "primary" : undefined}
                disabled={fehlt > 0 || ohneFirma}
              >
                {i === 0 ? "So machen" : "Auswählen"}
              </ActionButton>
            </li>
          );
        })}
      </ul>
      <p className="muted small">{v.rest === 0 ? "Antworte noch diesen Monat. Schweigen gilt als Absage." : "Du kannst auch noch nächsten Monat antworten. Schweigen gilt als Absage."}</p>
    </section>
  );
}
