"use client";

import { useState } from "react";
import type { AktieView } from "@/lib/boerse-view";
import type { TalkTopic } from "@/lib/game/stakes";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";

// Was dir dein Anteil an Einfluss gibt: ab 10 % ein Gespräch mit dem Vorstand, ab 15 % der
// Aufsichtsrat, ab 20 % ein Übernahmeangebot. Dazu die Hauptversammlung.

const THRESHOLDS = [3, 5, 10, 15, 20, 25, 30, 50];
const SCALE = 50;
const p1 = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const price2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const TOPICS: { id: TalkTopic; label: string }[] = [
  { id: "dividende", label: "Höhere Dividende" },
  { id: "strategie", label: "Klarere Strategie" },
  { id: "kosten", label: "Kosten senken" },
];
const STUFEN = [
  { ab: 3, text: "Meldung in der Zeitung" },
  { ab: 10, text: "Gespräch mit dem Vorstand" },
  { ab: 15, text: "Sitz im Aufsichtsrat" },
  { ab: 20, text: "Übernahmeangebot" },
  { ab: 25, text: "Beschlüsse blockieren" },
  { ab: 50, text: "Der Vorstand folgt dir" },
];

export function ThresholdBar({ pct, anchor }: { pct: number; anchor?: { name: string; pct: number } }) {
  const at = (v: number) => `${(Math.min(v, SCALE) / SCALE) * 100}%`;
  return (
    <div className="thr" role="img" aria-label={`Dein Anteil ${p1(pct)}; Meldeschwellen bei ${THRESHOLDS.join(", ")} %${anchor ? `; ${anchor.name} hält ${anchor.pct} %` : ""}`}>
      <div className="thr__track">
        <i className="thr__fill" style={{ width: at(pct) }} />
        {THRESHOLDS.map((t) => (
          <b key={t} className={`thr__tick${pct >= t ? " is-on" : ""}${t === 30 ? " is-ctrl" : ""}`} style={{ left: at(t) }} />
        ))}
      </div>
      <div className="thr__labels" aria-hidden="true">
        {THRESHOLDS.map((t) => (
          <span key={t} style={{ left: at(t) }} className={t === 30 ? "is-ctrl" : undefined}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Einfluss({ c, revision }: { c: AktieView["card"]; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [topic, setTopic] = useState<TalkTopic>("dividende");
  const [premium, setPremium] = useState(0.15);
  const offer = Math.round(c.minOffer * (1 + premium) * 100) / 100;
  const restCost = (c.cap / c.price - c.shares) * offer;
  const naechste = STUFEN.find((s) => c.pct < s.ab);
  return (
    <article className="card stake" id="einfluss" aria-labelledby="einfluss-t">
      <div className="ch">
        <div>
          <h2 id="einfluss-t">Dein Einfluss</h2>
          <small>{naechste ? `Ab ${naechste.ab} %: ${naechste.text}` : "Mehr geht nicht: Die Firma hört auf dich"}</small>
        </div>
        <b>{p1(c.pct)}</b>
      </div>
      <ThresholdBar pct={c.pct} {...(c.anchor ? { anchor: c.anchor } : {})} />
      <div className="stake__chips">
        {c.seat && <span className="schip k-acc">Aufsichtsrat</span>}
        {c.seatAsk && <span className="schip k-warn">Kandidatur zur Hauptversammlung</span>}
        {c.anchor && <span className="schip">{`${c.anchor.name} hält ${c.anchor.pct} %`}</span>}
        {c.push && <span className="schip k-pos">Zusage des Vorstands</span>}
        {c.loan > 0 && <span className="schip k-neg">Kredit der Übernahme {eur(c.loan)}</span>}
      </div>
      {c.shares > 0 && c.pct >= 10 && (
        <div className="stake__gov">
          <div className="asset__trade">
            <label>
              <span className="sr-only">Thema</span>
              <select value={topic} onChange={(e) => setTopic(e.target.value as TalkTopic)}>
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn--sm" disabled={pending || Boolean(c.canTalk)} onClick={() => play({ type: "stake", move: "talk", listedId: c.id, topic })}>
              Gespräch mit dem Vorstand{c.canTalk ? ` (${c.canTalk})` : " (1 Tag)"}
            </button>
            <button type="button" className="btn btn--sm" disabled={pending || Boolean(c.canSeat)} onClick={() => play({ type: "stake", move: "seat", listedId: c.id })}>
              {c.canSeat ? (c.seat ? "Du sitzt im Aufsichtsrat" : `Aufsichtsrat: ${c.canSeat}`) : "Aufsichtsratssitz verlangen"}
            </button>
          </div>
          <label className="tko-slider">
            <span className="tko-slider__head">
              <b>Übernahmeangebot an alle Aktionäre</b>
              <b>
                {price2(offer)} · +{Math.round(premium * 100)} %
              </b>
            </span>
            <input type="range" min={0} max={0.4} step={0.01} value={premium} disabled={Boolean(c.canTender)} onChange={(e) => setPremium(Number(e.target.value))} />
            <span className="muted small">
              Mindestpreis nach WpÜG {price2(c.minOffer)}. Nehmen alle an, kostet es {eur(restCost)}; die Hälfte muss da sein, den Rest leiht die Bank.
            </span>
          </label>
          <button type="button" className="btn btn--sm" disabled={pending || Boolean(c.canTender)} onClick={() => play({ type: "stake", move: "tender", listedId: c.id, premium })}>
            {c.canTender ? `${c.canTender.charAt(0).toUpperCase()}${c.canTender.slice(1)}` : "Angebot veröffentlichen (2 Tage)"}
          </button>
        </div>
      )}

      {c.hv && (
        <div className="stake__hv" aria-label="Hauptversammlung in diesem Monat">
          <p className="lbl">Hauptversammlung diesen Monat · Briefwahl</p>
          <ul className="list">
            {c.hv.items.map((i) => {
              const vote = c.hv!.votes[i.id];
              const t = c.hv!.tally[i.id];
              return (
                <li key={i.id} className="list__row">
                  <span>
                    <b>{i.title}</b>
                    <br />
                    <small className="muted">
                      {i.text}
                      {i.hint ? ` ${i.hint}` : ""}
                    </small>
                  </span>
                  <span className="asset__trade">
                    <button type="button" className="btn btn--sm" aria-pressed={vote === "yes"} disabled={pending} onClick={() => play({ type: "stake", move: "vote", listedId: c.id, itemId: i.id, vote: "yes" })}>
                      Ja
                    </button>
                    <button type="button" className="btn btn--sm" aria-pressed={vote === "no"} disabled={pending} onClick={() => play({ type: "stake", move: "vote", listedId: c.id, itemId: i.id, vote: "no" })}>
                      Nein
                    </button>
                    {t && <small className={t.passed ? "pos" : "neg"}>Prognose {Math.round(t.yes * 100)} % Ja</small>}
                  </span>
                </li>
              );
            })}
          </ul>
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
