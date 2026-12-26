import type { Metadata } from "next";
import { Suspense } from "react";
import { KartenSeite } from "@/components/karte/KartenSeite";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Karte · Boardroom" };

export default function KartePage({ searchParams }: { searchParams: Promise<{ ort?: string; stadt?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <KartenSeite wahl={searchParams} />
    </Suspense>
  );
}
