import type { Metadata } from "next";
import { Suspense } from "react";
import { Uebersicht } from "@/components/hotel/Uebersicht";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { hotelsView } from "@/lib/game/hotel-view";

export const metadata: Metadata = { title: "Hotels · Boardroom" };

async function Inhalt() {
  const { state, revision } = await currentGame();
  return (
    <div className="page hot">
      <header className="page__head">
        <p className="eyebrow">Vermögen anlegen</p>
        <h1 className="page__title">Hotels</h1>
        <p className="page__lead">Führ deine Häuser selbst statt sie zu verpachten. Preis, Service, Leute und Ausbau bestimmst du, und was übrig bleibt, gehört dir.</p>
      </header>
      <Uebersicht v={hotelsView(state)} revision={revision} tage={daysLeft(state)} />
    </div>
  );
}

export default function HotelsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt />
    </Suspense>
  );
}
