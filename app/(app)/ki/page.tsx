import type { Metadata } from "next";
import { Suspense } from "react";
import { Ki } from "@/components/ki/Ki";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { kiView } from "@/lib/ki-view";

export const metadata: Metadata = { title: "Deine KI · Boardroom" };

async function Seite() {
  const { state, revision } = await currentGame();
  return <Ki view={kiView(state)} revision={revision} />;
}

export default function KiPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Seite />
    </Suspense>
  );
}
