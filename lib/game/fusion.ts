import { zusammen } from "./kasse";
import { controlPct } from "./captable";
import { annualEbitda } from "./ebitda";
import { mnaRandom, syncDebt } from "./lbo";
import { between, eur, roundTo, type Ctx } from "./mna-core";
import { applyDelta } from "./sim";
import { holdingList, holdingOf } from "./tax";
import { leadOf } from "./team";
import type { FusionLeitung, FusionModus, GameState, Holder, Startup, StartupHistoryPoint } from "./types";
import { companyValue, ventureEligible } from "./venture";

// Zwei eigene Firmen werden eine. Alle Gesellschafter tauschen ihre Anteile nach
// dem Wert der beiden Firmen. Umsatz, Kosten, Schulden und Kasse kommen sofort
// zusammen; ob das Zusammenlegen etwas spart oder Kunden kostet, zeigt sich erst
// nach einigen Monaten.

export const FUSION = {
  /** Eine Verschmelzung braucht drei Viertel der Stimmen (§ 50 UmwG). */
  mehrheit: 75,
  days: 2,
  minCost: 40_000,
  modus: {
    voll: { label: "Eine Firma", text: "Ein Name, ein Standort, eine Verwaltung. Spart am meisten, macht am meisten Unruhe.", months: 6, share: 0.045, same: 0.09, churn: 0.4, loss: [0.08, 0.18] as [number, number], cost: 0.015 },
    dach: { label: "Zwei Marken, ein Büro", text: "Beide Namen bleiben, nur Einkauf und Verwaltung kommen zusammen. Spart weniger, stört kaum Kunden.", months: 4, share: 0.02, same: 0.045, churn: 0.12, loss: [0.03, 0.08] as [number, number], cost: 0.006 },
  },
} as const;

const wert = (s: Startup) => Math.max(1, companyValue(s));
const familie = (s: Startup) => s.metrics.valuedOn === "ebitda";
const besitzer = (state: GameState, s: Startup) => holdingOf(state, s.id)?.id ?? "p";
const chefVon = (s: Startup) => s.board.find((b) => b.seat === "ceo");

/** Why this company cannot be merged at the moment, seen on its own. */
function sperre(state: GameState, s: Startup): string | null {
  if (s.fusion) return `${s.name} wächst gerade noch mit ${s.fusion.name} zusammen.`;
  if (controlPct(s) < FUSION.mehrheit) return `Dafür brauchst du drei Viertel der Stimmen, bei ${s.name} hast du ${controlPct(s).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %. Kauf vorher Anteile dazu.`;
  if (s.notiert) return `${s.name} ist an der Börse und bleibt eigenständig.`;
  if (s.verkauf || s.platform?.sale || s.gang || state.exits.some((e) => e.startupId === s.id && e.status === "open")) return `${s.name} steht gerade zum Verkauf oder geht an die Börse.`;
  if (state.rounds.some((r) => r.startupId === s.id && r.status === "open")) return `Bei ${s.name} läuft eine Finanzierungsrunde.`;
  if (s.lbo && s.lbo.status !== "ok") return `Die Bank beobachtet ${s.name}. Solange stimmt sie keiner Verschmelzung zu.`;
  return null;
}

export function fusionBlocker(state: GameState, a: Startup, b: Startup): string | null {
  if (a.id === b.id || a.status !== "active" || b.status !== "active" || a.corporate || b.corporate) return "Zusammenlegen kannst du nur deine eigenen Firmen.";
  if (familie(a) !== familie(b)) return "Ein Startup und ein Familienbetrieb passen nicht in eine Firma: Bewertung, Tempo und Geldgeber sind zu verschieden.";
  if (!familie(a) && !(ventureEligible(a) && ventureEligible(b))) return "Diese beiden passen nicht in eine Firma.";
  if (wert(b) > wert(a)) return `${b.name} ist größer. Dann nimmt ${b.name} die kleinere auf, nicht umgekehrt.`;
  if (b.platform?.integrations.length) return `${b.name} muss erst den letzten Zukauf verdauen.`;
  if (besitzer(state, a) !== besitzer(state, b)) return "Die beiden gehören verschiedenen Eigentümern (dir privat oder verschiedenen Holdings). Häng sie zuerst unter dieselbe Holding.";
  const why = sperre(state, a) ?? sperre(state, b);
  if (why) return why;
  if (a.metrics.cash + b.metrics.cash < kosten(b, "dach")) return "In beiden Kassen zusammen liegt zu wenig Geld für den Umbau.";
  return null;
}

