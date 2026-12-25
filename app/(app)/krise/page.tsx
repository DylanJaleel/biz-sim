import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Krisenplan, Krisensitzung } from "@/components/krise/Krise";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { MarkenRahmen } from "@/components/marke/Zeichen";
import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { logoVon } from "@/lib/game/marke";
import { kriseView, tiefView } from "@/lib/game/krise";

export const metadata: Metadata = { title: "Krisenraum · Boardroom" };

async function Raum() {
  const { state, revision } = await currentGame();
  const frei = daysLeft(state);
  const view = kriseView(state, frei);
  if (view)
    return (
      <MarkenRahmen logo={logoVon(state)}>
        <Krisensitzung view={view} revision={revision} />
      </MarkenRahmen>
    );
  const tief = tiefView(state);
  if (!tief) redirect("/schreibtisch");
  return (
    <MarkenRahmen logo={logoVon(state)}>
      <Krisenplan view={tief} frei={frei} revision={revision} />
    </MarkenRahmen>
  );
}

export default function KrisePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Raum />
    </Suspense>
  );
}
