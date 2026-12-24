import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { toernView } from "@/lib/toern-view";
import { AnBord } from "./AnBord";
import { Planen } from "./Planen";

/** Ein Wochenende auf der Yacht: planen, erleben, nachlesen. */
export async function ToernSeite() {
  const { state, revision } = await currentGame();
  const v = toernView(state);
  return (
    <div className="page">
      <header className="page__head">
        <p className="eyebrow">Privat</p>
        <h1 className="page__title">Wochenende an Bord</h1>
        <p className="page__lead">Drei Tage auf See, sechs Momente, und jeder Gast hat ein Anliegen, das er erst im Gespräch verrät. Zwei von ihnen passen zusammen, ohne es zu wissen.</p>
      </header>
      {v.bericht && (
        <section className="panel toern__bericht">
          <h2 className="panel__title">{v.bericht.kopf}</h2>
          <p className="muted">
            {v.bericht.ort}. {v.bericht.gaeste.map((g) => `${g.name}: ${g.waerme > 0 ? "+" : ""}${g.waerme} Wärme`).join(", ")}
          </p>
          <ol>
            {v.bericht.zeilen.map((z, i) => (
              <li key={i}>{z}</li>
            ))}
          </ol>
        </section>
      )}
      {v.yacht ? (
        <Planen view={v} revision={revision} />
      ) : (
        <section className="panel">
          <p>Dafür brauchst du eine eigene Yacht.</p>
          <Link className="btn btn--primary" href="/lebensstil">
            Yachten ansehen
          </Link>
        </section>
      )}
      {v.anBord && <AnBord view={v.anBord} revision={revision} />}
    </div>
  );
}
