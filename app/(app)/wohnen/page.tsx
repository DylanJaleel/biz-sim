import type { Metadata } from "next";
import { Suspense } from "react";
import { Wohnen } from "@/components/wohnen/Wohnen";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Wohnen · Boardroom" };

export default function WohnenPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Wohnen />
    </Suspense>
  );
}
