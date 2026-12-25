import { ctxOf, newGame } from "../../lib/game/engine";
import type { GameState, HypeStand, Metrics } from "../../lib/game/types";
import { parseAction } from "../../lib/game/validate";

/** Ein Spiel im Monat 20 mit Pendelwerk auf dem Wachstumspfad; der Rest bleibt, wie er ist. */
export function mitFirma(m: Partial<Metrics>, pfad: { stage: number; paper: number; runde?: number }, hyper?: HypeStand): GameState {
  const state = newGame(3);
  state.month = 20;
  const s = state.startups.find((x) => x.id === "pendelwerk")!;
  Object.assign(s, { status: "active", stake: 12, joined: 1, playerCost: 40_000, metrics: { ...s.metrics, ...m } });
  s.venture = {
    stage: pfad.stage,
    paper: pfad.paper,
    since: 1,
    next: 99,
    log: pfad.runde ? [{ stage: pfad.stage, month: pfad.runde, lead: "Atlas Growth", amount: 10_000_000, post: pfad.paper }] : [],
  };
  if (hyper) s.hyper = hyper;
  return state;
}

export const ctxFuer = ctxOf;
export const validAction = (a: unknown) => parseAction(a) !== null;
