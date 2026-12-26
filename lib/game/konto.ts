import { zusammen, summeBuch, type Buchung } from "./kasse";
import { gehaltsliste } from "./assistenz";
import { depotValue, HOLDING, LUX } from "./holdco";
import { luxKosten } from "./luxemburg";
import { holdingsValue, stakesValue } from "./market";
import { gehaelterOf } from "./privat";
import { distributable, holdingsOf, owed, taxRead } from "./tax";
import type { HoldingCo } from "./tax-types";
import type { GameAction, GameState } from "./types";

// Kontoauszug für dein Privatkonto und jede Holding, nach demselben Prinzip wie das Kassenbuch der
// Firmen (kasse.ts): Nach jedem Schritt wird verglichen, und was sich bewegt hat, bekommt seinen Grund.
// Kurse stehen getrennt: Fällt das Depot, ist kein Geld vom Konto geflossen.

export interface Auszug {
  month: number;
  /** „p“ oder die Id der Holding. */
  id: string;
  geld: [vorher: number, nachher: number];
  depot: [vorher: number, nachher: number];
  /** Kursgewinn oder -verlust im Depot. */
  kurse: number;
  /** Kredit auf das Depot, schon abgezogen vom Depotwert. */
  kredit?: [vorher: number, nachher: number];
  buch: Buchung[];
}

/** So viele Monate bleiben im Spielstand. */
const MONATE = 6;

export type Kontostand = { frei: Map<string, number>; fluss: Map<string, [number, number]> };

const konten = (state: GameState): [string, number][] => [["p", state.cash], ...holdingsOf(state).map((h): [string, number] => [h.id, h.cash])];
const flussMap = (state: GameState) => new Map((state.fluesse ?? []).map((f) => [`${f.von}|${f.nach}|${f.was}`, [f.betrag, f.steuer ?? 0] as [number, number]]));

/** Was jedes Konto schon erklärt hat: Geld minus Buchungen. */
export const kontenstand = (state: GameState): Kontostand => ({
  frei: new Map(konten(state).map(([id, geld]) => [id, geld - summeBuch(state.auszug?.[id])])),
  fluss: flussMap(state),
});

function trage(state: GameState, id: string, was: string, betrag: number): void {
  if (Math.abs(betrag) < 0.5) return;
  state.auszug = { ...(state.auszug ?? {}), [id]: zusammen(state.auszug?.[id], [{ was, betrag }]) ?? [] };
}

/** Verbucht alles, was sich seit `vorher` bewegt hat: Überweisungen unter ihrem Namen, den Rest unter `was`. */
export function kontenBuchen(state: GameState, vorher: Kontostand, was: string): void {
  const ids = new Set(konten(state).map(([id]) => id));
  for (const [key, [betrag, steuer]] of flussMap(state)) {
    const [altB, altS] = vorher.fluss.get(key) ?? [0, 0];
    if (betrag <= altB) continue;
    const [von, nach, ...rest] = key.split("|") as [string, string, ...string[]];
    const name = rest.join("|");
    if (ids.has(von)) trage(state, von, name, -(betrag - altB));
    if (ids.has(nach)) trage(state, nach, name, betrag - altB - (steuer - altS));
  }
  for (const [id, geld] of konten(state)) {
    // Eine neue Holding beginnt bei null.
    trage(state, id, was, geld - summeBuch(state.auszug?.[id]) - (vorher.frei.get(id) ?? 0));
  }
}

const depots = (state: GameState): Map<string, number> =>
  new Map<string, number>([["p", holdingsValue(state.market) + stakesValue(state.market, "p")], ...holdingsOf(state).map((h): [string, number] => [h.id, depotValue(state, h)])]);
export { depots as depotStand };

const kreditVon = (state: GameState, id: string): number =>
  Math.round((state.market.kredit?.[id]?.balance ?? 0) + Object.values(state.market.stakes ?? {}).reduce((n, x) => n + (x.owner === id ? (x.loan?.balance ?? 0) : 0), 0));

