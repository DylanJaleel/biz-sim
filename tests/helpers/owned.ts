import { applyAction, ctxOf, newGame } from "../../lib/game/engine";
import { targetDeal } from "../../lib/game/lbo";
import type { GameAction, GameState, Startup } from "../../lib/game/types";

export const act = (state: GameState, action: GameAction) => applyAction(state, action).state;
export const close = (state: GameState) => act(state, { type: "closeMonth" });

/** A rich game that owns one family business outright. */
export function ownedGame(month: number, seed = 4, ev = 6_000_000): { state: GameState; id: string } {
  const state: GameState = { ...newGame(seed), reputation: 75, cash: 6_000_000, month };
  const deal = targetDeal(ctxOf(state), () => 0.5, { ev, source: "referral", from: "Test" });
  const s = state.startups.find((x) => x.id === deal.id)!;
  s.status = "active";
  s.joined = month - 4;
  s.stake = 100;
  return { state, id: s.id };
}

export const company = (state: GameState, id: string): Startup => state.startups.find((s) => s.id === id)!;

/** An offered family business somebody is already looking at. */
export function addDeal(state: GameState, ev = 8_000_000): Startup {
  const deal = targetDeal(ctxOf(state), () => 0.4, { ev, source: "referral", from: "Test" });
  const s = state.startups.find((x) => x.id === deal.id)!;
  s.offer!.ddDone = true;
  s.offer!.expires = state.month + 12;
  return s;
}
