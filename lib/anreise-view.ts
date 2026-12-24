import { daysLeft } from "@/lib/game/engine";
import { fahrtZu } from "@/lib/game/fahrt";
import { routeRead } from "@/lib/game/route-regeln";
import type { GameState } from "@/lib/game/types";

export interface AnreiseView {
  ort: string;
  km: number;
  womit: string;
  tage: number;
  kosten: number;
  nah: boolean;
  /** Schon auf der Monatsroute eingeplant. */
  geplant: boolean;
  bringt: string;
  ohne: { titel: string; text: string };
  sperre: string | null;
}

/** Die Wahl „hinfahren oder nicht“ für einen Termin, der selbst `termin` Tage braucht. */
export function anreiseView(state: GameState, id: string, ort: string, termin: number, bringt: string, ohne: AnreiseView["ohne"]): AnreiseView {
  const w = fahrtZu(state, id, ort);
  const kosten = w.nah ? 0 : w.cost;
  const tage = w.nah ? 0 : w.days;
  return {
    ort,
    km: w.km,
    womit: w.name,
    tage,
    kosten,
    nah: w.nah,
    geplant: routeRead(state).plan.some((h) => h.id === id),
    bringt,
    ohne,
    sperre: termin + tage > daysLeft(state) ? "Dafür fehlen dir diesen Monat Tage." : kosten > state.cash ? "Dafür reicht dein Privatkonto nicht." : null,
  };
}
