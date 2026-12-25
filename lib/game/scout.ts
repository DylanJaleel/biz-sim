import { generateDeal } from "./dealgen";
import { offerStartup } from "./startups";
import { mnaRandom } from "./lbo";
import { between, eur, roundTo, type Ctx } from "./mna-core";
import { START_MONTH_INDEX } from "./config";
import { fundDistribute, fundId, fundsOf, investingFund, investingFundRead, logFundDeal } from "./funds";
import { rang } from "./ruf";
import { ladeEin, nachspiel, playTag, TAG, zeichen } from "./scout-tag";
import { book, holdingList, holdingsOf, rateIn, TAX } from "./tax";
import { strengthOf } from "./team";
import type { FundState, GameState, Startup, TeamMember } from "./types";
import { SCOUT_REPUTATION } from "./venture-config";

// Das Frühprogramm: Ein Operating Partner investiert für dich kleine Beträge in
// Gründungen, die für dich allein zu klein wären. Die meisten scheitern. Wer es
// schafft, kommt mit einem Vorrecht zu dir: günstiger Einstieg, und der frühe
// Anteil zählt mit. Lehnst du ab, verkauft dein Team den Anteil an andere.

export const SCOUT = {
  rang: SCOUT_REPUTATION,
  days: 1,
  /** Gekauft wird alle drei Monate. Das Jahresbudget ist ein Teil deines Vermögens, mindestens aber so viel, dass ein Ticket etwas bewegt. */
  budget: {
    klein: { label: "Vorsichtig", tickets: 1, anteil: 0.002, mindestens: 40_000 },
    mittel: { label: "Breit", tickets: 2, anteil: 0.004, mindestens: 50_000 },
    gross: { label: "Im großen Stil", tickets: 3, anteil: 0.008, mindestens: 70_000 },
    sehrgross: { label: "Sehr groß", tickets: 4, anteil: 0.014, mindestens: 90_000 },
    riesig: { label: "Wie ein eigener Fonds", tickets: 6, anteil: 0.02, mindestens: 100_000 },
  },
  /** Zahlt der Fonds, steckt er höchstens so viel seiner Größe im Jahr in frühe Wetten. */
  fondsJahr: 0.1,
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
  /** Presented on a pitch day: today's price as a multiple of the first round. */
  preis?: number;
  /** Money put in after that, at the new price. */
  nach?: number;
  /** Sold on a pitch day: the month your team tells you what became of it. */
  spaeter?: number;
}
/** Sums of stakes that are no longer kept one by one. */
export interface JahrgangSumme {
  n: number;
  einsatz: number;
  erloes: number;
  tot: number;
  treffer: number;
  beste?: { name: string; mal: number };
}
export interface Vorstellungstag {
  month: number;
  bis: number;
  /** You were there yourself and talked to the founders. */
  besucht?: boolean;
  firmen: { id: string; wahl?: TagWahl }[];
}
export type TagWahl = "halten" | "nach" | "viel" | "raus";
export interface ScoutState {
  an: boolean;
  wer: string;
  budget: ScoutBudget;
  zahlt: string;
  stakes: ScoutStake[];
  summe: { n: number; einsatz: number; erloes: number; tot: number; treffer: number };
  jahre?: Record<string, JahrgangSumme>;
  tag?: Vorstellungstag;
}
export type ScoutAction = { type: "scout"; move: "start"; wer: string; budget: ScoutBudget; zahlt: string } | { type: "scout"; move: "stop" } | { type: "scout"; move: "besuch" } | { type: "scout"; move: "wahl"; id: string; wahl: TagWahl };

type Schicksal = "tot" | "klein" | "stark";

/** Pays from whichever own fund is investing right now. */
export const FONDS = "fonds";

