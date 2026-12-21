import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { currentGame } from "@/lib/current-game";
import { momentView } from "@/lib/game/moments-views";
import { MomentRoom } from "@/components/moments/MomentRoom";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Moment · Boardroom" };

/** Milliseconds since a server timestamp; read once per request (after io()). */
function msSince(t: number): number {
  return Math.max(0, Date.now() - t);
}

async function Moment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const view = momentView(state, id);
  if (!view) notFound();
  // How long the call has been running, measured on the server: reloading gives no time back.
  await io();
  const elapsed = view.shown !== undefined ? msSince(view.shown) : null;
  return <MomentRoom key={`${view.id}-${view.status}-${view.shown ?? "neu"}`} view={view} revision={revision} elapsed={elapsed} />;
}

export default function MomentPage({ params }: PageProps<"/moment/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Moment params={params} />
    </Suspense>
  );
}
