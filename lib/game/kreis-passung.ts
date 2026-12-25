import { GUT, type Gut } from "./kreise-texte";

// Wer passt zu wem? Ohne weitere Abhängigkeiten, damit die Auswahl auf der Seite sofort antwortet.

export interface Mensch {
  id: string;
  name: string;
  female: boolean;
  rolle: string;
  hat: Gut;
  /** Fehlt, solange du nicht weißt, was die Person sucht. */
  sucht?: Gut;
  stur: boolean;
}

/** Wie gut ein Paar zusammenpasst, nur aus dem, was du schon weißt. */
export function passung(a: Mensch, b: Mensch): { ton: "gut" | "offen" | "schlecht"; wort: string; grund: string } {
  const treffer = [...(a.hat === b.sucht ? [`${b.name} sucht ${GUT[a.hat]}, ${a.name} hat das`] : []), ...(b.hat === a.sucht ? [`${a.name} sucht ${GUT[b.hat]}, ${b.name} hat das`] : [])];
  const unklar = [a, b].filter((x) => !x.sucht).map((x) => x.name);
  const stur = a.stur && b.stur ? " Beide geben ungern nach, das kann krachen." : "";
  if (treffer.length > 0) return { ton: stur ? "offen" : "gut", wort: treffer.length === 2 ? "Passt sehr gut" : "Passt", grund: `${treffer.join(". ")}.${stur}` };
  if (unklar.length > 0) return { ton: "offen", wort: "Ungewiss", grund: `Du weißt noch nicht, was ${unklar.join(" und ")} sucht. Hör an einem Abend erst zu.${stur}` };
  return { ton: "schlecht", wort: "Passt kaum", grund: `Keiner hat, was der andere sucht.${stur}` };
}
