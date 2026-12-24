"use client";

import { useState } from "react";
import type { AktieView } from "@/lib/boerse-view";
import type { ThesenArt } from "@/lib/game/boerse";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { HoldingTopUp } from "@/components/holding/HoldingControls";

// Kaufen mit Begründung, verkaufen am Markt oder als Paket an einen Großanleger.

const ARTEN: { id: ThesenArt; name: string; frage: string }[] = [
  { id: "wachstum", name: "Wächst stärker als erwartet", frage: "Die nächsten Quartale schlagen im Schnitt die Schätzungen." },
  { id: "bewertung", name: "Ist zu billig", frage: "Der Kurs läuft 5 Punkte besser als der Markt." },
  { id: "dividende", name: "Zahlt verlässlich", frage: "Die Dividende bleibt, der Kurs fällt höchstens um 10 %." },
  { id: "wende", name: "Dreht nach oben", frage: "Am Ende liegen zwei Quartale in Folge über den Schätzungen." },
  { id: "uebernahme", name: "Wird übernommen", frage: "Jemand macht ein Kaufangebot." },
];
const STUFEN = [0.05, 0.1, 0.25, 0.5];

export function Handel({ v, payers, revision, gesperrtDurch }: { v: AktieView; payers: { id: string; name: string; cash: number }[]; revision: number; gesperrtDurch: string | null }) {
  const c = v.card;
  const { play, pending, error } = usePlay(revision);
  const held = c.shares > 0;
  const [payer, setPayer] = useState(held ? c.owner : [...payers].sort((a, b) => b.cash - a.cash)[0]!.id);
  const buyer = payers.find((p) => p.id === (held ? c.owner : payer)) ?? payers[0]!;
  const grenze = Math.floor(Math.min(Number.isFinite(c.maxBelow) ? c.maxBelow : Infinity, c.volumeLeft * c.price));
  const [amount, setAmount] = useState(() => Math.max(1000, Math.min(grenze, Math.round((buyer.cash * 0.1) / 1000) * 1000)));
  const [these, setThese] = useState<ThesenArt | null>(null);
  const [verkauf, setVerkauf] = useState(0.5);
  const paket = c.value * 0.94;
  const zuViel = amount > grenze;
  return (
    <article className="card handel" aria-labelledby="handel-t">
      <h2 id="handel-t">{held ? "Nachkaufen oder verkaufen" : "Kaufen"}</h2>
      {gesperrtDurch ? (
        <p className="muted">{gesperrtDurch}</p>
      ) : (
        <>
          <div className="handel__zeile">
            <label>
              <span className="lbl">Betrag in Euro</span>
              <input type="number" min={1000} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))} />
            </label>
            {payers.length > 1 && (
              <label>
                <span className="lbl">Wer zahlt</span>
                <select value={buyer.id} disabled={held} onChange={(e) => setPayer(e.target.value)}>
                  {payers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({eur(p.cash)})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="tafel__filter" role="group" aria-label="Betrag wählen">
            {STUFEN.map((s) => {
              const b = Math.min(grenze, Math.floor(buyer.cash * s));
              return (
                <button key={s} type="button" className="btn btn--sm" disabled={b < 1000} onClick={() => setAmount(b)}>
                  {s * 100} % vom Konto
                </button>
              );
            })}
          </div>
          {!v.these && (
            <fieldset className="handel__thesen">
              <legend>Warum kaufst du? Nach zwölf Monaten siehst du, ob du recht hattest.</legend>
              {ARTEN.map((a) => (
                <label key={a.id} className={these === a.id ? "is-on" : ""}>
                  <input type="radio" name="these" checked={these === a.id} onChange={() => setThese(a.id)} />
                  <span>
                    <b>{a.name}</b>
                    <small>{a.frage}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <button
            type="button"
            className="btn btn--primary"
            disabled={pending || amount < 1000 || amount * 1.001 > buyer.cash || zuViel || grenze < 1000}
            onClick={() => play({ type: "stake", move: "buy", listedId: c.id, amount, ...(held ? {} : { payer: buyer.id }), ...(these && !v.these ? { these } : {}) })}
          >
            {these || v.these ? `Für ${eur(amount)} kaufen` : `Ohne These für ${eur(amount)} kaufen`}
          </button>
          <p className={`small ${zuViel ? "neg" : "muted"}`}>
            {grenze < 1000 ? "Diesen Monat geht nicht mehr: Das Handelsvolumen ist ausgeschöpft oder du stehst kurz vor 30 %." : `Diesen Monat gibt der Markt noch Aktien für ${eur(grenze)} her. Große Käufe treiben den Kurs.`}
          </p>
          {buyer.id !== "p" && amount > buyer.cash && (
            <HoldingTopUp holdingId={buyer.id} holdingName={buyer.name} missing={amount * 1.001 - buyer.cash} privateCash={payers.find((p) => p.id === "p")?.cash ?? 0} revision={revision} />
          )}
        </>
      )}
      {held && !gesperrtDurch && (
        <div className="handel__verkauf">
          {c.gesperrt > 0 ? (
            <p className="muted">
              Deine Aktien aus dem Börsengang sind noch {c.gesperrt} Monat{c.gesperrt === 1 ? "" : "e"} gesperrt. Danach entscheidest du, ob du verkaufst.
            </p>
          ) : (
            <>
              <label className="tko-slider">
                <span className="tko-slider__head">
                  <b>{Math.round(verkauf * 100)} % verkaufen</b>
                  <b>{eur(c.value * verkauf)}</b>
                </span>
                <input type="range" min={0.1} max={1} step={0.1} value={verkauf} onChange={(e) => setVerkauf(Number(e.target.value))} aria-label="Anteil deiner Aktien" />
              </label>
              <div className="asset__trade">
                <button type="button" className="btn btn--sm" disabled={pending || c.volumeLeft <= 0} onClick={() => play({ type: "stake", move: "sell", listedId: c.id, amount: Math.ceil(c.value * verkauf) })}>
                  Am Markt verkaufen
                </button>
                <button type="button" className="btn btn--sm btn--ghost" disabled={pending} onClick={() => play({ type: "stake", move: "block", listedId: c.id })}>
                  Alles als Paket: {eur(paket)}
                </button>
              </div>
              <p className="muted small">
                {c.value * verkauf > c.volumeLeft * c.price ? `Am Markt gehen diesen Monat nur ${eur(c.volumeLeft * c.price)} weg, der Rest bleibt liegen. ` : ""}
                Ein Großanleger nimmt alles sofort, mit 6 % Abschlag.
              </p>
            </>
          )}
        </div>
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

export function Merken({ id, gemerkt, revision }: { id: string; gemerkt: boolean; revision: number }) {
  const { play, pending } = usePlay(revision);
  return (
    <button type="button" className="btn btn--sm" aria-pressed={gemerkt} disabled={pending} onClick={() => play({ type: "stake", move: "watch", listedId: id })}>
      {gemerkt ? "Auf der Merkliste" : "Merken"}
    </button>
  );
}
