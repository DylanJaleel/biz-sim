import type { Metadata } from "next";
import { Suspense } from "react";
import { ReisenPage } from "@/components/reisen/ReisenPage";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Große Reisen · Boardroom" };

export default function GrosseReisenPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReisenPage />
    </Suspense>
  );
}
