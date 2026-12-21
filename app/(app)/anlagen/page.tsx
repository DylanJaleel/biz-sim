import type { Metadata } from "next";
import { Suspense } from "react";
import { Anlagen } from "@/components/wealth/Anlagen";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Anlagen · Boardroom" };

export default function AnlagenPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Anlagen />
    </Suspense>
  );
}
