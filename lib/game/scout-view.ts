import { HAUS } from "@/lib/haus";
import { netWorth } from "./engine";
import { fundId, fundsRead, investingFundRead } from "./funds";
import { anteilsWert, einsatzVon, FONDS, imFonds, insJahr, jahrVon, SCOUT, scoutBlocker, ticketFuer, trefferChance, type JahrgangSumme, type ScoutBudget, type ScoutStake, type ScoutState, type TagWahl } from "./scout";
import { tagBetrag, verkaufsErloes, zeichen, type Zeichen } from "./scout-tag";
import { holdingsOf } from "./tax";
import { strengthOf } from "./team";
import type { GameState } from "./types";

// Ansicht des Frühprogramms: eine Zeile je Jahrgang, der Vorstellungstag, der Auftrag.

export interface JahrgangView extends JahrgangSumme {
  jahr: number;
  laufen: number;
  /** Worth of what still runs, at the last price. */
  heute: number;
  firmen: ScoutStake[];
}
export interface TagFirma {
  id: string;
  name: string;
  tagline: string;
  seit: number;
  eingesetzt: number;
  wert: number;
  preis: number;
  pct: number;
  zeichen: Zeichen[];
  wahl?: TagWahl;
  nach: number;
  viel: number;
  raus: number;
  /** Money in the till that paid for this stake. */
  kasse: { name: string; cash: number };
}
export interface ScoutView {
  blocker: string | null;
  an: boolean;
  wer?: string;
  budget: ScoutBudget;
  zahlt: string;
  leute: { id: string; name: string; staerke: number; chance: number }[];
  zahler: { id: string; name: string; cash: number; budgets: { id: ScoutBudget; label: string; tickets: number; ticket: number; jahr: number }[] }[];
  summe: ScoutState["summe"] & { laufen: number; gebunden: number };
  angebote: ScoutStake[];
  jahrgaenge: JahrgangView[];
  /** Stakes of older games whose year is no longer known. */
  frueher?: { n: number; einsatz: number; erloes: number };
  tag?: { bis: number; besucht: boolean; offen: number; firmen: TagFirma[] };
}

const leer = (): JahrgangSumme => ({ n: 0, einsatz: 0, erloes: 0, tot: 0, treffer: 0 });

export function scoutView(state: GameState): ScoutView {
  const sc = state.scout;
  const stakes = sc?.stakes ?? [];
  const laeuft = (x: ScoutStake) => x.status === "laeuft" || x.status === "angebot";
  const leute = (state.team ?? [])
    .map((m) => ({ id: m.id, name: m.name, staerke: strengthOf(m, "startup"), chance: trefferChance(strengthOf(m, "startup")) }))
    .sort((a, b) => b.staerke - a.staerke);
  const holdings = holdingsOf(state);
  const fonds = investingFundRead(state);
  const worth = netWorth(state);
  const budgets = (groesse?: number) =>
    (Object.keys(SCOUT.budget) as ScoutBudget[]).map((id) => {
      const { label, tickets } = SCOUT.budget[id];
      const ticket = ticketFuer(id, worth, groesse);
      return { id, label, tickets, ticket, jahr: ticket * tickets * 4 };
    });
  const zahler = [
    { id: "p", name: "Du privat", cash: Math.floor(state.cash), budgets: budgets() },
    ...holdings.map((h) => ({ id: h.id, name: h.name, cash: Math.floor(h.cash), budgets: budgets() })),
    ...(fonds ? [{ id: FONDS, name: fonds.name, cash: Math.floor(fonds.cash), budgets: budgets(fonds.size) }] : []),
  ];

  // The sums of finished stakes that were folded away, plus everything still listed.
  const jahre: Record<string, JahrgangSumme> = structuredClone(sc?.jahre ?? {});
  for (const x of stakes) {
    if (!laeuft(x)) insJahr(jahre, x);
    else {
      const j = (jahre[jahrVon(x.month)] ??= leer());
      j.n += 1;
      j.einsatz += einsatzVon(x);
      if (x.status === "angebot") j.treffer += 1;
      const mal = anteilsWert(x) / einsatzVon(x);
      if (mal > Math.max(1, j.beste?.mal ?? 0)) j.beste = { name: x.name, mal };
    }
  }
  const jahrgaenge = Object.entries(jahre)
    .map(([jahr, j]) => {
      const firmen = stakes.filter((x) => String(jahrVon(x.month)) === jahr).sort((a, b) => Number(laeuft(b)) - Number(laeuft(a)) || (b.erloes ?? 0) - (a.erloes ?? 0) || b.month - a.month);
      const offen = firmen.filter(laeuft);
      return { ...j, jahr: Number(jahr), laufen: offen.length, heute: offen.reduce((n, x) => n + anteilsWert(x), 0), firmen };
    })
    .sort((a, b) => b.jahr - a.jahr);
  const summe = sc?.summe ?? leer();
  const fehlt = summe.n - jahrgaenge.reduce((n, j) => n + j.n, 0);

  const kasseName = (x: ScoutStake) => {
    if (x.von === "p") return { name: "Dein Privatgeld", cash: state.cash };
    if (imFonds(x)) {
      const f = fundsRead(state).find((y) => fundId(y) === x.von);
      return { name: f?.name ?? `${HAUS} Fonds`, cash: f && f.closed === undefined ? f.cash : 0 };
    }
    const h = holdings.find((y) => y.id === x.von);
    return { name: h?.name ?? "Holding", cash: h?.cash ?? 0 };
  };
  const tag = sc?.tag && state.month <= sc.tag.bis ? sc.tag : undefined;
  const firmen = (tag?.firmen ?? []).flatMap((f): TagFirma[] => {
    const x = stakes.find((y) => y.id === f.id);
    if (!x) return [];
    return [
      {
        id: x.id,
        name: x.name,
        tagline: x.tagline,
        seit: x.month,
        eingesetzt: einsatzVon(x),
        wert: anteilsWert(x),
        preis: x.preis ?? 1,
        pct: x.pct,
        zeichen: zeichen(state, x, tag?.besucht),
        ...(f.wahl ? { wahl: f.wahl } : {}),
        nach: tagBetrag(x, "nach"),
        viel: tagBetrag(x, "viel"),
        raus: verkaufsErloes(x),
        kasse: kasseName(x),
      },
    ];
  });
  const offeneIds = new Set(stakes.filter((x) => x.status === "laeuft").map((x) => x.id));

  return {
    blocker: scoutBlocker(state),
    an: Boolean(sc?.an),
    ...(sc ? { wer: leute.find((l) => l.id === sc.wer)?.id } : {}),
    budget: sc?.budget ?? "mittel",
    zahlt: sc && zahler.some((z) => z.id === sc.zahlt) ? sc.zahlt : (holdings.find((h) => h.buyer)?.id ?? "p"),
    leute,
    zahler,
    summe: { ...summe, laufen: stakes.filter(laeuft).length, gebunden: stakes.filter(laeuft).reduce((n, x) => n + anteilsWert(x), 0) },
    angebote: stakes.filter((x) => x.status === "angebot"),
    jahrgaenge,
    ...(fehlt > 0
      ? { frueher: { n: fehlt, einsatz: summe.einsatz - jahrgaenge.reduce((n, j) => n + j.einsatz, 0), erloes: summe.erloes - jahrgaenge.reduce((n, j) => n + j.erloes, 0) } }
      : {}),
    ...(tag && firmen.length > 0 ? { tag: { bis: tag.bis, besucht: Boolean(tag.besucht), offen: firmen.filter((f) => !f.wahl && offeneIds.has(f.id)).length, firmen } } : {}),
  };
}
