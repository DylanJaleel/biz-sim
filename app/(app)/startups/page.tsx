import type { Metadata } from "next";
import { Suspense } from "react";
import { SzenePage } from "@/components/szene/SzenePage";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Große Startups · Boardroom" };

export default function StartupsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SzenePage />
    </Suspense>
  );
}
