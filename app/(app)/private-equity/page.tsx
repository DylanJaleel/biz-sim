import type { Metadata } from "next";
import { Suspense } from "react";
import { PrivateEquity } from "@/components/pe/PrivateEquity";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { daysLeft, netWorth } from "@/lib/game/engine";
import { peView } from "@/lib/game/pe";

export const metadata: Metadata = { title: "Private Equity · Boardroom" };

async function Inhalt() {
  const { state, revision } = await currentGame();
  return (
    <div className="page league tal pe">
      <header className="page__head">
        <p className="eyebrow">Meine Firmen</p>
        <h1 className="page__title">Private Equity</h1>
        <p className="page__lead">Elf Fonds kaufen Firmen und müssen sie nach ein paar Jahren wieder verkaufen. Wer weiß, wann, kauft günstiger.</p>
      </header>
      <PrivateEquity v={peView(state, netWorth(state))} revision={revision} tage={daysLeft(state)} monat={state.month} />
    </div>
  );
}

export default function PrivateEquityPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt />
    </Suspense>
  );
}
