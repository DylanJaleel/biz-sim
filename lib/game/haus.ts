import { HAUS } from "@/lib/haus";
import type { GameState } from "./types";

const FONDS = /^Dein Fonds(?= |$)/;
const neuerName = (name: string) => (name === "Dein Syndikat" ? `${HAUS} Syndikat` : name.replace(FONDS, `${HAUS} Fonds`));

/** Ältere Spielstände: Fonds, Syndikat und Marke tragen ab jetzt den Namen deines Hauses. */
export function mitHaus(input: GameState): GameState {
  const fonds = [input.fund, ...(input.funds?.later ?? [])];
  const marke = input.marke && input.marke.name !== HAUS && /^jaleel\b/i.test(input.marke.name);
  if (!marke && !fonds.some((f) => f && FONDS.test(f.name)) && !input.startups.some((s) => s.capTable.some((h) => neuerName(h.name) !== h.name))) return input;
  const state = structuredClone(input);
  if (marke) state.marke!.name = HAUS;
  for (const f of [state.fund, ...(state.funds?.later ?? [])]) if (f) f.name = neuerName(f.name);
  for (const s of state.startups) for (const h of s.capTable) h.name = neuerName(h.name);
  return state;
}
