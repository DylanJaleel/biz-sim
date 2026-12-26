import { estateRead, hatHotel } from "./estate";
import { direktionOf, gefuehrt, HOTEL, type Betrieb } from "./hotel";
import { mnaRandom, targetDeal } from "./lbo";
import { eur, roundTo, type Ctx } from "./mna-core";
import { bekannter } from "./ruhm";
import { addEinlage, holdingList, holdingsOf } from "./tax";
import type { GameState, Startup } from "./types";
import type { Property } from "./wealth-types";

// Hotelgruppe: Ab drei Häusern trennst du Betrieb und Gebäude. Die Häuser bleiben dir und bekommen Pacht von der
// Gruppe, der Betrieb wird eine normale Firma mit Geschäftsführung, die wächst, zukauft, verkauft werden oder an
// die Börse gehen kann.

export type GruppeAction = { type: "hotelgruppe"; move: "gruenden"; name: string; haeuser: string[]; payer: string } | { type: "hotelgruppe"; move: "dazu"; id: string };

export const GRUPPE = { zentrale: 0.018, pachtJahre: 20, name: /^[\p{L}\p{N} &.'’-]{3,32}$/u, tage: 3 } as const;
type Hotel = Property & { betrieb: Betrieb };

export interface HausRechnung {
  id: string;
  name: string;
  umsatz: number;
  /** Was nach Pacht für die Gruppe übrig bleibt. */
  gewinn: number;
  pacht: number;
  sperre: string | null;
}
/** Das letzte volle Jahr: Umsatz, Ergebnis und die Pacht, die das Haus künftig bekommt. */
export function hausRechnung(p: Hotel): HausRechnung {
  const v = p.betrieb.verlauf.slice(-12);
  const umsatz = v.reduce((n, x) => n + x.umsatz, 0);
  const pacht = Math.round(p.rent * 0.95);
  const gewinn = Math.round(v.reduce((n, x) => n + x.ergebnis, 0) - pacht - umsatz * GRUPPE.zentrale);
  return { id: p.id, name: p.name, umsatz, gewinn, pacht, sperre: v.length < HOTEL.gruppeMonate ? `Noch ${HOTEL.gruppeMonate - v.length} Monate, dann gibt es ein volles Jahr an Zahlen.` : null };
}
export const hotelGruppe = (state: GameState): Startup | undefined => state.startups.find((s) => s.status === "active" && s.flags.includes("hotelgruppe"));

function verpachteAnGruppe(state: GameState, p: Hotel, s: Startup): void {
  delete (p as Property).betrieb;
  p.gruppe = s.id;
  p.anchorShare = 0.95;
  p.lease = { tenant: s.name, grade: "A", share: 0.95, until: state.month + GRUPPE.pachtJahre * 12 };
}

export function playGruppe(ctx: Ctx, a: GruppeAction): void {
  const { state } = ctx;
  const da = hotelGruppe(state);
  if (a.move === "dazu") {
    if (!da) return ctx.fail("Du hast noch keine Hotelgruppe.");
    const p = estateRead(state).owned.find((x) => x.id === a.id);
    if (!p || !hatHotel(p)) return ctx.fail("Dieses Haus führst du nicht selbst.");
    const h = hausRechnung(p);
    if (h.sperre) return ctx.fail(h.sperre);
    ctx.spend("estate", `${p.name} kommt in die Gruppe`, 1);
    const m = da.metrics;
    const mehr = h.umsatz / 12;
    ctx.replace({ ...da, metrics: { ...m, revenue: Math.round(m.revenue + mehr), opex: Math.max(0, Math.round(m.opex + mehr * m.grossMargin - h.gewinn / 12)), team: m.team + Math.round(p.betrieb.zimmer * 0.55) }, ...(da.lbo ? { lbo: { ...da.lbo, refRevenue: (da.lbo.refRevenue ?? m.revenue) + mehr } } : {}) });
    verpachteAnGruppe(state, p, da);
    return;
  }
  if (da) return ctx.fail(`Du hast schon eine Gruppe: ${da.name}.`);
  if (!GRUPPE.name.test(a.name)) return ctx.fail("Der Name braucht 3 bis 32 Buchstaben oder Ziffern.");
  const haeuser = gefuehrt(state).filter((p) => a.haeuser.includes(p.id));
  if (haeuser.length < HOTEL.gruppeAb) return ctx.fail(`Eine Gruppe beginnt mit ${HOTEL.gruppeAb} Häusern.`);
  const r = haeuser.map(hausRechnung);
  const fehlt = r.find((x) => x.sperre);
  if (fehlt) return ctx.fail(`${fehlt.name}: ${fehlt.sperre}`);
  const umsatz = r.reduce((n, x) => n + x.umsatz, 0);
  const gewinn = r.reduce((n, x) => n + x.gewinn, 0);
  if (gewinn <= 0) return ctx.fail("Nach der Pacht bleibt der Gruppe nichts. Erst müssen die Häuser besser laufen.");
  const h = a.payer === "p" ? undefined : holdingsOf(state).some((x) => x.id === a.payer) ? holdingList(state).find((x) => x.id === a.payer) : undefined;
  if (a.payer !== "p" && !h) return ctx.fail("Diese Holding gibt es nicht.");
  ctx.spend("acquire", `Gründung ${a.name}`, GRUPPE.tage);
  // Dieselbe Firma wie bei einer Übernahme, nur mit den Zahlen deiner Häuser und ohne Kaufpreis.
  const post = new Set(state.mails.map((m) => m.id));
  const def = targetDeal(ctx, mnaRandom(state, `hotelgruppe|${state.month}`), { ev: Math.max(2_000_000, gewinn * 7), source: "team", name: a.name, sector: "Tourismus", from: "Deine Hotels", allein: true });
  state.mails = state.mails.filter((m) => post.has(m.id));
  const monat = umsatz / 12;
  const gm = 0.62;
  const chef = [...haeuser].sort((x, y) => y.betrieb.ruf - x.betrieb.ruf).map((p) => p.betrieb.direktion?.id).find(Boolean);
  const chefName = chef ? direktionOf(chef).name : undefined;
  const opex = Math.round(monat * gm - gewinn / 12);
  const s: Startup = {
    ...def,
    status: "active",
    name: a.name,
    tagline: `${haeuser.length} Häuser, ${haeuser.reduce((n, p) => n + p.betrieb.zimmer, 0).toLocaleString("de-DE")} Zimmer`,
    joined: state.month,
    stake: 100,
    capTable: [],
    playerCost: 0,
    flags: [...def.flags, "hotelgruppe"],
    board: chefName ? def.board.map((b) => (b.seat === "ceo" ? { ...b, name: chefName, short: chefName.split(" ")[0]!, title: "Geschäftsführung, vorher Direktion" } : b)) : def.board,
    metrics: { ...def.metrics, revenue: Math.round(monat), grossMargin: gm, opex, cash: roundTo(opex * 0.6, 1000), debt: 0, team: Math.round(haeuser.reduce((n, p) => n + p.betrieb.zimmer, 0) * 0.55), growth: 0.006, valuedOn: "ebitda" },
    lbo: { acquired: state.month, entryEv: 0, entryEbitda: gewinn, equity: 0, bank: 0, rate: 0, payment: 0, vendors: [], earnouts: [], breach: 0, status: "ok", handover: [], refRevenue: Math.round(monat), margin: Math.max(0.03, gewinn / Math.max(1, umsatz)), grossMargin: gm, model: 2 },
  };
  delete s.offer;
  delete s.findings;
  ctx.replace(s);
  if (h) {
    h.companies.push(s.id);
    addEinlage(state, h, 0);
  }
  for (const p of haeuser) verpachteAnGruppe(state, p, s);
  bekannter(ctx, 2, `${a.name} gegründet`);
  ctx.lesson("betrieb_und_haus");
  state.news.unshift({ month: state.month, title: `Neue Hotelgruppe: ${a.name}`, text: `${haeuser.map((p) => p.name).join(", ")} laufen ab sofort unter einem Dach.`, startupIds: [s.id] });
  ctx.mail({ kind: "founder", from: chefName ?? a.name, subject: `${a.name} steht`, body: `Ab heute sind wir eine Firma. Die Häuser gehören weiter dir und bekommen zusammen ${eur(r.reduce((n, x) => n + x.pacht, 0))} Pacht im Jahr, der Gruppe bleiben rund ${eur(gewinn)}. Um einzelne Häuser kümmere ich mich. Du entscheidest, wohin wir wachsen: zukaufen, Partner holen oder an die Börse.`, startupId: s.id });
}
