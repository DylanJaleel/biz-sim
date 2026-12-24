import { chauffeurCar, garageOf, rideOf, type TravelOption } from "./game/travel";
import type { GameState } from "./game/types";
import { besterWeg } from "./reise";
import type { Vorfahrt } from "./vorfeld";

/** Wie du zur Maschine kommst: im eigenen Wagen am Steuer oder hinten bei deinem Fahrer. Ohne beides schickt der Flugdienst eine Limousine. */
export function vorfahrtFuer(state: GameState, option: Pick<TravelOption, "id" | "mode">): Vorfahrt | undefined {
  if (option.mode !== "jet" && option.mode !== "heli") return undefined;
  const maschine = option.mode === "heli" ? "heli" : option.id === "g700" ? "g700" : "jet";
  const wahl = rideOf(state);
  if (wahl) return { maschine, wagen: wahl.car.id, tuer: wahl.driven ? "hinten" : "vorn" };
  const eigener = besterWeg(garageOf(state).filter((v) => v.kind === "car")).wagen;
  if (eigener && !state.garage.includes("fahrer")) return { maschine, wagen: eigener, tuer: "vorn" };
  return { maschine, wagen: chauffeurCar(state)?.id ?? "maybach", tuer: "hinten" };
}
