import { monthLabel } from "./game/config";
import type { GameState, Startup } from "./game/types";

// Die Bilanz abgeschlossener Beteiligungen: was hineinging, was herauskam.

export interface AbschlussZeile {
  id: string;
  name: string;
  art: "verkauft" | "Anteil verkauft" | "Börsengang" | "insolvent";
  monat: number;
  wann: string;
  einsatz: number;
  erloes: number;
  gewinn: number;
  /** Erlös je eingesetztem Euro; null ohne eigenes Geld (Beiratsanteile). */
  faktor: number | null;
}

export function abschluesse(state: GameState, nur: (s: Startup) => boolean = () => true): AbschlussZeile[] {
  return state.startups
    .filter((s) => nur(s) && (s.status === "dead" || s.status === "exited" || s.status === "sold"))
    .map((s: Startup) => {
      const offer = state.exits.find((e) => e.startupId === s.id && e.status === "accepted");
      const letzte = s.history.at(-1);
      const anteil = (letzte?.stake ?? s.stake) / 100;
      const meins = offer?.payouts?.find((p) => p.id === "you")?.amount;
      const amEnde = s.status === "dead" ? 0 : s.status === "sold" ? (s.exitValue ?? 0) : meins !== undefined ? meins + (offer?.carry ?? 0) : (s.exitValue ?? 0) * anteil;
      const vorab = (s.teile ?? []).reduce((n, t) => ({ erloes: n.erloes + t.erloes, basis: n.basis + t.basis }), { erloes: 0, basis: 0 });
      const erloes = amEnde + vorab.erloes;
      const einsatz = Math.max(0, (s.playerCost ?? 0) + vorab.basis);
      const monat = offer?.month ?? letzte?.month ?? s.joined;
      return {
        id: s.id,
        name: s.name,
        art: s.status === "dead" ? ("insolvent" as const) : s.status === "sold" ? ("Anteil verkauft" as const) : offer?.ipo ? ("Börsengang" as const) : ("verkauft" as const),
        monat,
        wann: monthLabel(monat),
        einsatz,
        erloes,
        gewinn: erloes - einsatz,
        faktor: einsatz >= 1_000 ? erloes / einsatz : null,
      };
    })
    .sort((a, b) => b.monat - a.monat);
}