export const einsatzVon = (x: ScoutStake) => x.ticket + (x.nach ?? 0);
/** Worth at the last price somebody paid. */
export const anteilsWert = (x: ScoutStake) => Math.round(x.ticket * (x.preis ?? 1) + (x.nach ?? 0));
/** What comes back when the company is worth `faktor` times its first round. */
const rueck = (x: ScoutStake, faktor: number) => roundTo((x.ticket + (x.nach ?? 0) / (x.preis ?? 1)) * faktor, 1000);
export const imFonds = (x: Pick<ScoutStake, "von">) => x.von.startsWith(FONDS);
export const jahrVon = (month: number) => Math.floor((START_MONTH_INDEX + month - 1) / 12) + 1;

/** One ticket at today's wealth; a fund that pays sets its own ceiling. */
export function ticketFuer(budget: ScoutBudget, worth: number, fondsGroesse?: number): number {
  const b = SCOUT.budget[budget];
  const ticket = Math.max(b.mindestens, (worth * b.anteil) / (4 * b.tickets));
  const deckel = fondsGroesse === undefined ? Infinity : (fondsGroesse * SCOUT.fondsJahr) / (4 * b.tickets);
  return Math.max(25_000, Math.floor(Math.min(ticket, deckel) / 5000) * 5000);
}

export const trefferChance = (skill: number) => SCOUT.treffer[0] + (SCOUT.treffer[1] - SCOUT.treffer[0]) * Math.min(1, Math.max(0, skill / 100));

/** What becomes of a stake and when; drawn from the seed, nobody sees it in advance. */
export function schicksal(state: GameState, x: ScoutStake): { art: Schicksal; due: number; faktor: number } {
  const r = mnaRandom(state, `scout|${x.id}`);
  const roll = r();
  // More money buys more time: a few companies make it only because of that.
  const stark = trefferChance(x.skill) + (x.nach ? Math.min(0.06, 0.012 * (x.nach / x.ticket)) : 0);
  const art: Schicksal = roll < stark ? "stark" : roll < stark + SCOUT.klein ? "klein" : "tot";
  const m = SCOUT.monate[art];
  const due = x.month + Math.round(between(r, m[0], m[1])) + (x.nach ? 2 : 0);
  return { art, due, faktor: art === "tot" ? 0 : between(r, SCOUT.faktor[art][0], SCOUT.faktor[art][1]) };
}

export function scoutBlocker(state: GameState): string | null {
  if (state.familyOffice === undefined) return "Dafür brauchst du ein Team: Gründe zuerst dein Family Office.";
  if (rang(state) < SCOUT.rang) return `Gründer melden sich bei deinem Team ab ${SCOUT.rang} Ruf.`;
  if (kandidaten(state).length === 0) return "Stell zuerst einen Operating Partner ein. Jemand muss die Gründer ja treffen.";
  return null;
}

const kandidaten = (state: GameState): TeamMember[] => state.team ?? [];

export const kasseVon = (state: GameState, von: string) =>
  von === "p" ? state.cash : von.startsWith(FONDS) ? (investingFundRead(state)?.cash ?? 0) : (holdingsOf(state).find((h) => h.id === von)?.cash ?? 0);

export function zahleAus(state: GameState, von: string, amount: number): void {
  if (von === "p") state.cash += amount;
  else {
    const h = holdingList(state).find((x) => x.id === von);
    if (h) h.cash += amount;
    else state.cash += amount;
  }
}

const fondsVon = (state: GameState, x: Pick<ScoutStake, "von">): FundState | undefined => (imFonds(x) ? fundsOf(state).find((f) => fundId(f) === x.von) : undefined);

/** Takes the money for an early stake; returns who paid, or null when it is not there. */
export function bezahleFrueh(state: GameState, von: string, amount: number): string | null {
  if (!von.startsWith(FONDS)) {
    if (kasseVon(state, von) < amount) return null;
    zahleAus(state, von, -amount);
    return von;
  }
  const f = von === FONDS ? investingFund(state) : fundsOf(state).find((x) => fundId(x) === von && x.closed === undefined);
  if (!f || f.cash < amount) return null;
  f.cash -= amount;
  f.invested += amount;
  return fundId(f);
}

