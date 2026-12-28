import { reisekosten } from "./fluss";
import { kolonneVon } from "./kolonne";
import { kolonneWar } from "./kolonne-einsatz";
import type { Ctx } from "./mna-core";
import { routeRead, type RouteState } from "./route-regeln";
import { angekommen } from "./fuhrpark";
import { abOrt, alleWege, anreise, heimatort, heimwege, stadtNach, steuerVon, vonOrt, vonZuhause, type Anreiseweg, type City } from "./travel";
import type { ActionKind, GameState } from "./types";

// Eine Fahrt zu einem Termin buchen: Geld, Reisetage und der Eintrag in der Monatsroute.

function routeOf(state: GameState): RouteState {
  return (state.route = routeRead(state));
}

/** Trägt eine bezahlte Strecke in die Monatsroute ein: Danach bist du dort. Vor dem Bezahlen aufrufen, der Vergleich rechnet mit dem Stand davor. */
export function merkeFahrt(state: GameState, id: string, titel: string, ziel: City, wahl: { id: string; days: number; cost: number }): void {
  const r = routeOf(state);
  const daheim = vonZuhause(state, ziel);
  const km = vonOrt(state, ziel, abOrt(state, id)).km;
  const steuer = steuerVon(state);
  // In der Gegend fährst du am selben Tag zurück, sonst zählt jede Strecke einzeln.
  angekommen(state, id, titel, wahl.id, daheim.fern ? 0 : daheim.distance === "local" && !r.hier ? km * 2 : km);
  if (daheim.distance === "local") {
    if (r.hier) zuhause(r);
    return;
  }
  const solo = alleWege(state, ziel).find((w) => w.id === wahl.id);
  r.fahrten = [
    ...r.fahrten.filter((f) => f.id !== id),
    { id, ort: daheim.name, titel, km, einzel: daheim.km, tage: wahl.days, kosten: wahl.cost, allein: { tage: solo?.days ?? wahl.days, kosten: solo ? solo.cost * 2 : wahl.cost }, tour: r.tour },
  ];
  r.plan = r.plan.filter((h) => h.id !== id);
  // Ein zweiter Termin am selben Ort: Womit du gekommen bist, steht weiter hier.
  r.hier = { ort: daheim.name, weg: r.hier?.ort === daheim.name ? r.hier.weg : wahl.id, steuer, titel };
}

function zuhause(r: RouteState): void {
  delete r.hier;
  r.tour += 1;
}

/** Nach Hause: bezahlt die Strecke von dort, wo du bist. Am Monatsende passiert das von selbst. */
export function heimreise(ctx: Ctx, weg?: string, zwang = false): { ort: string; name: string; cost: number } | null {
  const { state } = ctx;
  const r = routeOf(state);
  const wege = heimwege(state);
  const wahl = weg ? wege.find((w) => w.id === weg) : ((zwang && wege.find((w) => w.cost <= state.cash)) || wege[0]);
  if (!r.hier) return zwang ? null : ctx.fail("Du bist schon zuhause.");
  if (!wahl) return zwang ? null : ctx.fail("Diesen Weg nach Hause gibt es nicht.");
  if (!zwang && state.cash < wahl.cost) ctx.fail(`Für den Heimweg brauchst du privat ${Math.round(wahl.cost).toLocaleString("de-DE")} €. Mit dem Zug oder Linienflug wird es günstiger.`);
  const von = r.hier.ort;
  const wagen = wahl.id === "fahrer" ? undefined : state.fuhrpark?.wagen[wahl.id];
  if (wagen) wagen.km += vonOrt(state, stadtNach(heimatort(state)), von).km;
  state.cash -= wahl.cost;
  reisekosten(state, wahl.cost);
  r.heim = (r.heim ?? 0) + wahl.cost;
  zuhause(r);
  return { ort: von, name: wahl.name, cost: wahl.cost };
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
  if (weg.nah) return angekommen(state, id, titel, weg.id, weg.km * 2);
  if (frei < termin + weg.days) ctx.fail(`Mit der Anreise nach ${ort} brauchst du ${termin + weg.days} Tage, frei sind ${Math.max(0, frei)}.`);
  if (state.cash < weg.cost) ctx.fail(`Für die Anreise nach ${ort} brauchst du privat ${Math.round(weg.cost).toLocaleString("de-DE")} €.`);
  merkeFahrt(state, id, titel, stadtNach(ort), weg);
  state.cash -= weg.cost;
  reisekosten(state, weg.cost);
  if (kolonne) kolonneWar(ctx, kolonne, titel);
  if (weg.days > 0) ctx.spend(kind, `Anreise nach ${ort}`, weg.days);
}
