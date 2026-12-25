"use client";

import { createContext, use } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import type { MarkenLogo } from "@/lib/game/marke";
import { MARKENFARBEN, ZEICHEN } from "@/lib/marke-zeichen";

const Marke = createContext<MarkenLogo | null>(null);

/** Alles darin zeigt an den Wänden dein Zeichen statt des Zeichens vom Spiel. */
export function MarkenRahmen({ logo, children }: { logo: MarkenLogo | null; children: React.ReactNode }) {
  return <Marke value={logo}>{children}</Marke>;
}

/** Nur das Zeichen, in der Farbe des Textes darum. */
export function Zeichen({ id, size = 24 }: { id: MarkenLogo["zeichen"]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-20 -20 40 40" aria-hidden="true" focusable="false" style={{ flex: "none" }}>
      <path d={ZEICHEN[id].pfad} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** Oben links auf jedem Bildschirm an der Wand. */
export function WandZeichen() {
  const logo = use(Marke);
  if (!logo) return <BrandMark size={26} />;
  return (
    <span className="marke-wand">
      <Zeichen id={logo.zeichen} size={26} />
      <span>{logo.name}</span>
    </span>
  );
}

/** Kleines Schild neben einem Firmennamen. */
export function MarkenSchild({ logo, wie }: { logo: MarkenLogo; wie: "voll" | "zusatz" }) {
  return (
    <span className="marke-schild" style={{ color: MARKENFARBEN[logo.farbe].wert }}>
      <Zeichen id={logo.zeichen} size={14} />
      {wie === "voll" ? logo.name : `Eine Firma der ${logo.name} Gruppe`}
    </span>
  );
}