export const kosten = (b: Startup, modus: FusionModus) => roundTo(Math.max(FUSION.minCost, b.metrics.revenue * 12 * FUSION.modus[modus].cost), 1000);

/** Saving a month if it works out. */
export const ersparnis = (a: Startup, b: Startup, modus: FusionModus) => roundTo(b.metrics.opex * FUSION.modus[modus][a.sector === b.sector ? "same" : "share"], 100);

export function fusionChance(state: GameState, a: Startup, b: Startup, leitung: FusionLeitung): number {
  const chef = leitung === "a" ? a : b;
  return Math.min(0.92, Math.max(0.25, 0.32 + chef.metrics.axes.management / 200 + (a.sector === b.sector ? 0.1 : 0) + (leadOf(state, a) ? 0.08 : 0)));
}

/** Both companies' owners swap into one table, weighted by what their company is worth. */
function tabelle(a: Startup, b: Startup, wa: number): { stake: number; capTable: Holder[] } {
  const capTable = a.capTable.map((h) => ({ ...h, pct: h.pct * wa }));
  for (const h of b.capTable) {
    // Funds and syndicates are the same party in both; everybody else is a different person.
    const same = h.kind === "fund" || h.kind === "syndicate" ? capTable.find((x) => x.id === h.id) : undefined;
    if (same) {
      same.pct += h.pct * (1 - wa);
      if (h.pref || same.pref) same.pref = (same.pref ?? 0) + (h.pref ?? 0);
      if (h.cost || same.cost) same.cost = (same.cost ?? 0) + (h.cost ?? 0);
    } else capTable.push({ ...h, id: h.kind === "fund" || h.kind === "syndicate" ? h.id : `${b.id}-${h.id}`, kind: h.kind === "founder" || h.kind === "cofounder" ? "investor" : h.kind, pct: h.pct * (1 - wa) });
  }
  return { stake: a.stake * wa + b.stake * (1 - wa), capTable };
}

/** The past as if they had always been one, so growth over the year stays honest. */
function verlauf(a: Startup, b: Startup): StartupHistoryPoint[] {
  return a.history.map((h) => {
    // Months from before the smaller one was yours: its first known numbers stand in for them.
    const o = b.history.find((x) => x.month === h.month) ?? b.history[0];
    if (!o) return h;
    const sum = (k: "revenue" | "cash" | "valuation" | "ebitda" | "netDebt" | "profit") => (h[k] === undefined && o[k] === undefined ? undefined : (h[k] ?? 0) + (o[k] ?? 0));
    const p: StartupHistoryPoint = { ...h, revenue: h.revenue + o.revenue, cash: h.cash + o.cash, valuation: h.valuation + o.valuation };
    const buch = zusammen(h.buch, o.month === h.month ? o.buch : undefined);
    if (buch) p.buch = buch;
    for (const k of ["ebitda", "netDebt", "profit"] as const) if (sum(k) !== undefined) p[k] = sum(k);
    return p;
  });
}

