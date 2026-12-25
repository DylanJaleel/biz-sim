import type { Metadata } from "next";
import { Suspense } from "react";
import { Uebersicht } from "@/components/bauen/Uebersicht";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { bauView } from "@/lib/game/bau-view";
import { daysLeft, netWorth } from "@/lib/game/engine";

export const metadata: Metadata = { title: "Bauprojekte · Boardroom" };

async function Inhalt() {
  const { state, revision } = await currentGame();
  return (
    <div className="page bau">
      <header className="page__head">
        <p className="eyebrow">Vermögen anlegen</p>
        <h1 className="page__title">Bauprojekte</h1>
        <p className="page__lead">Vom leeren Grundstück bis zur Eröffnung. Du bestimmst, was hier steht, und trägst jede Überraschung.</p>
      </header>
      <Uebersicht v={bauView(state, netWorth(state))} revision={revision} tage={daysLeft(state)} />
    </div>
  );
}

export default function BauenPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt />
    </Suspense>
  );
}
