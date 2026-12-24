import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ResultsRoom } from "@/components/press/ResultsRoom";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { anreiseView } from "@/lib/anreise-view";
import { resultsOrt } from "@/lib/game/results";
import { HALT } from "@/lib/game/route";
import { daysLeft } from "@/lib/game/engine";
import { resultsDayView } from "@/lib/game/press-views";

export const metadata: Metadata = { title: "Zahlentag · Boardroom" };

async function Day() {
  const { state, revision } = await currentGame();
  const view = resultsDayView(state, daysLeft(state));
  if (!view) redirect("/presse");
  const tag = state.results!.day!;
  const anreise = anreiseView(state, HALT.zahlen(tag.id), resultsOrt(state, tag), 0, "", { titel: "", text: "" });
  return <ResultsRoom key={view.id} view={view} revision={revision} anreise={anreise} />;
}

export default function ZahlentagPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Day />
    </Suspense>
  );
}
