import type { Metadata } from "next";
import { Suspense } from "react";
import { Nachtboerse } from "@/components/nacht/Nachtboerse";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { nachtView } from "@/lib/nacht-view";

export const metadata: Metadata = { title: "Nachtbörse · Boardroom" };

async function Nacht() {
  const { state, revision } = await currentGame();
  return <Nachtboerse view={nachtView(state)} revision={revision} />;
}

export default function NachtboersePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Nacht />
    </Suspense>
  );
}
