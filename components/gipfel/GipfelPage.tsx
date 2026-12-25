import { currentGame } from "@/lib/current-game";
import { daysLeft, netWorth } from "@/lib/game/engine";
import { gipfelView } from "@/lib/game/gipfel";
import { Listen } from "@/components/mna/Investors";
import { Gipfel } from "./Gipfel";

/** Sechs Milliardäre und du auf einer Liste. */
export async function GipfelPage() {
  const { state, revision } = await currentGame();
  return (
    <div className="page league tal">
      <header className="page__head">
        <p className="eyebrow">Wirtschaftsblatt</p>
        <h1 className="page__title">Die ganz Großen</h1>
        <p className="page__lead">Sechs Menschen, die mehr besitzen als manches Land. Sie melden sich, wenn du etwas hast, das sie brauchen, und sie merken sich, wie du antwortest.</p>
        <Listen aktiv="gipfel" />
      </header>
      <Gipfel v={gipfelView(state, netWorth(state))} revision={revision} tage={daysLeft(state)} />
    </div>
  );
}
