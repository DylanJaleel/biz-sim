"use client";

import { Stolperer } from "@/components/shell/Stolperer";

export default function Fehler({ retry }: { error: unknown; retry: () => void }) {
  return <Stolperer retry={retry} />;
}
