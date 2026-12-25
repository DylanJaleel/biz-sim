import type { StudioPerson } from "./types";

// Das Gründerteam aus dem Studio: Leute mit Stärken und Macken. Reine Rechnung ohne Spielstand,
// damit die Auswahl im Browser sofort zeigt, was ein Team kann und wo es kracht.

export type Macke = "perfekt" | "laut" | "sparsam" | "stur" | "rastlos" | "loyal" | "vernetzt" | "einzeln";

export const MACKE: Record<Macke, { label: string; text: string }> = {
  perfekt: { label: "Perfektionistisch", text: "Das Produkt wird sehr gut, aber alles dauert länger." },
  laut: { label: "Verspricht viel", text: "Holt schnell Kunden, hält nicht jedes Versprechen." },
  sparsam: { label: "Dreht jeden Euro um", text: "Das Geld reicht länger, dafür wächst es ruhiger." },
  stur: { label: "Stur", text: "Lässt sich nicht kopieren, aber auch nichts sagen." },
  rastlos: { label: "Rastlos", text: "Macht Tempo, ist aber vielleicht nach einem Jahr wieder weg." },
  loyal: { label: "Bleibt, wenn es schwer wird", text: "Hält das Team zusammen." },
  vernetzt: { label: "Kennt alle", text: "Bringt den ersten zusätzlichen Kunden mit." },
  einzeln: { label: "Arbeitet am liebsten allein", text: "Braucht wenig Leute, gibt ungern etwas ab." },
};

/** Diese Paare geraten eher aneinander. */
const REIBUNG: [Macke, Macke, string][] = [
  ["stur", "stur", "Zwei Sturköpfe: Wer gibt nach?"],
  ["perfekt", "laut", "Eine Person verspricht, was die andere noch nicht fertig hat."],
  ["perfekt", "rastlos", "Der einen Person geht es zu schnell, der anderen zu langsam."],
  ["einzeln", "laut", "Eine Person will Ruhe, die andere Bühne."],
  ["stur", "sparsam", "Beide wollen beim Geld das letzte Wort."],
];

export interface TeamWerte {
  verkauf: number;
  produkt: number;
  fuehrung: number;
  /** Anteile, die das Team zusammen erwartet, in Prozent. */
  will: number;
  reibung: string[];
  staerken: string[];
}

const TEAM = { min: 2, max: 3 } as const;
export { TEAM as STUDIO_TEAM };

/** Die beste Person zählt, eine zweite mit derselben Stärke hilft ein wenig. */
function zusammen(werte: number[]): number {
  const [a = 0, b = 0] = [...werte].sort((x, y) => y - x);
  return Math.min(98, Math.round(a + Math.max(0, b - 40) * 0.2));
}

export function teamWerte(leute: StudioPerson[]): TeamWerte {
  const reibung: string[] = [];
  for (let i = 0; i < leute.length; i++)
    for (let j = i + 1; j < leute.length; j++) {
      const [a, b] = [leute[i]!.macke, leute[j]!.macke];
      const r = REIBUNG.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
      if (r) reibung.push(`${leute[i]!.short} und ${leute[j]!.short}: ${r[2]}`);
    }
  const w = { verkauf: zusammen(leute.map((p) => p.verkauf)), produkt: zusammen(leute.map((p) => p.produkt)), fuehrung: zusammen(leute.map((p) => p.fuehrung)) };
  const staerken: string[] = [];
  if (leute.length > 0 && Math.min(w.verkauf, w.produkt, w.fuehrung) >= 60) staerken.push("Rundes Team: Verkauf, Produkt und Führung sind besetzt.");
  if (leute.some((p) => p.macke === "loyal") && reibung.length > 0) staerken.push("Jemand im Team kann Streit schlichten.");
  return { ...w, will: leute.reduce((n, p) => n + p.will, 0), reibung, staerken };
}