/** Books the end of a stake: money to whoever paid, gain or loss into the right tax year. */
export const abrechnen = (state: GameState, x: ScoutStake, erloes: number, einsatz = einsatzVon(x)): void => abrechnenVon(state, x.von, erloes, einsatz);

/** The same for any stake outside the portfolio: `von` is you ("p"), a holding or a fund. */
export function abrechnenVon(state: GameState, von: string, erloes: number, einsatz: number): void {
  const f = fondsVon(state, { von });
  if (f) {
    fundDistribute(state, f, erloes);
    return;
  }
  const gain = erloes - einsatz;
  const h = von === "p" ? undefined : holdingList(state).find((y) => y.id === von);
  if (h) {
    const tax = gain > 0 ? Math.round(gain * TAX.taxable8b * rateIn(state, h.id, "h8b")) : 0;
    book(state, h.id, "h8b", gain, gain > 0 ? TAX.taxable8b : 0);
    h.profit = Math.round(h.profit + gain - tax);
  } else book(state, "p", "stake", gain, TAX.partial);
  if (erloes > 0) zahleAus(state, h ? von : "p", erloes);
}

export function playScout(ctx: Ctx, a: ScoutAction): void {
  const { state } = ctx;
  if (a.move === "stop") {
    if (!state.scout?.an) return ctx.fail("Das Frühprogramm läuft nicht.");
    state.scout.an = false;
    return;
  }
  if (a.move === "besuch" || a.move === "wahl") return playTag(ctx, a);
  const why = scoutBlocker(state);
  if (why) return ctx.fail(why);
  if (!SCOUT.budget[a.budget]) return ctx.fail("Dieses Budget gibt es nicht.");
  if (!kandidaten(state).some((m) => m.id === a.wer)) return ctx.fail("Diese Person arbeitet nicht für dich.");
  if (a.zahlt === FONDS && !investingFundRead(state)) return ctx.fail("Kein eigener Fonds investiert gerade.");
  if (a.zahlt !== "p" && a.zahlt !== FONDS && !holdingsOf(state).some((h) => h.id === a.zahlt)) return ctx.fail("Diese Holding gibt es nicht.");
  if (!state.scout?.an) ctx.spend("ventureRound", "Frühprogramm besprechen", SCOUT.days);
  state.scout = { ...(state.scout ?? { stakes: [], summe: { n: 0, einsatz: 0, erloes: 0, tot: 0, treffer: 0 } }), an: true, wer: a.wer, budget: a.budget, zahlt: a.zahlt };
  ctx.lesson("fruehphase");
}

/** Value that counts towards your own net worth: running stakes at the last price. What the fund holds belongs to the fund. */
export function scoutWert(state: Pick<GameState, "scout">): number {
  return (state.scout?.stakes ?? []).reduce((sum, x) => sum + ((x.status === "laeuft" || x.status === "angebot") && !imFonds(x) ? anteilsWert(x) : 0), 0);
}

