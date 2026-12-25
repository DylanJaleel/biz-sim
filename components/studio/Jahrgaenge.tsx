import type { ScoutView } from "@/lib/game/scout-view";
import { monthLabel } from "@/lib/game/config";
import { eur } from "@/components/game/format";

const STATUS = { laeuft: "läuft", angebot: "wartet auf dich", dabei: "du bist dabei", verkauft: "verkauft", tot: "aufgegeben" } as const;

/** Eine Zeile je Jahrgang: eingesetzt, zurück, heute wert, beste Firma. Antippen zeigt die Firmen. */
export function Jahrgaenge({ view: v }: { view: ScoutView }) {
  return (
    <div className="jahrgang">
      <div className="jahrgang__kopf" aria-hidden="true">
        <span>Jahrgang</span>
        <span>Eingesetzt</span>
        <span>Zurück</span>
        <span>Heute wert</span>
        <span>Beste Firma</span>
      </div>
      {v.jahrgaenge.map((j) => {
        const besser = j.erloes + j.heute >= j.einsatz;
        return (
          <details key={j.jahr}>
            <summary>
              <span>
                <b>Jahr {j.jahr}</b>
                <small>
                  {j.n} {j.n === 1 ? "Firma" : "Firmen"} · {j.laufen} laufen · {j.tot} aufgegeben
                </small>
              </span>
              <span data-l="Eingesetzt">{eur(j.einsatz)}</span>
              <span data-l="Zurück">{eur(j.erloes)}</span>
              <span data-l="Heute wert" className={besser ? "pos" : undefined}>
                {eur(j.heute)}
              </span>
              <span data-l="Beste Firma">
                {j.beste ? (
                  <>
                    {j.beste.name}
                    <small>{j.beste.mal.toLocaleString("de-DE", { maximumFractionDigits: 1 })}× Einsatz</small>
                  </>
                ) : (
                  <small>noch keine</small>
                )}
              </span>
            </summary>
            <ul>
              {j.firmen.map((x) => (
                <li key={x.id}>
                  <span>
                    <b>{x.name}</b> <small>{x.tagline}</small>
                  </span>
                  <span>
                    {STATUS[x.status]}
                    <small>
                      {eur(x.ticket + (x.nach ?? 0))} seit {monthLabel(x.month)}
                      {x.status === "verkauft" && ` · brachte ${eur(x.erloes ?? 0)}`}
                    </small>
                  </span>
                </li>
              ))}
              {j.n > j.firmen.length && <li className="muted">{j.n - j.firmen.length} ältere Firmen sind nur noch in den Summen enthalten.</li>}
            </ul>
          </details>
        );
      })}
      {v.frueher && (
        <p className="muted small">
          Dazu kommen {v.frueher.n} ältere Beteiligungen ohne Jahrgang: eingesetzt {eur(v.frueher.einsatz)}, zurück {eur(v.frueher.erloes)}.
        </p>
      )}
    </div>
  );
}
