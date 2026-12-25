import { generateDeal } from "./dealgen";
import { offerStartup } from "./startups";
import { mnaRandom } from "./lbo";
import { between, eur, roundTo, type Ctx } from "./mna-core";
import { rang } from "./ruf";
import { book, holdingList, holdingsOf, rateIn, TAX } from "./tax";
import { strengthOf } from "./team";
import type { GameState, TeamMember } from "./types";
import { SCOUT_REPUTATION } from "./venture-config";

// Das Frühprogramm: Ein Operating Partner investiert für dich kleine Beträge in
// Gründungen, die für dich allein zu klein wären. Die meisten scheitern. Wer es
// schafft, kommt mit einem Vorrecht zu dir: günstiger Einstieg, und der frühe
// Anteil zählt mit. Lehnst du ab, verkauft dein Team den Anteil an andere.

export const SCOUT = {
  rang: SCOUT_REPUTATION,
  days: 1,
  /** Quartale zwischen den Käufen sind fest: alle drei Monate. */
  budget: {
    klein: { label: "Vorsichtig", tickets: 1, ticket: 60_000 },
    mittel: { label: "Breit", tickets: 2, ticket: 75_000 },
    gross: { label: "Im großen Stil", tickets: 3, ticket: 125_000 },
    sehrgross: { label: "Sehr groß", tickets: 6, ticket: 400_000 },
    riesig: { label: "Wie ein eigener Fonds", tickets: 8, ticket: 1_200_000 },
  },
  /** Anteil der Treffer: Grundwert plus Erfahrung mit Startups. */
  treffer: [0.08, 0.17] as [number, number],
  klein: 0.28,
  faktor: { klein: [0.5, 1.6] as [number, number], stark: [5, 10] as [number, number] },
  monate: { tot: [6, 16] as [number, number], klein: [14, 26] as [number, number], stark: [9, 20] as [number, number] },
  /** Vorrecht: so viel billiger steigst du bei einem Treffer ein. */
  rabatt: 0.2,
  /** Vom frühen Anteil bleibt nach der nächsten Runde so viel übrig. */
  rest: 0.75,
  /** So viele neue Firmen höchstens gleichzeitig. */
  offen: 120,
  liste: 24,
} as const;

export type ScoutBudget = keyof typeof SCOUT.budget;
export interface ScoutStake {
  id: string;
  name: string;
  tagline: string;
  sector: string;
  month: number;
  ticket: number;
  pct: number;
  /** Experience of whoever chose it, 0..100: decides the odds. */
  skill: number;
  status: "laeuft" | "tot" | "verkauft" | "angebot" | "dabei";
  ende?: number;
  erloes?: number;
  /** Who paid: "p" or a holding. */
  von: string;
}
export interface ScoutState {
  an: boolean;
  wer: string;
  budget: ScoutBudget;
  zahlt: string;
  stakes: ScoutStake[];
  summe: { n: number; einsatz: number; erloes: number; tot: number; treffer: number };
}
export type ScoutAction = { type: "scout"; move: "start"; wer: string; budget: ScoutBudget; zahlt: string } | { type: "scout"; move: "stop" };

type Schicksal = "tot" | "klein" | "stark";

export const trefferChance = (skill: number) => SCOUT.treffer[0] + (SCOUT.treffer[1] - SCOUT.treffer[0]) * Math.min(1, Math.max(0, skill / 100));

/** What becomes of a stake and when; drawn from the seed, nobody sees it in advance. */
function schicksal(state: GameState, x: ScoutStake): { art: Schicksal; due: number; faktor: number } {
  const r = mnaRandom(state, `scout|${x.id}`);
  const roll = r();
  const stark = trefferChance(x.skill);
  const art: Schicksal = roll < stark ? "stark" : roll < stark + SCOUT.klein ? "klein" : "tot";
  const m = SCOUT.monate[art];
  const due = x.month + Math.round(between(r, m[0], m[1]));
  return { art, due, faktor: art === "tot" ? 0 : between(r, SCOUT.faktor[art][0], SCOUT.faktor[art][1]) };
}

