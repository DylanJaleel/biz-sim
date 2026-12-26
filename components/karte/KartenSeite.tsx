import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { karteView } from "@/lib/karte-view";
import { stadtView } from "@/lib/stadt-view";
import { Karte } from "./Karte";
import { Stadt } from "./Stadt";

/** Eine Karte in drei Stufen: Welt, Europa und die einzelne Stadt von oben. */
export async function KartenSeite({ wahl }: { wahl: Promise<{ ort?: string; stadt?: string }> }) {
  const [{ state, revision }, { ort, stadt }] = await Promise.all([currentGame(), wahl]);
  const s = stadt ? stadtView(state, stadt) : null;
  return (
    <div className="page karte-seite">
      <h1 className="page__title">{s?.name ?? "Karte"}</h1>
      {s ? <Stadt key={s.id} view={s} /> : <Karte view={karteView(state)} revision={revision} frei={daysLeft(state)} start={ort} />}
    </div>
  );
}