/** The merged company on the day of the merger, before anything is saved or lost. */
export function vereint(a: Startup, b: Startup, leitung: FusionLeitung = "a"): Startup {
  const x = a.metrics;
  const y = b.metrics;
  const revenue = x.revenue + y.revenue;
  const w = x.revenue / Math.max(1, revenue);
  const mix = (p: number, q: number) => p * w + q * (1 - w);
  const wa = wert(a) / (wert(a) + wert(b));
  const chef = leitung === "a" ? a : b;
  const team = x.team + y.team;
  const lbo =
    a.lbo || b.lbo
      ? (() => {
          const p = a.lbo;
          const q = b.lbo;
          const base = { ...(p ?? q!) };
          const bank = (p?.bank ?? 0) + (q?.bank ?? 0);
          const ea = Math.round(annualEbitda(x));
          const eb = Math.round(annualEbitda(y));
          return {
            ...base,
            acquired: p?.acquired ?? a.joined,
            entryEv: (p?.entryEv ?? 0) + (q?.entryEv ?? 0),
            entryEbitda: (p?.entryEbitda ?? 0) + (q?.entryEbitda ?? 0),
            equity: (p?.equity ?? a.playerCost ?? 0) + (q?.equity ?? b.playerCost ?? 0),
            bank,
            rate: bank > 0 ? ((p?.rate ?? 0) * (p?.bank ?? 0) + (q?.rate ?? 0) * (q?.bank ?? 0)) / bank : (base.rate ?? 0),
            payment: (p?.payment ?? 0) + (q?.payment ?? 0),
            vendors: [...(p?.vendors ?? []), ...(q?.vendors ?? [])].map((v) => ({ ...v })),
            // An earn-out target meant one company's profit: it now has to be measured on both.
            earnouts: [...(p?.earnouts ?? []).map((e) => ({ ...e, target: e.target + eb })), ...(q?.earnouts ?? []).map((e) => ({ ...e, target: e.target + ea }))],
            handover: [...(p?.handover ?? q!.handover)],
            breach: 0,
            status: "ok" as const,
            refRevenue: revenue,
            margin: mix(p?.margin ?? ea / Math.max(1, x.revenue * 12), q?.margin ?? eb / Math.max(1, y.revenue * 12)),
            grossMargin: mix(p?.grossMargin ?? x.grossMargin, q?.grossMargin ?? y.grossMargin),
          };
        })()
      : undefined;
  const s: Startup = {
    ...a,
    ...tabelle(a, b, wa),
    playerCost: (a.playerCost ?? 0) + (b.playerCost ?? 0),
    ...(a.playerPref || b.playerPref ? { playerPref: (a.playerPref ?? 0) + (b.playerPref ?? 0) } : {}),
    history: verlauf(a, b),
    buch: zusammen(a.buch, b.buch),
    // Costs follow revenue from the size both have together.
    refRevenue: revenue,
    ...(lbo ? { lbo } : {}),
    ...(a.platform || b.platform
      ? {
          platform: {
            ...(a.platform ?? { since: b.platform!.since, integrations: [] }),
            addons: [...(a.platform?.addons ?? []), ...(b.platform?.addons ?? [])],
          },
        }
      : {}),
    ...(a.venture ? { venture: { ...a.venture, paper: a.venture.paper + wert(b) } } : {}),
    board: leitung === "b" && chefVon(b) ? a.board.map((m) => (m.seat === "ceo" ? { ...m, name: chefVon(b)!.name, short: chefVon(b)!.short, personality: chefVon(b)!.personality } : m)) : a.board,
    metrics: {
      ...x,
      cash: x.cash + y.cash,
      revenue,
      growth: mix(x.growth, y.growth),
      grossMargin: mix(x.grossMargin, y.grossMargin),
      opex: x.opex + y.opex,
      team,
      morale: (x.morale * x.team + y.morale * y.team) / Math.max(1, team),
      trust: mix(x.trust, y.trust),
      axes: { ...x.axes, product: mix(x.axes.product, y.axes.product), market: mix(x.axes.market, y.axes.market), edge: mix(x.axes.edge, y.axes.edge), finance: mix(x.axes.finance, y.axes.finance), management: chef.metrics.axes.management },
      topCustomer: Math.max(x.topCustomer * x.revenue, y.topCustomer * y.revenue) / Math.max(1, revenue),
      debt: x.debt + y.debt,
      ...(x.ebitdaLtm !== undefined || y.ebitdaLtm !== undefined ? { ebitdaLtm: Math.round((x.ebitdaLtm ?? annualEbitda(x)) + (y.ebitdaLtm ?? annualEbitda(y))) } : {}),
    },
  };
  return syncDebt(s);
}

/** How the people take it: whoever leads, the other side loses its boss. */
export function stimmung(a: Startup, b: Startup, leitung: FusionLeitung): { morale: number; trust: number } {
  const geht = leitung === "a" ? b : a;
  const bleibt = leitung === "a" ? a : b;
  const besser = geht.metrics.axes.management - bleibt.metrics.axes.management > 8;
  return { morale: -4 - (besser ? 5 : 0), trust: leitung === "b" ? -9 : -2 };
}