export function scoutBlocker(state: GameState): string | null {
  if (state.familyOffice === undefined) return "Dafür brauchst du ein Team: Gründe zuerst dein Family Office.";
  if (rang(state) < SCOUT.rang) return `Gründer melden sich bei deinem Team ab ${SCOUT.rang} Ruf.`;
  if (kandidaten(state).length === 0) return "Stell zuerst einen Operating Partner ein. Jemand muss die Gründer ja treffen.";
  return null;
}

const kandidaten = (state: GameState): TeamMember[] => state.team ?? [];

export const kasseVon = (state: GameState, von: string) => (von === "p" ? state.cash : (holdingsOf(state).find((h) => h.id === von)?.cash ?? 0));

export function zahleAus(state: GameState, von: string, amount: number): void {
  if (von === "p") state.cash += amount;
  else {
    const h = holdingList(state).find((x) => x.id === von);
    if (h) h.cash += amount;
    else state.cash += amount;
  }
}

/** Books the end of a stake: money to whoever paid, gain or loss into the right tax year. */
function abrechnen(state: GameState, x: ScoutStake, erloes: number): void {
  const gain = erloes - x.ticket;
  const h = x.von === "p" ? undefined : holdingList(state).find((y) => y.id === x.von);
  if (h) {
    const tax = gain > 0 ? Math.round(gain * TAX.taxable8b * rateIn(state, h.id, "h8b")) : 0;
    book(state, h.id, "h8b", gain, gain > 0 ? TAX.taxable8b : 0);
    h.profit = Math.round(h.profit + gain - tax);
  } else book(state, "p", "stake", gain, TAX.partial);
  if (erloes > 0) zahleAus(state, h ? x.von : "p", erloes);
}

export function playScout(ctx: Ctx, a: ScoutAction): void {
  const { state } = ctx;
  if (a.move === "stop") {
    if (!state.scout?.an) return ctx.fail("Das Frühprogramm läuft nicht.");
    state.scout.an = false;
    return;
  }
  const why = scoutBlocker(state);
  if (why) return ctx.fail(why);
  if (!SCOUT.budget[a.budget]) return ctx.fail("Dieses Budget gibt es nicht.");
  if (!kandidaten(state).some((m) => m.id === a.wer)) return ctx.fail("Diese Person arbeitet nicht für dich.");
  if (a.zahlt !== "p" && !holdingsOf(state).some((h) => h.id === a.zahlt)) return ctx.fail("Diese Holding gibt es nicht.");
  if (!state.scout?.an) ctx.spend("ventureRound", "Frühprogramm besprechen", SCOUT.days);
  state.scout = { ...(state.scout ?? { stakes: [], summe: { n: 0, einsatz: 0, erloes: 0, tot: 0, treffer: 0 } }), an: true, wer: a.wer, budget: a.budget, zahlt: a.zahlt };
  ctx.lesson("fruehphase");
}

/** Value that counts towards net worth: running stakes at what they cost. */
export function scoutWert(state: Pick<GameState, "scout">): number {
  return (state.scout?.stakes ?? []).reduce((sum, x) => sum + (x.status === "laeuft" || x.status === "angebot" ? x.ticket : 0), 0);
}

