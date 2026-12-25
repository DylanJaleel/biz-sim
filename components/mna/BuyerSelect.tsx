"use client";

import type { Buyers } from "@/lib/game/holdco";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";

// Wer die Firma kauft: du privat oder eine deiner Holdings. Die Holding zahlt
// zuerst aus ihrem Konto, was fehlt, kommt als Einlage von dir dazu.

/** What the chosen buyer can put on the table: the holding's account first, then yours. */
export function buyerFunds(buyers: Buyers, id: string): number {
  const own = buyers.list.find((b) => b.id === "p")?.cash ?? 0;
  return id === "p" ? own : own + (buyers.list.find((b) => b.id === id)?.cash ?? 0);
}

export function BuyerSelect({ buyers, value, onChange, amount, moves, revision }: { buyers: Buyers; value: string; onChange: (id: string) => void; amount: number; revision: number; /** A private stake moves under the holding with this purchase. */ moves?: boolean }) {
  const chosen = buyers.list.find((b) => b.id === value) ?? buyers.list[0]!;
  const leihe = <Leihe buyers={buyers} chosen={chosen} amount={amount} revision={revision} />;
  if (buyers.list.length < 2) {
    return buyers.fixed && chosen.id === "p" && !moves ? (
      <>
        <p className="muted small">Diese Plattform gehört dir privat, deshalb zahlst du privat. Unter Menü › Holding kannst du sie umhängen, dann zahlt die Holding.</p>
        {leihe}
      </>
    ) : (
      leihe
    );
  }
  const fromHolding = chosen.id === "p" ? 0 : Math.min(amount, chosen.cash);
  const own = amount - fromHolding;
  return (
    <>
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
    {leihe}
    </>
  );
}

/** Es fehlt Geld, aber im Depot liegen Wertpapiere: leihen statt verkaufen, mit dem Risiko daneben. */
function Leihe({ buyers, chosen, amount, revision }: { buyers: Buyers; chosen: Buyers["list"][number]; amount: number; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const fehlt = amount - buyerFunds(buyers, chosen.id);
  if (fehlt <= 0) return null;
  // Erst das Depot dessen, der kauft, sonst dein privates.
  const depot = [chosen, buyers.list.find((b) => b.id === "p")].find((b) => b?.depot && b.depot.frei >= fehlt);
  if (!depot?.depot) {
    const andere = buyers.fixed ? undefined : buyers.list.find((b) => b.id !== chosen.id && b.depot && b.depot.frei >= amount - buyerFunds(buyers, b.id));
    return andere ? <p className="muted small">{andere.id === "p" ? "Du privat kannst" : `Die ${andere.name} kann`} den Rest auf {andere.id === "p" ? "dein" : "ihr"} Depot leihen. Wähl {andere.id === "p" ? "das" : "sie"} oben als Käufer aus.</p> : null;
  }
  const summe = Math.ceil(fehlt / 1000) * 1000;
  const betrag = Math.min(summe, depot.depot.frei);
  const fall = Math.max(0, 1 - (depot.depot.kredit + betrag) / depot.depot.grenze);
  return (
    <div className="leihe">
      <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "depot", move: "kredit", owner: depot.id, betrag })}>
        {eur(betrag)} auf das Depot leihen
      </button>
      <span className="muted small">
        {depot.id === "p" ? "Dein privates Depot" : depot.name} haftet, Zinsen {eur(Math.round((betrag * depot.depot.zins) / 12))} im Monat. Fällt es um mehr als {Math.floor(fall * 100)} %, verlangt die Bank Geld nach.
      </span>
      {error && (
        <span className="action__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
