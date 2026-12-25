import {
  EBITDA_BASE,
  EBITDA_GROWTH_CAP,
  EBITDA_GROWTH_FLOOR,
  EBITDA_MULTIPLE_MAX,
  EBITDA_MULTIPLE_MIN,
  EQUITY_FLOOR,
  FAMILY_GROWTH,
  FAMILY_NOISE,
  LOSS_MAKER_REVENUE_MULTIPLE,
  MULTIPLE_AT_BASE,
  MULTIPLE_GROWTH_CAP,
  MULTIPLE_PER_DOUBLING,
  MULTIPLE_PER_GROWTH_POINT,
} from "./mna-config";
import type { Metrics } from "./types";

// Familienbetriebe werden nicht nach Umsatz bewertet, sondern nach dem, was
// sie verdienen: EBITDA (Gewinn vor Zinsen, Steuern und Abschreibungen) mal
// ein Vielfaches. Größere Firmen bekommen ein höheres Vielfaches, weil sie
// sicherer sind und mehr Käufer sie bezahlen können. Genau davon lebt
// Buy-and-Build: klein kaufen, groß verkaufen (Multiple-Arbitrage).

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export { FAMILY_NOISE };

/** Monthly interest on an overdrawn company account (about 10 % a year). */
export const FAMILY_OVERDRAFT_RATE = 0.008;

/** Growth a family business drifts towards: around zero, more with a strong product, market and management. */
export function familyGrowth(m: Pick<Metrics, "axes" | "morale">): number {
  const strength = ((m.axes.product + m.axes.market + m.axes.edge) / 300) * 0.7 + (m.axes.management / 100) * 0.3;
  return clamp(FAMILY_GROWTH.slope * (strength - FAMILY_GROWTH.center) + (FAMILY_GROWTH.morale * (m.morale - 60)) / 20, EBITDA_GROWTH_FLOOR, EBITDA_GROWTH_CAP);
}

/** Operating profit per month: gross profit minus running costs. */
export function monthlyEbitda(m: Pick<Metrics, "revenue" | "grossMargin" | "opex">): number {
  return m.revenue * m.grossMargin - m.opex;
}

export function annualEbitda(m: Pick<Metrics, "revenue" | "grossMargin" | "opex">): number {
  return monthlyEbitda(m) * 12;
}

/** Weight of the latest month in the smoothed EBITDA (about the last twelve months, like a buyer or bank looks at it). */
export const LTM_WEIGHT = 1 / 6;

/**
 * EBITDA a buyer or bank values a family business on: the smoothed last twelve
 * months, so a single bad or good month moves the value only a little. Falls
 * back to the run rate (this month × 12) for startups and fresh purchases.
 */
export function valueEbitda(m: Pick<Metrics, "revenue" | "grossMargin" | "opex" | "valuedOn" | "ebitdaLtm">): number {
  return m.valuedOn === "ebitda" && m.ebitdaLtm !== undefined ? m.ebitdaLtm : annualEbitda(m);
}

/** The smoothed EBITDA after this month. */
export function nextLtm(m: Metrics): number {
  const now = annualEbitda(m);
  return m.ebitdaLtm === undefined ? now : m.ebitdaLtm + (now - m.ebitdaLtm) * LTM_WEIGHT;
}

/** Multiple a buyer pays for this much annual EBITDA, before growth and quality. */
export function sizeMultiple(ebitda: number): number {
  const doublings = Math.log2(Math.max(1, ebitda) / EBITDA_BASE);
  return clamp(MULTIPLE_AT_BASE + MULTIPLE_PER_DOUBLING * doublings, EBITDA_MULTIPLE_MIN, EBITDA_MULTIPLE_MAX);
}

/** Clean books earn a little more, one dominant customer costs a lot. */
export function qualityFactor(m: Pick<Metrics, "axes" | "topCustomer">): number {
  return (0.85 + (0.3 * m.axes.finance) / 100) * (1 - Math.max(0, m.topCustomer - 0.3) * 0.6);
}

/** The multiple the market pays today: size, growth and quality. */
export function fairMultiple(m: Metrics): number {
  const growth = clamp(m.growth * 100 * MULTIPLE_PER_GROWTH_POINT, MULTIPLE_GROWTH_CAP[0], MULTIPLE_GROWTH_CAP[1]);
  return clamp((sizeMultiple(valueEbitda(m)) + growth) * qualityFactor(m), EBITDA_MULTIPLE_MIN, EBITDA_MULTIPLE_MAX + 1);
}

/** Enterprise value: what the business is worth without its cash and debt. */
export function enterpriseValue(m: Metrics): number {
  const ebitda = valueEbitda(m);
  // Substance (customers, staff, equipment) is the floor: a thin profit is never worth less than a small loss.
  const substance = Math.max(0, m.revenue * 12 * LOSS_MAKER_REVENUE_MULTIPLE);
  if (ebitda <= 0) return substance;
  return Math.max(substance, ebitda * fairMultiple(m));
}

/** Eine schnell wachsende Sparte bewerten Käufer extra, nach Umsatz statt nach Gewinn. */
export const sparteValue = (m: Pick<Metrics, "sparte">) => (m.sparte ?? 0) * 12 * 4;

/**
 * Equity value: enterprise value plus the cash beyond two months of costs (the
 * working capital belongs to the business), minus all debt; never quite zero.
 */
export function ebitdaEquityValue(m: Metrics): number {
  const excess = Math.max(0, m.cash - 2 * m.opex);
  return Math.max(m.revenue * 12 * EQUITY_FLOOR, enterpriseValue(m) + sparteValue(m) + excess - m.debt - (m.acqDebt ?? 0));
}
