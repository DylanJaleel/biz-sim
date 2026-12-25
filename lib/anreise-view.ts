import { daysLeft } from "@/lib/game/engine";
import { fahrtZu } from "@/lib/game/fahrt";
import { routeRead } from "@/lib/game/route-regeln";
import { alleWege, anreise, stadtNach } from "@/lib/game/travel";
import type { GameState } from "@/lib/game/types";

/** Womit du zu einem Termin kommst: jeder Weg mit Preis und Tagen, der gewählte markiert. */
export interface WomitView {
  halt: string;
  jetzt: string;
  wege: { id: string; name: string; kosten: number; tage: number; folge?: string; bringen?: number }[];
}

export function womitView(state: GameState, halt: string, ort: string): WomitView {
  const ziel = stadtNach(ort);
  return {
    halt,
    jetzt: anreise(state, ziel, halt).id,
    wege: alleWege(state, ziel, halt)
      .filter((w) => !w.locked && w.cost <= Math.max(500, state.cash))
      .sort((a, b) => a.cost - b.cost)
      .map((w) => ({ id: w.id, name: w.name, kosten: w.cost, tage: w.days, ...(w.folge ? { folge: w.folge } : {}), ...(w.bringen ? { bringen: w.bringen } : {}) })),
  };
}

export interface AnreiseView {
  auswahl: WomitView | null;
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
    auswahl: w.nah ? null : womitView(state, id, ort),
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
