import { eur } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { Buchung, KassenbuchView } from "@/lib/game/kasse";

const betrag = (v: number) => `${v < 0 ? "−" : "+"}${eur(Math.abs(v))}`;

function Zeilen({ z }: { z: Buchung[] }) {
  return z.map((x) => (
    <tr key={x.was}>
      <th>{x.was}</th>
      <td className={x.betrag < 0 ? "neg" : "pos"}>{betrag(x.betrag)}</td>
    </tr>
  ));
}

/** Warum sich die Kasse bewegt hat: jede Zeile mit Grund, die Summe geht immer auf. */
export function Kassenbuch({ b, heute }: { b: KassenbuchView; heute: number }) {
  return (
    <section className="panel" data-pane="zahlen" aria-labelledby="kassenbuch-t">
      <p className="eyebrow">Kassenbuch · {monthLabel(b.month)}</p>
      <h2 id="kassenbuch-t" className="panel__title">
        {betrag(b.ende - b.anfang)} in der Kasse
      </h2>
      <table className="mna-table">
        <tbody>
          <tr>
            <th>Stand am Monatsanfang</th>
            <td>{eur(b.anfang)}</td>
          </tr>
          <Zeilen z={b.zeilen} />
          <tr className="mna-table__sum">
            <th>= Stand am Monatsende</th>
            <td>{eur(b.ende)}</td>
          </tr>
          {b.seither.length > 0 && (
            <>
              <Zeilen z={b.seither} />
              <tr className="mna-table__sum">
                <th>= Stand heute</th>
                <td>{eur(heute)}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </section>
  );
}
