import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MarkenRahmen } from "@/components/marke/Zeichen";
import { Maulwurf } from "@/components/maulwurf/Maulwurf";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { logoVon } from "@/lib/game/marke";
import { maulwurfView } from "@/lib/game/maulwurf";

export const metadata: Metadata = { title: "Undichte Stelle · Boardroom" };

async function Raum() {
  const { state, revision } = await currentGame();
  const view = maulwurfView(state, daysLeft(state));
  if (!view) redirect("/schreibtisch");
  return (
    <MarkenRahmen logo={logoVon(state)}>
      <Maulwurf view={view} revision={revision} />
    </MarkenRahmen>
  );
}

export default function MaulwurfPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Raum />
    </Suspense>
  );
}
