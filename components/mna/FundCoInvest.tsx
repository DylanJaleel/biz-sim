"use client";

import { useId } from "react";
import { coInvestAmount, type CoInvestOffer } from "@/lib/game/funds";
import { eur } from "@/components/game/format";

// Die Fonds-Zeile auf dem Kaufbildschirm: Der investierende Fonds steigt zum selben Preis mit ein.
// Oder er kauft die Mehrheit selbst, oder er bleibt draußen.

export type FundMode = "raus" | "mit" | "mehrheit";

export function FundCoInvest({ fund, need, mode, onChange, addon }: { fund: CoInvestOffer; need: number; mode: FundMode; onChange: (mode: FundMode) => void; addon?: boolean }) {
  const name = useId();
  const mit = coInvestAmount(fund, need);
  const lead = !addon && fund.lead ? coInvestAmount(fund, need, true) : 0;
  const share = (amount: number) => (need > 0 ? Math.round((amount / need) * 100) : 0);
  const options: { id: FundMode; label: string; text: string }[] = [
    {
      id: "mit",
      label: mit > 0 ? `${fund.name} zahlt ${eur(mit)} mit (${share(mit)} %)` : `${fund.name}: Der Betrag ist zu klein`,
      text: addon ? "Er hält Anteile an der Plattform und zahlt seinen Teil des neuen Eigenkapitals." : "Zum selben Preis wie du. Die Mehrheit bleibt bei dir.",
    },
    ...(lead > mit
      ? [{ id: "mehrheit" as const, label: `${fund.name} kauft selbst: ${eur(lead)} (${share(lead)} %)`, text: "Du legst nur den Rest dazu und führst die Firma als Manager weiter. Vom Gewinn bekommst du Carry statt des vollen Erlöses." }]
      : []),
    { id: "raus", label: "Ohne Fonds", text: "Du zahlst alles selbst, und der ganze Erlös gehört später dir." },
  ];
  return (
    <fieldset className="mna-field">
      <legend>Dein Fonds</legend>
      <div className="mna-options mna-fund">
        {options.map((o) => (
          <label key={o.id} className={mode === o.id ? "is-on" : undefined}>
            <input type="radio" name={name} checked={mode === o.id} onChange={() => onChange(o.id)} />
            <b>{o.label}</b>
            <span>{o.text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
