import { controlPct } from "./captable";
import { FIRST, LAST } from "./dealgen";
import { mnaRandom } from "./lbo";
import { between, eur, pickOf, roundTo, type Ctx } from "./mna-core";
import { dilute, monthlyCashFlow, revenueMultiple } from "./sim";
import type { Delta, GameState, RivalPay, Startup } from "./types";
import { companyValue, ventureEligible } from "./venture";

// Dein Startup kauft einen Konkurrenten. Drei stehen je Halbjahr zur Wahl: einer
// mit Kunden, einer mit Technik, einer in Not. Bezahlt wird aus der Kasse, mit
// neuen Anteilen oder mit frischem Geld von dir. Ob es aufgeht, zeigt sich später.

export type RivalArt = "kunden" | "technik" | "not";

export const RIVALE = {
  days: 2,
  pause: 9,
  zeigt: 4,
  /** Unter diesem Anteil (mit eigenem Fonds) redest du nur mit, entscheidest aber nicht. */
  einfluss: 20,
  minUmsatz: 30_000,
  /** Verkäufer nehmen Anteile lieber mit Aufschlag: sie tragen dann das Risiko mit. */
  tausch: 1.15,
  reichweite: 6,
  art: {
    kunden: { label: "Viele Kunden", umsatz: [0.4, 0.7] as [number, number], growth: 0.012, preis: 1.15, brennt: 0.12, team: 0.55, vorteil: "Ihr werdet auf einen Schlag deutlich größer.", risiko: "Sonst wandert fast die Hälfte der Kunden ab." },
    technik: { label: "Starke Technik", umsatz: [0.06, 0.14] as [number, number], growth: 0.05, preis: 2.2, brennt: 0.5, team: 0.2, vorteil: "Euer Produkt springt nach vorn und wächst danach schneller.", risiko: "Sonst kündigen die Entwickler, und ihr habt nur den Code." },
    not: { label: "Dem Geld geht es aus", umsatz: [0.25, 0.45] as [number, number], growth: -0.015, preis: 0.45, brennt: 0.7, team: 0.5, vorteil: "Billig, und ein Gegner weniger. Danach baut ihr doppelte Kosten ab.", risiko: "Sonst bleiben die Kosten, und eure Kasse leert sich schneller." },
  },
} as const;

export interface Rivale {
  id: string;
  art: RivalArt;
  name: string;
  chef: string;
  umsatz: number;
  grossMargin: number;
  opex: number;
  team: number;
  growth: number;
  preis: number;
}

/** Who is for sale this half-year; the same for everybody who looks. */
export function rivalen(state: GameState, s: Startup): Rivale[] {
  const halbjahr = Math.floor((state.month - 1) / 6);
  const schon = new Set((s.kaeufe ?? []).map((k) => k.id));
  const namen = new Set<string>();
  return (["kunden", "technik", "not"] as const).flatMap((art) => {
    const id = `${halbjahr}-${art}`;
    const r = mnaRandom(state, `rivale|${s.id}|${id}`);
    const def = RIVALE.art[art];
    const umsatz = roundTo(s.metrics.revenue * between(r, def.umsatz[0], def.umsatz[1]), 100);
    const grossMargin = Math.round(Math.min(0.92, Math.max(0.15, s.metrics.grossMargin + between(r, -0.08, 0.04))) * 100) / 100;
    const growth = Math.round((def.growth + between(r, -0.004, 0.004)) * 1000) / 1000;
    const start = Math.floor(r() * 8);
    let name = "";
    for (let i = 0; i < 8; i++) {
      name = `${["Nova", "Flux", "Kern", "Echo", "Lumen", "Orbit", "Pixel", "Tandem"][(start + i) % 8]}${pickOf(r, ["ly", "werk", "base", "hub", "ware", "line"])}`;
      if (!namen.has(name.slice(0, 4)) && name !== s.name) break;
    }
    namen.add(name.slice(0, 4));
    // Nobody in the same market is worth more per euro of revenue than you are.
    const mal = Math.min(revenueMultiple(growth), companyValue(s) / Math.max(1, s.metrics.revenue * 12));
    const basis = Math.max(umsatz * 12 * mal, art === "technik" ? companyValue(s) * 0.05 : 0);
    const chef = `${pickOf(r, FIRST)} ${pickOf(r, LAST)}`;
    if (schon.has(id)) return [];
    return [{ id, art, name, chef, umsatz, grossMargin, opex: roundTo(umsatz * grossMargin + umsatz * def.brennt, 100), team: Math.max(3, Math.round(s.metrics.team * def.team)), growth, preis: roundTo(Math.max(50_000, basis * def.preis), 10_000) }];
  });
}