export function scoutMonth(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  const sc = state.scout;
  if (!sc) return;
  const leute = kandidaten(state);
  const wer = leute.find((m) => m.id === sc.wer);

  if (sc.tag && month >= sc.tag.bis) {
    const still = sc.tag.firmen.filter((f) => !f.wahl).flatMap((f) => sc.stakes.filter((x) => x.id === f.id && x.status === "laeuft"));
    if (still.length > 0) notes.push(`Vorstellungstag: Zu ${still.map((x) => x.name).join(" und ")} kam keine Antwort von dir. Dein Team hält ${still.length === 1 ? "den Anteil" : "die Anteile"}.`);
    delete sc.tag;
  }
  for (const x of sc.stakes) {
    if (x.spaeter !== undefined && month >= x.spaeter) {
      delete x.spaeter;
      notes.push(nachspiel(state, x));
    }
    if (x.status === "angebot") {
      // Your answer to the offer: in, or your team sells the early stake to somebody else.
      const s = state.startups.find((y) => y.id === x.id);
      if (s?.status === "offered") continue;
      x.ende = month;
      if (s && s.status !== "declined") {
        x.status = "dabei";
        if (imFonds(x)) {
          // The fund keeps its early stake: it moves into the company's list of shareholders.
          x.erloes = einsatzVon(x);
          ctx.replace(fondsAnteil(state, s, x));
        } else {
          // Only half the offer taken: the other half of the early stake goes to somebody else.
          const halb = s.offer !== undefined && s.stake < s.offer.stake * 0.6 && s.joined === month;
          const kosten = halb ? einsatzVon(x) / 2 : einsatzVon(x);
          const verkauft = halb ? roundTo(rueck(x, schicksal(state, x).faktor) / 2, 1000) : 0;
          x.erloes = kosten + verkauft;
          if (halb) {
            abrechnen(state, x, verkauft, kosten);
            notes.push(`${x.name}: Du hast nur die halbe Beteiligung genommen. Den Rest des frühen Anteils hat dein Team für ${eur(verkauft)} verkauft.`);
          }
          // The early money is part of what the stake cost you.
          ctx.replace({ ...s, playerCost: (s.playerCost ?? 0) + kosten });
        }
        sc.summe.erloes += x.erloes;
      } else {
        const erloes = rueck(x, schicksal(state, x).faktor);
        x.status = "verkauft";
        x.erloes = erloes;
        sc.summe.erloes += erloes;
        abrechnen(state, x, erloes);
        notes.push(`${x.name}: Du bist nicht eingestiegen. Dein Team hat den frühen Anteil an andere Investoren verkauft, für ${eur(erloes)} (eingesetzt: ${eur(einsatzVon(x))}).`);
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
      const erloes = rueck(x, e.faktor);
      x.status = "verkauft";
      x.erloes = erloes;
      sc.summe.erloes += erloes;
      abrechnen(state, x, erloes);
    }
  }
  const weg = sc.stakes.filter((x) => x.ende === month && x.status === "tot");
  const raus = sc.stakes.filter((x) => x.ende === month && x.status === "verkauft" && x.spaeter === undefined);
  if (weg.length > 0) notes.push(`Frühprogramm: ${weg.map((x) => x.name).join(" und ")} ${weg.length === 1 ? "hat" : "haben"} aufgegeben, ${eur(weg.reduce((s, x) => s + einsatzVon(x), 0))} sind weg.`);
  for (const x of raus.filter((y) => !notes.some((n) => n.startsWith(`${y.name}: Du bist nicht`)))) notes.push(`Frühprogramm: ${x.name} wurde klein übernommen, dein Anteil brachte ${eur(x.erloes ?? 0)} (eingesetzt: ${eur(einsatzVon(x))}).`);

  if (sc.an && !wer) {
    sc.an = false;
    notes.push("Das Frühprogramm pausiert: Die Person, die es geführt hat, arbeitet nicht mehr für dich.");
  }
  if (sc.an && wer && month % 3 === 0) {
    const b = SCOUT.budget[sc.budget];
    const fonds = sc.zahlt === FONDS ? investingFundRead(state) : undefined;
    const ticket = ticketFuer(sc.budget, ctx.worth(), fonds?.size);
    const neu: string[] = [];
    const offen = sc.stakes.filter((x) => x.status === "laeuft").length;
    for (let i = 0; i < b.tickets && offen + i < SCOUT.offen; i++) {
      const von = bezahleFrueh(state, sc.zahlt, ticket);
      if (!von) {
        const wo = sc.zahlt === "p" ? "Auf deinem Konto fehlt" : sc.zahlt === FONDS ? "Im Fonds fehlt" : "In der Holding fehlt";
        notes.push(`Frühprogramm: ${wo} das Geld für neue Beteiligungen. ${wer.name} wartet.`);
        break;
      }
      const x = finden(state, sc, `sc${state.seed}-${month}-${i}`, month, ticket, strengthOf(wer, "startup"), von);
      sc.stakes.push(x);
      sc.summe.n += 1;
      sc.summe.einsatz += ticket;
      neu.push(x.name);
    }
    const f = neu.length > 0 && fonds ? investingFund(state) : undefined;
    if (f) logFundDeal(state, f, { id: "frueh", name: `Frühprogramm: ${neu.length} ${neu.length === 1 ? "Gründung" : "Gründungen"}` }, ticket * neu.length, "startup");
    if (neu.length > 0) notes.push(`Frühprogramm: ${wer.name} hat ${eur(ticket)} ${neu.length > 1 ? "je Firma " : ""}in ${neu.join(" und ")} gesteckt.`);
  }
  if (wer && month % 6 === TAG.monat) ladeEin(ctx, sc, wer.name, month);
  if (wer && month % 3 === 0 && sc.stakes.length > 0) bericht(ctx, sc, wer.name, month);
  const fertig = sc.stakes
    .filter((x) => x.ende !== undefined && x.spaeter === undefined)
    .sort((p, q) => q.ende! - p.ende!)
    .slice(SCOUT.liste);
  for (const x of fertig) insJahr((sc.jahre ??= {}), x);
  sc.stakes = sc.stakes.filter((x) => !fertig.includes(x));
}

/** Adds a finished stake to the sums of its year. */
export function insJahr(jahre: Record<string, JahrgangSumme>, x: ScoutStake): void {
  const j = (jahre[jahrVon(x.month)] ??= { n: 0, einsatz: 0, erloes: 0, tot: 0, treffer: 0 });
  j.n += 1;
  j.einsatz += einsatzVon(x);
  j.erloes += x.erloes ?? 0;
  if (x.status === "tot") j.tot += 1;
  if (x.status === "dabei") j.treffer += 1;
  const mal = (x.erloes ?? 0) / einsatzVon(x);
  if (x.status !== "tot" && mal > (j.beste?.mal ?? 0)) j.beste = { name: x.name, mal };
}

/** The early stake of the fund, taken from everybody but you and the fund itself. */
function fondsAnteil(state: GameState, s: Startup, x: ScoutStake): Startup {
  const f = fondsVon(state, x);
  if (!f) return s;
  const andere = s.capTable.filter((h) => h.id !== x.von);
  const platz = andere.reduce((n, h) => n + h.pct, 0);
  const pct = Math.min(Math.round(x.pct * SCOUT.rest * 10) / 10, platz * 0.6);
  const capTable = s.capTable.map((h) => (h.id === x.von ? { ...h, pct: h.pct + pct, cost: (h.cost ?? 0) + einsatzVon(x) } : { ...h, pct: h.pct * (1 - pct / platz) }));
  if (!capTable.some((h) => h.id === x.von)) capTable.push({ id: x.von, name: f.name, kind: "fund", pct, pref: 0, cost: einsatzVon(x) });
  return { ...s, capTable };
}

/** Every quarter whoever runs the programme writes to you: what is new, what ended, what stands out. */
function bericht(ctx: Ctx, sc: ScoutState, wer: string, month: number): void {
  const imQuartal = (m?: number) => m !== undefined && m > month - 3 && m <= month;
  const namen = (l: ScoutStake[]) => l.map((x) => x.name).join(", ");
  const neu = sc.stakes.filter((x) => imQuartal(x.month));
  const tot = sc.stakes.filter((x) => x.status === "tot" && imQuartal(x.ende));
  const raus = sc.stakes.filter((x) => x.status === "verkauft" && imQuartal(x.ende));
  const laufen = sc.stakes.filter((x) => x.status === "laeuft");
  // Good signs, no promise: the same ones you see on the pitch day.
  const heiss = laufen.filter((x) => month - x.month >= TAG.reif && zeichen(ctx.state, x).filter((z) => z.gut).length === 3).slice(0, 4);
  const teile = [
    neu.length > 0 ? `Neu dabei: ${namen(neu)}, zusammen ${eur(neu.reduce((n, x) => n + x.ticket, 0))}.` : "In diesem Quartal habe ich nichts Neues gekauft.",
    ...(tot.length > 0 ? [`Aufgegeben: ${namen(tot)}.`] : []),
    ...(raus.length > 0 ? [`Verkauft: ${raus.map((x) => `${x.name} für ${eur(x.erloes ?? 0)} (eingesetzt ${eur(einsatzVon(x))})`).join(", ")}.`] : []),
    heiss.length > 0 ? `Im Auge behalten: ${namen(heiss)}. Dort sehen Umsatz, Team und Kunden gerade gut aus. Sicher ist das nicht.` : "Noch sticht keine Firma heraus. Die ersten zeigen meist nach neun bis zwölf Monaten, was in ihnen steckt.",
    `Insgesamt laufen ${laufen.length} Beteiligungen. Eingesetzt ${eur(sc.summe.einsatz)}, zurück ${eur(sc.summe.erloes)}.`,
  ];
  ctx.mail({ kind: "deal", from: `${wer}, Frühprogramm`, subject: "Frühprogramm: Bericht zum Quartal", body: teile.join(" ") });
}

/** The company behind a stake: the same draw gives the same founders now and at the next round. */
const firma = (state: GameState, id: string, stage: "preseed" | "growth") => generateDeal(mnaRandom(state, `scoutfirma|${id}`), stage, id, state.month, new Set());

function finden(state: GameState, sc: ScoutState, id: string, month: number, ticket: number, skill: number, von: string): ScoutStake {
  const namen = new Set([...state.startups.map((s) => s.name), ...sc.stakes.map((x) => x.name)]);
  let key = id;
  for (let i = 0; i < 12 && namen.has(firma(state, key, "preseed").name); i++) key = `${id}-${i}`;
  const def = firma(state, key, "preseed");
  // Larger cheques go into companies that are a little further along.
  const post = between(mnaRandom(state, `scoutpreis|${key}`), 900_000, 1_900_000) * Math.max(1, ticket / 125_000);
  return { id: key, name: def.name, tagline: def.tagline, sector: def.sector, month, ticket, pct: Math.round((1000 * ticket) / post) / 10, skill, status: "laeuft", von };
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
  // Your own early stake comes on top; what the fund holds stays with the fund.
  const dazu = imFonds(x) ? 0 : Math.min(rest, 45 - def.stake);
  s.offer = { ...s.offer!, ticket: roundTo(voll * (1 - SCOUT.rabatt), 1000), stake: Math.round((def.stake + dazu) * 10) / 10 };
  state.startups.push(s);
  ctx.mail({
    kind: "deal",
    from: wer ? `${wer}, Frühprogramm` : "Dein Frühprogramm",
    subject: `${x.name} hat es geschafft: Du darfst zuerst`,
    body: `Vor ${state.month - x.month} Monaten haben wir ${eur(x.ticket)} in ${x.name} gesteckt (${x.tagline}).${x.nach ? ` Am Vorstellungstag kamen ${eur(x.nach)} dazu.` : ""} Jetzt macht die Firma ${eur(def.metrics.revenue)} Umsatz im Monat und sucht Geld für die nächste Stufe. Weil wir von Anfang an dabei waren, zahlst du ${eur(s.offer.ticket)} statt ${eur(voll)}. ${imFonds(x) ? "Der frühe Anteil bleibt im Fonds, du selbst hättest dann" : "Mit unserem frühen Anteil hättest du dann"} ${s.offer.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %. Lehnst du ab oder lässt du die Frist verstreichen, verkaufe ich den frühen Anteil an andere Investoren.`,
    startupId: x.id,
  });
}
