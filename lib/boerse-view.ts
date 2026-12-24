import { beurteile, buchVon, kgvVon, kursVor, naechsteZahlen, THESEN, type Meldung } from "./game/boerse";
import { monthLabel, monthName } from "./game/config";
import { depotbankView } from "./game/depotbank";
import { alleFirmen, listedHistory, listedOf, listedPrice, type ListedDef } from "./game/market";
import { ankerVon, stakeCards, stakePct, type StakeCard } from "./game/stakes";
import type { GameState } from "./game/types";
import { BIETER, forderChance, UEBERNAHME } from "./game/uebernahme";

// Was die Börsenseiten zeigen. Der verborgene Trend einer Firma und die
// Schmerzgrenze eines Bieters verlassen den Server nicht.

export interface KursZeile {
  id: string;
  name: string;
  sector: string;
  price: number;
  monat: number | null;
  jahr: number | null;
  kgv: number | null;
  kgvUeblich: number | null;
  /** Price against the usual valuation, for the filter. */
  guenstig: boolean;
  /** Last quarter against the estimates. */
  zahlen: { ist: number; erwartet: number } | null;
  naechste: number;
  yield: number;
  cap: number;
  pct: number;
  wert: number;
  gemerkt: boolean;
  eigen: boolean;
  bieter: boolean;
  kurve: number[];
}

const dividende = (state: GameState, d: ListedDef) => d.yield + (state.market.yieldAdj?.[d.id] ?? 0);

function ueblich(state: GameState, d: ListedDef): number | null {
  const b = buchVon(state.market, d);
  const kgv = b.margeBasis >= 0.015 ? b.mult / b.margeBasis : Infinity;
  return kgv <= 90 ? kgv : null;
}

export function kurstafel(state: GameState): KursZeile[] {
  const m = state.market;
  return alleFirmen(m).map((d) => {
    const price = listedPrice(m, d.id);
    const st = m.stakes?.[d.id];
    const last = buchVon(m, d).q.at(-1);
    const kgv = kgvVon(m, d);
    const normal = ueblich(state, d);
    return {
      id: d.id,
      name: d.name,
      sector: d.sector,
      price,
      monat: kursVor(m, d.id, 1),
      jahr: kursVor(m, d.id, Math.min(12, Math.max(1, m.history.length - 1))),
      kgv,
      kgvUeblich: normal,
      guenstig: kgv !== null && normal !== null && kgv < normal * 0.85,
      zahlen: last ? { ist: last.ist, erwartet: last.erwartet } : null,
      naechste: naechsteZahlen(d.id, state.month),
      yield: dividende(state, d),
      cap: price * d.shares,
      pct: stakePct(st, d),
      wert: (st?.shares ?? 0) * price,
      gemerkt: (m.watch ?? []).includes(d.id),
      eigen: Boolean(d.startupId),
      bieter: m.gebot?.listedId === d.id || m.tender?.listedId === d.id,
      kurve: listedHistory(m, d.id).slice(-13),
    };
  });
}

export interface Wartend {
  id: string;
  titel: string;
  text: string;
  href: string;
  dringend: boolean;
}

const price2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** What wants a decision on the exchange this month. */
export function wartet(state: GameState): Wartend[] {
  const m = state.market;
  const out: Wartend[] = [];
  for (const d of depotbankView(state))
    if (d.ruf) out.push({ id: `ruf-${d.owner}`, titel: `Die Depotbank will ${d.ruf.toLocaleString("de-DE")} €`, text: `${d.name}: Ohne Zahlung verkauft sie zum Monatsende.`, href: "#bank", dringend: true });
  const o = m.tender;
  if (o?.gegen) out.push({ id: "gegen", titel: `Bietergefecht um ${listedOf(o.listedId, m)?.name}`, text: `${o.gegen.name} bietet ${price2(o.gegen.preis)}, du ${price2(o.price)}.`, href: `/boerse/${o.listedId}`, dringend: o.price <= o.gegen.preis });
  const g = m.gebot;
  if (g && (m.stakes?.[g.listedId]?.shares ?? 0) > 0)
    out.push({ id: "gebot", titel: `${g.bieter} will deine Aktien an ${listedOf(g.listedId, m)?.name}`, text: g.gefordert ? "Du hast mehr verlangt. Die Antwort kommt zum Monatsende." : `Geboten sind ${price2(g.preis)} je Aktie.`, href: `/boerse/${g.listedId}`, dringend: !g.gefordert });
  for (const hv of Object.values(m.hv ?? {}))
    if (hv.month === state.month && Object.keys(hv.votes).length < hv.items.length) out.push({ id: `hv-${hv.listedId}`, titel: `Hauptversammlung ${listedOf(hv.listedId, m)?.name}`, text: `${hv.items.length} Punkte, abstimmen bis Monatsende.`, href: `/boerse/${hv.listedId}#einfluss`, dringend: false });
  return out;
}

export interface MeldungView extends Meldung {
  name: string;
  monat: string;
}

/** Latest messages: yours first, then the loudest of the last months. */
export function meldungen(state: GameState, n: number): MeldungView[] {
  const m = state.market;
  const meins = (id: string) => (m.stakes?.[id]?.shares ?? 0) > 0 || (m.watch ?? []).includes(id);
  return (m.meldungen ?? [])
    .filter((x) => x.month >= state.month - 2)
    .sort((a, b) => Number(meins(b.id)) - Number(meins(a.id)) || b.month - a.month || Math.abs(b.sprung) - Math.abs(a.sprung))
    .slice(0, n)
    .map((x) => ({ ...x, name: listedOf(x.id, m)?.name ?? "", monat: monthLabel(x.month) }));
}

