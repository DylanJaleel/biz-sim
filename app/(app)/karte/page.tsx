import type { Metadata } from "next";
import { Suspense } from "react";
import { KartenSeite } from "@/components/karte/KartenSeite";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Europakarte · Boardroom" };

export default function KartePage({ searchParams }: { searchParams: Promise<{ ort?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <KartenSeite wahl={searchParams} />
    </Suspense>
  );
}
