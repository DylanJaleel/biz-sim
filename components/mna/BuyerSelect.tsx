"use client";

import type { Buyers } from "@/lib/game/holdco";
import { eur } from "@/components/game/format";

// Wer die Firma kauft: du privat oder eine deiner Holdings. Die Holding zahlt
// zuerst aus ihrem Konto, was fehlt, kommt als Einlage von dir dazu.

/** What the chosen buyer can put on the table: the holding's account first, then yours. */
export function buyerFunds(buyers: Buyers, id: string): number {
  const own = buyers.list.find((b) => b.id === "p")?.cash ?? 0;
  return id === "p" ? own : own + (buyers.list.find((b) => b.id === id)?.cash ?? 0);
}

export function BuyerSelect({ buyers, value, onChange, amount, moves }: { buyers: Buyers; value: string; onChange: (id: string) => void; amount: number; /** A private stake moves under the holding with this purchase. */ moves?: boolean }) {
  const chosen = buyers.list.find((b) => b.id === value) ?? buyers.list[0]!;
  if (buyers.list.length < 2) {
    return buyers.fixed && chosen.id === "p" && !moves ? <p className="muted small">Diese Plattform gehört dir privat, deshalb zahlst du privat. Unter Menü › Holding kannst du sie umhängen, dann zahlt die Holding.</p> : null;
  }
  const fromHolding = chosen.id === "p" ? 0 : Math.min(amount, chosen.cash);
  const own = amount - fromHolding;
  return (
    <label className="tko-slider">
      <span className="tko-slider__head">
        <b>Wer kauft und zahlt</b>
      </span>
      {buyers.fixed ? (
        <span>
          {chosen.name} · {eur(chosen.cash)}
        </span>
      ) : (
        <select value={chosen.id} onChange={(e) => onChange(e.target.value)}>
          {buyers.list.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} · {eur(b.cash)}
            </option>
          ))}
        </select>
      )}
      <span className="muted small">
        {chosen.id === "p"
          ? "Du zahlst von deinem Privatkonto, die Anteile gehören dir direkt."
          : own > 0
            ? `${eur(fromHolding)} zahlt die ${chosen.name}, die fehlenden ${eur(own)} legst du privat ein (ohne Steuer). Die Anteile gehören der Holding.`
            : `Die ${chosen.name} zahlt alles selbst, ohne Ausschüttung und ohne Steuer. Die Anteile gehören der Holding.`}
        {moves && chosen.id !== "p" && !buyers.fixed && " Deine bisherigen privaten Anteile an der Firma hängen danach auch dort, heute ohne Steuer (Sperrfrist 7 Jahre)."}
      </span>
    </label>
  );
}
