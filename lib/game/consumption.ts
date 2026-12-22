import { calIndex, book, holdingList, holdingsOf, rateIn, TAX, taxOf, taxYearOf } from "./tax";
import { eur, type Ctx } from "./mna-core";
import { netRandom } from "./network";
import type { ConsumptionKind, HoldingCo, Perk } from "./tax-types";
import type { GameState } from "./types";

// Konsum über die Holding: Wer zahlt für Auto, Jet, Yacht oder Villa, du privat
// oder eine deiner Holdings? Die Holding zahlt mit Geld, das nur mit rund 30 %
// versteuert ist; privat kommt erst die Abgeltungsteuer auf die Ausschüttung dazu.
// Dafür gelten Regeln:
// - Dienstwagen: erlaubt; den privaten Vorteil versteuerst du jeden Monat mit
//   1 % des Listenpreises (1-%-Regel).
// - Jet, Yacht, Villa und andere Luxusgüter: nur der betrieblich genutzte Teil
//   ist erlaubt. Der private Teil ist eine verdeckte Gewinnausschüttung (vGA).
//   Fällt sie bei einer Betriebsprüfung auf, kostet sie Körperschaft- und
//   Abgeltungsteuer nach, 6 % Zinsen im Jahr, etwas Ruf und Post vom Finanzamt.
//
// Schnittstelle für alle Käufe, die eine Holding bezahlen darf:
//   payConsumption(ctx, payer, amount, kind, label, ref?)   bezahlen
//   sellConsumption(state, ref, proceeds)                   beim Verkauf: Erlös an den Zahler
//   payerChoices(state, amount)                             wer zahlen kann (für die Auswahl im UI)

/** "p" = du privat; sonst die Id einer deiner Holdings. */
export type Payer = string;

export const CONSUMPTION = {
  /** Betrieblich genutzter Anteil je Art; der Rest ist Privatnutzung (beim Dienstwagen regelt das die 1-%-Regel). */
  business: { car: 1, jet: 0.3, yacht: 0, villa: 0, penthouse: 0.3, luxury: 0, event: 0 } as Record<ConsumptionKind, number>,
  /** Wert der Privatnutzung je Jahr in Prozent des Preises: Abschreibung, Unterhalt, Kapitalkosten. */
  use: 0.12,
  /** Prüfung einmal im Jahr (im Juni): Grundwahrscheinlichkeit und Aufschlag bei hohem Luxusanteil. */
  auditBase: 0.2,
  auditLuxury: 0.4,
  /** Ruf-Delle, wenn eine vGA auffliegt. */
  reputation: 2,
} as const;

export const CONSUMPTION_LABEL: Record<ConsumptionKind, string> = {
  car: "Dienstwagen",
  jet: "Jet",
  yacht: "Yacht",
  villa: "Villa",
  penthouse: "Penthouse",
  luxury: "Luxusgut",
  event: "Feier oder Reise",
};

const holdingOfPayer = (state: GameState, payer: Payer): HoldingCo | undefined => (payer === "p" ? undefined : holdingList(state).find((h) => h.id === payer));

/** Money the payer has: your account or the holding's. */
export function payerCash(state: GameState, payer: Payer): number {
  if (payer === "p") return state.cash;
  return holdingsOf(state).find((h) => h.id === payer)?.cash ?? 0;
}

/** Who could pay this amount: you and every holding, with a short note on the tax rule. */
export function payerChoices(state: GameState, amount: number, kind: ConsumptionKind): { id: Payer; name: string; cash: number; blocker: string | null; note: string; missing?: number }[] {
  const out: ReturnType<typeof payerChoices> = [
    { id: "p", name: "Privat", cash: state.cash, blocker: state.cash < amount ? "Dafür reicht dein Konto nicht." : null, note: "Aus versteuertem Geld, keine Regeln." },
  ];
  const share = CONSUMPTION.business[kind];
  const note =
    kind === "car"
      ? `Dienstwagen: Du versteuerst jeden Monat 1 % des Listenpreises (${eur(amount * TAX.carPerk)}) als privaten Vorteil.`
      : share > 0
        ? `Nur ${Math.round(share * 100)} % sind betrieblich. Der Rest ist eine verdeckte Gewinnausschüttung: Bei einer Prüfung wird nachversteuert, mit 6 % Zinsen.`
        : "Privat genutzt: verdeckte Gewinnausschüttung. Bei einer Prüfung wird nachversteuert, mit 6 % Zinsen und Ruf-Delle.";
  for (const h of holdingsOf(state)) out.push({ id: h.id, name: h.name, cash: Math.round(h.cash), blocker: h.cash < amount ? `So viel hat die ${h.name} nicht.` : null, note, ...(h.cash < amount ? { missing: amount - h.cash } : {}) });
  return out;
}

