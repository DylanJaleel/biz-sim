import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { ShareholderMeeting } from "@/components/shares/ShareholderMeeting";
import { anreiseView } from "@/lib/anreise-view";
import { currentGame } from "@/lib/current-game";
import { ACTION_DAYS } from "@/lib/game/config";
import { HALT } from "@/lib/game/route";
import { roundView } from "@/lib/game/views";

export const metadata: Metadata = { title: "Gesellschafterversammlung · Boardroom" };

async function Meeting({ params }: { params: PageProps<"/gv/[roundId]">["params"] }) {
  const { roundId } = await params;
  const { state, revision } = await currentGame();
  const view = roundView(state, roundId);
  if (!view) notFound();
  const ort = state.startups.find((s) => s.id === view.startupId)?.names.city ?? "Köln";
  const anreise = anreiseView(state, HALT.gv(roundId), ort, ACTION_DAYS.round, `${view.round.down && view.stake <= 50 ? "Du stimmst vor der Sitzung einen Zweifler um. " : ""}Die Gründung vertraut dir mehr.`, {
    titel: "Per Video",
    text: "Keine Reise. Du stimmst ab, sprichst aber vorher mit niemandem.",
  });
  return <ShareholderMeeting key={roundId} view={view} revision={revision} anreise={anreise} />;
}

export default function ShareholderMeetingPage({ params }: PageProps<"/gv/[roundId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Meeting params={params} />
    </Suspense>
  );
}
