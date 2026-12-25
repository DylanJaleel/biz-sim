import { altValue } from "./alternatives";
import { consortiumValue } from "./consortium";
import { estateEquity } from "./estate";
import type { Fluss } from "./fluss";
import { fundsRead } from "./funds";
import { depotValue } from "./holdco";
import { kellerWert } from "./home-life";
import { lifestyleValue } from "./lifestyle";
import { holdingsValue, stakesValue } from "./market";
import { erreicht, istWert, KENNZAHL, rundeRead, zeigeWert } from "./runde";
import { calIndex, holdingsOf, taxLiability } from "./tax";
import { garageValue } from "./travel";
import type { GameState, IncomeLines, MonthReport } from "./types";
import { creditedValue } from "./venture";

// Monatsabschluss: Was hat den Monat gemacht, und wo liegt das Geld? Verglichen wird mit dem
// Stand nach dem letzten Abschluss, damit auch deine Züge im Monat zählen. Die Gründe ergeben
// zusammen immer genau die Veränderung deines Vermögens.

export interface Grund {
  /** Zum Zusammenzählen über das Jahr. */
  id: string;
  text: string;
  was?: string;
  betrag: number;
  href?: string;
}

export interface Konto {
  id: string;
  name: string;
  art: "privat" | "holding" | "fonds";
  /** Geld auf dem Konto. */
  geld: number;
  /** Wertpapiere im Depot (bei Fonds: 0). */
  depot: number;
}

export interface KontoZeile extends Konto {
  geldVorher: number;
  depotVorher: number;
}

/** Der Stand nach einem Abschluss, gegen den der nächste rechnet. */
export interface Stand {
  month: number;
  worth: number;
  /** Je Firma: Wert deines Anteils und was du bisher bezahlt hast. */
  firmen: Record<string, [number, number]>;
  konten: Konto[];
}

export interface Zielstand {
  firma: string;
  href: string;
  was: string;
  soll: string;
  ist: string;
  gut: boolean;
}

export interface Jahresblick {
  /** So viele Monate stecken darin. */
  monate: number;
  von: number;
  bis: number;
  gruende: Grund[];
}

const alleDepots = (state: GameState) => holdingsValue(state.market) + stakesValue(state.market, "p") + holdingsOf(state).reduce((n, h) => n + depotValue(state, h), 0);

export function konten(state: GameState): Konto[] {
  return [
    { id: "p", name: "Privat", art: "privat", geld: Math.round(state.cash), depot: Math.round(holdingsValue(state.market) + stakesValue(state.market, "p")) },
    ...holdingsOf(state).map((h): Konto => ({ id: h.id, name: h.name, art: "holding", geld: Math.round(h.cash), depot: Math.round(depotValue(state, h)) })),
    ...fundsRead(state)
      .filter((f) => f.closed === undefined)
      .map((f): Konto => ({ id: f.id ?? "fonds", name: f.name, art: "fonds", geld: Math.max(0, Math.round(f.cash)), depot: 0 })),
  ];
}

export function standJetzt(state: GameState, worth: number): Stand {
  const firmen: Stand["firmen"] = {};
  for (const s of state.startups) if (s.status === "active" && !s.corporate && s.stake > 0) firmen[s.id] = [Math.round(creditedValue(s)), Math.round(s.playerCost ?? 0)];
  return { month: state.month, worth: Math.round(worth), firmen, konten: konten(state) };
}

/** Werte, die nur der Abschluss selbst bewegt; Käufe im Monat tauschen bloß Geld gegen Sache. */
export interface Messung {
  immo: number;
  konsortien: number;
  anlagen: number;
  sachen: number;
  steuer: number;
}

export const messen = (state: GameState): Messung => ({
  immo: estateEquity(state),
  konsortien: consortiumValue(state),
  anlagen: altValue(state),
  sachen: garageValue(state) + lifestyleValue(state) + kellerWert(state),
  steuer: -taxLiability(state),
});

export { alleDepots };

/** Wohin eine Firma gehört, die in einer anderen aufgegangen ist; sonst sie selbst. */
export function heuteIn(state: Pick<GameState, "startups">, id: string): string {
  let jetzt = id;
  for (let i = 0; i < 10; i++) {
    const s = state.startups.find((x) => x.id === jetzt);
    if (s?.status !== "merged" || !s.mergedInto) break;
    jetzt = s.mergedInto;
  }
  return jetzt;
}

