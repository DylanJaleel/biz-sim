"use client";

import { useId, useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { eur } from "@/components/game/format";

// Bedienung einer Holding im Register-Graph: Firma zuordnen, Geld rein und raus, Depot.

interface AssignProps {
  holdingId: string;
  holdingName: string;
  options: { id: string; name: string; value: number; gain: number }[];
  revision: number;
  cost: number;
  days: number;
}

/** „+ Firma zuordnen“: eine privat gehaltene Beteiligung zum Buchwert in die Holding einbringen. */
export function AssignCompany({ holdingId, holdingName, options, revision, cost, days }: AssignProps) {
  const { play, pending, error } = usePlay(revision);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(options[0]?.id ?? "");
  const id = useId();
  if (options.length === 0) return null;
  const chosen = options.find((o) => o.id === pick) ?? options[0]!;
  if (!open)
    return (
      <button type="button" className="hg-add" onClick={() => setOpen(true)} aria-label={`Firma der ${holdingName} zuordnen`}>
        + Firma zuordnen
      </button>
    );
  return (
    <div className="hg-form" role="group" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="hg-form__title">
        Firma in die {holdingName} einbringen
      </p>
      <label htmlFor={`${id}-s`} className="sr-only">
        Firma
      </label>
      <select id={`${id}-s`} value={chosen.id} onChange={(e) => setPick(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name} · {eur(o.value)}
          </option>
        ))}
      </select>
      <p className="hg-form__hint">
        Zum Buchwert, heute keine Steuer. Verkauft die Holding innerhalb von 7 Jahren, wird der stille Gewinn von {eur(Math.max(0, chosen.gain))} anteilig privat nachversteuert.
        Notar {eur(cost)}, {days === 1 ? "1 Tag" : `${days} Tage`}.
      </p>
      <div className="hg-form__row">
        <button type="button" className="btn btn--sm btn--primary" disabled={pending} onClick={() => play({ type: "holding", move: "assign", holdingId, startupId: chosen.id }, () => setOpen(false))}>
          Einbringen
        </button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => setOpen(false)}>
          Abbrechen
        </button>
      </div>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

interface MoneyProps {
  holdingId: string;
  holdingName: string;
  cash: number;
  depot: number;
  privateCash: number;
  distributable: number;
  profit: number;
  einlage: number;
  revision: number;
}

const FLAT = 0.26375;

/** Geld einlegen, ausschütten (mit Abgeltungsteuer auf den Gewinnanteil) und im Depot der Holding anlegen. */
export function HoldingMoney({ holdingId, holdingName, cash, depot, privateCash, distributable, profit, einlage, revision }: MoneyProps) {
  const { play, pending, error } = usePlay(revision);
  const [amount, setAmount] = useState(50_000);
  const id = useId();
  // The holding pays back your contributions first only after the profits: the profit share is taxed.
  const taxable = Math.min(amount, Math.max(0, profit));
  const fromEinlage = Math.max(0, Math.min(amount - taxable, einlage));
  const tax = Math.round(taxable * FLAT);
  return (
    <div className="hg-form" role="group" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="hg-form__title">
        Geld der {holdingName}
      </p>
      <label htmlFor={`${id}-a`} className="hg-form__label">
        Betrag
      </label>
      <input id={`${id}-a`} type="number" min={1000} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Math.round(Number(e.target.value))))} />
      <p className="hg-form__hint">
        Ausschüttung: {eur(taxable)} aus Gewinnen kosten {eur(tax)} Abgeltungsteuer{fromEinlage > 0 ? `, ${eur(fromEinlage)} Einlagen kommen steuerfrei zurück` : ""}. Höchstens{" "}
        {eur(distributable)}.
      </p>
      <div className="hg-form__row">
        <button type="button" className="btn btn--sm" disabled={pending || amount <= 0 || amount > privateCash} onClick={() => play({ type: "holding", move: "deposit", holdingId, amount })}>
          Einlegen
        </button>
        <button type="button" className="btn btn--sm" disabled={pending || amount <= 0 || amount > distributable} onClick={() => play({ type: "holding", move: "distribute", holdingId, amount })}>
          Ausschütten
        </button>
        <button type="button" className="btn btn--sm btn--ghost" disabled={pending || amount <= 0 || amount > cash} onClick={() => play({ type: "holding", move: "trade", holdingId, assetId: "tech", amount })}>
          In Aktienfonds
        </button>
        <button type="button" className="btn btn--sm btn--ghost" disabled={pending || depot <= 0} onClick={() => play({ type: "holding", move: "trade", holdingId, assetId: "tech", amount: -Math.min(amount, Math.ceil(depot)) })}>
          Aus Aktienfonds
        </button>
      </div>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
