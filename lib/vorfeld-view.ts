import { kolonneId, kolonneVon, type KolonnenGroesse } from "./game/kolonne";
import { istVergeben } from "./game/wagen-regeln";
import { chauffeurCar, garageOf, maschineVon, rideOf, type TravelOption } from "./game/travel";
import type { GameState } from "./game/types";
import { besterWeg } from "./reise";
import type { Vorfahrt } from "./vorfeld";

/** Der Wagen, der am Ziel vorfährt: deiner oder der mit deinem Fahrer. Mit Zug und Flugzeug kommst du ohne. */
export function wagenVorOrt(state: GameState, option: Pick<TravelOption, "id" | "mode">): string | undefined {
  if (option.mode === "car" || kolonneVon(option.id)) return option.id;
  if (option.mode === "chauffeur") return rideOf(state)?.car.id ?? chauffeurCar(state)?.id ?? "maybach";
  return undefined;
}

/** Der Wagen, in dem du sitzt, wenn niemand gefragt hat: deine Wahl aus der Garage, sonst dein bester, sonst der deines Fahrers. */
export function deinWagen(state: GameState): Pick<Vorfahrt, "wagen" | "tuer"> | undefined {
  const wahl = rideOf(state);
  if (wahl) return { wagen: wahl.car.id, tuer: wahl.driven ? "hinten" : "vorn" };
  const fahrer = state.garage.includes("fahrer");
  const fond = fahrer ? chauffeurCar(state)?.id : undefined;
  if (fond) return { wagen: fond, tuer: "hinten" };
  const eigener = fahrer ? undefined : besterWeg(garageOf(state).filter((v) => v.kind === "car" && !istVergeben(state, v.id))).wagen;
  return eigener ? { wagen: eigener, tuer: "vorn" } : undefined;
}

/** Wie du zur Maschine kommst. Ohne eigenen Wagen schickt der Flugdienst eine Limousine. */
export function vorfahrtFuer(state: GameState, option: Pick<TravelOption, "id" | "mode">, kolonne?: KolonnenGroesse): Vorfahrt | undefined {
  if (option.mode !== "jet" && option.mode !== "heli") return undefined;
  const maschine = option.mode === "heli" ? "heli" : maschineVon(option.id) === "g700" ? "g700" : option.id === "jet" ? "challenger" : "jet";
  if (kolonne) return { maschine, wagen: kolonneId(kolonne), tuer: "hinten" };
  return { maschine, ...(deinWagen(state) ?? { wagen: "maybach", tuer: "hinten" }) };
}