/** Legt die Zeilen von Firmen zusammen, die inzwischen eine sind. */
export function zusammengelegt(state: Pick<GameState, "startups">, liste: Grund[]): Grund[] {
  const neu: Grund[] = [];
  for (const g of liste) {
    const id = g.id.startsWith("f:") ? `f:${heuteIn(state, g.id.slice(2))}` : g.id;
    const da = neu.find((x) => x.id === id);
    if (da) {
      da.betrag += g.betrag;
      if (id === g.id) Object.assign(da, { was: g.was, href: g.href });
      continue;
    }
    const s = id === g.id ? undefined : state.startups.find((x) => `f:${x.id}` === id);
    neu.push(s ? { ...g, id, text: s.name, was: undefined, href: `/firma/${s.id}` } : { ...g });
  }
  return neu;
}

const STILL = 500;

/** Die Gründe für die Veränderung, größte zuerst; der letzte Posten sammelt den Rest. */
export function gruende(
  state: GameState,
  x: { start: Stand; vorher: Messung; kurse: number; income: IncomeLines; payouts: Map<string, number>; warum: (id: string) => string | null; worth: number },
): Grund[] {
  const { start, income } = x;
  const nachher = messen(state);
  const out: Grund[] = [];
  const add = (g: Grund) => {
    const betrag = Math.round(g.betrag);
    if (Math.abs(betrag) >= STILL) out.push({ ...g, betrag });
  };
  const verkauft = (name: string) => (state.fluesse ?? []).filter((f) => f.was === `Verkauf ${name}`).reduce((n, f) => n + f.betrag, 0);
  // Zwei Firmen, die eine wurden, zählen auch im Vormonat als eine.
  const vormonat: Stand["firmen"] = {};
  const dazu = new Map<string, string[]>();
  for (const [id, [wert, kosten]] of Object.entries(start.firmen)) {
    const ziel = heuteIn(state, id);
    if (ziel !== id) dazu.set(ziel, [...(dazu.get(ziel) ?? []), state.startups.find((s) => s.id === id)!.name]);
    const da = vormonat[ziel] ?? [0, 0];
    vormonat[ziel] = [da[0] + wert, da[1] + kosten];
  }
  for (const s of state.startups) {
    const alt = vormonat[s.id];
    const lebt = s.status === "active" && !s.corporate && s.stake > 0;
    if (!alt && !lebt) continue;
    const jetzt = lebt ? creditedValue(s) : 0;
    const kosten = (s.playerCost ?? 0) - (alt?.[1] ?? 0);
    const erloes = verkauft(s.name);
    const dividende = ((x.payouts.get(s.id) ?? 0) * s.stake) / 100;
    const betrag = lebt ? jetzt - (alt?.[0] ?? 0) - Math.max(0, kosten) + dividende + erloes : erloes - (alt?.[0] ?? 0);
    const mit = dazu.get(s.id);
    const was = lebt && mit
      ? `Jetzt eine Firma mit ${mit.join(" und ")}. ${betrag > 0 ? "Zusammen ist sie mehr wert als beide einzeln." : "Der Umbau kostet erst einmal Geld."}`
      : !alt
      ? "Neu im Portfolio: Wert heute gegen das, was du bezahlt hast."
      : s.status === "dead"
        ? "Insolvent. Dein Anteil ist verloren."
        : !lebt
          ? erloes > 0
            ? "Verkauft: Erlös gegen den Wert vom letzten Monat."
            : "Nicht mehr in deinem Portfolio."
          : (x.warum(s.id) ?? (dividende > 0 ? "Wert und Ausschüttung zusammen." : undefined));
    add({ id: `f:${s.id}`, text: s.name, betrag, ...(was ? { was } : {}), ...(lebt ? { href: `/firma/${s.id}` } : {}) });
  }
  add({ id: "kurse", text: "Börse", was: "Kurse in deinen Depots, mit Zinsen und Dividenden", betrag: x.kurse + income.payouts, href: "/boerse" });
  add({ id: "immo", text: "Immobilien", was: "Wert, Miete und Tilgung", betrag: nachher.immo - x.vorher.immo + (income.estate ?? 0), href: "/immobilien" });
  add({ id: "konsortien", text: "Konsortien", betrag: nachher.konsortien - x.vorher.konsortien, href: "/konsortium" });
  add({ id: "anlagen", text: "Infrastruktur und Private Credit", betrag: nachher.anlagen - x.vorher.anlagen + (income.anlagen ?? 0), href: "/anlagen" });
  add({ id: "honorare", text: "Honorare", was: "Beratung, Beiräte und M&A-Mandate", betrag: income.consulting + income.boardFees + (income.mandates ?? 0) });
  add({ id: "fonds", text: "Fondsgebühren", betrag: income.fundFee ?? 0, href: "/fonds" });
  add({ id: "team", text: "Dein Team", was: "Gehälter und Beteiligungen, bezahlt von deiner Holding", betrag: income.teamHolding ?? 0, href: "/gehaelter" });
  add({
    id: "leben",
    text: "Leben und Personal",
    was: "Lebenshaltung, Häuser, Fahrzeuge, Büro und Gehälter",
    betrag: income.living + (income.rent ?? 0) + (income.vehicles ?? 0) + (income.lifestyle ?? 0) + (income.salaries ?? 0) + nachher.sachen - x.vorher.sachen,
    href: "/finanzen",
  });
  // Was Firmen und Holdings bei Ausschüttungen und Gehalt gleich ans Finanzamt abführen.
  const einbehalten = (state.fluesse ?? []).reduce((n, f) => n + (f.steuer ?? 0), 0);
  add({ id: "steuern", text: "Steuern", was: "Bezahlt, einbehalten und neu fällig", betrag: (income.taxes ?? 0) + nachher.steuer - x.vorher.steuer - einbehalten, href: "/steuern" });
  out.sort((a, b) => Math.abs(b.betrag) - Math.abs(a.betrag));
  const rest = Math.round(x.worth) - start.worth - out.reduce((n, g) => n + g.betrag, 0);
  if (rest !== 0) out.push({ id: "rest", text: "Deine Geschäfte im Monat und Übriges", was: "Reisen, Honorare und Gebühren rund um deine Käufe, laufende Kosten der Holdings", betrag: rest });
  return out;
}

