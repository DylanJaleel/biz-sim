"use client";

import { useState } from "react";
import type { AssetDef } from "@/lib/game/market";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { Spark } from "./Spark";

export interface Depotteil {
  id: string;
  name: string;
  cash: number;
  units: number;
  invested: number;
}

export function AssetCard({ asset, price, history, depots, revision }: { asset: AssetDef; price: number; history: number[]; depots: Depotteil[]; revision: number }) {
  const [amount, setAmount] = useState(10_000);
  const [wer, setWer] = useState(() => [...depots].sort((a, b) => b.units - a.units || b.cash - a.cash)[0]!.id);
  const { play, pending, error } = usePlay(revision);
  const d = depots.find((x) => x.id === wer) ?? depots[0]!;
  const { cash, invested } = d;
  const value = d.units * price;
  const first = history[0] ?? price;
  const change = first ? price / first - 1 : 0;
  const handle = (betrag: number) => play(d.id === "p" ? { type: "trade", assetId: asset.id, amount: betrag } : { type: "holding", move: "trade", holdingId: d.id, assetId: asset.id, amount: betrag });
  return (
    <article className="card asset">
      <header className="asset__head">
        <div>
          <p className="eyebrow">{asset.kind}</p>
          <h2 className="panel__title">{asset.name}</h2>
        </div>
        <div className="asset__price">
          <b>{asset.vol === 0 ? `${(asset.yield * 100).toLocaleString("de-DE")} % p. a.` : price.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
          {asset.vol > 0 && <span className={change >= 0 ? "pos" : "neg"}>{(change * 100).toLocaleString("de-DE", { maximumFractionDigits: 1, signDisplay: "always" })} %</span>}
        </div>
      </header>
      {asset.vol > 0 ? <Spark values={history} label={`Kursverlauf ${asset.name}`} /> : <div className="asset__chart asset__chart--flat" aria-hidden="true" />}
      <p className="muted small">{asset.note}</p>
      <dl className="asset__facts">
        <div>
          <dt>Ausschüttung</dt>
          <dd>{asset.yield > 0 ? `${(asset.yield * 100).toLocaleString("de-DE")} % p. a. · ${asset.payEvery === 3 ? "quartalsweise" : "monatlich"}` : "keine"}</dd>
        </div>
        <div>
          <dt>{depots.length > 1 ? `Bestand ${d.name}` : "Dein Bestand"}</dt>
          <dd>
            {eur(value)}
            {invested > 0 && <small className={value - invested >= 0 ? "pos" : "neg"}> ({eur(value - invested)})</small>}
          </dd>
        </div>
      </dl>
      <div className="asset__trade">
        {depots.length > 1 && (
          <label>
            <span className="sr-only">Welches Depot</span>
            <select value={d.id} onChange={(e) => setWer(e.target.value)}>
              {depots.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}: {eur(x.cash)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span className="sr-only">Betrag in Euro</span>
          <input type="number" min={100} step={1000} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))} />
        </label>
        <button type="button" className="btn btn--sm btn--primary" disabled={pending || amount <= 0 || amount > cash} onClick={() => handle(amount)}>
          Kaufen
        </button>
        <button type="button" className="btn btn--sm" disabled={pending || value <= 0} onClick={() => handle(-Math.min(amount, value))}>
          Verkaufen
        </button>
        {value > 0 && (
          <button type="button" className="btn btn--sm btn--ghost" disabled={pending} onClick={() => handle(-Math.ceil(value))}>
            Alles
          </button>
        )}
      </div>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}