/** Monatsende: Der Auszug wandert ins Archiv, der nächste beginnt leer. */
export function auszugSchliessen(state: GameState, month: number, kurse: Map<string, number>): void {
  const letzter = (id: string) => state.auszuege?.find((a) => a.id === id && a.month === month - 1);
  const jetzt = depots(state);
  const neu = konten(state).map(([id, geld]): Auszug => {
    const buch = (state.auszug?.[id] ?? []).map((b) => ({ was: b.was, betrag: Math.round(b.betrag) })).filter((b) => b.betrag !== 0);
    const depot = Math.round(jetzt.get(id) ?? 0);
    const k = Math.round(kurse.get(id) ?? 0);
    const kredit: [number, number] = [letzter(id)?.kredit?.[1] ?? (letzter(id) ? 0 : kreditVon(state, id)), kreditVon(state, id)];
    return { ...(kredit[0] || kredit[1] ? { kredit } : {}), month, id, geld: [Math.round(geld - summeBuch(state.auszug?.[id])), Math.round(geld)], depot: [letzter(id)?.depot[1] ?? depot - k, depot], kurse: k, buch };
  });
  state.auszuege = [...neu, ...(state.auszuege ?? []).filter((a) => a.month > month - MONATE && a.month !== month)];
  delete state.auszug;
}

export interface AuszugView extends Auszug {
  /** Gekauft minus verkauft im Depot. */
  gekauft: number;
}

/** Die letzten Auszüge eines Kontos, neueste zuerst; größte Bewegung oben. */
export const auszuegeVon = (state: GameState, id: string): AuszugView[] =>
  (state.auszuege ?? [])
    .filter((a) => a.id === id)
    .sort((a, b) => b.month - a.month)
    .map((a) => ({ ...a, gekauft: a.depot[1] - a.depot[0] - a.kurse + (a.kredit ? a.kredit[1] - a.kredit[0] : 0), buch: [...a.buch].sort((x, y) => Math.abs(y.betrag) - Math.abs(x.betrag)) }));

const GRUND: Partial<Record<GameAction["type"], string>> = {
  invest: "Einstieg bei einer Firma",
  acquire: "Kauf einer Firma",
  takeover: "Kauf einer Firma",
  platform: "Zukauf",
  buyShares: "Kauf von Anteilen",
  anteile: "Kauf von Anteilen",
  kauf: "Kaufangebot",
  abfinden: "Abfindung der übrigen Gesellschafter",
  buyout: "Kauf von Anteilen",
  ventureRound: "Mitziehen in einer Runde",
  round: "Mitziehen in einer Runde",
  trade: "Wertpapiere gekauft oder verkauft",
  stake: "Aktien gekauft oder verkauft",
  depot: "Depotkredit und Absicherung",
  consortium: "Konsortium",
  szene: "Große Startups",
  talent: "Junge Talente",
  gipfel: "Mit den ganz Großen",
  mond: "Mondprojekt",
  nacht: "Nachtbörse",
  ki: "Deine KI",
  hotel: "Hotels",
  hotelgruppe: "Hotels",
  bau: "Bauprojekte",
  marke: "Deine Marke",
  fuhrpark: "Fuhrpark",
  ehemalig: "Einstieg bei früheren Mitarbeitern",
  pe: "Private Equity",
  indizes: "Aktien und Indizes",
  haus: "Anteile eines großen Investors gekauft",
  estate: "Immobilien",
  buyVehicle: "Fahrzeug gekauft",
  sellVehicle: "Fahrzeug verkauft",
  lifestyle: "Lebensstil",
  alt: "Infrastruktur und Private Credit",
  gebot: "Übernahme an der Börse",
  foundation: "Stiftung",
  assistenz: "Assistenz",
  search: "Suche nach Firmen",
  zielsuche: "Suche nach Zukäufen",
  home: "Zuhause",
  toern: "Yacht",
  kreis: "Abend in einem Kreis",
  tax: "Steuern und Kanzlei",
  hire: "Einstellung",
  fire: "Trennung",
  studio: "Venture Studio",
  scout: "Frühprogramm",
  gig: "Reise zu einem Termin",
  route: "Reisen",
  exit: "Verkauf einer Firma",
  verkauf: "Verkauf einer Firma",
  holding: "Holding: Notar und Kapital",
  holdco: "Holding: Notar und Kapital",
  raiseFund: "Fonds",
  fund: "Fonds",
  dd: "Prüfung vor dem Kauf",
  examine: "Prüfung vor dem Kauf",
  runde: "Beschlüsse der Quartalsrunde",
  press: "Presse",
  results: "Presse und Zahlentag",
  mandate: "M&A-Mandate",
  duel: "Bieterkampf",
  event: "Einladung oder Veranstaltung",
  favor: "Gefallen für dein Netzwerk",
  meetContact: "Treffen mit einem Kontakt",
  specialist: "Spezialist aus deinem Netzwerk",
  cfo: "Prüfung durch den CFO",
  moveOffice: "Umzug des Büros",
  growthLever: "Wachstumsprogramm einer Firma",
  lever: "Maßnahme in einer Firma",
  konzernhilfe: "Hilfe für eine deiner Firmen",
  standort: "Standort im Ausland",
  boersengang: "Vorbereitung eines Börsengangs",
  teilverkauf: "Verkauf eigener Anteile",
  notiert: "Geschäfte an der Börse",
  rivale: "Übernahme eines Wettbewerbers",
  fusion: "Zusammenschluss",
  gray: "Akte",
  stelle: "Beförderung",
  foundFamilyOffice: "Family Office gegründet",
  dynasty: "Nachfolge",
  moment: "Anruf oder Krise",
  pretalk: "Vorgespräch",
  luxemburg: "Büro in Luxemburg",
};
export const kontoGrund = (a: GameAction): string => (a.type === "boersengang" && a.move === "teil" ? "Eigene Aktien beim Börsengang verkauft" : (GRUND[a.type] ?? "Entscheidungen im Monat"));

