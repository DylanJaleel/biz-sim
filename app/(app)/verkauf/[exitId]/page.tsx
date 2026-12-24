import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { ExitMeeting } from "@/components/shares/ExitMeeting";
import { anreiseView } from "@/lib/anreise-view";
import { currentGame } from "@/lib/current-game";
import { ACTION_DAYS } from "@/lib/game/config";
import { HALT } from "@/lib/game/route";
import { exitView } from "@/lib/game/views";

export const metadata: Metadata = { title: "Verkauf · Boardroom" };

async function Meeting({ params }: { params: PageProps<"/verkauf/[exitId]">["params"] }) {
  const { exitId } = await params;
  const { state, revision } = await currentGame();
  const view = exitView(state, exitId);
  if (!view) notFound();
  const ort = state.startups.find((s) => s.id === view.offer.startupId)?.names.city ?? "Köln";
  const anreise = anreiseView(state, HALT.verkauf(exitId), ort, ACTION_DAYS.exit, [view.offer.choice === "negotiate" ? "" : "Beim Nachverhandeln gibt der Käufer eher nach.", view.stake > 50 ? "" : "In der Versammlung stimmst du einen Zweifler um."].filter(Boolean).join(" ") || "Du hast die Mehrheit und hast schon verhandelt: Die Reise bringt nichts mehr.", {
    titel: "Per Video",
    text: "Keine Reise. Käufer und Gesellschafter sehen dich nur am Bildschirm.",
  });
  return <ExitMeeting key={exitId} view={view} revision={revision} anreise={anreise} />;
}

export default function ExitPage({ params }: PageProps<"/verkauf/[exitId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Meeting params={params} />
    </Suspense>
  );
}
