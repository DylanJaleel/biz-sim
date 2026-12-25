"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { eur } from "@/components/game/format";
import type { GameAction } from "@/lib/game/types";
import type { AuszugView, KontoLage } from "@/lib/game/konto";
import { Kontoauszug, Kontolage } from "./Kontoauszug";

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

/**
 * Fehlt der Holding Geld für einen Kauf: genau diesen Betrag vom Privatkonto einlegen.
 * Einlegen kostet keine Steuer und keine Tage; die Einlage steht danach im Einlagekonto.
 */
export function HoldingTopUp({ holdingId, holdingName, missing, privateCash, revision }: { holdingId: string; holdingName: string; missing: number; privateCash: number; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const need = Math.ceil(missing);
  if (need <= 0) return null;
  const amount = Math.min(need, Math.floor(privateCash));
  return (
    <div className="hg-form" role="group" aria-label={`Geld in die ${holdingName} einlegen`}>
      <p className="hg-form__hint">
        Der {holdingName} fehlen {eur(need)}.{" "}
        {amount >= need
          ? "Du kannst sie von deinem Privatkonto einlegen: ohne Steuer, sofort auf ihrem Konto."
          : amount > 0
            ? `Privat hast du ${eur(amount)}, danach fehlen noch ${eur(need - amount)}.`
            : "Auf deinem Privatkonto liegt gerade nichts zum Einlegen."}
      </p>
      {amount > 0 && (
        <div className="hg-form__row">
          <button type="button" className="btn btn--sm btn--primary" disabled={pending} onClick={() => play({ type: "holding", move: "deposit", holdingId, amount })}>
            {eur(amount)} aus Privat einlegen
          </button>
        </div>
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Privates Geld in die Holding: eigener Betrag, getrennt vom Ausschütten. */
function DepositForm({ holdingId, holdingName, privateCash, revision }: { holdingId: string; holdingName: string; privateCash: number; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const free = Math.max(0, Math.floor(privateCash));
  const [amount, setAmount] = useState(() => Math.min(free, 1_000_000));
  const id = useId();
  return (
    <div className="hg-form" role="group" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="hg-form__title">
        Aus Privat in die {holdingName} einlegen: privat verfügbar {eur(free)}
      </p>
      <label htmlFor={`${id}-a`} className="hg-form__label">
        Betrag
      </label>
      <input id={`${id}-a`} type="number" min={1000} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Math.round(Number(e.target.value))))} />
      <p className="hg-form__hint">Kostet keine Steuer und keine Tage. Die Holding kauft damit Firmen, Konsortien und Immobilien. Zurück an dich gehen zuerst ihre Gewinne (mit Steuer), danach deine Einlagen steuerfrei.</p>
      <div className="hg-form__row">
        <button type="button" className="btn btn--sm btn--primary" disabled={pending || amount <= 0 || amount > free} onClick={() => play({ type: "holding", move: "deposit", holdingId, amount })}>
          In die Holding einlegen
        </button>
        {free > 0 && amount !== free && (
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setAmount(free)}>
            Alles ({eur(free)})
          </button>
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

/** Geld direkt an eine andere eigene Holding: als Darlehen, ohne Ausschüttung und ohne Steuer. */
function TransferForm({ holdingId, holdingName, cash, others, revision }: { holdingId: string; holdingName: string; cash: number; others: HoldingRef[]; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const free = Math.max(0, Math.floor(cash));
  const [amount, setAmount] = useState(() => Math.min(free, 1_000_000));
  const [pick, setPick] = useState(others[0]?.id ?? "");
  const id = useId();
  const to = others.find((o) => o.id === pick) ?? others[0];
  if (!to) return null;
  return (
    <div className="hg-form" role="group" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="hg-form__title">
        An eine andere Holding überweisen: auf dem Konto {eur(free)}
      </p>
      <label htmlFor={`${id}-s`} className="hg-form__label">
        Empfängerin
      </label>
      <select id={`${id}-s`} value={to.id} onChange={(e) => setPick(e.target.value)}>
        {others.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name} · {o.note}
          </option>
        ))}
      </select>
      <label htmlFor={`${id}-a`} className="hg-form__label">
        Betrag
      </label>
      <input id={`${id}-a`} type="number" min={1000} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Math.round(Number(e.target.value))))} />
      <p className="hg-form__hint">
        Direkt von der {holdingName} an die {to.name}, ohne Steuer und ohne Tage. Das Geld ist ein Darlehen: Die Empfängerin kann damit kaufen und anlegen, es aber nicht an dich ausschütten.
      </p>
      <div className="hg-form__row">
        <button type="button" className="btn btn--sm btn--primary" disabled={pending || amount <= 0 || amount > free} onClick={() => play({ type: "holding", move: "transfer", holdingId, toId: to.id, amount })}>
          Überweisen
        </button>
        {free > 0 && amount !== free && (
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setAmount(free)}>
            Alles ({eur(free)})
          </button>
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

/** Eine andere eigene Holding als Ziel einer Überweisung. */
export interface HoldingRef {
  id: string;
  name: string;
  note: string;
}

interface MoneyProps {
  others: HoldingRef[];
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
export function HoldingMoney({ others, holdingId, holdingName, cash, depot, privateCash, distributable, profit, einlage, revision, payout, compact }: MoneyProps) {
  const { play, pending, error } = usePlay(revision);
  const [amount, setAmount] = useState(() => Math.max(0, Math.min(distributable, 1_000_000)) || 50_000);
  const id = useId();
  // Profits go out first (taxed), then your contributions come back tax-free.
  const taxable = Math.min(amount, Math.max(0, profit));
  const fromEinlage = Math.max(0, Math.min(amount - taxable, einlage));
  const tax = Math.round(taxable * payout.rate);
  const to = payout.parent ? `die ${payout.to}` : "dich";
  return (
    <>
      <TransferForm holdingId={holdingId} holdingName={holdingName} cash={cash} others={others} revision={revision} />
      <DepositForm holdingId={holdingId} holdingName={holdingName} privateCash={privateCash} revision={revision} />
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
    </>
  );
}

/** Überweisen, einlegen und ausschütten an einem Ort unter dem Graphen; „Geld bewegen“ an einer Holding wählt sie hier aus. */
export interface DeskItem extends Omit<MoneyProps, "revision" | "compact"> {
  auszuege: AuszugView[];
  lage: KontoLage;
  geliehen: number;
  verliehen: number;
}

export function MoneyDesk({ items, revision }: { items: DeskItem[]; revision: number }) {
  const [pick, setPick] = useState(items[0]?.holdingId ?? "");
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const ausHash = () => {
      const id = decodeURIComponent(window.location.hash).replace("#geld-", "");
      if (!window.location.hash.startsWith("#geld-")) return;
      setPick(id);
      box.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    };
    ausHash();
    window.addEventListener("hashchange", ausHash);
    return () => window.removeEventListener("hashchange", ausHash);
  }, []);
  const on = items.find((x) => x.holdingId === pick) ?? items[0];
  if (!on) return null;
  return (
    <section ref={box} className="hg-geld" aria-labelledby="hg-geld">
      <div className="hg-geld__kopf">
        <h2 id="hg-geld">Geld deiner Holdings</h2>
        {items.length > 1 && (
          <div className="hg-geld__wahl" role="group" aria-label="Holding">
            {items.map((x) => (
              <button
                key={x.holdingId}
                type="button"
                aria-pressed={x.holdingId === on.holdingId}
                onClick={() => {
                  // Ohne die alte Marke führt „Geld bewegen“ an derselben Holding wieder hierher.
                  window.history.replaceState(null, "", window.location.pathname + window.location.search);
                  setPick(x.holdingId);
                }}
              >
                {x.holdingName} <span className="muted">{eur(x.cash)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="hg-geld__blick">
        <Kontolage
          l={on.lage}
          geld={on.cash}
          geliehen={on.geliehen}
          verliehen={on.verliehen}
          luft={on.payout.parent ? `an die ${on.payout.to} fast steuerfrei` : on.payout.rate > 0 ? `davon gehen ${pctText(on.payout.rate)} Steuer ab` : "ohne Steuer"}
        />
        <Kontoauszug key={on.holdingId} auszuege={on.auszuege} titel="Was sich bewegt hat" />
      </div>
      <div className="hg-geld__felder">
        <HoldingMoney
          key={on.holdingId}
          others={on.others}
          holdingId={on.holdingId}
          holdingName={on.holdingName}
          cash={on.cash}
          depot={on.depot}
          privateCash={on.privateCash}
          distributable={on.distributable}
          profit={on.profit}
          einlage={on.einlage}
          payout={on.payout}
          revision={revision}
        />
      </div>
    </section>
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
  /** Was auf dem Konto für diesen Kauf fehlt. */
  missing?: number;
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
      {chosen.id !== "p" && (chosen.missing ?? 0) > 0 && (
        <HoldingTopUp holdingId={chosen.id} holdingName={chosen.name} missing={chosen.missing!} privateCash={payers.find((p) => p.id === "p")?.cash ?? 0} revision={revision} />
      )}
      {error && (
        <span className="action__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
