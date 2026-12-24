import { monthLabel } from "@/lib/game/config";
import { netWorth } from "@/lib/game/engine";
import { nextGoals, SHELF_LABEL, SHELF_ORDER, TROPHIES, type TrophyGoal } from "@/lib/game/trophies";
import { eurShort } from "@/components/game/format";
import { currentGame } from "@/lib/current-game";
import { sceneStyle } from "@/components/glass/Tomb";
import { Shelves } from "./Shelves";

// Die Vitrine hinter dem Schreibtisch: sechs Schränke. Was
// verdient ist, steht im Licht; für den Rest ist ein leeres Fach frei.

/** „466 Mio. € von 500 Mio. €“ und der Füllstand des Balkens. */
function progress(g: TrophyGoal) {
  const n = g.unit === "eur" ? eurShort : (x: number) => x.toLocaleString("de-DE");
  return { text: `${n(Math.max(0, g.now))} von ${n(g.target)}${g.unit === "eur" ? " €" : ""}`, share: Math.max(0, Math.min(1, g.now / g.target)) };
}

export async function Vitrine() {
  const { state } = await currentGame();
  const worth = netWorth(state);
  const next = nextGoals(state, worth);
  const shelves = SHELF_ORDER.map((shelf) => ({
    shelf,
    title: SHELF_LABEL[shelf],
    items: TROPHIES.filter((t) => t.shelf === shelf).map((t) => {
      const got = state.trophies.find((x) => x.id === t.id);
      return { id: t.id, earned: !!got, when: got ? monthLabel(got.month) : "Noch offen", month: got?.month ?? 0, detail: got?.detail, progress: !got && t.goal ? progress(t.goal(state, worth)) : undefined };
    }),
  }));
  const earned = state.trophies.length;
  return (
    <div className="glass-page">
      <div className="glass-scene" style={{ ...sceneStyle("vitrine-wand"), ["--scene-blur" as string]: "6px" }} aria-hidden="true" />
      <header className="gwin vitrine__kopf">
        <div>
          <h1>Vitrine</h1>
          <p className="glbl">
            {earned} von {TROPHIES.length} verdient. Was einmal hier steht, bleibt stehen.
          </p>
        </div>
        {next.length > 0 && (
          <ul aria-label="Deine nächsten Ziele">
            {next.map(({ def, goal }) => {
              const p = progress(goal);
              return (
                <li key={def.id}>
                  <b>{def.title}</b>
                  <span className="glbl">{p.text}</span>
                  <span className="goals__bar" aria-hidden="true">
                    <i style={{ width: `${p.share * 100}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </header>
      <Shelves shelves={shelves} />
    </div>
  );
}