/** Woraus das Geld auf dem Konto einer Holding besteht, und wie viel davon liegen bleiben sollte. */
export interface KontoLage {
  /** Als Gewinn an dich: Darauf zahlst du Steuer. */
  gewinn: number;
  /** Deine Einlagen: kommen steuerfrei zurück. */
  einlage: number;
  /** Geliehenes Geld und Stammkapital: nicht ausschüttbar. */
  gebunden: number;
  /** Was von Gewinnen und Einlagen nicht auf dem Konto liegt, sondern in Firmen, Depot und Immobilien steckt. */
  steckt: number;
  /** Laufende Kosten im Monat und offene Steuern. */
  fix: number;
  steuern: number;
  /** Ein Jahr Kosten und die Steuern. */
  reserve: number;
  /** Darüber hinaus liegt Geld herum. */
  zuviel: number;
  /** Kredit auf das Depot dieser Holding. */
  kredit: number;
}

/** Zeilen im Auszug, die jeden Monat wiederkommen. */
const LAUFEND = ["Zinsen für den Depotkredit", "Frühprogramm", "Büro in Luxemburg", "Gehälter deines Teams", "Dein Gehalt", "Dienstwagen und Konsum über die Holding"];

export function kontoLage(state: GameState, h: HoldingCo): KontoLage {
  const geld = Math.max(0, Math.round(h.cash));
  const aus = Math.round(distributable(h));
  const gewinn = Math.min(aus, Math.max(0, Math.round(h.profit)));
  const lohn = state.privat?.lohn === h.id ? gehaltsliste(state, 0).reduce((n, z) => n + (z.vonHolding ? z.betrag : 0), 0) : 0;
  const gehalt = gehaelterOf(state).find((g) => g.holding === h.id)?.betrag ?? 0;
  const zuletzt = auszuegeVon(state, h.id)[0]?.buch.reduce((n, b) => n + (b.betrag < 0 && LAUFEND.includes(b.was) ? -b.betrag : 0), 0) ?? 0;
  const fix = Math.round(Math.max(zuletzt, lohn + gehalt + luxKosten(h) + (h.lux ? LUX.upkeep : HOLDING.upkeep) / 12));
  const steuern = Math.round(taxRead(state).debts.filter((d) => d.subject === h.id).reduce((n, d) => n + owed(d), 0));
  const reserve = Math.ceil((fix * 12 + steuern) / 10_000) * 10_000;
  return { gewinn, einlage: aus - gewinn, gebunden: geld - aus, steckt: Math.max(0, Math.round(h.profit + h.einlage + h.capital) - geld), fix, steuern, reserve, zuviel: Math.max(0, geld - reserve), kredit: Math.round(state.market.kredit?.[h.id]?.balance ?? 0) };
}
