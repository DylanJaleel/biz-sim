import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Quartalsrunde } from "@/components/runde/Quartalsrunde";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { sitzungssaal } from "@/lib/runde-view";

export const metadata: Metadata = { title: "Quartalsrunde · Boardroom" };

async function Saal() {
  const { state, revision } = await currentGame();
  const view = sitzungssaal(state);
  if (!view) redirect("/gehaelter");
  return <Quartalsrunde key={view.nr} view={view} revision={revision} />;
}

export default function QuartalsrundePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Saal />
    </Suspense>
  );
}
