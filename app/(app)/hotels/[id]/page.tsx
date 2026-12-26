import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Haus } from "@/components/hotel/Haus";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { hausView } from "@/lib/game/hotel-view";

export const metadata: Metadata = { title: "Hotel · Boardroom" };

async function Inhalt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const v = hausView(state, id);
  if (!v) redirect("/hotels");
  return (
    <div className="page hot">
      <header className="page__head">
        <p className="eyebrow">
          {v.stadt}, {v.zimmer} Zimmer, {v.wem}
        </p>
        <h1 className="page__title">{v.name}</h1>
      </header>
      <Haus v={v} revision={revision} tage={daysLeft(state)} />
    </div>
  );
}

export default function HotelPage({ params }: PageProps<"/hotels/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt params={params} />
    </Suspense>
  );
}
