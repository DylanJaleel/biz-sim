import { book, holdingList, holdingsOf } from "./tax";
import type { HoldingCo } from "./tax-types";
import type { GameState } from "./types";

// Wer deine Leute bezahlt: du privat oder eine deiner Holdings. In der Holding sind Gehälter
// Betriebskosten und senken ihre Steuer; privat zahlst du sie aus versteuertem Geld.

export const lohnHolding = (state: GameState): HoldingCo | undefined => holdingsOf(state).find((h) => h.id === state.privat?.lohn);

/** Bezahlt Gehälter. Gibt zurück, was davon an deinem Privatkonto hängen blieb. */
export function zahleLohn(state: GameState, betrag: number, notes?: string[]): number {
  if (betrag <= 0) return 0;
  const h = state.privat?.lohn ? holdingList(state).find((x) => x.id === state.privat!.lohn) : undefined;
  if (h && h.cash >= betrag) {
    h.cash -= betrag;
    book(state, h.id, "hcost", -betrag);
    h.profit = Math.round(h.profit - betrag);
    return 0;
  }
  if (h) notes?.push(`Auf dem Konto der ${h.name} lag nicht genug für die Gehälter. Diesen Monat hast du sie privat bezahlt.`);
  state.cash -= betrag;
  return betrag;
}
