import type { Metadata } from "next";
import { Suspense } from "react";
import { Marke } from "@/components/marke/Marke";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { netWorth } from "@/lib/game/engine";
import { markeView } from "@/lib/game/marke";

export const metadata: Metadata = { title: "Deine Marke · Boardroom" };

async function Inhalt() {
  const { state, revision } = await currentGame();
  return (
    <div className="page marke">
      <header className="page__head">
        <p className="eyebrow">Netzwerk und Öffentlichkeit</p>
        <h1 className="page__title">Deine Marke</h1>
        <p className="page__lead">Dein Name auf Firmen, Häusern und am Jet. Er hilft allen, die ihn tragen, und ein Skandal trifft sie auch alle.</p>
      </header>
      <Marke v={markeView(state, netWorth(state))} revision={revision} />
    </div>
  );
}

export default function MarkePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt />
    </Suspense>
  );
}
