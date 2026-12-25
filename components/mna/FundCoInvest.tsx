"use client";

import { useId } from "react";
import { coInvestAmount, type CoInvestOffer } from "@/lib/game/funds";
import { eur } from "@/components/game/format";

// Die Fonds-Zeile auf dem Kaufbildschirm: Du schiebst, wie viel dein Fonds zahlt. Bis zur Hälfte
// zieht er mit, darüber kauft er die Mehrheit selbst.

/** Was der Fonds bei diesem Kauf höchstens zahlen darf. */
export const fundMax = (fund: CoInvestOffer | null | undefined, need: number, addon?: boolean): number => Math.max(coInvestAmount(fund, need), addon ? 0 : coInvestAmount(fund, need, true));

/** Der gewählte Betrag; ohne Wahl zieht der Fonds normal mit. */
export function fundPart(fund: CoInvestOffer | null | undefined, need: number, wahl: number | null, addon?: boolean): number {
  if (wahl === null) return coInvestAmount(fund, need);
  return coInvestAmount(fund, need, !addon, wahl);
}

export function FundCoInvest({ fund, need, value, onChange, addon }: { fund: CoInvestOffer; need: number; value: number | null; onChange: (betrag: number) => void; addon?: boolean }) {
  const id = useId();
  const mit = coInvestAmount(fund, need);
  const max = fundMax(fund, need, addon);
  const jetzt = fundPart(fund, need, value, addon);
  const share = need > 0 ? Math.round((jetzt / need) * 100) : 0;
  const stufen = [...new Set([0, mit, max])];
  return (
    <fieldset className="mna-field">
      <legend>Dein Fonds</legend>
      {max === 0 ? (
        <p className="muted small">Der Betrag ist zu klein für {fund.name}.</p>
      ) : (
        <div className="mna-fund">
          <label htmlFor={id}>
            {fund.name} zahlt <b>{eur(jetzt)}</b> ({share} %), du {eur(need - jetzt)}
          </label>
          <input id={id} type="range" min={0} max={max} step={1000} value={jetzt} onChange={(e) => onChange(Number(e.target.value))} />
          <div className="mna-fund__stufen">
            {stufen.map((s) => (
              <button key={s} type="button" className="btn btn--sm" aria-pressed={s === jetzt} onClick={() => onChange(s)}>
                {s === 0 ? "Ohne Fonds" : s === mit ? `Mitziehen: ${eur(s)}` : `So viel er darf: ${eur(s)}`}
              </button>
            ))}
          </div>
          <p className="muted small">
            {jetzt === 0
              ? "Der ganze Erlös gehört später dir."
              : share > 50
                ? "Der Fonds hält die Mehrheit, du führst die Firma als Manager weiter. Vom Gewinn bekommst du Carry statt des vollen Erlöses."
                : addon
                  ? "Er hält schon Anteile an der Firma und zahlt seinen Teil des neuen Eigenkapitals."
                  : "Zum selben Preis wie du. Die Mehrheit bleibt bei dir."}
          </p>
        </div>
      )}
    </fieldset>
  );
}
