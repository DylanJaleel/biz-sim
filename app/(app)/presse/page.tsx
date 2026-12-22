import type { Metadata } from "next";
import { Suspense } from "react";
import { PressPage } from "@/components/press/PressPage";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Presse & Zahlentag · Boardroom" };

export default function PressePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PressPage />
    </Suspense>
  );
}
