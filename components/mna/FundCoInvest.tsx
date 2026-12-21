"use client";

import type { CoInvestOffer } from "@/lib/game/funds";
import { eur } from "@/components/game/format";

// Die Fonds-Zeile auf dem Kaufbildschirm: Der investierende Fonds steigt zum selben Preis mit ein.
// Für einen einzelnen Deal lässt sie sich abwählen; dann zahlst du alles selbst.

export function FundCoInvest({ fund, amount, need, on, onChange, addon }: { fund: CoInvestOffer; amount: number; need: number; on: boolean; onChange: (on: boolean) => void; addon?: boolean }) {
  const share = need > 0 ? Math.round((amount / need) * 100) : 0;
  return (
    <div className="mna-options mna-fund">
      <label className={on ? "is-on" : undefined}>
        <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
        <b>
          {!on
            ? `${fund.name} bleibt draußen`
            : amount > 0
              ? `${fund.name} beteiligt sich mit ${eur(amount)} (${share} %)`
              : `${fund.name}: Der Betrag ist zu klein für den Fonds`}
        </b>
        <span>
          {addon
            ? "Der Fonds hält Anteile an der Plattform und zahlt seinen Teil des neuen Eigenkapitals, zum selben Preis wie du."
            : "Zum selben Preis wie du, die Mehrheit bleibt bei dir."}{" "}
          Seine Erlöse gehen an die Investoren des Fonds; du bekommst Gebühr und Carry. Abwählen heißt: Du zahlst alles selbst.
        </span>
      </label>
    </div>
  );
}
