import type { GameState } from "./types";

// Was zwischen deinen Konten geflossen ist: Privatkonto („p“), Holdings (ihre Id) und
// deine Firmen und Fonds („firmen“, „fonds“). Der Monatsabschluss liest es und leert es.

export type KontoId = "p" | "firmen" | "fonds" | (string & {});

export interface Fluss {
  von: KontoId;
  nach: KontoId;
  betrag: number;
  was: string;
  /** Davon einbehaltene Steuer. */
  steuer?: number;
}

export function fluss(state: GameState, von: KontoId, nach: KontoId, betrag: number, was: string, steuer = 0): void {
  const sum = Math.round(betrag);
  if (!Number.isFinite(sum) || sum <= 0) return;
  const list = (state.fluesse ??= []);
  const alt = list.find((f) => f.von === von && f.nach === nach && f.was === was);
  if (alt) {
    alt.betrag += sum;
    if (steuer > 0) alt.steuer = (alt.steuer ?? 0) + Math.round(steuer);
  } else list.push({ von, nach, betrag: sum, was, ...(steuer > 0 ? { steuer: Math.round(steuer) } : {}) });
}

/** Reisekosten vom Privatkonto, für die Übersicht der letzten zwölf Monate. */
export function reisekosten(state: GameState, betrag: number): void {
  if (betrag <= 0) return;
  const list = (state.reisen ?? []).filter((r) => r.m > state.month - 12);
  const alt = list.find((r) => r.m === state.month);
  if (alt) alt.a += Math.round(betrag);
  else list.push({ m: state.month, a: Math.round(betrag) });
  state.reisen = list;
}

export const reisenImJahr = (state: Pick<GameState, "reisen" | "month">) => (state.reisen ?? []).filter((r) => r.m > state.month - 12).reduce((n, r) => n + r.a, 0);
