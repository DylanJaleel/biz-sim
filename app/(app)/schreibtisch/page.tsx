import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shell/PageSkeleton";
import { Schreibtisch } from "@/components/welt/Schreibtisch";

export const metadata: Metadata = { title: "Schreibtisch · Boardroom" };

export default function SchreibtischPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Schreibtisch />
    </Suspense>
  );
}
