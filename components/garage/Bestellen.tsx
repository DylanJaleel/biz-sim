"use client";

import { useId, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { PayerBuy } from "@/components/holding/HoldingControls";
import type { FuhrparkView } from "@/lib/fuhrpark-view";
import type { GameAction } from "@/lib/game/types";

/** Eine Auktion: ein Limit, dann fällt der Hammer. */
export function Auktion({ a, revision }: { a: NonNullable<FuhrparkView["auktion"]>; revision: number }) {
  const id = useId();
  const { play, pending, error } = usePlay(revision);
  const [payer, setPayer] = useState(a.zahler[0]!.id);
  const geld = a.zahler.find((z) => z.id === payer)!.cash;
  return (
    <section className="card fuhr-auktion" aria-labelledby={`${id}-h`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img src={`/boardroom/${a.bild}.webp`} alt="" />
      <div>
        <p className="lbl">Auktion, nur diesen Monat</p>
        <h2 id={`${id}-h`}>{a.name}</h2>
        <p>
          Geschätzt auf {eur(a.schaetz)}. Du gibst einmal ein Limit ab. Gewinnst du, zahlst du knapp mehr als der Nächste, dazu {Math.round(a.gebuehr * 100)}&nbsp;% Aufgeld.
        </p>
        <div className="fuhr__team">
          <label htmlFor={id}>Wer zahlt?</label>
          <select id={id} value={payer} onChange={(e) => setPayer(e.target.value)}>
            {a.zahler.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name} · {eur(z.cash)}
              </option>
            ))}
          </select>
        </div>
        <div className="fuhr__tun">
          {a.gebote.map((g, i) => (
            <button key={g} type="button" className="btn btn--sm" disabled={pending || geld < g * (1 + a.gebuehr)} onClick={() => play({ type: "fuhrpark", move: "bieten", stufe: i as 0, payer })}>
              Bis {eur(g)}
            </button>
          ))}
        </div>
        {geld < a.gebote[0]! * (1 + a.gebuehr) && <p className="muted small">Auf diesem Konto liegt dafür zu wenig.</p>}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

export function Bestellungen({ b, revision }: { b: FuhrparkView["bestellt"]; revision: number }) {
  return (
    <section className="card mb" aria-label="Bestellungen">
      <h2 className="panel__title">Bestellt</h2>
      <ul className="fuhr-liste">
        {b.map((x) => (
          <li key={x.id}>
            <span>
              <b>{x.name}</b>
              <small className="muted">{x.bereit ? `Steht bereit bis ${x.bis}. Offen: ${eur(x.rest)}.${x.reicht ? "" : " So viel liegt gerade nicht auf dem Konto."}` : `Kommt etwa im ${x.da}.`}</small>
            </span>
            {x.bereit ? (
              <ActionButton action={{ type: "fuhrpark", move: "abholen", id: x.id }} revision={revision} size="sm" variant="primary" disabled={!x.reicht}>
                Abholen
              </ActionButton>
            ) : (
              <ActionButton action={{ type: "fuhrpark", move: "storno", id: x.id }} revision={revision} size="sm" variant="ghost">
                Stornieren, halbe Anzahlung zurück
              </ActionButton>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Seltene Modelle stehen nicht im Autohaus: Warteliste, Auktion oder jemand, der jemanden kennt. */
export function SeltenKauf({ s, revision }: { s: FuhrparkView["selten"][number]; revision: number }) {
  const [weg, setWeg] = useState<"liste" | "kontakt" | null>(null);
  if (s.sperre) return <span className="muted small">{s.sperre}</span>;
  return (
    <div className="fuhr-selten">
      <p className="muted small">Nicht einfach zu kaufen. Etwa alle sieben Monate kommt einer unter den Hammer.</p>
      <div className="fuhr__tun">
        {s.bestellt ? (
          <span className="schip k-pos">Du stehst auf der Liste</span>
        ) : (
          <button type="button" className="btn btn--sm" aria-expanded={weg === "liste"} onClick={() => setWeg(weg === "liste" ? null : "liste")}>
            Warteliste, 4 bis 8 Monate
          </button>
        )}
        {s.kontakt && (
          <button type="button" className="btn btn--sm" aria-expanded={weg === "kontakt"} onClick={() => setWeg(weg === "kontakt" ? null : "kontakt")}>
            Sofort über {s.kontakt.name}
          </button>
        )}
      </div>
      {!s.kontakt && s.kontaktSperre && <p className="muted small">Über dein Netzwerk: {s.kontaktSperre}</p>}
      {weg === "liste" && !s.bestellt && <PayerBuy action={{ type: "fuhrpark", move: "warteliste", id: s.id } as GameAction} payers={s.zahler} revision={revision} label={`${eur(s.anzahlung)} anzahlen`} />}
      {weg === "kontakt" && s.kontakt && (
        <>
          <p className="muted small">Du bist danach etwas schuldig: Wärme −15.</p>
          <PayerBuy action={{ type: "fuhrpark", move: "kontakt", id: s.id } as GameAction} payers={s.kontakt.zahler} revision={revision} label={`Für ${eur(s.kontakt.preis)} kaufen`} />
        </>
      )}
    </div>
  );
}
