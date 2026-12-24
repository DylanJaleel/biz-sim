import { controlPct } from "./captable";
import { mnaRandom } from "./lbo";
import { eur, roundTo, type Ctx } from "./mna-core";
import { applyDelta } from "./sim";
import type { GameState, HelpKind, Startup } from "./types";
import { ventureEligible } from "./venture";

// Deine anderen Firmen helfen einem Startup: als erster großer Kunde oder mit
// erfahrenen Leuten auf Zeit. Beides kostet die helfende Firma etwas und kann
// schiefgehen; nach drei Monaten zeigt sich, was daraus geworden ist.

export const HILFE = { months: 3, pause: 12, pilot: 3, share: 0.3, opexShare: 0.03 } as const;

export const HILFE_LABEL: Record<HelpKind, string> = { kunde: "Pilotkunde", leute: "Leute auf Zeit" };

/** Own firms with the majority that are not busy helping somebody else. */
export function helpers(state: GameState, s: Startup): Startup[] {
  const busy = new Set(state.startups.flatMap((x) => (x.hilfe ? [x.hilfe.von] : [])));
  return state.startups.filter((x) => x.id !== s.id && x.status === "active" && !x.corporate && controlPct(x) > 50 && !ventureEligible(x) && !busy.has(x.id));
}

export function helpBlocker(state: GameState, s: Startup, art: HelpKind): string | null {
  if (s.status !== "active" || !ventureEligible(s) || s.stake <= 0) return "Helfen lohnt sich nur bei deinen Startups.";
  if (s.hilfe) return "Eine deiner Firmen hilft hier schon.";
  const war = s.hilfeWar?.[art];
  if (war !== undefined && state.month - war < HILFE.pause) return `Das ging zuletzt vor ${state.month - war} Monaten. Frühestens nach einem Jahr wieder.`;
  return null;
}

/** What the pilot would bring per month: a real order, but never more than the startup can deliver. */
export function pilotRevenue(s: Startup, von: Startup): number {
  return roundTo(Math.min(s.metrics.revenue * HILFE.share, von.metrics.opex * HILFE.opexShare), 100);
}

export const pilotCost = (s: Startup, von: Startup) => roundTo(pilotRevenue(s, von) * HILFE.pilot, 1000);

/** Chance that it works: a finished product convinces, the same industry helps. */
export function helpChance(s: Startup, von: Startup, art: HelpKind): number {
  const same = s.sector === von.sector ? 0.15 : 0;
  const base = art === "kunde" ? s.metrics.axes.product / 100 : 0.35 + von.metrics.axes.management / 200;
  return Math.min(0.92, Math.max(0.2, base + same));
}

export function playHelp(ctx: Ctx, s: Startup, art: HelpKind, vonId: string): void {
  const { state } = ctx;
  const why = helpBlocker(state, s, art);
  if (why) ctx.fail(why);
  const von = helpers(state, s).find((x) => x.id === vonId);
  if (!von) ctx.fail("Diese Firma kann gerade nicht helfen.");
  const cost = art === "kunde" ? pilotCost(s, von!) : 0;
  if (von!.metrics.cash < cost) ctx.fail(`${von!.name} hat für den Test nicht genug Geld in der Kasse: ${eur(cost)}.`);
  ctx.spend("ventureRound", `${HILFE_LABEL[art]}: ${von!.name} hilft ${s.name}`, 1);
  ctx.replace(art === "kunde" ? applyDelta(von!, { cash: -cost }) : applyDelta(von!, { morale: -4, axes: { management: -3 } }));
  const next = art === "kunde" ? applyDelta(s, { cash: cost, trust: 3 }) : applyDelta(s, { trust: 3 });
  ctx.replace({ ...next, hilfe: { art, von: von!.id, started: state.month, due: state.month + HILFE.months, ...(art === "kunde" ? { umsatz: pilotRevenue(s, von!) } : {}) } });
}

