import type { Metadata } from "next";
import { Suspense } from "react";
import { Zuhause } from "@/components/welt/Zuhause";

export const metadata: Metadata = { title: "Zuhause · Boardroom" };

export default function SchreibtischPage({ searchParams }: PageProps<"/schreibtisch">) {
  return (
    <Suspense fallback={<div className="heim" aria-busy="true" />}>
      <Zuhause searchParams={searchParams} />
    </Suspense>
  );
}
