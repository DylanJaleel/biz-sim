import { reisenImJahr } from "./fluss";
import { gehaltsliste } from "./assistenz";
import type { Ctx } from "./mna-core";
import { monthlyCosts, billLifestyle } from "./lifestyle";
import { GEHALT_MAX, GEHALT_SCHRITT, lohnsteuer, STIL_AB_RUF, STIL_MONATE, stilDef, type StilId } from "./privat-regeln";
import { officeRent } from "./estate";
import { officeOf } from "./office";
import { rang } from "./ruf";
import { book, distributable, holdingList, holdingsOf } from "./tax";
import { garageOf } from "./travel";
import type { GameState, IncomeLines } from "./types";
import { fluss } from "./fluss";
import { lohnHolding } from "./lohn";

// Dein Privatgeld: Lebensstil, Gehalt aus einer Holding und was dein Leben im Jahr kostet.

export interface PrivatState {
  stil?: StilId;
  /** Monat der letzten Wahl. */
  seit?: number;
  /** Früher war es nur eins; gelesen wird über gehaelterOf. */
  gehalt?: Gehalt;
  gehaelter?: Gehalt[];
  /** Diese Holding bezahlt dein Team, sonst du privat. */
  lohn?: string;
}

export interface Gehalt {
  holding: string;
  betrag: number;
}

/** Deine Gehälter, je Holding höchstens eins. */
export const gehaelterOf = (state: Pick<GameState, "privat">): Gehalt[] => state.privat?.gehaelter ?? (state.privat?.gehalt ? [state.privat.gehalt] : []);
const brutto = (l: Gehalt[]) => l.reduce((n, g) => n + g.betrag, 0);

export type PrivatAction = { type: "privat"; move: "stil"; stil: StilId } | { type: "privat"; move: "gehalt"; holdingId: string; betrag: number } | { type: "privat"; move: "lohn"; holdingId: string };

export const stilOf = (state: Pick<GameState, "privat">) => stilDef(state.privat?.stil);

/** Mit wie viel besserer oder schlechterer Laune ein Inhaber sich zu dir setzt. */
export function inhaberLaune(state: GameState): number {
  return state.privat?.stil !== undefined && rang(state) >= STIL_AB_RUF ? stilOf(state).inhaber : 0;
}

export function stilSperre(state: GameState, id: StilId): string | null {
  const p = state.privat;
  if (p?.stil === id) return "So lebst du gerade.";
  if (p?.seit !== undefined && state.month - p.seit < STIL_MONATE) {
    const n = STIL_MONATE - (state.month - p.seit);
    return `Du hast dich gerade erst umgestellt. In ${n === 1 ? "einem Monat" : `${n} Monaten`} kannst du wieder wechseln.`;
  }
  if (state.cash < stilDef(id).kosten * 3) return "Dafür sollten mindestens drei Monate davon auf deinem Konto liegen.";
  return null;
}

export function playPrivat(ctx: Ctx, a: PrivatAction): void {
  const state = ctx.state;
  if (a.move === "stil") {
    const why = stilSperre(state, a.stil);
    if (why) ctx.fail(why);
    state.privat = { ...(state.privat ?? {}), stil: a.stil, seit: state.month };
    return;
  }
  if (a.move === "lohn" && a.holdingId === "p") {
    state.privat = { ...(state.privat ?? {}) };
    delete state.privat.lohn;
    return;
  }
  const h = holdingsOf(state).find((x) => x.id === a.holdingId);
  if (!h) ctx.fail("Diese Holding gibt es nicht.");
  if (a.move === "lohn") {
    state.privat = { ...(state.privat ?? {}), lohn: h!.id };
    return;
  }
  if (a.betrag < 0 || a.betrag > GEHALT_MAX || a.betrag % GEHALT_SCHRITT !== 0) ctx.fail(`Dein Gehalt liegt zwischen 0 und ${GEHALT_MAX.toLocaleString("de-DE")} € im Monat.`);
  const p: PrivatState = { ...(state.privat ?? {}) };
  const andere = gehaelterOf(state).filter((g) => g.holding !== h!.id);
  if (brutto(andere) + a.betrag > GEHALT_MAX) ctx.fail(`Zusammen zahlen dir deine Holdings höchstens ${GEHALT_MAX.toLocaleString("de-DE")} € im Monat. Von den anderen kommen schon ${brutto(andere).toLocaleString("de-DE")} €.`);
  delete p.gehalt;
  p.gehaelter = a.betrag === 0 ? andere : [...andere, { holding: h!.id, betrag: a.betrag }];
  state.privat = p;
}

/** Monatsende: Lebenshaltung vom Konto, danach das Gehalt aus der Holding. */
export function privatMonat(state: GameState, month: number, income: IncomeLines, notes: string[]): void {
  const s = stilOf(state);
  billLifestyle(state, s.kosten, s.sichtbar, month);
  income.living = -s.kosten;
  // Alle Gehälter zusammen bestimmen deinen Steuersatz, jedes trägt seinen Teil.
  const zahlbar = gehaelterOf(state).filter((g) => {
    const h = holdingList(state).find((x) => x.id === g.holding);
    if (h && h.cash < g.betrag) notes.push(`Dein Gehalt fällt aus: Auf dem Konto der ${h.name} liegen nur ${Math.round(Math.max(0, h.cash)).toLocaleString("de-DE")} €.`);
    return h && h.cash >= g.betrag;
  });
  const gesamt = brutto(zahlbar);
  const satz = gesamt > 0 ? lohnsteuer(gesamt) / gesamt : 0;
  for (const g of zahlbar) {
    const h = holdingList(state).find((x) => x.id === g.holding)!;
    const steuer = Math.round(g.betrag * satz);
    h.cash -= g.betrag;
    h.profit = Math.round(h.profit - g.betrag);
    book(state, h.id, "hcost", -g.betrag);
    book(state, "p", "salary", g.betrag, steuer / g.betrag);
    state.cash += g.betrag - steuer;
    income.gehalt = (income.gehalt ?? 0) + g.betrag - steuer;
    fluss(state, h.id, "p", g.betrag, "Dein Gehalt", steuer);
  }
}

