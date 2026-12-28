import { kolonneId, kolonneVon, type KolonnenGroesse } from "./game/kolonne";
import { mitLack } from "./game/lack";
import { istVergeben } from "./game/wagen-regeln";
import { routeRead } from "./game/route-regeln";
import { chauffeurCar, garageOf, LEIH, maschineVon, rideOf, type TravelOption } from "./game/travel";
import type { GameState } from "./game/types";
import { besterWeg } from "./reise";
import type { Vorfahrt } from "./vorfeld";

/** Der Wagen, der am Ziel vorfährt: deiner oder der mit deinem Fahrer. Mit dem Jet wartet einer am Flughafen, mit Zug und Linienflug kommst du ohne. */
export function wagenVorOrt(state: GameState, option: Pick<TravelOption, "id" | "mode" | "leih">): string | undefined {
  // Am Flughafen wartet der Wagen, den ihr für diese Reise habt.
  if (option.leih) return option.leih;
  if (kolonneVon(option.id)) return option.id;
  if (option.mode === "car") return mitLack(state, option.id);
  if (option.mode === "chauffeur") return mitLack(state, rideOf(state)?.car.id ?? chauffeurCar(state)?.id ?? "maybach");
  return undefined;
}

/** Der Wagen, in dem du sitzt, wenn niemand gefragt hat: deine Wahl aus der Garage, sonst dein bester, sonst der deines Fahrers. */
export function deinWagen(state: GameState): Pick<Vorfahrt, "wagen" | "tuer"> | undefined {
  const wahl = rideOf(state);
  if (wahl) return { wagen: mitLack(state, wahl.car.id), tuer: wahl.driven ? "hinten" : "vorn" };
  const fahrer = state.garage.includes("fahrer");
  const fond = fahrer ? chauffeurCar(state)?.id : undefined;
  if (fond) return { wagen: mitLack(state, fond), tuer: "hinten" };
  const eigener = fahrer ? undefined : besterWeg(garageOf(state).filter((v) => v.kind === "car" && !istVergeben(state, v.id))).wagen;
  return eigener ? { wagen: mitLack(state, eigener), tuer: "vorn" } : undefined;
}

/** Wie du zur Maschine kommst. Ohne eigenen Wagen schickt der Flugdienst eine Limousine. */
export function vorfahrtFuer(state: GameState, option: Pick<TravelOption, "id" | "mode">, kolonne?: KolonnenGroesse, zug: readonly string[] = []): Vorfahrt | undefined {
  if (option.mode !== "jet" && option.mode !== "heli") return undefined;
  const maschine = option.mode === "heli" ? "heli" : maschineVon(option.id) === "g700" ? "g700" : option.id === "jet" ? "challenger" : "jet";
  if (kolonne) return { maschine, wagen: kolonneId(kolonne), tuer: "hinten" };
  // Unterwegs bringt dich der Wagen zurück, der dich dort abgeholt hat.
  const hier = routeRead(state).hier;
  if (hier) return { maschine, wagen: LEIH[hier.steuer].wagen, tuer: hier.steuer === "fahrer" ? "hinten" : "vorn" };
  return { maschine, ...(deinWagen(state) ?? { wagen: "maybach", tuer: "hinten" }), ...(zug.length > 0 && { zug: zug.map((id) => mitLack(state, id)) }) };
}