export function scoutMonth(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  const sc = state.scout;
  if (!sc) return;
  const leute = kandidaten(state);
  const wer = leute.find((m) => m.id === sc.wer);

  for (const x of sc.stakes) {
    if (x.status === "angebot") {
      // Your answer to the offer: in, or your team sells the early stake to somebody else.
      const s = state.startups.find((y) => y.id === x.id);
      if (s?.status === "offered") continue;
      x.ende = month;
      if (s && s.status !== "declined") {
        // Only half the offer taken: the other half of the early stake goes to somebody else.
        const halb = s.offer !== undefined && s.stake < s.offer.stake * 0.6 && s.joined === month;
        const verkauft = halb ? roundTo((x.ticket * schicksal(state, x).faktor) / 2, 1000) : 0;
        x.status = "dabei";
        x.erloes = (halb ? x.ticket / 2 : x.ticket) + verkauft;
        sc.summe.erloes += x.erloes;
        if (halb) {
          abrechnen(state, { ...x, ticket: x.ticket / 2 }, verkauft);
          notes.push(`${x.name}: Du hast nur die halbe Beteiligung genommen. Den Rest des frühen Anteils hat dein Team für ${eur(verkauft)} verkauft.`);
        }
        // The early money is part of what the stake cost you.
        ctx.replace({ ...s, playerCost: (s.playerCost ?? 0) + (halb ? x.ticket / 2 : x.ticket) });
      } else {
        const erloes = roundTo(x.ticket * schicksal(state, x).faktor, 1000);
        x.status = "verkauft";
        x.erloes = erloes;
        sc.summe.erloes += erloes;
        abrechnen(state, x, erloes);
        notes.push(`${x.name}: Du bist nicht eingestiegen. Dein Team hat den frühen Anteil an andere Investoren verkauft, für ${eur(erloes)} (eingesetzt: ${eur(x.ticket)}).`);
      }
      continue;
    }
    if (x.status !== "laeuft") continue;
    const e = schicksal(state, x);
    if (e.due > month) continue;
    if (e.art === "stark") {
      if (state.startups.some((s) => s.name === x.name)) continue;
      x.status = "angebot";
      sc.summe.treffer += 1;
      anbieten(ctx, x, wer?.name);
      notes.push(`Aus deinem Frühprogramm hat es ${x.name} geschafft. Du darfst vor allen anderen einsteigen, das Angebot liegt in der Post.`);
      continue;
    }
    x.ende = month;
    if (e.art === "tot") {
      x.status = "tot";
      x.erloes = 0;
      sc.summe.tot += 1;
      abrechnen(state, x, 0);
    } else {
      const erloes = roundTo(x.ticket * e.faktor, 1000);
      x.status = "verkauft";
      x.erloes = erloes;
      sc.summe.erloes += erloes;
      abrechnen(state, x, erloes);
    }
  }
  const weg = sc.stakes.filter((x) => x.ende === month && x.status === "tot");
  const raus = sc.stakes.filter((x) => x.ende === month && x.status === "verkauft");
  if (weg.length > 0) notes.push(`Frühprogramm: ${weg.map((x) => x.name).join(" und ")} ${weg.length === 1 ? "hat" : "haben"} aufgegeben, ${eur(weg.reduce((s, x) => s + x.ticket, 0))} sind weg.`);
  for (const x of raus.filter((y) => !notes.some((n) => n.startsWith(`${y.name}: Du bist nicht`)))) notes.push(`Frühprogramm: ${x.name} wurde klein übernommen, dein Anteil brachte ${eur(x.erloes ?? 0)} (eingesetzt: ${eur(x.ticket)}).`);

  if (sc.an && !wer) {
    sc.an = false;
    notes.push("Das Frühprogramm pausiert: Die Person, die es geführt hat, arbeitet nicht mehr für dich.");
  }
  if (sc.an && wer && month % 3 === 0) {
    const b = SCOUT.budget[sc.budget];
    const neu: string[] = [];
    const offen = sc.stakes.filter((x) => x.status === "laeuft").length;
    for (let i = 0; i < b.tickets && offen + i < SCOUT.offen; i++) {
      if (kasseVon(state, sc.zahlt) < b.ticket) {
        notes.push(`Frühprogramm: ${sc.zahlt === "p" ? "Auf deinem Konto" : "In der Holding"} fehlt das Geld für neue Beteiligungen. ${wer.name} wartet.`);
        break;
      }
      const x = finden(state, sc, `sc${state.seed}-${month}-${i}`, month, b.ticket, strengthOf(wer, "startup"));
      zahleAus(state, sc.zahlt, -b.ticket);
      sc.stakes.push(x);
      sc.summe.n += 1;
      sc.summe.einsatz += b.ticket;
      neu.push(x.name);
    }
    if (neu.length > 0) notes.push(`Frühprogramm: ${wer.name} hat ${eur(b.ticket)} ${neu.length > 1 ? "je Firma " : ""}in ${neu.join(" und ")} gesteckt.`);
  }
  if (wer && month % 3 === 0 && sc.stakes.length > 0) bericht(ctx, sc, wer.name, month);
  const fertig = sc.stakes.filter((x) => x.ende !== undefined).sort((p, q) => q.ende! - p.ende!).slice(0, SCOUT.liste);
  sc.stakes = sc.stakes.filter((x) => x.ende === undefined || fertig.includes(x));
}

