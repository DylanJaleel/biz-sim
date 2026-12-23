import Link from "next/link";
import { monthLabel } from "@/lib/game/config";
import { netWorth } from "@/lib/game/engine";
import { nextGoals, SHELF_LABEL, SHELF_ORDER, TROPHIES, type TrophyGoal } from "@/lib/game/trophies";
import { eurShort } from "@/components/game/format";
import { currentGame } from "@/lib/current-game";
import { sceneStyle } from "@/components/glass/Tomb";
import { Shelves } from "./Shelves";

// Die Vitrine hinter dem Schreibtisch: sechs Regale. Was
// verdient ist, steht im Licht; der Rest wartet als Umriss.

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
      return { id: t.id, earned: !!got, when: got ? monthLabel(got.month) : "Noch offen", detail: got?.detail, progress: !got && t.goal ? progress(t.goal(state, worth)) : undefined };
    }),
  }));
  const earned = state.trophies.length;
  return (
    <div className="glass-page">
      <div className="glass-scene" style={{ ...sceneStyle("vitrine-wand"), ["--scene-blur" as string]: "6px" }} aria-hidden="true" />
      <header className="gwin" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <div className="glbl">Die Wand hinter deinem Schreibtisch</div>
          <h1 style={{ margin: "4px 0 0", font: "700 clamp(26px, 3vw, 34px)/1.1 var(--font-body)", letterSpacing: "-0.02em" }}>Vitrine</h1>
          <p className="glbl" style={{ margin: "6px 0 0", maxWidth: "60ch" }}>
            Für jeden großen Schritt kommt ein Tombstone ins Regal, so wie Banken nach einem Abschluss einen Acrylblock verschenken. Einmal verdient, bleibt er stehen.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span className="gchip">
            <b>{earned}</b> <span className="glbl">von {TROPHIES.length}</span>
          </span>
          <Link href="/" className="gbtn">
            Zum Schreibtisch
          </Link>
        </div>
      </header>
      {next.length > 0 && (
        <section className="gwin goals" aria-label="Deine nächsten Ziele">
          <h2 className="goals__title">Als Nächstes</h2>
          <ul>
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
        </section>
      )}
      <Shelves shelves={shelves} />
    </div>
  );
}
