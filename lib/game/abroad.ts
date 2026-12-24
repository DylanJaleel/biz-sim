import { holdingValue } from "./holdco";
import { luxKosten } from "./luxemburg";
import { eur, type Ctx } from "./mna-core";
import { valuation } from "./sim";
import { ABROAD, abroadOf, addEinlage, book, holdingsOf, holdingList, TAX, taxOf, taxYearOf } from "./tax";
import type { AbroadCountry } from "./tax-types";
import type { GameState } from "./types";

// Ausland, legal: Wegzug in die Schweiz oder nach Dubai und die Luxemburger
// Holding mit Substanz. Wer wegzieht, zahlt Wegzugsteuer (§ 6 AStG) auf die
// stillen Reserven seiner Anteile, in sieben Jahresraten. Danach sind private
// Erträge günstiger, aber Termine in Deutschland kosten Reisetage, und das
// Netzwerk kühlt ab. Offshore ohne Substanz gibt es hier bewusst nicht.

export const MOVE = {
  /** Umzug, Anwälte, Wohnsitz anmelden. */
  cost: 250_000,
  days: 3,
  /** Raten der Wegzugsteuer (§ 6 Abs. 4 AStG), je eine im Jahr. */
  installments: 7,
  /** Ruf: die Schlagzeile „Unternehmer zieht ins Steuerparadies“. */
  reputation: 4,
  /** Weniger Arbeitstage im Monat: Flüge zu Terminen in Deutschland. */
  lostDays: 2,
  /** So viel Wärme verlieren deine Kontakte jeden Monat zusätzlich. */
  warmth: 1,
  /** Ab diesem Anteil (in %) zählt eine private Beteiligung zur Wegzugsteuer. */
  material: 1,
} as const;

export interface ExitTaxItem {
  name: string;
  value: number;
  cost: number;
  gain: number;
}

/** Hidden reserves the exit tax would hit today: your holdings (top level) and private stakes from 1 %. */
export function exitTaxBase(state: GameState): { items: ExitTaxItem[]; gain: number; tax: number } {
  const items: ExitTaxItem[] = [];
  for (const h of holdingsOf(state).filter((x) => !x.parent)) {
    const value = holdingValue(state, h);
    const cost = h.capital + Math.max(0, h.einlage);
    items.push({ name: h.name, value, cost, gain: Math.max(0, value - cost) });
  }
  const held = new Set(holdingsOf(state).flatMap((h) => h.companies));
  for (const s of state.startups.filter((x) => x.status === "active" && !x.corporate && x.stake >= MOVE.material && !held.has(x.id))) {
    const value = Math.round((valuation(s.metrics) * s.stake) / 100);
    const cost = Math.max(0, Math.round(s.playerCost ?? 0));
    items.push({ name: s.name, value, cost, gain: Math.max(0, value - cost) });
  }
  const gain = items.reduce((a, i) => a + i.gain, 0);
  // Teileinkünfteverfahren: 60 % des Gewinns zum persönlichen Satz.
  return { items, gain, tax: Math.round(gain * TAX.partial * TAX.top) };
}

export function moveBlocker(state: GameState): string | null {
  if (abroadOf(state)) return `Du wohnst schon in ${ABROAD[abroadOf(state)!].name}.`;
  if (holdingsOf(state).length === 0) return "Ohne Holding lohnt sich ein Wegzug kaum: Gründe erst eine.";
  if (state.cash < MOVE.cost) return `Umzug und Anwälte kosten ${eur(MOVE.cost)}.`;
  return null;
}

/** Moves abroad for good: exit tax in seven yearly instalments, cheaper private income from now on. */
export function moveAbroad(ctx: Ctx, country: AbroadCountry): void {
  const state = ctx.state;
  const why = moveBlocker(state);
  if (why) ctx.fail(why);
  ctx.spend("tax", `Wegzug nach ${ABROAD[country].name}`, MOVE.days);
  state.cash -= MOVE.cost;
  const base = exitTaxBase(state);
  const t = taxOf(state);
  t.abroad = { country, month: state.month, tax: base.tax };
  const rate = Math.ceil(base.tax / MOVE.installments);
  let left = base.tax;
  for (let i = 0; i < MOVE.installments && left > 0; i++) {
    const amount = Math.min(rate, left);
    left -= amount;
    t.debts.push({ id: ctx.id("st"), subject: "p", kind: "exit", year: taxYearOf(state.month) + i, amount, open: amount, surcharge: 0, due: state.month + 1 + i * 12 });
  }
  ctx.reputation(-MOVE.reputation);
  ctx.lesson("wegzugsteuer");
  ctx.mail({
    kind: "system",
    from: "Finanzamt",
    subject: `Wegzug nach ${ABROAD[country].name}: Wegzugsteuer festgesetzt`,
    body: `Du hast deinen Wohnsitz nach ${ABROAD[country].name} verlegt. Auf die stillen Reserven deiner Anteile (${eur(base.gain)} über den Anschaffungskosten) setzen wir Wegzugsteuer fest, als hättest du verkauft: ${eur(base.tax)} (60 % zum persönlichen Satz, § 6 AStG). Zahlbar in ${MOVE.installments} Jahresraten zu ${eur(rate)}, die erste am 10. des nächsten Monats. ${ABROAD[country].text} Termine in Deutschland kosten dich ab jetzt Reisetage.`,
  });
}

/** Monthly: the network cools a little while you live abroad; a Luxembourg holding pays its office and director. */
export function abroadMonth(ctx: Ctx, month: number, notes: string[]): void {
  const state = ctx.state;
  if (abroadOf(state)) for (const c of state.contacts.filter((x) => x.met && x.warmth > 20)) c.warmth = Math.max(20, c.warmth - MOVE.warmth);
  for (const h of holdingList(state).filter((x) => x.lux?.substance)) {
    const cost = luxKosten(h);
    if (h.cash < cost) {
      state.cash -= cost;
      addEinlage(state, h, cost);
    } else h.cash -= cost;
    const tax = book(state, h.id, "hcost", -cost);
    h.profit = Math.round(h.profit - cost - tax);
  }
  if (month % 12 === 0 && holdingsOf(state).some((h) => h.lux && !h.lux.substance) && !abroadOf(state))
    notes.push("Deine Luxemburger Holding hat keine Substanz: Ihre passiven Erträge werden dir privat zugerechnet (Hinzurechnungsbesteuerung).");
}

export interface AbroadView {
  country: AbroadCountry | null;
  name?: string;
  since?: number;
  tax?: number;
  blocker: string | null;
  cost: number;
  days: number;
  installments: number;
  preview: { items: ExitTaxItem[]; gain: number; tax: number };
  options: { id: AbroadCountry; name: string; text: string }[];
  daysLost: number;
  reputation: number;
}

export function abroadView(state: GameState): AbroadView {
  const c = abroadOf(state);
  return {
    country: c,
    name: c ? ABROAD[c].name : undefined,
    since: state.tax?.abroad?.month,
    tax: state.tax?.abroad?.tax,
    blocker: moveBlocker(state),
    cost: MOVE.cost,
    days: MOVE.days,
    installments: MOVE.installments,
    preview: exitTaxBase(state),
    options: (Object.keys(ABROAD) as AbroadCountry[]).map((id) => ({ id, name: ABROAD[id].name, text: ABROAD[id].text })),
    daysLost: MOVE.lostDays,
    reputation: MOVE.reputation,
  };
}
