import type { GameState } from "./types";

// Die Farbe deiner Wagen. Beim Kauf wählst du sie frei, danach kostet das Umlackieren.
// Jeder Wagen hat eine Farbe ab Werk; deren Bilder tragen keinen Zusatz im Namen, alle anderen die Farbe.

export type Lack = "werk" | "schwarz" | "silber" | "blau" | "rot";
export const LACK: Record<Lack, { name: string; ton: string }> = {
  werk: { name: "Werksfarbe", ton: "#4b4a42" },
  schwarz: { name: "Tiefschwarz", ton: "#08080a" },
  silber: { name: "Silber", ton: "#b9bcc0" },
  blau: { name: "Nachtblau", ton: "#16305e" },
  rot: { name: "Rennrot", ton: "#a3100f" },
};
const WAHL: readonly Lack[] = ["schwarz", "silber", "blau", "rot"];

/** So kommt er ab Werk. „werk“ ist eine eigene Farbe, die es nur für dieses Modell gibt. */
const AB_WERK: Record<string, Lack> = {
  gls: "silber", maybach: "silber", suv: "schwarz", escalade: "schwarz", cabrio: "rot", neunelf: "silber", ghost: "silber", urus: "schwarz",
  coupe: "blau", m4: "blau", rs5: "schwarz", kompakt: "blau", kombi: "schwarz", elektro: "silber", super: "werk", sian: "werk", db11: "werk", p918: "silber", laferrari: "rot", one1: "werk",
};
const EIGEN: Record<string, { name: string; ton: string }> = {
  super: { name: "Bronze matt", ton: "#3b2a26" },
  sian: { name: "Verde Gea", ton: "#3f4d33" },
  db11: { name: "Racing Green", ton: "#0f3a2a" },
  one1: { name: "Weiß mit Carbon", ton: "#e7e6e2" },
};

/** Wagen, von denen Garage, Autohaus und Film in jeder Farbe fertig sind. Vorher gibt es keine Wahl. */
export const LACK_DA: readonly string[] = ["suv", "maybach", "gls", "super", "sian", "urus", "cabrio", "ghost", "neunelf", "coupe", "db11"];

export const abWerk = (id: string): Lack => AB_WERK[id] ?? "schwarz";
export const lackVon = (state: Pick<GameState, "fuhrpark">, id: string): Lack => (LACK_DA.includes(id) && state.fuhrpark?.wagen[id]?.lack) || abWerk(id);
/** Die Farben, die es für diesen Wagen gibt, die ab Werk zuerst. Leer, solange er nur in einer Farbe da ist. */
export function lacke(id: string): { id: Lack; name: string; ton: string }[] {
  if (!LACK_DA.includes(id)) return [];
  return [abWerk(id), ...WAHL.filter((l) => l !== abWerk(id))].map((l) => ({ id: l, ...(l === "werk" ? EIGEN[id]! : LACK[l]) }));
}
/** Komplett neu lackieren, innen wie außen am Blech. */
export const lackKosten = (preis: number) => Math.round((4_000 + preis * 0.025) / 100) * 100;

/** Zusatz im Bildnamen: nichts bei der Farbe ab Werk. */
export const lackZusatz = (id: string, lack: Lack) => (lack === abWerk(id) ? "" : `-${lack}`);
/** Dasselbe Bild in einer anderen Farbe, um sie vor dem Bezahlen zu zeigen. */
export const inFarbe = (w: { id: string; bild: string; lack: Lack }, neu: Lack) => w.bild.slice(0, w.bild.length - lackZusatz(w.id, w.lack).length) + lackZusatz(w.id, neu);
/** Schlüssel für Filme und Garagenbilder, zum Beispiel „gls-blau“. */
export const mitLack = (state: Pick<GameState, "fuhrpark">, id: string) => id + lackZusatz(id, lackVon(state, id));
export const ohneLack = (schluessel: string) => schluessel.split("-")[0]!;
export const wagenBild = (state: Pick<GameState, "fuhrpark">, v: { id: string; image: string }) => v.image + lackZusatz(v.id, lackVon(state, v.id));
