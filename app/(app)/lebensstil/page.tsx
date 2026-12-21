import type { Metadata } from "next";
import { Suspense } from "react";
import { Lifestyle } from "@/components/lifestyle/Lifestyle";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export const metadata: Metadata = { title: "Lebensstil · Boardroom" };

export default function LebensstilPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Lifestyle />
    </Suspense>
  );
}