export function playFusion(ctx: Ctx, a: Startup, mitId: string, modus: FusionModus, leitung: FusionLeitung): void {
  const { state } = ctx;
  const b = state.startups.find((x) => x.id === mitId);
  if (!b) return ctx.fail("Diese Firma gibt es nicht.");
  const why = fusionBlocker(state, a, b);
  if (why) return ctx.fail(why);
  const cost = kosten(b, modus);
  if (a.metrics.cash + b.metrics.cash < cost) return ctx.fail(`Der Umbau kostet ${eur(cost)}, so viel liegt in beiden Kassen zusammen nicht.`);
  ctx.spend("platform", `Zusammenschluss ${a.name} und ${b.name}`, FUSION.days);
  const def = FUSION.modus[modus];
  const spart = ersparnis(a, b, modus);
  const chance = fusionChance(state, a, b, leitung);
  const next = applyDelta(vereint(a, b, leitung), { cash: -cost, ...stimmung(a, b, leitung) });
  const ev = b.lbo?.entryEv ?? 0;
  ctx.replace({
    ...next,
    fusionen: [...(a.fusionen ?? []), { id: b.id, name: b.name, month: state.month, ev }],
    fusion: { id: b.id, name: b.name, modus, due: state.month + def.months, umsatz: Math.round(b.metrics.revenue), spart, chance },
  });
  umziehen(ctx, a, b);
  ctx.lesson("verschmelzung");
  ctx.mail({
    kind: "founder",
    from: (leitung === "a" ? chefVon(a) : chefVon(b))?.name ?? a.name,
    subject: `${b.name} geht in ${a.name} auf`,
    body: `Ab heute ist das eine Firma mit ${eur(next.metrics.revenue * 12)} Umsatz im Jahr. Du hältst ${next.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %. Der Umbau kostet ${eur(cost)} und dauert ${def.months} Monate. Ich rechne mit ${eur(spart * 12)} weniger Kosten im Jahr, versprechen kann ich es nicht: Zwei Teams müssen sich erst finden.`,
    startupId: a.id,
  });
}

/** Everything that hung on the smaller company now hangs on the larger one. */
function umziehen(ctx: Ctx, a: Startup, b: Startup): void {
  const { state } = ctx;
  ctx.replace({ ...b, status: "merged", stake: 0, mergedInto: a.id });
  state.items = state.items.filter((i) => !(i.startupId === b.id && i.status === "open"));
  // Running costs and payments stay due; hopes for growth ended with the company.
  state.effects = state.effects.flatMap((e) => (e.startupId !== b.id ? [e] : e.delta?.opex || e.delta?.cash ? [{ ...e, startupId: a.id, delta: { ...(e.delta.opex ? { opex: e.delta.opex } : {}), ...(e.delta.cash ? { cash: e.delta.cash } : {}) } }] : []));
  for (const l of state.loans) if (l.startupId === b.id) l.startupId = a.id;
  for (const o of state.shareOffers) if (o.startupId === b.id && o.status === "open") o.status = "expired";
  for (const o of state.standorte?.liste ?? []) if (o.startupId === b.id) o.startupId = a.id;
  if (state.standorte) state.standorte.vorschlaege = state.standorte.vorschlaege.filter((v) => v.startupId !== b.id);
  if (state.runde) state.runde.ziele = state.runde.ziele.filter((z) => z.startupId !== b.id);
  const lead = leadOf(state, a);
  for (const m of state.team)
    for (const d of m.mandates ?? []) {
      if (d.id !== b.id || d.until !== undefined) continue;
      if (lead) d.until = state.month;
      else d.id = a.id;
    }
  if (holdingOf(state, a.id)) {
    const h = holdingList(state).find((x) => x.companies.includes(a.id))!;
    h.companies = h.companies.filter((id) => id !== b.id);
    const cb = h.contributed?.[b.id];
    if (h.contributed && cb) {
      const ca = h.contributed[a.id];
      h.contributed[a.id] = ca ? { month: Math.max(ca.month, cb.month), value: ca.value + cb.value, basis: ca.basis + cb.basis } : cb;
      delete h.contributed[b.id];
    }
  }
}

