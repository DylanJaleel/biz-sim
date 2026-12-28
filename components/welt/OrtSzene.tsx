"use client";

import { useRouter } from "next/navigation";
import type { WeltBild } from "@/lib/welt";
import type { Figur } from "@/lib/game/fall-regeln";
import { Mensch } from "./Mensch";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

/** Du stehst an einem Ort: Bild über den ganzen Schirm, daneben eine Tafel. Escape bringt dich nach Hause. */
export function OrtSzene({ bild, label, figur, wand, zurueck = "/schreibtisch?raum=eingang", children }: { bild: WeltBild; label: string; wand?: React.ReactNode; zurueck?: string; figur?: { id: Figur; laune: -1 | 0 | 1 }; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Vollbild label={label} onEscape={() => router.push(zurueck)}>
      <Szene bild={bild} fahrt={!figur && !wand} wand={wand} />
      {figur && <Mensch {...figur} />}
      <section className="welt-tafel zettel">{children}</section>
    </Vollbild>
  );
}
