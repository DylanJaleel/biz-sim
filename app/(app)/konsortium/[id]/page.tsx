import type { Metadata } from "next";
import { Suspense } from "react";
import { Consortium } from "@/components/mna/Consortium";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Konsortium · Boardroom" };

export default function KonsortiumPage({ params }: PageProps<"/konsortium/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Consortium params={params} />
    </Suspense>
  );
}