/** Records something a holding paid for your private life (without moving money: the purchase did that). */
export function addPerk(state: GameState, holdingId: string, kind: ConsumptionKind, price: number, label: string, ref: string): void {
  const h = holdingList(state).find((x) => x.id === holdingId);
  if (!h) return;
  const perk: Perk = { id: ref, kind, label, price: Math.round(price), month: state.month, business: CONSUMPTION.business[kind], vga: 0 };
  // Consumed at once (a party, a trip): the private part is a hidden distribution right away.
  if (kind === "event") {
    perk.vga = Math.round(price * (1 - perk.business));
    perk.vgaSince = state.month;
  }
  h.perks = [...(h.perks ?? []), perk];
}

/**
 * Pays for a consumer good: privately from your account, or through one of your holdings.
 * `ref` ties the purchase to the item (a vehicle id, a property id) so a later sale finds the payer.
 */
export function payConsumption(ctx: Ctx, payer: Payer, amount: number, kind: ConsumptionKind, label: string, ref: string = ctx.id("lux")): void {
  const state = ctx.state;
  const price = Math.round(amount);
  if (!Number.isFinite(price) || price < 0) ctx.fail("Dieser Preis stimmt nicht.");
  if (payer === "p") {
    if (state.cash < price) ctx.fail("Dafür reicht dein Konto nicht.");
    state.cash -= price;
    return;
  }
  const h = holdingOfPayer(state, payer);
  if (!h) ctx.fail("Diese Holding gibt es nicht.");
  if (price <= 0) ctx.fail("Das bezahlst du privat.");
  if (h.cash < price) ctx.fail(`So viel hat die ${h.name} nicht.`);
  h.cash -= price;
  addPerk(state, h.id, kind, price, label, ref);
  ctx.lesson("vga");
}

/** Who paid for an item: "p" or the holding's id. */
export function consumptionPayer(state: GameState, ref: string): Payer {
  return holdingsOf(state).find((h) => h.perks?.some((p) => p.id === ref))?.id ?? "p";
}

/**
 * Sold or given up: the proceeds go to whoever paid. A holding books the loss against its profit.
 * Returns what reaches your private account.
 */
export function sellConsumption(state: GameState, ref: string, proceeds: number): number {
  const h = holdingList(state).find((x) => x.perks?.some((p) => p.id === ref));
  if (!h) {
    state.cash += proceeds;
    return proceeds;
  }
  const perk = h.perks!.find((p) => p.id === ref)!;
  h.cash += proceeds;
  const loss = Math.max(0, perk.price - proceeds);
  if (loss > 0) {
    const tax = book(state, h.id, "hcost", -loss);
    h.profit = Math.round(h.profit - loss - tax);
  }
  // A hidden distribution that has built up stays on the books until an audit; the item itself is gone.
  if (perk.vga > 0) perk.price = 0;
  else h.perks = h.perks!.filter((p) => p !== perk);
  return 0;
}

/** Monthly: the 1-%-rule for company cars, private use building up as hidden distribution, the yearly audit. */
export function perksMonth(ctx: Ctx, month: number, notes: string[]): void {
  const state = ctx.state;
  for (const h of state.holdings ?? []) {
    if (!h.perks || h.perks.length === 0) continue;
    for (const p of h.perks) {
      if (p.price <= 0) continue;
      if (p.kind === "car") book(state, "p", "perk", p.price * TAX.carPerk);
      else if (p.kind !== "event" && p.business < 1) {
        p.vga = Math.round(p.vga + (p.price * CONSUMPTION.use * (1 - p.business)) / 12);
        p.vgaSince ??= month;
      }
    }
    if (calIndex(month) === 5) audit(ctx, h, month, notes);
  }
}

