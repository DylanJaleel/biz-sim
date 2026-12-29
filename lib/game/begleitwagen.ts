import { kolonneVon, KOLONNE, type KolonnenGroesse } from "./kolonne";
import { routeRead } from "./route-regeln";
import { chauffeurCar, garageOf, gigHalt, LEIH, maschineVon, rideOf, vehicleOf, type TravelOption, type VehicleDef } from "./travel";
import type { GameState, Gig } from "./types";
import { anlassVon, istVergeben, passungVon, stehtIn, zuhause } from "./wagen-regeln";

// Wer mitfliegt, muss auch hinkommen: Jeder Wagen, der mit zum Flugzeug rollt, bringt Leute aus deinem Team mit.
// Mitkommen kann nur, was dort steht, wo du gerade wohnst. Am Ziel wartet für je drei Leute ein weiterer Maybach GLS.

const ZWEISITZER: ReadonlySet<string> = new Set(["coupe", "cabrio", "super", "sian", "neunelf", "db11", "p918", "laferrari", "one1"]);
/** So viele Leute passen neben dir und dem Fahrer hinein. */
export const sitzeVon = (wagen: string | undefined): number => (wagen && ZWEISITZER.has(wagen) ? 1 : 3);

export const BEGLEITUNG = {
  /** Ein Fahrer je weiterem Wagen, hin zum Flugzeug und zurück nach Hause. */
  fahrer: 250,
  /** Ab so vielen Wagen ist es ein Auftritt. */
  auftritt: 3,
  /** Was es ausmacht, wenn ein Gast des Kunden mitfliegt und das sieht. */
  honorar: 0.05,
  kabine: { heli: 4, jet: 5, challenger: 9, g700: 12 },
} as const;

type Weg = Pick<TravelOption, "id" | "mode" | "leih">;

export const kabineVon = (weg: Weg): number => BEGLEITUNG.kabine[weg.mode === "heli" ? "heli" : maschineVon(weg.id) === "g700" ? "g700" : weg.id === "jet" ? "challenger" : "jet"];

/** Der Wagen, in dem du selbst zum Flugzeug fährst. Ohne schickt der Flugdienst eine Limousine. */
const deiner = (state: GameState): VehicleDef | undefined => rideOf(state)?.car ?? (state.garage.includes("fahrer") ? chauffeurCar(state) : undefined);

/** Deine übrigen Wagen am Wohnort, die mit zum Flugzeug fahren können. Unterwegs stehen sie zu Hause. */
export function weitereWagen(state: GameState, ohne: string | undefined = deiner(state)?.id): VehicleDef[] {
  if (routeRead(state).hier) return [];
  return garageOf(state).filter((v) => v.kind === "car" && v.id !== ohne && !istVergeben(state, v.id) && stehtIn(state, v.id) === zuhause(state));
}

/** So viele Leute aus deinem Team können mit: was die Wagen fassen, beim Fliegen höchstens die Kabine. */
export function plaetzeMit(state: GameState, weg: Weg, kolonne?: KolonnenGroesse, dazu: readonly string[] = []): number {
  const zug = kolonne ?? kolonneVon(weg.id);
  if (weg.mode === "jet" || weg.mode === "heli") {
    if (zug) return Math.min(kabineVon(weg), KOLONNE.plaetze[zug]);
    // Unterwegs bestellst du am Flughafen nach, was fehlt.
    if (routeRead(state).hier) return kabineVon(weg);
    return Math.min(kabineVon(weg), [deiner(state)?.id, ...dazu].reduce((n, id) => n + sitzeVon(id), 0));
  }
  if (zug) return KOLONNE.plaetze[zug];
  if (weg.leih) return sitzeVon(weg.leih);
  if (weg.mode === "car") return sitzeVon(weg.id);
  return weg.mode === "chauffeur" ? sitzeVon(chauffeurCar(state)?.id) : 1;
}

/** So viele weitere Maybach GLS warten am Ziel, damit alle vom Flugzeug zum Kunden kommen. */
export const zusatzWagen = (weg: Pick<TravelOption, "leih">, personen: number): number => (weg.leih ? Math.max(0, Math.ceil((personen - sitzeVon(weg.leih)) / 3)) : 0);
export const zusatzKosten = (weg: Pick<TravelOption, "leih">, personen: number, dazu: number): number => zusatzWagen(weg, personen) * LEIH.fahrer.kosten + dazu * BEGLEITUNG.fahrer;

/** Bei etwa jedem dritten Flug nimmst du jemanden vom Kunden mit. */
export function gastAnBord(state: GameState, gig: Gig, weg: Weg): boolean {
  if (weg.mode !== "jet" || gig.standort || gig.lux || routeRead(state).hier) return false;
  let h = 7;
  for (const c of `${state.seed}${gig.id}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 3 === 0;
}

/** Was der Gast über deinen Auftritt am Flugzeug denkt: 1 beeindruckt, −1 zu dick aufgetragen, 0 nichts Besonderes. */
export function auftrittVorGast(state: GameState, gig: Gig, weg: Weg, wagen: number): -1 | 0 | 1 {
  return wagen >= BEGLEITUNG.auftritt && gastAnBord(state, gig, weg) ? passungVon("kolonne3", anlassVon(state, gigHalt(gig.id))) : 0;
}

/** Nur Wagen, die wirklich mitkommen können, jeder einmal. */
export function zugAus(state: GameState, ids: readonly string[]): string[] {
  const da = new Set(weitereWagen(state).map((v) => v.id));
  return [...new Set(ids)].filter((id) => da.has(id) && vehicleOf(id));
}