export function rivalBlocker(state: GameState, s: Startup): string | null {
  if (s.status !== "active" || !ventureEligible(s) || s.stake <= 0) return "Konkurrenten kaufst du über deine Startups.";
  if (s.metrics.revenue < RIVALE.minUmsatz) return `Ab ${eur(RIVALE.minUmsatz)} Umsatz im Monat nehmen euch andere Firmen als Käufer ernst.`;
  if (controlPct(s) < RIVALE.einfluss) return `Mit ${controlPct(s).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % hörst du nur zu. Ab ${RIVALE.einfluss} % kannst du einen Kauf durchsetzen.`;
  if (s.verkauf || s.gang || state.exits.some((e) => e.startupId === s.id && e.status === "open")) return "Während Verkauf oder Börsengang kauft die Firma nichts dazu.";
  if (s.fusion) return "Die Firma legt sich gerade erst mit einer anderen zusammen.";
  if (state.rounds.some((r) => r.startupId === s.id && r.status === "open")) return "Erst die laufende Finanzierungsrunde abschließen.";
  const last = Math.max(-99, ...(s.kaeufe ?? []).map((k) => k.month));
  if (state.month - last < RIVALE.pause) return `Der letzte Kauf muss erst verdaut werden. Wieder möglich in ${RIVALE.pause - (state.month - last)} Monaten.`;
  return null;
}

/** New shares the sellers get, in percent of the company afterwards. */
export const tauschAnteil = (s: Startup, k: Rivale) => (100 * k.preis * RIVALE.tausch) / (companyValue(s) + k.preis * RIVALE.tausch);

/** Your stake after putting up the price as new money. */
export function stakeMitGeld(s: Startup, preis: number): number {
  const v = Math.max(1, companyValue(s));
  return (s.stake * v + 100 * preis) / (v + preis);
}

function kasseReicht(s: Startup, k: Rivale): boolean {
  const flow = monthlyCashFlow(s.metrics) + k.umsatz * k.grossMargin - k.opex;
  const rest = s.metrics.cash - k.preis;
  return rest >= 0 && (flow >= 0 || rest / -flow >= RIVALE.reichweite);
}

export function rivalChance(s: Startup, art: RivalArt): number {
  const a = s.metrics.axes;
  const wert = art === "kunden" ? a.product : art === "technik" ? a.management : a.finance;
  return Math.min(0.88, Math.max(0.3, 0.32 + wert / 190));
}

export function playRival(ctx: Ctx, s: Startup, rivalId: string, pay: RivalPay): void {
  const { state } = ctx;
  const why = rivalBlocker(state, s);
  if (why) return ctx.fail(why);
  const k = rivalen(state, s).find((x) => x.id === rivalId);
  if (!k) return ctx.fail("Diese Firma ist nicht mehr zu haben.");
  if (pay === "kasse" && !kasseReicht(s, k)) return ctx.fail(`Danach hätte ${s.name} nicht mehr genug Geld für ${RIVALE.reichweite} Monate.`);
  if (pay === "du" && state.cash < k.preis) return ctx.fail(`Dafür fehlen dir ${eur(k.preis - state.cash)}.`);
  ctx.spend("ventureRound", `${s.name} kauft ${k.name}`, RIVALE.days);
  let next = s;
  let womit = `aus der Kasse von ${s.name}`;
  if (pay === "kasse") next = { ...s, metrics: { ...s.metrics, cash: s.metrics.cash - k.preis } };
  else if (pay === "anteile") {
    const d = tauschAnteil(s, k) / 100;
    next = { ...s, stake: s.stake * (1 - d), capTable: dilute(s.capTable, d, { id: `rivale-${k.id}`, name: `${k.chef} (${k.name})`, kind: "investor" }) };
    womit = `mit ${(d * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % neuen Anteilen an ${s.name}`;
  } else {
    state.cash -= k.preis;
    const stake = stakeMitGeld(s, k.preis);
    const keep = (100 - stake) / Math.max(0.0001, 100 - s.stake);
    next = { ...s, stake, capTable: s.capTable.map((h) => ({ ...h, pct: h.pct * keep })), playerCost: (s.playerCost ?? 0) + k.preis, playerPref: (s.playerPref ?? 0) + k.preis };
    womit = "mit frischem Geld von dir";
  }
  const m = next.metrics;
  const revenue = m.revenue + k.umsatz;
  const w = m.revenue / revenue;
  const share = k.umsatz / revenue;
  next = {
    ...next,
    ...(next.venture ? { venture: { ...next.venture, paper: next.venture.paper + k.preis } } : {}),
    // Last year's numbers with the bought revenue in them, so growth stays the growth of the business itself.
    history: next.history.map((h) => ({ ...h, revenue: h.revenue + k.umsatz / Math.pow(1 + Math.max(0, k.growth), Math.max(0, state.month - h.month)) })),
    metrics: { ...m, revenue, grossMargin: m.grossMargin * w + k.grossMargin * (1 - w), growth: m.growth * w + k.growth * (1 - w), opex: m.opex + k.opex, team: m.team + k.team, topCustomer: m.topCustomer * w, morale: Math.max(0, m.morale - 4) },
    kaeufe: [...(s.kaeufe ?? []), { id: k.id, name: k.name, art: k.art, month: state.month, ev: k.preis }],
  };
  ctx.replace(next);
  const good = mnaRandom(state, `rivale|${s.id}|${k.id}|ergebnis`)() < rivalChance(s, k.art);
  const { text, delta } = ergebnis(k, share, good);
  state.effects.push({ delay: RIVALE.zeigt, due: state.month + RIVALE.zeigt, startupId: s.id, itemId: `rivale-${s.id}-${k.id}`, text, delta, mail: { from: s.board.find((b) => b.seat === "ceo")?.name ?? s.name, subject: good ? `${k.name}: der Kauf hat sich gelohnt` : `${k.name}: der Kauf macht Ärger`, body: text } });
  ctx.lesson("pmi");
  ctx.mail({
    kind: "founder",
    from: s.board.find((b) => b.seat === "ceo")?.name ?? s.name,
    subject: `${k.name} gehört jetzt zu uns`,
    body: `Wir zahlen ${eur(k.preis)} ${womit}. Dafür kommen ${eur(k.umsatz)} Umsatz im Monat und ${k.team} Leute dazu, aber auch ${eur(k.opex)} Kosten. In ${RIVALE.zeigt} Monaten sage ich dir, ob es gepasst hat.`,
    startupId: s.id,
  });
}

