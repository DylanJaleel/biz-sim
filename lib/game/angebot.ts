import type { DealStage } from "./dealgen";
import { depotBrutto } from "./depotbank";
import { mnaRandom, targetEv } from "./lbo";
import { roundTo, type Ctx } from "./mna-core";
import { holdingsOf } from "./tax";
import type { GameState } from "./types";

// Was dir angeboten wird, richtet sich nach dem Geld, an das du schnell kommst: Konten und Depots, privat und in
// jeder Holding. Nicht nach deinem Vermögen: Wer 900 Mio. € in Firmen und 40 Mio. € im Depot hat, kann keine Firma
// für 400 Mio. € kaufen. Geld darf also arbeiten, bis das richtige Angebot kommt.

/** Ab diesem Vermögen landen erste Runden nicht mehr bei dir: zu viel Arbeit für zu wenig Geld. */
export const BIG_WORTH = 25_000_000;

export const ANGEBOT = {
  /** Kaufpreis gemessen am freien Geld. Bank und Verkäufer tragen den Rest. */
  spanne: [0.4, 1.8] as [number, number],
  /** So selten kommt ein großes Angebot, das nur mit einem Fonds als Partner geht. */
  gross: 0.12,
  grossBis: 3.5,
  /** Darunter gibt es keine Familienfirma zu kaufen. */
  min: 1_500_000,
};

/** Auf den Konten: privat und in allen Holdings. */
export const aufKonten = (state: GameState): number => Math.max(0, state.cash) + holdingsOf(state).reduce((n, h) => n + Math.max(0, h.cash), 0);

/** In den Depots, nach Abzug der Kredite darauf. */
export const inDepots = (state: GameState): number => ["p", ...holdingsOf(state).map((h) => h.id)].reduce((n, o) => n + Math.max(0, depotBrutto(state, o) - (state.market.kredit?.[o]?.balance ?? 0)), 0);

/** Geld, an das du schnell kommst: Konten und Depots. */
export const freiesGeld = (state: GameState): number => aufKonten(state) + inDepots(state);

/** Der höchste Kaufpreis, den du mit Bank, Verkäuferdarlehen und einem Partner stemmst. */
export const hoechstpreis = (state: GameState): number => Math.max(ANGEBOT.min, freiesGeld(state) * ANGEBOT.grossBis);

/** Größe einer Firma, die dir jemand anbietet. */
export function zielGroesse(ctx: Ctx, r: () => number, faktor = 1): number {
  const { state } = ctx;
  const nachVermoegen = targetEv(ctx.worth() * faktor, r);
  const z = mnaRandom(state, `groesse|${state.month}|${state.startups.length}`);
  const frei = freiesGeld(state);
  const selten = ctx.worth() >= BIG_WORTH && z() < ANGEBOT.gross;
  const [lo, hi] = ANGEBOT.spanne;
  const grenze = selten ? frei * ANGEBOT.grossBis : frei * (lo + z() * (hi - lo));
  return roundTo(Math.max(ANGEBOT.min, Math.min(nachVermoegen, grenze)), 100_000);
}

/** Gründen deine eigenen Leute für dich, kommen Pre-Seed und Seed nicht mehr von außen. */
export function ohneFruehphase(state: Pick<GameState, "scout">, worth: number): boolean {
  return worth >= BIG_WORTH || Boolean(state.scout);
}

/** Die Stufe, die zu dir passt: Statt einer ersten Runde kommt eine Wachstumsrunde. */
export function stufeFuer(ctx: Ctx, stufe: DealStage): DealStage {
  return stufe !== "buyout" && ohneFruehphase(ctx.state, ctx.worth()) ? "growth" : stufe;
}

/** Wachstumsrunden wachsen mit deinem Vermögen mit, sonst lohnt sich das Lesen nicht. */
export const masstab = (worth: number): number => Math.min(12, Math.max(1, worth / 40_000_000));
