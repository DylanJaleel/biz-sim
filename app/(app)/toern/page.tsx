import type { Metadata } from "next";
import { Suspense } from "react";
import { ToernSeite } from "@/components/toern/ToernSeite";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Wochenende an Bord · Boardroom" };

export default function ToernPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ToernSeite />
    </Suspense>
  );
}
