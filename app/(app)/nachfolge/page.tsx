import type { Metadata } from "next";
import { Suspense } from "react";
import { MaPage } from "@/components/mna/MaPage";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Käufe und Verkäufe · Boardroom" };

export default function NachfolgePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MaPage />
    </Suspense>
  );
}
