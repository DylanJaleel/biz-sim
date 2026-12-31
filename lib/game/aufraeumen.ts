import type { GameState } from "./types";

/**
 * Eine Firma, die verkauft, verschmolzen, pleite oder an der Börse ist, darf nirgends mehr als lebendig
 * auftauchen. Statt jede Stelle einzeln daran denken zu lassen, läuft das nach jedem Zug und jedem Monat.
 */
export function aufraeumen(state: GameState): void {
  const weg = new Set(state.startups.filter((s) => s.status !== "active" && s.status !== "offered").map((s) => s.id));
  if (weg.size === 0) return;
  for (const o of state.shareOffers) if (o.status === "open" && weg.has(o.startupId)) o.status = "expired";
  if (state.items.some((i) => i.status === "open" && weg.has(i.startupId))) state.items = state.items.filter((i) => i.status !== "open" || !weg.has(i.startupId));
  for (const e of state.exits) if (e.status === "open" && weg.has(e.startupId)) e.status = "withdrawn";
  for (const r of state.rounds) if (r.status === "open" && weg.has(r.startupId)) r.status = "failed";
  for (const h of state.holdings ?? []) if (h.companies.some((id) => weg.has(id))) h.companies = h.companies.filter((id) => !weg.has(id));
  for (const m of state.team ?? []) if (m.mandates?.some((x) => x.until === undefined && weg.has(x.id))) m.mandates = m.mandates.filter((x) => x.until !== undefined || !weg.has(x.id));
  if (state.standorte) {
    state.standorte.liste = state.standorte.liste.filter((x) => !weg.has(x.startupId));
    state.standorte.vorschlaege = state.standorte.vorschlaege.filter((x) => !weg.has(x.startupId));
  }
  const r = state.runde;
  if (r) {
    r.ziele = r.ziele.filter((z) => !weg.has(z.startupId));
    if (r.offen) r.offen.vortraege = r.offen.vortraege.filter((v) => v.antwort || !v.startupId || !weg.has(v.startupId));
  }
}

/** So lange bleibt eine Beiratssitzung mit Tischrunde und Einzelstimmen nachlesbar. */
export const SITZUNG_VOLL = 24;

/**
 * Der Spielstand wird bei jedem Zug geladen und gespeichert. Tischrunden und Einzelstimmen alter Sitzungen
 * machten nach zehn Jahren fast ein Drittel davon aus. Ergebnis, Urteil und Folgen bleiben für immer.
 */
export function verdichten(state: GameState): void {
  for (const { decision: d } of state.items) {
    if (!d || d.month > state.month - SITZUNG_VOLL) continue;
    delete d.tisch;
    delete d.ballots;
    delete d.covenantValues;
  }
}
