import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { karteView } from "@/lib/karte-view";
import { Karte } from "./Karte";

/** Die Europakarte: wo deine Häuser, Firmen und Standorte liegen und was dort gerade passiert. */
export async function KartenSeite({ wahl }: { wahl: Promise<{ ort?: string }> }) {
  const [{ state, revision }, { ort }] = await Promise.all([currentGame(), wahl]);
  return (
    <div className="page karte-seite">
      <h1 className="page__title">Europakarte</h1>
      <Karte view={karteView(state)} revision={revision} frei={daysLeft(state)} start={ort} />
    </div>
  );
}
