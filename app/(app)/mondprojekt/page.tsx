import type { Metadata } from "next";
import { Suspense } from "react";
import { Mond } from "@/components/gipfel/Mond";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { daysLeft, netWorth } from "@/lib/game/engine";
import { mondView } from "@/lib/game/mond";

export const metadata: Metadata = { title: "Mondprojekt · Boardroom" };

async function Inhalt() {
  const { state, revision } = await currentGame();
  return (
    <div className="page mond">
      <header className="page__head">
        <p className="eyebrow">Vermögen anlegen</p>
        <h1 className="page__title">Mondprojekt</h1>
        <p className="page__lead">Acht Jahre, vier Tests und meistens ein Scheitern. Wenn es gelingt, verändert es die Welt, und du gehörst zu den ganz Großen.</p>
      </header>
      <Mond v={mondView(state, netWorth(state))} revision={revision} tage={daysLeft(state)} />
    </div>
  );
}

export default function MondPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt />
    </Suspense>
  );
}
