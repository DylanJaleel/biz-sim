import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Quartalsrunde } from "@/components/runde/Quartalsrunde";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { MarkenRahmen } from "@/components/marke/Zeichen";
import { logoVon } from "@/lib/game/marke";
import { currentGame } from "@/lib/current-game";
import { anreiseView } from "@/lib/anreise-view";
import { HALT } from "@/lib/game/route";
import { RUNDE, teamFlug } from "@/lib/game/runde";
import { sitzungssaal } from "@/lib/runde-view";

export const metadata: Metadata = { title: "Quartalsrunde · Boardroom" };

async function Saal() {
  const { state, revision } = await currentGame();
  const view = sitzungssaal(state);
  if (!view) redirect("/gehaelter");
  const anreise = anreiseView(state, HALT.runde, RUNDE.ort, RUNDE.tage, `Du kommst zu ihnen: Vertrauen +${RUNDE.besuch} bei allen.`, {
    titel: `Team herfliegen, ${teamFlug(state).toLocaleString("de-DE")} €`,
    text: "Kein Reisetag für dich. Du zahlst die Flüge für alle.",
  });
  return (
    <MarkenRahmen logo={logoVon(state)}>
      <Quartalsrunde key={view.nr} view={view} revision={revision} anreise={anreise} />
    </MarkenRahmen>
  );
}

export default function QuartalsrundePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Saal />
    </Suspense>
  );
}
