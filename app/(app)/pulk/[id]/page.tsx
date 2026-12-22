import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { ScrumRoom } from "@/components/press/ScrumRoom";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { scrumView } from "@/lib/game/press-views";

export const metadata: Metadata = { title: "Vor der Tür · Boardroom" };

/** Milliseconds since a server timestamp; read once per request (after io()). */
function msSince(t: number): number {
  return Math.max(0, Date.now() - t);
}

async function Scrum({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const view = scrumView(state, id);
  if (!view) redirect("/presse");
  await io();
  const elapsed = view.shown !== undefined ? msSince(view.shown) : null;
  return <ScrumRoom key={view.storyId} view={view} revision={revision} elapsed={elapsed} />;
}

export default function PulkPage({ params }: PageProps<"/pulk/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Scrum params={params} />
    </Suspense>
  );
}