export function helpMonth(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const s of state.startups.filter((x) => x.hilfe && x.hilfe.due <= state.month)) {
    const h = s.hilfe!;
    const done: Startup = { ...s, hilfe: undefined, hilfeWar: { ...s.hilfeWar, [h.art]: state.month } };
    const von = state.startups.find((x) => x.id === h.von);
    if (s.status !== "active" || !von || von.status !== "active") {
      ctx.replace(done);
      continue;
    }
    const good = mnaRandom(state, `hilfe|${s.id}|${h.started}`)() < helpChance(s, von, h.art);
    let text: string;
    if (h.art === "kunde") {
      const plus = h.umsatz ?? 0;
      if (good) {
        const m = done.metrics;
        const share = plus / Math.max(1, m.revenue + plus);
        const next = applyDelta(done, { revenuePct: plus / Math.max(1, m.revenue), axes: { market: 4 } });
        // One big customer more: the dependency is real and shows in the numbers.
        ctx.replace({ ...next, metrics: { ...next.metrics, topCustomer: Math.max(share, m.topCustomer * (1 - share)) } });
        ctx.replace(applyDelta(von, { grossMargin: 0.003 }));
        text = `${von.name} bleibt Kunde: ${eur(plus)} Umsatz mehr im Monat bei ${s.name}, das sind ${Math.round(share * 100)} % vom Umsatz. ${von.name} spart damit selbst etwas.`;
      } else {
        ctx.replace(applyDelta(done, { trust: -3, axes: { product: 3 } }));
        text = `Der Test bei ${von.name} ist gescheitert: Das Produkt lief im Alltag nicht stabil. Die Liste der Fehler hilft ${s.name}, der Auftrag ist weg.`;
      }
    } else if (good) {
      ctx.replace(applyDelta(done, { growth: 0.004, axes: { management: 9 } }));
      ctx.replace(applyDelta(von, { morale: 4, axes: { management: 3 } }));
      text = `Die beiden von ${von.name} haben bei ${s.name} Vertrieb und Planung aufgeräumt und sind zurück. ${s.name} wächst schneller und wird besser geführt.`;
    } else {
      ctx.replace(applyDelta(done, { axes: { management: 7 }, opex: 14_000 }));
      text = `Die beiden von ${von.name} wollen bei ${s.name} bleiben. Dort sind sie ein Gewinn, bei ${von.name} fehlen sie jetzt.`;
    }
    notes.push(text);
    ctx.mail({ kind: "network", from: h.art === "kunde" ? von.name : s.name, subject: `${s.name}: ${h.art === "kunde" ? (good ? "Aus dem Test wird ein Auftrag" : "Test gescheitert") : good ? "Die Leihe hat sich gelohnt" : "Zwei Leute kommen nicht zurück"}`, body: text, startupId: s.id });
  }
}

export interface HelpView {
  running?: { label: string; von: string; due: number };
  arten: { art: HelpKind; label: string; text: string; blocker: string | null }[];
  firmen: { id: string; name: string; same: boolean; umsatz: number; cost: number; canPay: boolean; chance: Record<HelpKind, number> }[];
}

export function helpView(state: GameState, s: Startup): HelpView | null {
  const firmen = helpers(state, s);
  if (!ventureEligible(s) || s.status !== "active" || (firmen.length === 0 && !s.hilfe)) return null;
  return {
    ...(s.hilfe ? { running: { label: HILFE_LABEL[s.hilfe.art], von: state.startups.find((x) => x.id === s.hilfe!.von)?.name ?? "", due: s.hilfe.due } } : {}),
    arten: [
      { art: "kunde", label: HILFE_LABEL.kunde, text: "Testet drei Monate im eigenen Betrieb und bezahlt dafür. Klappt es, wird ein fester Auftrag daraus.", blocker: helpBlocker(state, s, "kunde") },
      { art: "leute", label: HILFE_LABEL.leute, text: "Zwei erfahrene Leute gehen für drei Monate ins Startup. Manchmal wollen sie nicht zurück.", blocker: helpBlocker(state, s, "leute") },
    ],
    firmen: firmen.map((v) => ({ id: v.id, name: v.name, same: v.sector === s.sector, umsatz: pilotRevenue(s, v), cost: pilotCost(s, v), canPay: v.metrics.cash >= pilotCost(s, v), chance: { kunde: helpChance(s, v, "kunde"), leute: helpChance(s, v, "leute") } })),
  };
}
