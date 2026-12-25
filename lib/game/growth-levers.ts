import { mnaRandom } from "./lbo";
import { eur, roundTo, type Ctx } from "./mna-core";
import { applyDelta, monthlyCashFlow } from "./sim";
import type { GameState, GrowthLeverId, GrowthPush, Metrics, Startup } from "./types";
import { jung, ventureChecks, ventureEligible } from "./venture";
import { marktView } from "./markt";
import { EARLY_PUSH, GROWTH_LEVER_MAX, GROWTH_LEVER_REVEAL, GROWTH_LEVER_RUNWAY, GROWTH_LEVERS, type GrowthLeverDef } from "./venture-config";

// Wachstumshebel für junge Firmen: Vertriebsoffensive, Internationalisierung,
// Produktlaunch, Top-Hire und ein kleiner Zukauf. Jeder Hebel kostet Geld aus
// der Kasse der Firma und Tage des Spielers, hebt einige Monate lang das
// Wachstumspotenzial (sim.ts zählt die Monate herunter) und kann misslingen.
// Höchstens zwei wirken gleichzeitig, jeder hat eine Abklingzeit.

export const GROWTH_LEVER_IDS = Object.keys(GROWTH_LEVERS) as GrowthLeverId[];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const points = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Punkte`;
const AXIS_LABEL: Record<GrowthLeverDef["axis"], string> = { market: "starkem Markt", product: "starkem Produkt", management: "starker Führung", edge: "klarem Vorsprung" };

/** One-off cost from the company's cash. */
export function growthLeverCost(def: GrowthLeverDef, m: Metrics): number {
  return roundTo(Math.max(def.cost.min, m.revenue * def.cost.revenue), 10_000);
}

/** Extra running costs per month while the lever works (or for good, with a hire). */
export function growthLeverOpex(def: GrowthLeverDef, m: Metrics): number {
  return roundTo(m.revenue * def.opex, 1000);
}

/** Chance that it works: better with a strong axis that fits the lever. */
export function growthLeverChance(def: GrowthLeverDef, m: Metrics): number {
  return clamp(def.chance + (m.axes[def.axis] - 50) / 400, 0.3, 0.9);
}

export function activePushes(s: Pick<Startup, "push">): GrowthPush[] {
  return (s.push ?? []).filter((p) => p.left > 0 && p.id in GROWTH_LEVERS);
}

/** What the money of an early round adds to the growth potential each month. */
export function earlyPushGrowth(amount: number): number {
  return EARLY_PUSH.growth * clamp(amount / EARLY_PUSH.full, EARLY_PUSH.min, 1);
}

/** Somebody steers the company: the board (or your Operating Partner) decided something lately. Money without direction fizzles out. */
export function boardGuides(state: GameState, startupId: string, month = state.month): boolean {
  if (state.startups.some((s) => s.id === startupId && s.vorstand)) return true;
  return state.items.some((i) => i.startupId === startupId && i.decision && !i.decision.lapsed && i.month <= month && i.month > month - EARLY_PUSH.guided);
}

/**
 * New money buys growth: sales people and product work for a year. Without it
 * a round would only buy time and the company would never outgrow its stage.
 */
export function putMoneyToWork(s: Startup, amount: number, month: number, guided: boolean, months: number = EARLY_PUSH.months): Startup {
  const push: GrowthPush = { id: "runde", month, left: months, growth: earlyPushGrowth(amount) * (guided ? 1 : EARLY_PUSH.unguided) };
  const next = applyDelta(s, { opex: Math.round(amount / EARLY_PUSH.opex / 100) * 100, ...(guided ? { axes: { market: 4, product: 2 } } : {}) });
  // Hires are part of the extra costs above, so the head count is set directly.
  next.metrics.team += Math.max(1, Math.round(amount / EARLY_PUSH.hire));
  return { ...next, push: [...(s.push ?? []).filter((p) => p.id !== "runde"), push] };
}

/** Why this lever cannot be pulled now, or null. */
export function growthLeverBlocker(state: GameState, s: Startup, id: GrowthLeverId): string | null {
  if (s.status !== "active" || s.stake <= 0 || !jung(s)) return "Nur bei eigenen jungen Beteiligungen.";
  const def = GROWTH_LEVERS[id];
  const last = s.push?.find((p) => p.id === id);
  if (last && last.left > 0) return `Läuft noch ${last.left} ${last.left === 1 ? "Monat" : "Monate"}.`;
  if (last && last.month + def.cooldown > state.month) {
    const left = last.month + def.cooldown - state.month;
    return `Wieder in ${left} ${left === 1 ? "Monat" : "Monaten"}.`;
  }
  if (activePushes(s).length >= GROWTH_LEVER_MAX) return `Höchstens ${GROWTH_LEVER_MAX} Hebel gleichzeitig: Mehr verkraftet das Team nicht.`;
  const m = s.metrics;
  const cost = growthLeverCost(def, m);
  if (m.cash < cost) return `Die Kasse der Firma reicht nicht (${eur(cost)} nötig).`;
  const flow = monthlyCashFlow(m) - growthLeverOpex(def, m);
  if (flow < 0 && (m.cash - cost) / -flow < GROWTH_LEVER_RUNWAY) return `Danach bliebe Geld für weniger als ${GROWTH_LEVER_RUNWAY} Monate. Erst die Finanzierung sichern.`;
  return null;
}

export interface GrowthLeverView {
  id: GrowthLeverId;
  title: string;
  text: string;
  days: number;
  cost: string;
  effect: string;
  /** Warum der Hebel gerade hilft (ein fehlendes Ziel oder ein enger Markt), sonst null. */
  hilft: string | null;
  /** Nur für den Markt gut, und der reicht noch lange. */
  unnoetig: string | null;
  risk: string;
  chance: number;
  blocker: string | null;
  /** Running: months left (the outcome stays hidden until it shows). */
  running?: { left: number };
}

export function growthLeverViews(state: GameState, s: Startup): GrowthLeverView[] {
  if (s.status !== "active" || s.stake <= 0 || !jung(s)) return [];
  const m = s.metrics;
  const markt = marktView(s);
  const fehlt = ventureEligible(s) && s.venture?.unicorn === undefined ? ventureChecks(state, s).filter((c) => c.score < 0.999) : [];
  const views = GROWTH_LEVER_IDS.map((id) => {
    const def = GROWTH_LEVERS[id];
    const opex = growthLeverOpex(def, m);
    const chance = growthLeverChance(def, m);
    const push = s.push?.find((p) => p.id === id && p.left > 0);
    return {
      id,
      title: def.title,
      text: def.text,
      days: def.days,
      cost: `einmalig ${eur(growthLeverCost(def, m))} aus der Kasse der Firma, dazu ${eur(opex)} im Monat ${def.keepOpex ? "auf Dauer" : `für ${def.months} Monate`}`,
      effect: `${def.good.delta.raum ? `Der erreichbare Markt wird auf Dauer etwa ${def.good.delta.raum.toLocaleString("de-DE")}-mal so groß. Dazu ` : ""}+${points(def.growth)} Wachstum im Monat, ${def.months} Monate lang.`,
      hilft: def.good.delta.raum && markt?.eng ? "Hilft jetzt: Der Markt wird eng" : zielFuer(id, fehlt.map((c) => c.id), fehlt),
      unnoetig: def.good.delta.raum && markt && markt.voll < 0.4 ? `Der heutige Markt ist erst zu ${Math.max(1, Math.round(markt.voll * 100))} % genutzt.` : null,
      risk: `Gelingt in etwa ${Math.round(chance * 100)} % der Fälle (besser mit ${AXIS_LABEL[def.axis]}). Sonst ${def.badShare > 0 ? `nur ${Math.round(def.badShare * 100)} % der Wirkung` : "keine Wirkung aufs Wachstum"} und Unruhe im Team. Ob es geklappt hat, zeigt sich nach ${GROWTH_LEVER_REVEAL} Monaten.`,
      chance,
      blocker: growthLeverBlocker(state, s, id),
      ...(push ? { running: { left: push.left } } : {}),
    };
  });
  // Was gerade hilft, steht vorn.
  return views.sort((a, b) => Number(Boolean(b.running)) - Number(Boolean(a.running)) || Number(b.hilft !== null) - Number(a.hilft !== null));
}

/** Welches fehlende Ziel der nächsten Runde dieser Hebel bewegt. */
const ZIELE: Record<GrowthLeverId, readonly string[]> = {
  sales: ["market", "customers", "growth", "revenue", "value"],
  international: ["customers"],
  launch: ["product", "growth"],
  hire: ["management"],
  acquihire: ["product"],
};

function zielFuer(id: GrowthLeverId, ids: string[], fehlt: { id: string; label: string }[]): string | null {
  const ziel = ZIELE[id].find((z) => ids.includes(z));
  return ziel ? `Hilft beim Ziel ${fehlt.find((c) => c.id === ziel)!.label}` : null;
}

/** Pulls a growth lever. Throws a rule error when it cannot be pulled. */
export function playGrowthLever(ctx: Ctx, s: Startup, id: GrowthLeverId): void {
  const state = ctx.state;
  const def = GROWTH_LEVERS[id];
  if (!def) return ctx.fail("Diesen Hebel gibt es nicht.");
  const why = growthLeverBlocker(state, s, id);
  if (why) return ctx.fail(why);
  ctx.spend("ventureRound", `${def.title}: ${s.name}`, def.days);
  const m = s.metrics;
  const cost = growthLeverCost(def, m);
  const opex = growthLeverOpex(def, m);
  // The outcome is decided now and shows after a few months (deterministic, like the rest of the engine).
  const ok = mnaRandom(state, `growth|${s.id}|${id}|${state.month}`)() < growthLeverChance(def, m);
  const push: GrowthPush = { id, month: state.month, left: def.months, growth: ok ? def.growth : def.growth * def.badShare };
  // A small acquisition brings its team and a few customers at once.
  let next = applyDelta(s, { cash: -cost, opex, ...(id === "acquihire" ? { revenuePct: 0.03, team: 4 } : {}) });
  next = { ...next, push: [...(s.push ?? []).filter((p) => p.id !== id), push] };
  ctx.replace(next);
  const itemId = `growth-${id}-${s.id}-${state.month}`;
  const outcome = ok ? def.good : def.bad;
  state.effects.push({ delay: GROWTH_LEVER_REVEAL, text: outcome.text, delta: outcome.delta, startupId: s.id, due: state.month + GROWTH_LEVER_REVEAL, itemId });
  if (!def.keepOpex)
    state.effects.push({
      delay: def.months,
      text: `${def.title} abgeschlossen: Die Zusatzkosten von ${eur(opex)} im Monat fallen weg.`,
      delta: { opex: -opex },
      startupId: s.id,
      due: state.month + def.months,
      itemId: `${itemId}-end`,
    });
  ctx.lesson("wachstumshebel");
  ctx.mail({
    kind: "system",
    from: `${s.name}, Geschäftsführung`,
    subject: `${s.name}: ${def.title} beschlossen`,
    body: `Der Beirat zieht mit: ${def.title}. Einmalig ${eur(cost)} aus der Kasse der Firma, dazu ${eur(opex)} im Monat ${def.keepOpex ? "auf Dauer" : `für ${def.months} Monate`}. In ${GROWTH_LEVER_REVEAL} Monaten zeigt sich, ob es wirkt.`,
    startupId: s.id,
  });
}