function ergebnis(k: Rivale, share: number, good: boolean): { text: string; delta: Delta } {
  if (k.art === "kunden")
    return good
      ? { text: `Die Kunden von ${k.name} sind auf unser Produkt umgezogen und bleiben. Wir sind jetzt schwer zu übersehen.`, delta: { growth: 0.004, opex: -roundTo(k.opex * 0.2, 100), axes: { market: 7 } } }
      : { text: `Der Umzug der Kunden von ${k.name} ging schief. Fast die Hälfte hat gekündigt.`, delta: { revenuePct: -share * 0.45, morale: -5 } };
  if (k.art === "technik")
    return good
      ? { text: `Die Technik von ${k.name} steckt jetzt in unserem Produkt. Der Abstand zu den anderen ist deutlich gewachsen.`, delta: { growth: 0.006, axes: { product: 10, edge: 9 } } }
      : { text: `Die besten Entwickler von ${k.name} sind gegangen. Vom Kauf bleibt vor allem Code, den keiner gut kennt.`, delta: { team: -Math.round(k.team * 0.4), opex: -roundTo(k.opex * 0.25, 100), morale: -6, axes: { product: 2 } } };
  return good
    ? { text: `Wir haben ${k.name} aufgeräumt: doppelte Büros und Verträge sind weg, die meisten Kunden sind noch da.`, delta: { opex: -roundTo(k.opex * 0.45, 100), axes: { market: 4 } } }
    : { text: `Bei ${k.name} lag mehr im Argen als gedacht. Alte Verträge laufen weiter, ein Teil der Kunden war schon auf dem Sprung.`, delta: { opex: -roundTo(k.opex * 0.1, 100), revenuePct: -share * 0.3, morale: -4 } };
}

export interface RivalView {
  blocker: string | null;
  liste: (Rivale & { label: string; vorteil: string; risiko: string; chance: number; anteil: number; stakeTausch: number; stakeGeld: number; kasse: boolean; reichweite: number | null })[];
  gekauft: { name: string; month: number; ev: number; offen: boolean }[];
}

export function rivalView(state: GameState, s: Startup): RivalView | null {
  if (s.status !== "active" || !ventureEligible(s) || s.stake <= 0) return null;
  const blocker = rivalBlocker(state, s);
  return {
    blocker,
    liste: blocker
      ? []
      : rivalen(state, s).map((k) => {
          const def = RIVALE.art[k.art];
          const flow = monthlyCashFlow(s.metrics) + k.umsatz * k.grossMargin - k.opex;
          const d = tauschAnteil(s, k);
          return { ...k, label: def.label, vorteil: def.vorteil, risiko: def.risiko, chance: rivalChance(s, k.art), anteil: d, stakeTausch: s.stake * (1 - d / 100), stakeGeld: stakeMitGeld(s, k.preis), kasse: kasseReicht(s, k), reichweite: flow >= 0 ? null : Math.max(0, Math.floor(s.metrics.cash / -flow)) };
        }),
    gekauft: (s.kaeufe ?? []).map((k) => ({ name: k.name, month: k.month, ev: k.ev, offen: k.month + RIVALE.zeigt > state.month })),
  };
}
