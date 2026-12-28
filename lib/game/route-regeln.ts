import { FERN_AB, luftlinie, ortVon, wegKm } from "./orte";
import { HAUS_ORT, wohnRead } from "./wohnen";
import type { GameState } from "./types";

// Die Monatsroute: Termine, die du auf eine Reise legst, teilen sich den Weg. Hier steht nur
// die Rechnung (travel.ts braucht sie für jede Anreise); Termine und Züge stehen in route.ts.

export const ROUTE = {
  /** So viele Orte bekommst du allein auf eine Reise, mit Assistenz mehr. */
  allein: 2,
  assistenz: 6,
  /** Eine Rundreise am Boden kostet je angefangene Strecke dieser Länge einen Tag. */
  tagKm: 2_200,
  /** Per Video zahlt ein Kunde weniger. */
  videoHonorar: 0.75,
  /** Per Video zieht eine gute Antwort weniger. */
  videoWirkung: 0.75,
  /** Mehr Chance beim Nachverhandeln, wenn du dem Käufer gegenübersitzt. */
  vorOrtChance: 0.15,
  /** Abgesagte Etappe: Hotel und Fahrt sind gebucht. */
  storno: 0.5,
} as const;

export interface RouteHalt {
  /** Art und Kennung des Termins, etwa „gig|g12“. */
  id: string;
  ort: string;
}
export interface RouteFahrt extends RouteHalt {
  titel: string;
  /** Kilometer dieser Strecke, und wie viele es von zuhause gewesen wären. */
  km: number;
  einzel: number;
  tage: number;
  kosten: number;
  /** Was der Termin allein gekostet hätte, hin und zurück. */
  allein: { tage: number; kosten: number };
  /** Die wievielte Reise des Monats. */
  tour: number;
}
/** Wo du gerade bist, wenn du nicht zuhause bist, und womit du gekommen bist. */
export interface Hier {
  ort: string;
  /** Kennung des Wegs, mit dem du hier bist: Dein Wagen oder dein Jet steht jetzt hier. */
  weg: string;
  /** Beim Aufbruch entschieden und für die ganze Reise gültig: Dein Fahrer ist dabei, oder du fährst selbst. */
  steuer: "fahrer" | "selbst";
  /** Der Termin, für den du gekommen bist. */
  titel: string;
}

export interface RouteState {
  month: number;
  hier?: Hier;
  /** Was die Heimwege dieses Monats gekostet haben. */
  heim?: number;
  plan: RouteHalt[];
  fahrten: RouteFahrt[];
  tour: number;
  /** Selbst ausgesuchter Weg je Termin; ohne Eintrag wählt das Spiel den passenden. */
  womit?: Record<string, string>;
}

export function routeRead(state: Pick<GameState, "route" | "month">): RouteState {
  const r = state.route;
  return r && r.month === state.month ? r : { month: state.month, plan: [], fahrten: [], tour: 1 };
}

const heim = (state: Pick<GameState, "lifestyle">) => {
  const lives = wohnRead(state).lives;
  return ortVon((lives && HAUS_ORT[lives]?.name) || "Köln");
};

/** Weg zwischen zwei Orten; derselbe Ort kostet nichts. */
const weg = (a: ReturnType<typeof ortVon>, b: ReturnType<typeof ortVon>) => (luftlinie(a, b) < 8 ? 0 : wegKm(a, b));

/** Die kürzeste Rundreise von zuhause über alle Orte und zurück. */
export function rundreise(state: Pick<GameState, "lifestyle">, orte: readonly string[]): { km: number; folge: string[] } {
  const h = heim(state);
  const namen = [...new Set(orte)];
  const punkte = namen.map(ortVon);
  let best = { km: Infinity, folge: [] as number[] };
  const suche = (hier: ReturnType<typeof ortVon>, rest: number[], km: number, folge: number[]) => {
    if (km >= best.km) return;
    if (rest.length === 0) {
      const ganz = km + weg(hier, h);
      if (ganz < best.km) best = { km: ganz, folge };
      return;
    }
    // Der nächste Ort zuerst: So findet die Suche früh eine gute Runde und bricht den Rest ab.
    for (const i of [...rest].sort((a, b) => weg(hier, punkte[a]!) - weg(hier, punkte[b]!)))
      suche(
        punkte[i]!,
        rest.filter((x) => x !== i),
        km + weg(hier, punkte[i]!),
        [...folge, i],
      );
  };
  suche(
    h,
    punkte.map((_, i) => i),
    0,
    [],
  );
  return { km: namen.length ? best.km : 0, folge: best.folge.map((i) => namen[i]!) };
}

/** Reisetage einer Rundreise am Boden. */
export const reiseTage = (km: number) => Math.max(1, Math.ceil(km / ROUTE.tagKm));

/** Reisetage am Boden, die ein weiterer Halt auf derselben Reise noch kostet. Den ersten Tag hat die Abreise bezahlt. */
export function weitereTage(state: GameState, ort: string): number {
  const r = routeRead(state);
  if ((state.assistenz?.buendelt ?? 0) >= state.month) return 0;
  const tour = r.fahrten.filter((f) => f.tour === r.tour);
  const boden = tour.filter((f) => luftlinie(ortVon(f.ort), ortVon(ort)) < FERN_AB).map((f) => f.ort);
  return Math.max(0, reiseTage(rundreise(state, [...boden, ort]).km) - Math.max(1, tour.reduce((s, f) => s + f.tage, 0)));
}
