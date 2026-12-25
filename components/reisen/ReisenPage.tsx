import { currentGame } from "@/lib/current-game";
import { planView, unterwegsView } from "@/lib/grossreise-view";
import { AufReise } from "./AufReise";
import { Reiseplan } from "./Reiseplan";

/** Große Reisen: planen, erleben, nachlesen. */
export async function ReisenPage() {
  const { state, revision } = await currentGame();
  const v = planView(state);
  const u = unterwegsView(state);
  // Gerade zurück: Das Ergebnis steht oben, sonst unter der Planung.
  const frisch = v.berichte[0]?.neu ?? false;
  const berichte = v.berichte.length > 0 && (
    <section className="panel" aria-labelledby="berichte-title">
      <h2 id="berichte-title" className="panel__title">
        Was deine Reisen gebracht haben
      </h2>
      {v.berichte.map((b, i) => (
        <details key={i} className="reisen__bericht" open={b.neu}>
          <summary>
            <small>{b.monat}</small>
            <b>{b.ziel}</b>
            <span className={b.gut ? "is-gut" : undefined}>{b.text}</span>
          </summary>
          <ol>
            {b.zeilen.map((z, n) => (
              <li key={n}>{z}</li>
            ))}
          </ol>
        </details>
      ))}
    </section>
  );
  return (
    <div className="page reisen">
      <header className="page__head">
        <p className="eyebrow">Netzwerk und Öffentlichkeit</p>
        <h1 className="page__title">Große Reisen</h1>
        <p className="page__lead">Drei bis vier im Jahr, jede mit einem Grund. An Bord teilst du deine Zeit ein, vor Ort überzeugst du drei Leute, am Ende liegt ein Angebot auf dem Tisch.</p>
      </header>
      {frisch && berichte}
      <Reiseplan v={v} revision={revision} />
      {!frisch && berichte}
      {u && <AufReise v={u} revision={revision} />}
    </div>
  );
}
