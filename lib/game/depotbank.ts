import { ASSETS, listedPrice, marktIndex } from "./market";
import type { Ctx } from "./mna-core";
import { book, holdingsOf, withhold } from "./tax";
import type { AssetId, GameState, IncomeLines, MarketState, Regime } from "./types";

// Die Depotbank: Schutz gegen einen fallenden Markt und Kredit auf das Depot.
// Beides gibt es privat und für jede Holding. Fällt das Depot zu weit, verlangt
// die Bank Geld nach. Kommt keins, verkauft sie im Monat darauf selbst.

export const BANK = {
  schutzMonate: 6,
  /** Losses of the whole market beyond this are covered. */
  selbst: 0.1,
  /** Premium for six months, share of the insured sum. */
  praemie: { boom: 0.009, normal: 0.013, weak: 0.022, crash: 0.035 } as Record<Regime, number>,
  /** Share of a security's value the bank lends. */
  quote: { tagesgeld: 0.9, anleihen: 0.8, dividenden: 0.6, tech: 0.5 } as Record<AssetId, number>,
  aktien: 0.5,
  /** Extra room while the depot is insured. */
  schutzBonus: 0.1,
  zins: { boom: 0.04, normal: 0.045, weak: 0.055, crash: 0.07 } as Record<Regime, number>,
  /** The bank asks for money when the loan exceeds the limit by this factor. */
  nachschuss: 1.15,
  notAbschlag: 0.06,
} as const;

export interface Schutz {
  summe: number;
  index: number;
  praemie: number;
  bis: number;
}

export interface Depotkredit {
  balance: number;
  /** Month of the margin call. */
  ruf?: number;
}

const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

export function kontoVon(state: GameState, owner: string): number {
  return owner === "p" ? state.cash : (holdingsOf(state).find((h) => h.id === owner)?.cash ?? 0);
}

function buche(state: GameState, owner: string, betrag: number): void {
  if (owner === "p") {
    state.cash += betrag;
    return;
  }
  const h = holdingsOf(state).find((x) => x.id === owner);
  if (h) h.cash += betrag;
}

const nameVon = (state: GameState, owner: string) => (owner === "p" ? "dein Privatdepot" : `die ${holdingsOf(state).find((h) => h.id === owner)?.name ?? "Holding"}`);

function fonds(state: GameState, owner: string, id: AssetId): number {
  const units = owner === "p" ? state.market.holdings[id] : (holdingsOf(state).find((h) => h.id === owner)?.depot?.units[id] ?? 0);
  return units * state.market.prices[id];
}

/** Securities of an owner before the depot loan. */
export function depotBrutto(state: GameState, owner: string): number {
  const m = state.market;
  let sum = ASSETS.reduce((n, a) => n + fonds(state, owner, a.id), 0);
  for (const [id, st] of Object.entries(m.stakes ?? {})) if (st.owner === owner) sum += st.shares * listedPrice(m, id) - (st.loan?.balance ?? 0);
  return sum;
}

/** What the bank lends on the depot; shares still locked after an IPO do not count. */
export function kreditRahmen(state: GameState, owner: string): number {
  const m = state.market;
  const bonus = aktiverSchutz(m, owner, state.month) ? BANK.schutzBonus : 0;
  let sum = ASSETS.reduce((n, a) => n + fonds(state, owner, a.id) * Math.min(0.9, BANK.quote[a.id] + (a.vol > 0 ? bonus : 0)), 0);
  for (const [id, st] of Object.entries(m.stakes ?? {}))
    if (st.owner === owner && !(st.lock && st.lock > state.month)) sum += Math.max(0, st.shares * listedPrice(m, id) - (st.loan?.balance ?? 0)) * (BANK.aktien + bonus);
  return Math.floor(sum);
}

export function aktiverSchutz(market: MarketState, owner: string, month: number): Schutz | null {
  const s = market.schutz?.[owner];
  return s && s.bis >= month ? s : null;
}

/** What the insurance would pay today. */
export function schutzWert(market: MarketState, s: Schutz): number {
  return Math.round(s.summe * Math.max(0, 1 - BANK.selbst - marktIndex(market) / s.index));
}

export type DepotAction =
  | { type: "depot"; move: "schutz"; owner: string; summe: number }
  | { type: "depot"; move: "einloesen"; owner: string }
  | { type: "depot"; move: "kredit"; owner: string; betrag: number };

