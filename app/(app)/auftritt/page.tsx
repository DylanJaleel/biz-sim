import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { GalaRoom } from "@/components/press/GalaRoom";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { galaView } from "@/lib/game/press-views";

export const metadata: Metadata = { title: "Großer Auftritt · Boardroom" };

async function Gala() {
  const { state, revision } = await currentGame();
  const view = galaView(state);
  if (!view) redirect("/presse");
  return <GalaRoom view={view} revision={revision} free={daysLeft(state)} />;
}

export default function AuftrittPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Gala />
    </Suspense>
  );
}