/** Every quarter whoever runs the programme writes to you: what is new, what ended, what stands out. */
function bericht(ctx: Ctx, sc: ScoutState, wer: string, month: number): void {
  const imQuartal = (m?: number) => m !== undefined && m > month - 3 && m <= month;
  const namen = (l: ScoutStake[]) => l.map((x) => x.name).join(", ");
  const neu = sc.stakes.filter((x) => imQuartal(x.month));
  const tot = sc.stakes.filter((x) => x.status === "tot" && imQuartal(x.ende));
  const raus = sc.stakes.filter((x) => x.status === "verkauft" && imQuartal(x.ende));
  const laufen = sc.stakes.filter((x) => x.status === "laeuft");
  // Whoever is due soon and strong shows first signs; no promise.
  const heiss = laufen.filter((x) => {
    const e = schicksal(ctx.state, x);
    return e.art === "stark" && e.due - month <= 6;
  });
  const teile = [
    neu.length > 0 ? `Neu dabei: ${namen(neu)}, zusammen ${eur(neu.reduce((n, x) => n + x.ticket, 0))}.` : "In diesem Quartal habe ich nichts Neues gekauft.",
    ...(tot.length > 0 ? [`Aufgegeben: ${namen(tot)}.`] : []),
    ...(raus.length > 0 ? [`Verkauft: ${raus.map((x) => `${x.name} für ${eur(x.erloes ?? 0)} (eingesetzt ${eur(x.ticket)})`).join(", ")}.`] : []),
    heiss.length > 0 ? `Im Auge behalten: ${namen(heiss)}. Dort wachsen die Umsätze schneller als geplant, ich rechne bald mit einer größeren Runde.` : "Noch sticht keine Firma heraus. Die ersten zeigen meist nach neun bis zwölf Monaten, was in ihnen steckt.",
    `Insgesamt laufen ${laufen.length} Beteiligungen. Eingesetzt ${eur(sc.summe.einsatz)}, zurück ${eur(sc.summe.erloes)}.`,
  ];
  ctx.mail({ kind: "deal", from: `${wer}, Frühprogramm`, subject: "Frühprogramm: Bericht zum Quartal", body: teile.join(" ") });
}

/** The company behind a stake: the same draw gives the same founders now and at the next round. */
const firma = (state: GameState, id: string, stage: "preseed" | "growth") => generateDeal(mnaRandom(state, `scoutfirma|${id}`), stage, id, state.month, new Set());

function finden(state: GameState, sc: ScoutState, id: string, month: number, ticket: number, skill: number): ScoutStake {
  const namen = new Set([...state.startups.map((s) => s.name), ...sc.stakes.map((x) => x.name)]);
  let key = id;
  for (let i = 0; i < 12 && namen.has(firma(state, key, "preseed").name); i++) key = `${id}-${i}`;
  const def = firma(state, key, "preseed");
  // Larger cheques go into companies that are a little further along.
  const post = between(mnaRandom(state, `scoutpreis|${key}`), 900_000, 1_900_000) * Math.max(1, ticket / 125_000);
  return { id: key, name: def.name, tagline: def.tagline, sector: def.sector, month, ticket, pct: Math.round((1000 * ticket) / post) / 10, skill, status: "laeuft", von: sc.zahlt };
}

