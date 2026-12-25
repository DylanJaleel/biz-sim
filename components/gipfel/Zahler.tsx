"use client";

import { eur } from "@/components/game/format";

/** Wer zahlt: privat oder eine Holding. Zeigt den Kontostand und was fehlt. */
export function Zahler({ zahler, payer, setPayer, betrag, id }: { zahler: { id: string; name: string; cash: number }[]; payer: string; setPayer: (id: string) => void; betrag: number; id: string }) {
  const da = zahler.find((z) => z.id === payer)?.cash ?? 0;
  return (
    <div className="gip__zahler">
      <label htmlFor={id}>Bezahlt von</label>
      <select id={id} value={payer} onChange={(e) => setPayer(e.target.value)}>
        {zahler.map((z) => (
          <option key={z.id} value={z.id}>
            {z.name}, {eur(z.cash)}
          </option>
        ))}
      </select>
      {betrag > da && <small className="is-schlecht">Dort fehlen bis zu {eur(betrag - da)}.</small>}
    </div>
  );
}
