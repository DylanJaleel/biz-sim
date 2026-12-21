import type { Metadata } from "next";
import { Suspense } from "react";
import { Akte } from "@/components/gray/Akte";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Akte · Boardroom" };

export default function AktePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Akte />
    </Suspense>
  );
}
