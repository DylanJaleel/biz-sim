"use client";

import { useId, useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { eur } from "@/components/game/format";
import type { GameAction } from "@/lib/game/types";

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
  /** Wohin die Ausschüttung geht („dich privat“ oder die Familienholding) und der Satz auf den Gewinnanteil. */
  payout: { to: string; parent: boolean; rate: number };
  /** Ohne Depot-Knöpfe (Übersichtsseite). */
  compact?: boolean;
}

const pctText = (r: number) => `${(r * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 })} %`;

/** Geld einlegen, ausschütten (an dich oder die Familienholding) und im Depot der Holding anlegen. */
export function HoldingMoney({ holdingId, holdingName, cash, depot, privateCash, distributable, profit, einlage, revision, payout, compact }: MoneyProps) {
  const { play, pending, error } = usePlay(revision);
  const [amount, setAmount] = useState(() => Math.max(0, Math.min(distributable, 1_000_000)) || 50_000);
  const id = useId();
  // Profits go out first (taxed), then your contributions come back tax-free.
  const taxable = Math.min(amount, Math.max(0, profit));
  const fromEinlage = Math.max(0, Math.min(amount - taxable, einlage));
  const tax = Math.round(taxable * payout.rate);
  const to = payout.parent ? `die ${payout.to}` : "dich";
  return (
    <div className="hg-form" role="group" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="hg-form__title">
        Geld der {holdingName}: ausschüttbar {eur(distributable)}
      </p>
      <label htmlFor={`${id}-a`} className="hg-form__label">
        Betrag
      </label>
      <input id={`${id}-a`} type="number" min={1000} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Math.round(Number(e.target.value))))} />
      <p className="hg-form__hint" aria-live="polite">
        An {to}: {eur(taxable)} aus Gewinnen kosten {eur(tax)} Steuer ({pctText(payout.rate)}
        {payout.parent ? ", 95 % steuerfrei nach § 8b KStG" : ""}){fromEinlage > 0 ? `, ${eur(fromEinlage)} Einlagen kommen steuerfrei zurück` : ""}.
        {payout.parent ? " Das Geld bleibt in der Familie und arbeitet dort weiter." : ""}
      </p>
      <div className="hg-form__row">
        <button type="button" className="btn btn--sm btn--primary" disabled={pending || amount <= 0 || amount > distributable} onClick={() => play({ type: "holding", move: "distribute", holdingId, amount })}>
          Ausschütten an {payout.parent ? payout.to : "dich privat"}
        </button>
        {distributable > 0 && amount !== distributable && (
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setAmount(distributable)}>
            Alles ({eur(distributable)})
          </button>
        )}
        {!compact && (
          <>
            <button type="button" className="btn btn--sm" disabled={pending || amount <= 0 || amount > privateCash} onClick={() => play({ type: "holding", move: "deposit", holdingId, amount })}>
              Einlegen
            </button>
            <button type="button" className="btn btn--sm btn--ghost" disabled={pending || amount <= 0 || amount > cash} onClick={() => play({ type: "holding", move: "trade", holdingId, assetId: "tech", amount })}>
              In Aktienfonds
            </button>
            <button type="button" className="btn btn--sm btn--ghost" disabled={pending || depot <= 0} onClick={() => play({ type: "holding", move: "trade", holdingId, assetId: "tech", amount: -Math.min(amount, Math.ceil(depot)) })}>
              Aus Aktienfonds
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Wegzug ins Ausland: einmalige Entscheidung mit zweitem Schritt zur Bestätigung. */
export function MoveAbroad({ revision, options, tax, cost, blocker }: { revision: number; options: { id: "ch" | "ae"; name: string; text: string }[]; tax: number; cost: number; blocker: string | null }) {
  const { play, pending, error } = usePlay(revision);
  const [pick, setPick] = useState<"ch" | "ae" | null>(null);
  const id = useId();
  const chosen = options.find((o) => o.id === pick);
  return (
    <div className="hg-form" role="group" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="hg-form__title">
        Wohin?
      </p>
      <div className="hg-form__row">
        {options.map((o) => (
          <button key={o.id} type="button" className={`btn btn--sm${pick === o.id ? " btn--primary" : ""}`} aria-pressed={pick === o.id} disabled={Boolean(blocker)} onClick={() => setPick(o.id)}>
            {o.name}
          </button>
        ))}
      </div>
      {chosen && (
        <div className="notice notice--warn" role="alertdialog" aria-labelledby={`${id}-c`}>
          <p id={`${id}-c`}>
            <b>Wirklich nach {chosen.name}?</b> Das lässt sich nicht rückgängig machen. Wegzugsteuer {eur(tax)} in sieben Jahresraten, dazu {eur(cost)} für Umzug und Anwälte. {chosen.text}
          </p>
          <div className="hg-form__row">
            <button type="button" className="btn btn--sm btn--danger" disabled={pending} onClick={() => play({ type: "tax", move: chosen.id === "ch" ? "moveCH" : "moveAE" }, () => setPick(null))}>
              Ja, Wohnsitz nach {chosen.name} verlegen
            </button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => setPick(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
      {blocker && <p className="hg-form__hint">{blocker}</p>}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

interface PayerOption {
  id: string;
  name: string;
  cash: number;
  blocker: string | null;
  note: string;
}

/** Kaufen mit Wahl, wer zahlt: du privat oder eine deiner Holdings. */
export function PayerBuy({ action, payers, revision, label, disabled }: { action: GameAction; payers: PayerOption[]; revision: number; label: string; disabled?: boolean }) {
  const { play, pending, error } = usePlay(revision);
  const [payer, setPayer] = useState(payers.find((p) => !p.blocker)?.id ?? "p");
  const id = useId();
  const chosen = payers.find((p) => p.id === payer) ?? payers[0]!;
  return (
    <div className="payer">
      <label htmlFor={`${id}-p`} className="payer__label">
        Wer zahlt?
      </label>
      <select id={`${id}-p`} value={chosen.id} onChange={(e) => setPayer(e.target.value)} aria-describedby={`${id}-n`}>
        {payers.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {eur(p.cash)}
          </option>
        ))}
      </select>
      <button type="button" className="btn btn--sm" disabled={disabled || pending || Boolean(chosen.blocker)} onClick={() => play({ ...action, ...(chosen.id !== "p" ? { payer: chosen.id } : {}) } as GameAction)}>
        {label}
      </button>
      <small id={`${id}-n`} className="muted payer__note">
        {chosen.blocker ?? chosen.note}
      </small>
      {error && (
        <span className="action__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
