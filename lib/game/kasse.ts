import type { GameAction, GameState, Startup } from "./types";

// Das Kassenbuch jeder Firma. Jede Bewegung bekommt einen Grund, damit die Kasse nie ohne Erklärung
// fällt. Wer Geld bewegt, muss nichts melden: Nach jedem Schritt wird verglichen, und was noch niemand
// verbucht hat, steht unter dem Namen dieses Schritts. So geht die Rechnung immer auf.

export interface Buchung {
  was: string;
  betrag: number;
}

export const summeBuch = (b: Buchung[] | undefined): number => (b ?? []).reduce((n, x) => n + x.betrag, 0);

/** Verbucht einen Betrag, ohne die Kasse zu ändern. */
export function verbucht(s: Startup, was: string, betrag: number): Startup {
  if (Math.abs(betrag) < 0.01) return s;
  const buch = [...(s.buch ?? [])];
  const i = buch.findIndex((x) => x.was === was);
  if (i >= 0) buch[i] = { was, betrag: buch[i]!.betrag + betrag };
  else buch.push({ was, betrag });
  return { ...s, buch };
}

/** Zwei Bücher in eins. */
export const zusammen = (a: Buchung[] | undefined, b: Buchung[] | undefined): Buchung[] | undefined => {
  const out = [...(a ?? []), ...(b ?? [])].reduce<Map<string, number>>((l, x) => l.set(x.was, (l.get(x.was) ?? 0) + x.betrag), new Map());
  return out.size > 0 ? [...out].map(([was, betrag]) => ({ was, betrag })) : undefined;
};

/** Geld aus der Kasse zahlen, mit Grund. */
export const zahle = (s: Startup, betrag: number, was: string): Startup => verbucht({ ...s, metrics: { ...s.metrics, cash: s.metrics.cash - betrag } }, was, -betrag);

export type Kassenstand = Map<string, number>;

/** Was jede Kasse schon erklärt hat: Geld minus Buchungen. */
export const kassenstand = (state: GameState): Kassenstand => new Map(state.startups.filter((s) => s.status === "active" || s.status === "offered").map((s) => [s.id, s.metrics.cash - summeBuch(s.buch)]));

/** Alles, was sich seit `vorher` ohne Buchung bewegt hat, bekommt diesen Grund. */
export function nachbuchen(state: GameState, stand: Kassenstand, was: string): void {
  // Zwei Kassen werden eine: Der Anfangsbestand der kleineren Firma zählt mit, er ist keine Einnahme.
  const vorher = new Map(stand);
  for (const s of state.startups) if (s.status === "merged" && s.mergedInto && stand.has(s.id)) vorher.set(s.mergedInto, (vorher.get(s.mergedInto) ?? 0) + stand.get(s.id)!);
  state.startups.forEach((s, i) => {
    const alt = vorher.get(s.id);
    if (s.status !== "active" || alt === undefined) return;
    // Frisch gekauft: Der Verlauf beginnt mit dem Stand nach dem Kauf, das Buch also leer.
    const punkt = s.history.at(-1);
    if (s.history.length === 1 && punkt!.month === state.month && !s.buch && Math.abs(punkt!.cash - s.metrics.cash) < 1) return;
    const offen = s.metrics.cash - summeBuch(s.buch) - alt;
    if (Math.abs(offen) >= 0.5) state.startups[i] = verbucht(s, was, offen);
  });
}

const GRUND: Partial<Record<GameAction["type"], string>> = {
  meeting: "Beschlüsse des Beirats",
  round: "Finanzierungsrunde",
  ventureRound: "Finanzierungsrunde",
  buyShares: "Kauf von Anteilen",
  anteile: "Kauf von Anteilen",
  kauf: "Kaufangebot",
  abfinden: "Abfindung der übrigen Gesellschafter",
  buyout: "Kauf von Anteilen",
  invest: "Dein Einstieg",
  takeover: "Kauf der Firma",
  acquire: "Kauf der Firma",
  platform: "Zukauf",
  zielsuche: "Suche nach Zukäufen",
  rivale: "Übernahme eines Wettbewerbers",
  fusion: "Umbau nach dem Zusammenschluss",
  lever: "Maßnahmen von dir",
  growthLever: "Wachstumsprogramm",
  specialist: "Spezialist aus deinem Netzwerk",
  favor: "Gefallen für dein Netzwerk",
  konzernhilfe: "Hilfe für eine deiner Firmen",
  boersengang: "Vorbereitung des Börsengangs",
  notiert: "Neue Aktien und Rückkäufe an der Börse",
  vorstand: "Wechsel im Vorstand",
  hype: "Entscheidung im Hype",
  engpass: "Engpass im Wachstum",
  talent: "Junges Talent und seine Sparte",
  haus: "Große Investoren",
  krise: "Krise",
  marke: "Neue Schilder, Wagen und Verpackungen",
  pe: "Private Equity",
  kunden: "Antwort an die Kunden",
  indizes: "Aktienrückkauf, Fonds und Umzug",
  studio: "Geld aus dem Studio",
  runde: "Beschlüsse der Quartalsrunde",
  standort: "Neuer Standort im Ausland",
};
export const grundDer = (a: GameAction): string => (a.type === "boersengang" && a.move === "teil" ? "Neue Aktien beim Börsengang" : (GRUND[a.type] ?? "Entscheidungen von dir"));

/** Zum Monatsende wandert das Buch in den Verlauf, und der letzte Punkt zeigt den Stand nach allen Zahlungen. */
export function kassensturz(state: GameState, wert: (s: Startup) => number): void {
  state.startups.forEach((s, i) => {
    if (!s.buch && s.status !== "active") return;
    const { buch, ...rest } = s;
    const letzter = s.history.at(-1);
    if (s.status !== "active" || !letzter || letzter.month !== state.month) return void (state.startups[i] = rest);
    const punkt = { ...letzter, cash: s.metrics.cash, revenue: s.metrics.revenue, valuation: wert(s), stake: s.stake, ...(buch ? { buch: buch.map((x) => ({ was: x.was, betrag: Math.round(x.betrag) })) } : {}) };
    // Ältere Bücher braucht niemand mehr, sie würden den Spielstand nur aufblähen.
    state.startups[i] = { ...rest, history: [...s.history.slice(0, -1).map((h, j, a) => (h.buch && j < a.length - 11 ? { ...h, buch: undefined } : h)), punkt] };
  });
}

export interface KassenbuchView {
  month: number;
  anfang: number;
  ende: number;
  zeilen: Buchung[];
  /** Was in diesem Monat schon passiert ist, vor dem Abschluss. */
  seither: Buchung[];
}

export function kassenbuch(s: Startup, month: number): KassenbuchView | null {
  const p = s.history.at(-1);
  if (!p?.buch || p.month !== month) return null;
  return { month: month - 1, ende: p.cash, anfang: p.cash - summeBuch(p.buch), zeilen: [...p.buch].sort((a, b) => Math.abs(b.betrag) - Math.abs(a.betrag)), seither: s.buch ?? [] };
}
