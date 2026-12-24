import type { Metadata } from "next";
import { Suspense } from "react";
import { Finanzen } from "@/components/finanzen/Finanzen";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Privatfinanzen · Boardroom" };

export default function FinanzenPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Finanzen />
    </Suspense>
  );
}