export function playDepot(ctx: Ctx, a: DepotAction): void {
  const { state } = ctx;
  const m = state.market;
  if (a.owner !== "p" && !holdingsOf(state).some((h) => h.id === a.owner)) ctx.fail("Diese Holding gibt es nicht.");
  if (a.move === "schutz") {
    if (aktiverSchutz(m, a.owner, state.month)) ctx.fail("Ein Schutz läuft schon. Lös ihn erst ein oder warte sein Ende ab.");
    const brutto = depotBrutto(state, a.owner);
    if (brutto < 10_000) ctx.fail("Es liegt nichts im Depot, was sich zu schützen lohnt.");
    const summe = Math.round(Math.min(a.summe, brutto));
    const praemie = Math.round(summe * BANK.praemie[m.regime]);
    if (summe < 10_000) ctx.fail("Bitte mindestens 10.000 € absichern.");
    if (kontoVon(state, a.owner) < praemie) ctx.fail(`Die Prämie von ${eur(praemie)} ist auf dem Konto nicht gedeckt.`);
    buche(state, a.owner, -praemie);
    m.schutz = { ...(m.schutz ?? {}), [a.owner]: { summe, index: marktIndex(m), praemie, bis: state.month + BANK.schutzMonate - 1 } };
    ctx.lesson("absicherung");
    return;
  }
  if (a.move === "einloesen") {
    const s = m.schutz?.[a.owner];
    if (!s) ctx.fail("Hier läuft kein Schutz.");
    if (schutzWert(m, s!) <= 0) ctx.fail("Der Schutz zahlt erst, wenn der Markt mehr als 10 % gefallen ist.");
    schliesseSchutz(state, a.owner);
    return;
  }
  const alt = m.kredit?.[a.owner]?.balance ?? 0;
  if (a.betrag > 0) {
    const frei = kreditRahmen(state, a.owner) - alt;
    if (a.betrag > frei) ctx.fail(`Die Bank leiht dir auf dieses Depot höchstens noch ${eur(Math.max(0, frei))}.`);
    buche(state, a.owner, a.betrag);
    m.kredit = { ...(m.kredit ?? {}), [a.owner]: { ...(m.kredit?.[a.owner] ?? {}), balance: alt + a.betrag } };
    ctx.lesson("lombardkredit");
    return;
  }
  if (alt <= 0) ctx.fail("Auf diesem Depot liegt kein Kredit.");
  const zahl = Math.min(-a.betrag, alt);
  if (kontoVon(state, a.owner) < zahl) ctx.fail("So viel liegt nicht auf dem Konto.");
  tilge(state, a.owner, zahl);
}

function tilge(state: GameState, owner: string, betrag: number): void {
  const m = state.market;
  const k = m.kredit?.[owner];
  if (!k || betrag <= 0) return;
  buche(state, owner, -betrag);
  const balance = Math.max(0, k.balance - betrag);
  m.kredit = { ...m.kredit };
  if (balance < 1) delete m.kredit[owner];
  else m.kredit[owner] = { balance, ...(k.ruf !== undefined && balance > kreditRahmen(state, owner) ? { ruf: k.ruf } : {}) };
}

/** Ergebnis eines Geschäfts mit Hebel: versteuert wie Kursgewinne. Reicht das Konto für einen Verlust nicht, leiht die Bank den Rest auf das Depot. */
export function depotErgebnis(state: GameState, owner: string, gewinn: number): void {
  buche(state, owner, gewinn);
  if (owner === "p") state.cash -= withhold(state, "depot", gewinn);
  else {
    const h = holdingsOf(state).find((x) => x.id === owner);
    if (h) h.profit = Math.round(h.profit + gewinn - book(state, owner, "hdepot", gewinn, 1));
  }
  const fehlt = -kontoVon(state, owner);
  if (fehlt <= 0) return;
  buche(state, owner, fehlt);
  const m = state.market;
  m.kredit = { ...(m.kredit ?? {}), [owner]: { ...(m.kredit?.[owner] ?? {}), balance: (m.kredit?.[owner]?.balance ?? 0) + fehlt } };
}

/** After a sale: what the smaller depot no longer covers goes straight to the bank. */
export function ausgleich(state: GameState, owner: string): void {
  const k = state.market.kredit?.[owner];
  if (!k) return;
  tilge(state, owner, Math.min(k.balance - kreditRahmen(state, owner), Math.max(0, kontoVon(state, owner))));
}

function schliesseSchutz(state: GameState, owner: string): number {
  const m = state.market;
  const s = m.schutz?.[owner];
  if (!s) return 0;
  const zahlt = schutzWert(m, s);
  const gewinn = zahlt - s.praemie;
  buche(state, owner, zahlt);
  if (owner === "p") state.cash -= withhold(state, "depot", gewinn);
  else {
    const h = holdingsOf(state).find((x) => x.id === owner);
    if (h) h.profit = Math.round(h.profit + gewinn - book(state, owner, "hdepot", gewinn, 1));
  }
  m.schutz = { ...m.schutz };
  delete m.schutz[owner];
  return zahlt;
}