function anbieten(ctx: Ctx, x: ScoutStake, wer?: string): void {
  const { state } = ctx;
  const roh = firma(state, x.id, "growth");
  // Whoever took a larger cheque early is a larger company today.
  const mal = Math.max(1, x.ticket / 125_000);
  const m = roh.metrics;
  const def = { ...roh, metrics: { ...m, revenue: Math.round(m.revenue * mal), opex: Math.round(m.opex * mal), cash: Math.round(m.cash * mal), team: Math.round(m.team * Math.sqrt(mal)) } };
  const rest = Math.round(x.pct * SCOUT.rest * 10) / 10;
  state.deals.push(def);
  const s = offerStartup(def, state.month);
  const voll = s.offer!.ticket;
  s.offer = { ...s.offer!, ticket: roundTo(voll * (1 - SCOUT.rabatt), 1000), stake: Math.round((def.stake + rest) * 10) / 10 };
  state.startups.push(s);
  ctx.mail({
    kind: "deal",
    from: wer ? `${wer}, Frühprogramm` : "Dein Frühprogramm",
    subject: `${x.name} hat es geschafft: Du darfst zuerst`,
    body: `Vor ${state.month - x.month} Monaten haben wir ${eur(x.ticket)} in ${x.name} gesteckt (${x.tagline}). Jetzt macht die Firma ${eur(def.metrics.revenue)} Umsatz im Monat und sucht Geld für die nächste Stufe. Weil wir von Anfang an dabei waren, zahlst du ${eur(s.offer.ticket)} statt ${eur(voll)}. Mit unserem frühen Anteil hättest du dann ${s.offer.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %. Lehnst du ab oder lässt du die Frist verstreichen, verkaufe ich den frühen Anteil an andere Investoren.`,
    startupId: x.id,
  });
}

export interface ScoutView {
  blocker: string | null;
  an: boolean;
  wer?: string;
  budget: ScoutBudget;
  zahlt: string;
  leute: { id: string; name: string; staerke: number; chance: number }[];
  budgets: { id: ScoutBudget; label: string; tickets: number; ticket: number; jahr: number }[];
  zahler: { id: string; name: string; cash: number }[];
  summe: ScoutState["summe"] & { laufen: number; gebunden: number };
  angebote: ScoutStake[];
  laufend: ScoutStake[];
  fertig: ScoutStake[];
}

export function scoutView(state: GameState): ScoutView {
  const sc = state.scout;
  const stakes = sc?.stakes ?? [];
  const laufend = stakes.filter((x) => x.status === "laeuft").sort((a, b) => b.month - a.month);
  const leute = kandidaten(state)
    .map((m) => ({ id: m.id, name: m.name, staerke: strengthOf(m, "startup"), chance: trefferChance(strengthOf(m, "startup")) }))
    .sort((a, b) => b.staerke - a.staerke);
  const holdings = holdingsOf(state);
  return {
    blocker: scoutBlocker(state),
    an: Boolean(sc?.an),
    ...(sc ? { wer: leute.find((l) => l.id === sc.wer)?.id } : {}),
    budget: sc?.budget ?? "mittel",
    zahlt: sc?.zahlt ?? holdings.find((h) => h.buyer)?.id ?? "p",
    leute,
    budgets: (Object.keys(SCOUT.budget) as ScoutBudget[]).map((id) => ({ id, ...SCOUT.budget[id], jahr: SCOUT.budget[id].tickets * SCOUT.budget[id].ticket * 4 })),
    zahler: [{ id: "p", name: "Du privat", cash: Math.floor(state.cash) }, ...holdings.map((h) => ({ id: h.id, name: h.name, cash: Math.floor(h.cash) }))],
    summe: { ...(sc?.summe ?? { n: 0, einsatz: 0, erloes: 0, tot: 0, treffer: 0 }), laufen: laufend.length, gebunden: scoutWert(state) },
    angebote: stakes.filter((x) => x.status === "angebot"),
    laufend,
    fertig: stakes.filter((x) => x.ende !== undefined).sort((a, b) => b.ende! - a.ende!),
  };
}