/** Month start: what came of the mergers whose time is up. */
export function fusionMonth(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  for (const s of state.startups.filter((x) => x.fusion && x.fusion.due <= state.month)) {
    const f = s.fusion!;
    const def = FUSION.modus[f.modus];
    const done: Startup = { ...s, fusion: undefined };
    if (s.status !== "active") {
      ctx.replace(done);
      continue;
    }
    const r = mnaRandom(state, `fusion|${s.id}|${f.id}`);
    const good = r() < f.chance;
    const weg = r() < def.churn * (good ? 0.6 : 1.3);
    const spart = roundTo(f.spart * (good ? 1 : 0.25), 100);
    let next = applyDelta(done, { opex: -spart, morale: good ? 5 : -6, axes: { management: good ? 4 : -4 } });
    if (next.lbo) next = { ...next, lbo: { ...next.lbo, margin: (next.lbo.margin ?? 0.1) + spart / Math.max(1, next.metrics.revenue) } };
    const teile = [good ? `Es hat geklappt: ${eur(spart * 12)} weniger Kosten im Jahr.` : `Die beiden Teams finden schwer zusammen. Von der erhofften Ersparnis kommen nur ${eur(spart * 12)} im Jahr an.`];
    if (weg) {
      const verlust = f.umsatz * between(r, def.loss[0], def.loss[1]);
      next = applyDelta(next, { revenuePct: -verlust / Math.max(1, next.metrics.revenue) });
      teile.push(`Einige Kunden von ${f.name} sind nicht mitgegangen: ${eur(verlust * 12)} Umsatz im Jahr weniger.`);
    } else teile.push(`Die Kunden von ${f.name} sind geblieben.`);
    ctx.replace(next);
    const text = `${s.name} und ${f.name} sind jetzt eine Firma. ${teile.join(" ")}`;
    notes.push(text);
    ctx.mail({ kind: "founder", from: s.board.find((x) => x.seat === "ceo")?.name ?? s.name, subject: good ? `Zusammenschluss mit ${f.name} geschafft` : `Zusammenschluss mit ${f.name} hakt`, body: text, startupId: s.id });
  }
}

export interface FusionView {
  laeuft?: { name: string; label: string; due: number; spart: number };
  partner: {
    id: string;
    name: string;
    same: boolean;
    blocker: string | null;
    umsatz: number;
    anteil: number;
    wert: number;
    chefs: { id: FusionLeitung; name: string; firma: string; fuehrung: number; chance: number; morale: number; trust: number }[];
    modi: { id: FusionModus; label: string; text: string; cost: number; spart: number; months: number; churn: number }[];
  }[];
}

/** Own smaller companies this one could take in. Null when there is none. */
export function fusionView(state: GameState, a: Startup): FusionView | null {
  if (a.status !== "active" || a.corporate) return null;
  const partner = a.fusion ? [] : state.startups.filter((b) => b.id !== a.id && b.status === "active" && !b.corporate && b.stake > 0 && familie(a) === familie(b) && wert(b) <= wert(a) && (familie(b) || (ventureEligible(a) && ventureEligible(b))) && controlPct(b) > 50);
  if (!a.fusion && (partner.length === 0 || controlPct(a) <= 50)) return null;
  return {
    ...(a.fusion ? { laeuft: { name: a.fusion.name, label: FUSION.modus[a.fusion.modus].label, due: a.fusion.due, spart: a.fusion.spart } } : {}),
    partner: partner
      .map((b) => {
        const z = vereint(a, b);
        return {
          id: b.id,
          name: b.name,
          same: a.sector === b.sector,
          blocker: fusionBlocker(state, a, b),
          umsatz: z.metrics.revenue * 12,
          anteil: z.stake,
          wert: companyValue(z),
          chefs: (["a", "b"] as const).map((id) => {
            const f = id === "a" ? a : b;
            return { id, name: chefVon(f)?.name ?? f.name, firma: f.name, fuehrung: Math.round(f.metrics.axes.management), chance: fusionChance(state, a, b, id), ...stimmung(a, b, id) };
          }),
          modi: (["voll", "dach"] as const).map((id) => ({ id, label: FUSION.modus[id].label, text: FUSION.modus[id].text, cost: kosten(b, id), spart: ersparnis(a, b, id) * 12, months: FUSION.modus[id].months, churn: FUSION.modus[id].churn })),
        };
      })
      .sort((p, q) => Number(q.same) - Number(p.same) || Number(p.blocker !== null) - Number(q.blocker !== null)),
  };
}
