import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Krisenplan, Krisensitzung } from "@/components/krise/Krise";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { kriseView, tiefView } from "@/lib/game/krise";

export const metadata: Metadata = { title: "Krisenraum · Boardroom" };

async function Raum() {
  const { state, revision } = await currentGame();
  const frei = daysLeft(state);
  const view = kriseView(state, frei);
  if (view) return <Krisensitzung view={view} revision={revision} />;
  const tief = tiefView(state);
  if (!tief) redirect("/schreibtisch");
  return <Krisenplan view={tief} frei={frei} revision={revision} />;
}

export default function KrisePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Raum />
    </Suspense>
  );
}