// ---------------------------------------------------------------------------
// Was dein Leben kostet
// ---------------------------------------------------------------------------

export interface KostenPosten {
  id: string;
  name: string;
  monat: number;
  href: string;
  hinweis?: string;
}

export interface KostenBlock {
  id: "wohnen" | "fahren" | "personal" | "vergnuegen";
  name: string;
  posten: KostenPosten[];
  monat: number;
}

export function kostenBloecke(state: GameState, worth: number): KostenBlock[] {
  const leben = monthlyCosts(state);
  const wohnen: KostenPosten[] = [
    { id: "leben", name: "Lebenshaltung", monat: stilOf(state).kosten, href: "#lebensstil", hinweis: stilOf(state).name },
    ...leben.filter((c) => c.id.startsWith("haus-")).map((c) => ({ id: c.id, name: c.label.split(":")[0]!, monat: c.amount, href: "/wohnen", hinweis: "Personal, Garten, Heizung" })),
  ];
  const reisen = Math.round(reisenImJahr(state) / 12);
  const fahren: KostenPosten[] = [
    ...garageOf(state)
      .filter((v) => v.upkeep > 0 && v.kind !== "chauffeur")
      .map((v) => ({ id: v.id, name: v.name, monat: v.upkeep, href: "/fuhrpark" })),
    ...(reisen > 0 ? [{ id: "reisen", name: "Reisen und Tickets", monat: reisen, href: "/kalender", hinweis: "Durchschnitt aus zwölf Monaten" }] : []),
  ];
  const miete = officeRent(state);
  const personal: KostenPosten[] = [
    // Die Crew steht bei der Yacht, Leute einer Holding in Luxemburg zahlt die Holding, den Steuerberater einmal im Jahr.
    ...gehaltsliste(state, worth)
      .filter((z) => z.id !== "yacht" && !z.id.startsWith("lux-") && !(lohnHolding(state) && z.vonHolding))
      .map((z) => ({ id: z.id, name: z.name, monat: z.betrag, href: z.href, hinweis: z.rolle })),
    ...(miete > 0 ? [{ id: "buero", name: officeOf(state).name, monat: miete, href: "/", hinweis: "Büromiete" }] : []),
  ];
  const vergnuegen: KostenPosten[] = leben.filter((c) => !c.id.startsWith("haus-") && c.amount > 0).map((c) => ({ id: c.id, name: c.label.split(":")[0]!, monat: c.amount, href: "/lebensstil", hinweis: c.label.split(": ")[1] }));
  const block = (id: KostenBlock["id"], name: string, posten: KostenPosten[]): KostenBlock => ({ id, name, posten: posten.sort((a, b) => b.monat - a.monat), monat: posten.reduce((n, p) => n + p.monat, 0) });
  return [block("wohnen", "Wohnen", wohnen), block("fahren", "Fahrzeuge und Reisen", fahren), block("personal", "Personal und Büro", personal), block("vergnuegen", "Vergnügen", vergnuegen)];
}

export interface Reichweite {
  /** Laufende Kosten im Monat, mit Kreditraten. */
  kosten: number;
  /** Gehalt aus der Holding, netto. */
  gehalt: number;
  /** Volle Monate, die das Privatgeld reicht; null: Das Gehalt trägt alles. */
  monate: number | null;
}

export function reichweite(state: GameState, worth: number): Reichweite {
  const raten = state.loans.reduce((n, l) => n + l.payment, 0);
  const kosten = kostenBloecke(state, worth).reduce((n, b) => n + b.monat, 0) + raten;
  const g = brutto(gehaelterOf(state).filter((x) => holdingsOf(state).some((h) => h.id === x.holding)));
  const gehalt = g - lohnsteuer(g);
  const netto = kosten - gehalt;
  return { kosten, gehalt, monate: netto <= 0 ? null : Math.max(0, Math.floor(state.cash / netto)) };
}

/** Bis hierhin soll das Privatgeld reichen, sonst meldet sich deine Assistenz. */
export const POLSTER_MONATE = 12;

export interface Nachschub {
  holding: { id: string; name: string; betrag: number } | null;
  /** So viel fehlt bis zum Polster. */
  fehlt: number;
}

/** Woher das fehlende Geld kommen kann: aus der Holding, die am meisten ausschütten darf. */
export function nachschub(state: GameState, r: Reichweite): Nachschub | null {
  if (r.monate === null || r.monate >= POLSTER_MONATE) return null;
  const fehlt = Math.ceil(((r.kosten - r.gehalt) * POLSTER_MONATE - state.cash) / 1_000) * 1_000;
  if (fehlt <= 0) return null;
  const beste = holdingsOf(state)
    .filter((h) => !h.parent)
    .map((h) => ({ h, frei: distributable(h) }))
    .sort((a, b) => b.frei - a.frei)[0];
  return { fehlt, holding: beste && beste.frei >= 1_000 ? { id: beste.h.id, name: beste.h.name, betrag: Math.min(Math.floor(beste.frei / 1_000) * 1_000, Math.ceil((fehlt * 1.36) / 1_000) * 1_000) } : null };
}

