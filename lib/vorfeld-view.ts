import type { Begleitung } from "@/components/trip/Vorfeld";
import { figurFuer } from "./game/faelle";
import type { Figur } from "./game/fall-regeln";
import { OP_TYPE_LABEL, OP_TYPES, profileOf } from "./game/team";
import { chauffeurCar, garageOf, rideOf, type TravelOption } from "./game/travel";
import type { GameState } from "./game/types";
import { besterWeg } from "./reise";
import type { Vorfahrt } from "./vorfeld";

const FRAUEN: ReadonlySet<string> = new Set(["voss", "kaya"]);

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

/** Wer aus dem Team mitfliegen kann, jede Person mit eigenem Gesicht. */
export function begleitung(state: GameState): Begleitung[] {
  const vergeben: Figur[] = [];
  return state.team.slice(0, 4).map((t) => {
    const p = profileOf(t);
    const figur = figurFuer(t.name, FRAUEN.has(p.id), vergeben);
    vergeben.push(figur);
    const stark = OP_TYPES.reduce((a, b) => (p.strengths[b] > p.strengths[a] ? b : a));
    return { id: t.id, name: t.name, kann: `Stark bei ${OP_TYPE_LABEL[stark]}`, figur };
  });
}