/** The bank sells what it needs: funds first, then shares below the market price. `verkaufe` returns false when nothing is left. */
export function depotbankMonat(ctx: Ctx, month: number, income: IncomeLines, notes: string[], verkaufe: (owner: string, betrag: number) => boolean): void {
  const { state } = ctx;
  const m = state.market;
  for (const [owner, s] of Object.entries(m.schutz ?? {})) {
    if (owner !== "p" && !holdingsOf(state).some((h) => h.id === owner)) {
      delete m.schutz![owner];
      continue;
    }
    if (s.bis > month) continue;
    const zahlt = schliesseSchutz(state, owner);
    notes.push(zahlt > 0 ? `Der Schutz für ${nameVon(state, owner)} zahlt ${eur(zahlt)} aus.` : `Der Schutz für ${nameVon(state, owner)} ist ausgelaufen. Der Markt hat gehalten, die Prämie ist weg.`);
  }
  for (const [owner, k] of Object.entries(m.kredit ?? {})) {
    if (owner !== "p" && !holdingsOf(state).some((h) => h.id === owner)) continue;
    const zins = Math.round((k.balance * BANK.zins[m.regime]) / 12);
    buche(state, owner, -zins);
    if (owner === "p") income.loans = (income.loans ?? 0) - zins;
    else {
      const h = holdingsOf(state).find((x) => x.id === owner)!;
      h.profit -= zins;
    }
    const rahmen = kreditRahmen(state, owner);
    if (k.ruf !== undefined && k.balance > rahmen) {
      const vorher = k.balance;
      // Money on the account goes first, then the bank sells.
      tilge(state, owner, Math.min(Math.max(0, kontoVon(state, owner)), k.balance - rahmen));
      for (let i = 0; i < 40; i++) {
        const rest = m.kredit?.[owner];
        if (!rest || rest.balance <= kreditRahmen(state, owner)) break;
        const fehlt = rest.balance - kreditRahmen(state, owner);
        if (!verkaufe(owner, Math.max(10_000, fehlt * 1.6))) break;
        tilge(state, owner, Math.min(rest.balance, Math.max(0, kontoVon(state, owner))));
      }
      const jetzt = m.kredit?.[owner]?.balance ?? 0;
      if (m.kredit?.[owner]) m.kredit[owner] = { balance: jetzt };
      const text = `Die Depotbank hat sich ${eur(vorher - jetzt)} für den Kredit auf ${nameVon(state, owner)} geholt, erst vom Konto, dann durch Verkäufe zum schlechten Kurs.`;
      notes.push(text);
      ctx.mail({ kind: "news", from: "Depotbank", subject: "Wir haben verkauft", body: `${text} Offen sind noch ${eur(jetzt)}.` });
    } else if (k.balance > rahmen * BANK.nachschuss) {
      m.kredit![owner] = { ...k, ruf: month };
      ctx.lesson("lombardkredit");
      ctx.mail({
        kind: "news",
        from: "Depotbank",
        subject: `Nachschuss: ${eur(k.balance - rahmen)} fehlen`,
        body: `Die Kurse sind gefallen. Auf ${nameVon(state, owner)} liegt ein Kredit von ${eur(k.balance)}, gedeckt sind nur noch ${eur(rahmen)}. Zahl bis zum nächsten Monatsabschluss ${eur(k.balance - rahmen)} zurück, sonst verkaufen wir. Das geht auf der Börsen-Seite unter „Schutz und Kredit“.`,
      });
    } else if (k.ruf !== undefined) m.kredit![owner] = { balance: k.balance };
  }
}

export interface DepotbankView {
  owner: string;
  name: string;
  konto: number;
  brutto: number;
  schutz: { summe: number; noch: number; wert: number; praemie: number } | null;
  praemie: number;
  kredit: number;
  rahmen: number;
  zins: number;
  ruf: number | null;
  /** The market can fall by this much before the bank asks for money (null without loan). */
  puffer: number | null;
}

export function depotbankView(state: GameState): DepotbankView[] {
  const m = state.market;
  return [{ id: "p", name: "Privat" }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name }))].map(({ id, name }) => {
    const s = aktiverSchutz(m, id, state.month);
    const k = m.kredit?.[id];
    const rahmen = kreditRahmen(state, id);
    return {
      owner: id,
      name,
      konto: Math.round(kontoVon(state, id)),
      brutto: Math.round(depotBrutto(state, id)),
      schutz: s ? { summe: s.summe, noch: s.bis - state.month + 1, wert: schutzWert(m, s), praemie: s.praemie } : null,
      praemie: BANK.praemie[m.regime],
      kredit: Math.round(k?.balance ?? 0),
      rahmen,
      zins: BANK.zins[m.regime],
      ruf: k?.ruf !== undefined && k.balance > rahmen ? Math.round(k.balance - rahmen) : null,
      puffer: k && rahmen > 0 ? Math.max(0, 1 - k.balance / (rahmen * BANK.nachschuss)) : null,
    };
  });
}

