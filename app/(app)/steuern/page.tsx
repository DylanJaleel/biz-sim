import type { Metadata } from "next";
import { Suspense } from "react";
import { TaxPage } from "@/components/steuer/TaxPage";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Steuern · Boardroom" };

export default function SteuernPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TaxPage />
    </Suspense>
  );
}
