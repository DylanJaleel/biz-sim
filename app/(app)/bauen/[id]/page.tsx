import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Projekt } from "@/components/bauen/Projekt";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { projektView } from "@/lib/game/bau-view";
import { daysLeft } from "@/lib/game/engine";

export const metadata: Metadata = { title: "Bauprojekt · Boardroom" };

async function Inhalt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const v = projektView(state, id);
  if (!v) redirect("/bauen");
  return (
    <div className="page bau">
      <header className="page__head">
        <p className="eyebrow">
          {v.stadt}, {v.lage}
        </p>
        <h1 className="page__title">{v.name}</h1>
        <p className="page__lead">{v.text}</p>
      </header>
      <Projekt key={`${v.phase}-${v.log.length}`} v={v} revision={revision} tage={daysLeft(state)} />
    </div>
  );
}

export default function BauprojektPage({ params }: PageProps<"/bauen/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt params={params} />
    </Suspense>
  );
}
