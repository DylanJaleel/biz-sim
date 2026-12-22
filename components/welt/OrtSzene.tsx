"use client";

import { useRouter } from "next/navigation";
import type { WeltBild } from "@/lib/welt";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

/** Du stehst an einem Ort: Bild über den ganzen Schirm, daneben eine Tafel. Escape bringt dich nach Hause. */
export function OrtSzene({ bild, label, children }: { bild: WeltBild; label: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Vollbild label={label} onEscape={() => router.push("/schreibtisch?raum=eingang")}>
      <Szene bild={bild} />
      <section className="welt-tafel zettel">{children}</section>
    </Vollbild>
  );
}
