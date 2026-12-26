import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { Baustelle, Bauplaetze } from "@/components/villa/Villa";
import { currentGame } from "@/lib/current-game";
import { daysLeft } from "@/lib/game/engine";
import { bauplaetze, villaRechnung, villaView } from "@/lib/game/villa-view";

export const metadata: Metadata = { title: "Dein eigenes Haus · Boardroom" };

async function Inhalt() {
  const { state, revision } = await currentGame();
  const v = villaView(state);
  return (
    <div className="page bau villa">
      <header className="page__head">
        <p className="eyebrow">{v ? v.ort : "Wohnen"}</p>
        <h1 className="page__title">{v ? v.name : "Dein eigenes Haus"}</h1>
        <p className="page__lead">{v ? "Du baust hier dein eigenes Haus." : "Du suchst den Ort aus, bestimmst Stil und Räume und gehst durch den Rohbau, bevor du zahlst. Danach wohnst du dort."}</p>
        <Link className="btn btn--sm" href="/wohnen">
          Alle Häuser
        </Link>
      </header>
      {v ? <Baustelle v={v} rechnung={villaRechnung(state)} revision={revision} tage={daysLeft(state)} /> : <Bauplaetze orte={bauplaetze(state)} revision={revision} />}
    </div>
  );
}

export default function EigenesHausPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inhalt />
    </Suspense>
  );
}
