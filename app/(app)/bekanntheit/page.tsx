import type { Metadata } from "next";
import { Suspense } from "react";
import { RuhmPage } from "@/components/ruhm/RuhmPage";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Bekanntheit · Boardroom" };

export default function BekanntheitPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RuhmPage />
    </Suspense>
  );
}