export interface ThesenZeile {
  id: string;
  listedId: string;
  firma: string;
  these: string;
  frage: string;
  noch: number;
  rendite: number;
  stand: string;
  urteil: boolean | null;
}

export function thesen(state: GameState): { offen: ThesenZeile[]; fertig: ThesenZeile[]; richtig: number; falsch: number } {
  const m = state.market;
  const zeilen = (m.thesen ?? []).flatMap((t): ThesenZeile[] => {
    const d = listedOf(t.listedId, m);
    if (!d) return [];
    const u = t.urteil ?? beurteile(state, t);
    // A running thesis shows the facts so far, without the verdict.
    return [{ id: t.id, listedId: t.listedId, firma: d.name, these: THESEN[t.art].name, frage: THESEN[t.art].frage, noch: Math.max(0, t.faellig - state.month), rendite: u.rendite, stand: t.urteil ? u.text : u.text.split(". ")[0]!.replace(/\.$/, "") + ".", urteil: t.urteil ? t.urteil.richtig : null }];
  });
  return { offen: zeilen.filter((z) => z.urteil === null), fertig: zeilen.filter((z) => z.urteil !== null), richtig: m.bilanz?.richtig ?? 0, falsch: m.bilanz?.falsch ?? 0 };
}

export interface AktieView {
  card: Omit<StakeCard, "hv"> & { hv?: { month: number; items: { id: string; title: string; text: string; hint?: string }[]; votes: Partial<Record<string, "yes" | "no">>; tally: Record<string, { yes: number; passed: boolean }> } };
  ceo: string;
  monat: number | null;
  jahr: number | null;
  verlauf: { monat: string; kurz: string; kurs: number; meldungen: { titel: string; text: string; sprung: number; art: Meldung["art"] }[] }[];
  /** Your average purchase price. */
  einstand: number | null;
  umsatz: number;
  marge: number;
  kgv: number | null;
  kgvUeblich: number | null;
  /** For companies without profit. */
  kuv: number;
  wachstum: number;
  naechste: number;
  quartale: { name: string; ist: number; erwartet: number; marge: number }[];
  these: ThesenZeile | null;
  gebot: { bieter: string; art: string; stil: string; preis: number; aufschlag: number; gefordert: boolean; chance: number; abPct: number; kgv: number | null } | null;
  gefecht: { bieter: string; stil: string; preis: number; mein: number; runde: number; runden: number; vorn: boolean; ueberKurs: number; rest: number } | null;
  anker: { name: string; pct: number } | null;
}

export function aktieView(state: GameState, id: string): AktieView | null {
  const m = state.market;
  const d = listedOf(id, m);
  const voll = stakeCards(state).find((c) => c.id === id);
  if (!d || !voll) return null;
  const { hv, ...card } = voll;
  const b = buchVon(m, d);
  const g = m.gebot?.listedId === id ? m.gebot : null;
  const o = m.tender?.listedId === id && m.tender.gegen ? m.tender : null;
  const stil = (name: string) => BIETER.find((x) => x.name === name);
  const st = m.stakes?.[id];
  const anker = ankerVon(m, id);
  const price = listedPrice(m, id);
  return {
    // Whether a strategy is any good stays on the server.
    card: { ...card, ...(hv ? { hv: { month: hv.month, items: hv.items.map((i) => ({ id: i.id, title: i.title, text: i.text, ...(i.hint ? { hint: i.hint } : {}) })), votes: hv.votes, tally: hv.tally } } : {}) },
    ceo: d.ceo,
    monat: kursVor(m, id, 1),
    jahr: kursVor(m, id, 12),
    // The last point is today's price: purchases and bids move it within the month.
    verlauf: m.history.map((h, i, alle) => ({
      monat: monthLabel(h.month),
      kurz: monthName(h.month).slice(0, 3),
      kurs: i === alle.length - 1 ? price : (h.listed?.[id] ?? d.price0),
      // A message of a month shows in the price of the next one.
      meldungen: (m.meldungen ?? []).filter((x) => x.id === id && x.month === h.month - 1).map((x) => ({ titel: x.titel, text: x.text, sprung: x.sprung, art: x.art })),
    })),
    einstand: st && st.shares > 0 ? st.cost / st.shares : null,
    umsatz: b.umsatz,
    marge: b.marge,
    kgv: kgvVon(m, d),
    kgvUeblich: ueblich(state, d),
    kuv: (price * d.shares) / Math.max(1, b.umsatz),
    wachstum: b.wachstum,
    naechste: naechsteZahlen(id, state.month),
    quartale: b.q.map((q) => ({ name: monthLabel(q.month).replace(" · Jahr ", " "), ist: q.ist, erwartet: q.erwartet, marge: q.marge })),
    these: thesen(state).offen.find((t) => t.listedId === id) ?? null,
    gebot: g
      ? { bieter: g.bieter, art: stil(g.bieter)?.art ?? "", stil: stil(g.bieter)?.stil ?? "", preis: g.preis, aufschlag: g.preis / g.vorher - 1, gefordert: Boolean(g.gefordert), chance: forderChance(state, g), abPct: UEBERNAHME.fordernPct, kgv: kgvVon(m, d) === null ? null : (kgvVon(m, d)! * g.preis) / price }
      : null,
    gefecht: o
      ? { bieter: o.gegen!.name, stil: stil(o.gegen!.name)?.stil ?? "", preis: o.gegen!.preis, mein: o.price, runde: o.gegen!.runde, runden: UEBERNAHME.runden, vorn: o.price > o.gegen!.preis, ueberKurs: o.gegen!.preis / o.minPrice - 1, rest: d.shares - (st?.shares ?? 0) }
      : null,
    anker: anker ?? null,
  };
}