export function kontoZeilen(state: GameState, start: Stand): KontoZeile[] {
  return konten(state).map((k) => {
    const alt = start.konten.find((x) => x.id === k.id);
    return { ...k, geldVorher: alt?.geld ?? 0, depotVorher: alt?.depot ?? 0 };
  });
}

/** Am Quartalsende: Was ist aus den Zielen der letzten Quartalsrunde geworden? */
export function zielstand(state: GameState): Zielstand[] {
  return rundeRead(state).ziele.flatMap((z) => {
    const s = state.startups.find((x) => x.id === z.startupId && x.status === "active");
    const ist = s ? istWert(s, z.kennzahl) : null;
    if (!s || ist === null) return [];
    return [{ firma: s.name, href: `/firma/${s.id}`, was: KENNZAHL[z.kennzahl], soll: `${z.kennzahl === "kunde" ? "höchstens " : ""}${zeigeWert(z.kennzahl, z.soll)}`, ist: zeigeWert(z.kennzahl, ist), gut: erreicht(z.kennzahl, ist, z.soll) }];
  });
}

/** Im Dezember: das Jahr aus den Berichten seit Januar. */
export function jahresblick(state: GameState, jetzt: { month: number; start: number; worth: number; gruende: Grund[] }): Jahresblick | undefined {
  if (calIndex(jetzt.month) !== 11) return undefined;
  const alte = state.reports.filter((r): r is MonthReport & { gruende: Grund[]; start: number } => r.month > jetzt.month - 12 && r.month < jetzt.month && r.gruende !== undefined && r.start !== undefined);
  if (alte.length === 0) return undefined;
  const summe = new Map<string, Grund>();
  for (const g of zusammengelegt(state, [...alte.flatMap((r) => r.gruende), ...jetzt.gruende])) {
    const x = summe.get(g.id);
    if (x) x.betrag += g.betrag;
    else summe.set(g.id, { id: g.id, text: g.id === "rest" ? "Deine Geschäfte im Jahr und Übriges" : g.text, betrag: g.betrag, ...(g.href ? { href: g.href } : {}) });
  }
  const erster = alte.reduce((a, b) => (b.month < a.month ? b : a));
  return { monate: alte.length + 1, von: erster.start, bis: Math.round(jetzt.worth), gruende: [...summe.values()].sort((a, b) => Math.abs(b.betrag) - Math.abs(a.betrag)) };
}

export const fluesseVon = (state: GameState): Fluss[] => [...(state.fluesse ?? [])].sort((a, b) => b.betrag - a.betrag);
