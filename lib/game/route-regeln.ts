import { luftlinie, ortVon, wegKm } from "./orte";
import { HAUS_ORT, wohnRead } from "./wohnen";
import type { GameState } from "./types";

// Die Monatsroute: Termine, die du auf eine Reise legst, teilen sich den Weg. Hier steht nur
// die Rechnung (travel.ts braucht sie für jede Anreise); Termine und Züge stehen in route.ts.

export const ROUTE = {
  /** So viele Orte bekommst du allein auf eine Reise, mit Assistenz mehr. */
  allein: 2,
  assistenz: 6,
  /** So nah müssen zwei Termine liegen, damit deine Assistenz sie von selbst verbindet. */
  buendelKm: 350,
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
  /** Berechnete Kilometer für den Hinweg, und wie viele es allein gewesen wären. */
  km: number;
  einzel: number;
  tage: number;
  kosten: number;
  /** Was die Etappe allein gekostet hätte. */
  allein: { tage: number; kosten: number };
  /** Die wievielte Reise des Monats. */
  tour: number;
}
export interface RouteState {
  month: number;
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

export interface Etappe {
  /** Kilometer, die dieser Termin auf der Route kostet. */
  km: number;
  /** Reisetage am Boden, die noch niemand bezahlt hat. */
  tage: number;
  /** Mit welchem Ort die Etappe verbunden ist. */
  mit: string;
}

/** Was ein Termin auf der Route kostet, oder null, wenn du für ihn allein losfährst. `einzel` ist der Weg ohne Route. */
export function etappe(state: GameState, id: string, ort: string, einzel: number): Etappe | null {
  const r = routeRead(state);
  const geplant = r.plan.some((h) => h.id === id);
  let vorher = r.fahrten.filter((f) => f.tour === r.tour && f.id !== id);
  let offen = r.plan.filter((h) => h.id !== id && !r.fahrten.some((f) => f.id === h.id));
  if (!geplant) {
    // Ohne Plan verbindet nur die Assistenz, und nur, was schon bereist ist.
    const a = state.assistenz;
    if (!a) return null;
    offen = [];
    vorher = r.fahrten.filter((f) => f.id !== id && ((a.buendelt ?? 0) >= state.month || wegKm(ortVon(f.ort), ortVon(ort)) <= ROUTE.buendelKm));
  }
  const andere = [...vorher, ...offen];
  if (andere.length === 0) return null;
  const halb = rundreise(state, [ort, ...andere.map((h) => h.ort)]).km / 2;
  const bezahlt = vorher.reduce((s, f) => s + f.km, 0);
  const h = heim(state);
  const eigen = Math.max(1, weg(ortVon(ort), h));
  const summe = eigen + offen.reduce((s, o) => s + Math.max(1, weg(ortVon(o.ort), h)), 0);
  const km = Math.min(einzel, Math.max(15, Math.round(((Math.max(0, halb - bezahlt) * eigen) / summe) / 5) * 5));
  const tage = Math.max(0, reiseTage(halb * 2) - vorher.reduce((s, f) => s + f.tage, 0));
  const nah = andere.reduce((a, b) => (weg(ortVon(ort), ortVon(b.ort)) < weg(ortVon(ort), ortVon(a.ort)) ? b : a));
  return { km, tage, mit: nah.ort };
}
