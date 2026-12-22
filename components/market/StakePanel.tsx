"use client";

import { useState } from "react";
import type { HvVote, StakeCard, TalkTopic } from "@/lib/game/stakes";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { HoldingTopUp } from "@/components/holding/HoldingControls";
import { Spark } from "./Spark";

// Eine börsennotierte Firma als strategische Beteiligung: Paket aufbauen mit Meldeschwellen,
// ab 10 % mit dem Vorstand reden, ab 15 % in den Aufsichtsrat, bei der Hauptversammlung abstimmen,
// ab 20 % ein Übernahmeangebot, und 30 % nur mit Angebot an alle.

const THRESHOLDS = [3, 5, 10, 15, 20, 25, 30, 50];
const SCALE = 50;
const p1 = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const price2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const TOPICS: { id: TalkTopic; label: string }[] = [
  { id: "dividende", label: "Höhere Dividende" },
  { id: "strategie", label: "Klarere Strategie" },
  { id: "kosten", label: "Kosten senken" },
];

export type StakePanelCard = Omit<StakeCard, "hv"> & {
  hv?: { month: number; items: { id: string; title: string; text: string; hint?: string }[]; votes: Partial<Record<string, HvVote>>; tally: Record<string, { yes: number; passed: boolean }> };
};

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

export function StakePanel({ c, payers, revision }: { c: StakePanelCard; payers: { id: string; name: string; cash: number }[]; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [amount, setAmount] = useState(1_000_000);
  const [payer, setPayer] = useState(c.shares > 0 ? c.owner : "p");
  const [topic, setTopic] = useState<TalkTopic>("dividende");
  const [premium, setPremium] = useState(0.15);
  const held = c.shares > 0;
  const buyer = payers.find((p) => p.id === (held ? c.owner : payer));
  const cash = buyer?.cash ?? 0;
  const first = c.history[0] ?? c.price;
  const change = first ? c.price / first - 1 : 0;
  const offer = Math.round(c.minOffer * (1 + premium) * 100) / 100;
  const restCost = (c.cap / c.price - c.shares) * offer;
  const below = Number.isFinite(c.maxBelow) ? c.maxBelow : null;
  return (
    <article className="card stake" id={`b-${c.id}`} aria-labelledby={`b-${c.id}-t`}>
      <div className="ch">
        <div>
          <h3 id={`b-${c.id}-t`}>{c.name}</h3>
          <small>
            {c.sector} · Börsenwert {eur(c.cap)} · Dividende {p1(c.yield * 100)}
          </small>
        </div>
        <div className="stake__price">
          <b>{price2(c.price)}</b>
          <span className={change >= 0 ? "pos" : "neg"}>{(change * 100).toLocaleString("de-DE", { maximumFractionDigits: 1, signDisplay: "always" })} %</span>
        </div>
      </div>
      <Spark values={c.history} label={`Kursverlauf ${c.name}`} />
      <p className="muted small">{c.note}</p>
      <div className="trio">
        <div>
          <small>Dein Anteil</small>
          <b>{p1(c.pct)}</b>
        </div>
        <div>
          <small>Wert</small>
          <b>{eur(c.value)}</b>
        </div>
        <div>
          <small>Gewinn</small>
          <b className={c.value - c.cost >= 0 ? "pos" : "neg"}>{held ? eur(c.value - c.cost) : "–"}</b>
        </div>
      </div>
      <ThresholdBar pct={c.pct} {...(c.anchor ? { anchor: c.anchor } : {})} />
      <div className="stake__chips">
        {held && <span className="schip">{c.ownerName}</span>}
        {c.seat && <span className="schip k-acc">Aufsichtsrat</span>}
        {c.seatAsk && <span className="schip k-warn">Kandidatur zur HV</span>}
        {c.anchor && <span className="schip">{`${c.anchor.name} ${c.anchor.pct} %`}</span>}
        {c.push && <span className="schip k-pos">Zusage des Vorstands</span>}
        {c.loan > 0 && <span className="schip k-neg">Kredit {eur(c.loan)}</span>}
      </div>

      <div className="asset__trade">
        <label>
          <span className="sr-only">Betrag in Euro</span>
          <input type="number" min={1000} step={100_000} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))} />
        </label>
        {!held && payers.length > 1 && (
          <label>
            <span className="sr-only">Wer kauft</span>
            <select value={payer} onChange={(e) => setPayer(e.target.value)}>
              {payers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className="btn btn--sm btn--primary"
          disabled={pending || amount < 1000 || amount > cash || c.volumeLeft <= 0}
          onClick={() => play({ type: "stake", move: "buy", listedId: c.id, amount, ...(held ? {} : { payer }) })}
        >
          Kaufen
        </button>
        <button type="button" className="btn btn--sm" disabled={pending || !held} onClick={() => play({ type: "stake", move: "sell", listedId: c.id, amount: Math.min(amount, c.value) })}>
          Verkaufen
        </button>
        <button type="button" className="btn btn--sm btn--ghost" aria-pressed={c.watched} disabled={pending} onClick={() => play({ type: "stake", move: "watch", listedId: c.id })}>
          {c.watched ? "Von der Merkliste" : "Merken"}
        </button>
      </div>
      {buyer && buyer.id !== "p" && amount > cash && (
        <HoldingTopUp holdingId={buyer.id} holdingName={buyer.name} missing={amount - cash} privateCash={payers.find((p) => p.id === "p")?.cash ?? 0} revision={revision} />
      )}
      <p className="muted small">
        Diesen Monat noch {c.volumeLeft.toLocaleString("de-DE")} Aktien handelbar
        {below !== null ? (below > 0 ? `, bis 29,9 % höchstens ${eur(below)}` : ", unter 30 % geht nichts mehr") : ""}. Jeder Kauf hebt den Kurs, jede Meldeschwelle steht in der Zeitung.
      </p>

      {held && c.pct >= 10 && (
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
              {c.canSeat ? `Aufsichtsrat: ${c.canSeat}` : "Aufsichtsratssitz verlangen"}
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
            {c.canTender ? `Angebot: ${c.canTender}` : "Angebot veröffentlichen (2 Tage)"}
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