/** Chance of an audit this year: higher with much luxury on the holding's books. */
export function auditChance(h: HoldingCo): number {
  const luxury = (h.perks ?? []).filter((p) => p.kind !== "car").reduce((a, p) => a + p.price, 0);
  if (luxury <= 0 && !(h.perks ?? []).some((p) => p.vga > 0)) return 0;
  const share = luxury / Math.max(1, luxury + Math.max(0, h.cash));
  return Math.min(0.6, CONSUMPTION.auditBase + CONSUMPTION.auditLuxury * share);
}

function audit(ctx: Ctx, h: HoldingCo, month: number, notes: string[]): void {
  const state = ctx.state;
  const open = (h.perks ?? []).filter((p) => p.vga > 0);
  if (open.length === 0) return;
  if (netRandom(state.seed, `audit|${h.id}|${taxYearOf(month)}`)() >= auditChance(h)) return;
  const t = taxOf(state);
  t.audits = [...(t.audits ?? []), month];
  const vga = open.reduce((a, p) => a + p.vga, 0);
  // The holding loses the deduction (corporate tax), you pay withholding tax as on a payout; interest on both.
  const corp = vga * rateIn(state, h.id, "hcost");
  const priv = vga * rateIn(state, "p", "payout");
  // Average age of the hidden distribution: half the time for what built up month by month.
  const years = open.reduce((a, p) => a + p.vga * Math.max(0, month - (p.vgaSince ?? month)) * (p.kind === "event" ? 1 : 0.5), 0) / vga / 12;
  const interest = (corp + priv) * TAX.auditInterest * years;
  const share = corp + priv > 0 ? corp / (corp + priv) : 1;
  const year = taxYearOf(month);
  const holdingDebt = Math.round(corp + interest * share);
  const ownDebt = Math.round(priv + interest * (1 - share));
  if (holdingDebt > 0) t.debts.push({ id: ctx.id("st"), subject: h.id, kind: "audit", year, amount: holdingDebt, open: holdingDebt, surcharge: 0, due: month + 1 });
  if (ownDebt > 0) t.debts.push({ id: ctx.id("st"), subject: "p", kind: "audit", year, amount: ownDebt, open: ownDebt, surcharge: 0, due: month + 1 });
  for (const p of open) {
    p.vga = 0;
    delete p.vgaSince;
  }
  h.perks = (h.perks ?? []).filter((p) => p.price > 0);
  ctx.reputation(-CONSUMPTION.reputation);
  ctx.lesson("vga");
  ctx.mail({
    kind: "system",
    from: "Finanzamt, Betriebsprüfung",
    subject: `Betriebsprüfung bei der ${h.name}: verdeckte Gewinnausschüttung`,
    body: `Die Prüfer haben sich die Bücher der ${h.name} angesehen. ${open.map((p) => p.label).join(", ")}: Die private Nutzung im Wert von ${eur(vga)} ist eine verdeckte Gewinnausschüttung. Die Holding zahlt ${eur(holdingDebt)} Körperschaft- und Gewerbesteuer nach, du ${eur(ownDebt)} Abgeltungsteuer, jeweils mit 6 % Zinsen im Jahr. Fällig am 10. des nächsten Monats. Die Lokalpresse hat davon gehört: etwas weniger Ruf.`,
  });
  notes.push(`Betriebsprüfung bei der ${h.name}: ${eur(holdingDebt + ownDebt)} Nachzahlung wegen verdeckter Gewinnausschüttung.`);
}

/** Open hidden distributions across all holdings (what an audit would find today). */
export function openVga(state: GameState): number {
  return holdingsOf(state).reduce((a, h) => a + (h.perks ?? []).reduce((b, p) => b + p.vga, 0), 0);
}
