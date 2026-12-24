import type { Metadata } from "next";
import { Suspense } from "react";
import { Aktie } from "@/components/market/Aktie";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Aktie · Boardroom" };

export default function AktiePage({ params }: PageProps<"/boerse/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Aktie params={params} />
    </Suspense>
  );
}
