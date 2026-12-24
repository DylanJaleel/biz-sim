"use client";

import { useState } from "react";
import type { AktieView } from "@/lib/boerse-view";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";

// Jemand will die Firma: Er bietet für deine Aktien, oder er überbietet dein eigenes Angebot.

const price2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const p0 = (v: number) => `${Math.round(v * 100)} %`;

export function Gebot({ v, revision }: { v: AktieView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const g = v.gebot!;
  const c = v.card;
  const held = c.shares > 0;
  return (
    <section className="card bieten" aria-labelledby="gebot-t">
      <div>
        <p className="lbl">Kaufangebot bis Monatsende</p>
        <h2 id="gebot-t">
          {g.bieter} bietet {price2(g.preis)} je Aktie
        </h2>
        <p>
          {g.art}. {g.stil} Das sind {p0(g.aufschlag)} mehr als vor dem Angebot{g.kgv !== null && v.kgvUeblich !== null ? ` und das ${Math.round(g.kgv)}-Fache des Gewinns. Üblich ist hier das ${Math.round(v.kgvUeblich)}-Fache` : ""}.
        </p>
      </div>
      {held ? (
        <div className="bieten__wahl">
          <button type="button" className="btn btn--primary" disabled={pending || c.gesperrt > 0} onClick={() => play({ type: "gebot", move: "annehmen" })}>
            Alles verkaufen: {eur(c.shares * g.preis)}
          </button>
          <button type="button" className="btn" disabled={pending || g.gefordert || c.pct < g.abPct} onClick={() => play({ type: "gebot", move: "fordern" })}>
            {g.gefordert ? "Forderung gestellt" : c.pct < g.abPct ? `Mehr verlangen (ab ${g.abPct} %)` : `Mehr verlangen (${p0(g.chance)} Chance, 1 Tag)`}
          </button>
          <p className="muted small">
            {c.pct >= 25 ? "Ohne dein Paket kommt die Übernahme kaum zustande. " : "Tust du nichts, bleibst du Aktionär neben einem neuen Mehrheitseigner. "}
            Wer zu viel verlangt, riskiert, dass {g.bieter} geht und der Kurs zurückfällt.
          </p>
        </div>
      ) : (
        <p className="muted">Du hältst keine Aktien. Der Kurs steht schon fast auf dem Angebot.</p>
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function Gefecht({ v, revision, konto }: { v: AktieView; revision: number; konto: number }) {
  const { play, pending, error } = usePlay(revision);
  const g = v.gefecht!;
  const c = v.card;
  const [plus, setPlus] = useState(0.04);
  const preis = Math.round(g.preis * (1 + plus) * 100) / 100;
  // The bank lends the other half.
  const eigen = (g.rest * preis) / 2;
  const fehlt = eigen - konto;
  return (
    <section className="card bieten" aria-labelledby="gefecht-t">
      <div>
        <p className="lbl">
          Bietergefecht, Runde {g.runde} von höchstens {g.runden}
        </p>
        <h2 id="gefecht-t">
          {g.vorn ? `Du liegst vorn mit ${price2(g.mein)}` : `${g.bieter} bietet ${price2(g.preis)}, du ${price2(g.mein)}`}
        </h2>
        <p>
          {g.stil} Das Gebot liegt {p0(g.ueberKurs)} über dem Preis vor dem Streit. {g.vorn ? "Die Antwort kommt zum Monatsende." : "Je höher es geht, desto länger brauchst du, bis sich der Kauf lohnt."}
        </p>
      </div>
      {!g.vorn && (
        <div className="bieten__wahl">
          <label className="tko-slider">
            <span className="tko-slider__head">
              <b>Dein neues Gebot {price2(preis)}</b>
              <b>{eur(eigen)} von dir</b>
            </span>
            <input type="range" min={0.01} max={0.25} step={0.01} value={plus} onChange={(e) => setPlus(Number(e.target.value))} aria-label="Aufschlag auf das Gegengebot" />
          </label>
          <p className={`small ${fehlt > 0 ? "neg" : "muted"}`}>
            {fehlt > 0
              ? `Dir fehlen ${eur(fehlt)}. Die Bank geht nur mit, wenn die Hälfte des Kaufpreises bei ${c.ownerName} liegt. Geld bekommst du durch Verkäufe oder einen Kredit auf das Depot.`
              : `Alle übrigen Aktien kosten zusammen ${eur(g.rest * preis)}, die andere Hälfte leiht die Bank.`}
          </p>
          <button type="button" className="btn btn--primary" disabled={pending || fehlt > 0} onClick={() => play({ type: "stake", move: "erhoehen", listedId: c.id, preis })}>
            Auf {price2(preis)} erhöhen (1 Tag)
          </button>
          <button type="button" className="btn" disabled={pending} onClick={() => play({ type: "stake", move: "andienen", listedId: c.id })}>
            An {g.bieter} verkaufen: {eur(c.shares * g.preis)}
          </button>
          <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => play({ type: "stake", move: "aussteigen", listedId: c.id })}>
            Aussteigen, Aktien behalten
          </button>
        </div>
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
