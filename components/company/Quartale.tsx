import { eur } from "@/components/game/format";
import { quartale } from "@/lib/game/runde";
import type { Startup } from "@/lib/game/types";

const pct = (jetzt?: number, vor?: number) => (jetzt === undefined || vor === undefined || Math.abs(vor) < 1 ? "" : `${jetzt >= vor ? "+" : "−"}${Math.abs(((jetzt - vor) / Math.abs(vor)) * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`);

/** Quartal für Quartal: dieselben Zahlen, die in der Quartalsrunde auf dem Bildschirm stehen. */
export function Quartale({ s }: { s: Startup }) {
  const q = quartale(s, 5);
  if (q.length === 0) return null;
  return (
    <section className="panel" data-pane="zahlen" aria-labelledby="quartale">
      <h2 id="quartale" className="panel__title">
        Quartal für Quartal
      </h2>
      <div className="quartale-rahmen">
        <table className="quartale">
          <thead>
            <tr>
              <th scope="col">Monate</th>
              <th scope="col">Umsatz</th>
              <th scope="col">zum Vorquartal</th>
              <th scope="col">EBITDA</th>
              <th scope="col">Kasse</th>
            </tr>
          </thead>
          <tbody>
            {q
              .map((x, i) => (
                <tr key={i}>
                  <th scope="row">{x.label}</th>
                  <td>{eur(x.umsatz)}</td>
                  <td>{pct(x.umsatz, q[i - 1]?.umsatz)}</td>
                  <td className={x.ergebnis !== undefined && x.ergebnis < 0 ? "neg" : undefined}>{x.ergebnis === undefined ? "–" : eur(x.ergebnis)}</td>
                  <td>{eur(x.kasse)}</td>
                </tr>
              ))
              .reverse()}
          </tbody>
        </table>
      </div>
    </section>
  );
}
