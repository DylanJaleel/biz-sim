import { reisekosten } from "./fluss";
import { kolonneVon } from "./kolonne";
import { kolonneWar } from "./kolonne-einsatz";
import type { Ctx } from "./mna-core";
import { routeRead, type RouteState } from "./route-regeln";
import { angekommen } from "./fuhrpark";
import { alleWege, anreise, stadtNach, vonZuhause, type Anreiseweg, type City } from "./travel";
import type { ActionKind, GameState } from "./types";

// Eine Fahrt zu einem Termin buchen: Geld, Reisetage und der Eintrag in der Monatsroute.

function routeOf(state: GameState): RouteState {
  return (state.route = routeRead(state));
}

/** Trägt eine bezahlte Fahrt in die Monatsroute ein. Vor dem Bezahlen aufrufen: Der Vergleich rechnet mit dem Stand davor. */
export function merkeFahrt(state: GameState, id: string, titel: string, ziel: City, wahl: { id: string; days: number; cost: number }, km: number): void {
  const city = vonZuhause(state, ziel);
  angekommen(state, id, titel, wahl.id, city.fern ? 0 : city.km);
  if (city.fern || city.distance === "local") return;
  const solo = alleWege(state, ziel).find((w) => w.id === wahl.id) ?? wahl;
  const r = routeOf(state);
  r.fahrten = [
    ...r.fahrten.filter((f) => f.id !== id),
    { id, ort: city.name, titel, km, einzel: city.km, tage: wahl.days, kosten: wahl.cost, allein: { tage: solo.days, kosten: solo.cost }, tour: r.tour },
  ];
  // Der letzte geplante Halt ist erledigt: Du bist wieder zuhause, die nächste Reise beginnt neu.
  if (r.plan.every((h) => r.fahrten.some((f) => f.id === h.id))) {
    r.plan = [];
    r.tour += 1;
  }
}

/** Der beste Weg zu einem Termin, mit der Monatsroute gerechnet. */
export function fahrtZu(state: GameState, id: string, ort: string): Anreiseweg & { nah: boolean } {
  const weg = anreise(state, stadtNach(ort), id);
  return { ...weg, nah: weg.km <= 60 };
}

/** Hinfahren: prüft Tage und Geld, bucht beides. `termin` sind die Tage, die der Termin selbst danach noch braucht. */
export function reiseHin(ctx: Ctx, id: string, ort: string, titel: string, kind: ActionKind, termin: number, frei: number): void {
  const { state } = ctx;
  const weg = fahrtZu(state, id, ort);
  const kolonne = kolonneVon(weg.id);
  if (weg.nah) return angekommen(state, id, titel, weg.id, weg.km);
  if (frei < termin + weg.days) ctx.fail(`Mit der Anreise nach ${ort} brauchst du ${termin + weg.days} Tage, frei sind ${Math.max(0, frei)}.`);
  if (state.cash < weg.cost) ctx.fail(`Für die Anreise nach ${ort} brauchst du privat ${Math.round(weg.cost).toLocaleString("de-DE")} €.`);
  merkeFahrt(state, id, titel, stadtNach(ort), weg, weg.anteil);
  state.cash -= weg.cost;
  reisekosten(state, weg.cost);
  if (kolonne) kolonneWar(ctx, kolonne, titel);
  if (weg.days > 0) ctx.spend(kind, `Anreise nach ${ort}`, weg.days);
}
