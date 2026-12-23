import type { Metadata } from "next";
import { Suspense } from "react";
import { Gehaelter } from "@/components/runde/Gehaelter";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Team & Gehälter · Boardroom" };

export default function GehaelterPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Gehaelter />
    </Suspense>
  );
}
