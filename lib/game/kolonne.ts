import type { GameState } from "./types";

// Die Kolonne: drei oder fünf schwarze Escalades. Sie bringt ein größeres Team ans Ziel und zeigt, wer kommt.
// Das hilft bei Konzernen, Banken, Verhandlungen und vor Kameras und schadet beim Familienbetrieb und bei Gründern.
// Kaufen oder je Einsatz mieten. Wer sie ständig nutzt, liest es irgendwann in der Zeitung (kolonne-einsatz.ts).

export type KolonnenGroesse = 3 | 5;
export const KOLONNEN: readonly KolonnenGroesse[] = [3, 5];

export const KOLONNE = {
  /** So viele Leute aus deinem Team passen mit hinein. */
  plaetze: { 3: 5, 5: 10 } as Record<KolonnenGroesse, number>,
  /** Ab diesem Ruf stellt dir ein Sicherheitsdienst Wagen und Fahrer. */
  ruf: 55,
  zeigen: 45,
  /** Miete im Verhältnis zu einer eigenen Kolonne: Wagen, Fahrer und Begleitschutz. */
  miete: 3.4,
  /** So oft in so vielen Monaten fällt es noch niemandem auf. */
  spott: { ab: 5, monate: 6, pause: 8, ruf: -2 },
  /** Fünf Wagen fotografiert immer jemand. */
  bekannt: { 3: 0, 5: 1 } as Record<KolonnenGroesse, number>,
} as const;

export interface KolonneState {
  /** Monat jedes Einsatzes, die letzten zwölf Monate. */
  einsaetze: number[];
  spott?: number;
}

export const kolonneId = (n: KolonnenGroesse) => `kolonne${n}`;
export const kolonneVon = (id: string | undefined): KolonnenGroesse | undefined => (id === "kolonne3" ? 3 : id === "kolonne5" ? 5 : undefined);
export const kolonneName = (n: KolonnenGroesse) => (n === 3 ? "Kolonne mit drei Escalades" : "Kolonne mit fünf Escalades");
/** Fünf eigene Wagen reichen auch für drei. */
export const kolonneEigen = (state: Pick<GameState, "garage">, n: KolonnenGroesse) => state.garage.includes("kolonne5") || (n === 3 && state.garage.includes("kolonne3"));

const juengst = (state: Pick<GameState, "kolonne" | "month">) => (state.kolonne?.einsaetze ?? []).filter((m) => state.month - m < KOLONNE.spott.monate).length;
/** Noch ein Einsatz, und die Presse macht sich lustig. */
export const kolonneZuOft = (state: Pick<GameState, "kolonne" | "month">) => juengst(state) + 1 >= KOLONNE.spott.ab && state.month - (state.kolonne?.spott ?? -99) >= KOLONNE.spott.pause;
