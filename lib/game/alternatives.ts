import { monthLabel } from "./config";
import { marketRate, RATE_BASE, premiumUnlocked, PREMIUM_WORTH } from "./estate";
import { eur, mio, pickOf, roundTo, type Ctx } from "./mna-core";
import { netRandom } from "./network";
import { book, holdingList, taxYearOf } from "./tax";
import type { GameState, IncomeLines, Regime } from "./types";
import type { AltState, CreditGrade, CreditKind, CreditLoan, CreditOffer, InfraKind, InfraOffer, InfraStake } from "./wealth-types";

// Große Anlagen neben Immobilien und Börse: Beteiligungen an Windparks,
// Solarparks und Rechenzentren (Infrastruktur) und Darlehen an Mittelstand und
// Projektentwickler (Private Credit). Ab PREMIUM_WORTH Vermögen oder mit Family
// Office, privat oder über eine Holding. Alles aus dem Seed: dasselbe Spiel
// zeigt dieselben Angebote und dieselben Wind- und Ausfalljahre.

export const ALT = {
  /** Tage für Prüfung und Kauf einer Infrastruktur-Beteiligung, für einen Kredit, für einen Verkauf. */
  days: { infra: 2, credit: 1, sell: 1 },
  /** Kaufnebenkosten einer Beteiligung (Prüfung, Berater, Notar) und Kosten beim Verkauf, Anteil am Preis. */
  costs: 0.02,
  saleCosts: 0.02,
  /** Abschreibung der Anlagen in Jahren (vereinfacht für alle Arten). */
  afaYears: 20,
  /** Monate, bis eine Sicherheit verwertet ist. */
  workout: 6,
} as const;

// ---------------------------------------------------------------------------
// Infrastruktur
// ---------------------------------------------------------------------------

export interface InfraDef {
  kind: InfraKind;
  label: string;
  price: [number, number];
  /** Ausschüttung im Jahr bei normalem Wetter, Anteil am Preis (nach Betrieb und Wartung). */
  yield: [number, number];
  /** Streuung des Wind- oder Sonnenjahrs (Standardabweichung des Ertrags). */
  weather: number;
  /** Anteil des Ertrags, der zum Marktpreis verkauft wird; der Rest ist feste Vergütung. */
  merchant: number;
  /** Technikausfall: Chance pro Monat. */
  outage: number;
  /** Rechenzentrum: jährliche Indexierung der Miete. */
  index: number;
  /** Wertverlust im Jahr, weil die Restlaufzeit der Anlage sinkt. */
  aging: number;
  /** Wertänderung je Prozentpunkt Marktzins seit dem Kauf. */
  rateSens: number;
  /** Megawatt je Mio. € (für die Anzeige). */
  mwPerMio: number;
  regions: string[];
  names: string[];
  text: string;
}

export const INFRA: Record<InfraKind, InfraDef> = {
  wind: {
    kind: "wind",
    label: "Windpark",
    price: [10_000_000, 120_000_000],
    yield: [0.075, 0.085],
    weather: 0.12,
    merchant: 0.4,
    outage: 0.008,
    index: 0,
    aging: 0.015,
    rateSens: 0.05,
    mwPerMio: 0.6,
    regions: ["Ostfriesland", "Uckermark", "Nordsee-Küste", "Eifel", "Schleswig-Holstein"],
    names: ["Windpark", "Bürgerwindpark", "Windfeld"],
    text: "Turbinen mit fester Einspeisevergütung für einen Teil des Stroms, der Rest zum Marktpreis. Gute Windjahre bringen viel, schwache wenig. Die Anlagen altern.",
  },
  solar: {
    kind: "solar",
    label: "Solarpark",
    price: [10_000_000, 80_000_000],
    yield: [0.065, 0.075],
    weather: 0.05,
    merchant: 0.3,
    outage: 0.004,
    index: 0,
    aging: 0.015,
    rateSens: 0.05,
    mwPerMio: 1.1,
    regions: ["Brandenburg", "Niederbayern", "Sachsen-Anhalt", "Andalusien", "Mecklenburg"],
    names: ["Solarpark", "Photovoltaikpark", "Sonnenfeld"],
    text: "Module auf einer Freifläche. Die Sonne schwankt weniger als der Wind, der Ertrag ist ruhiger und etwas kleiner.",
  },
  rechenzentrum: {
    kind: "rechenzentrum",
    label: "Rechenzentrum",
    price: [30_000_000, 150_000_000],
    yield: [0.05, 0.058],
    weather: 0,
    merchant: 0,
    outage: 0.003,
    index: 0.02,
    aging: 0,
    rateSens: 0.07,
    mwPerMio: 0.15,
    regions: ["Frankfurt", "Berlin", "Amsterdam", "Zürich", "München"],
    names: ["Rechenzentrum", "Datacenter", "Serverpark"],
    text: "Strom, Kühlung und Fläche für Server, vermietet mit indexierter Miete. Ein großer Kunde trägt den Großteil. Zieht er aus, bricht der Ertrag ein.",
  },
};

export const INFRA_KINDS: InfraKind[] = ["wind", "solar", "rechenzentrum"];

/**
 * Richtwerte für die Seite: Rendite im Jahr über zehn Jahre, ohne Kredit, vor Steuer und nach Steuer
 * in einer Familienholding (Aktien: privat mit Abgeltungsteuer). Aus einer Rechnung mit den Funktionen
 * dieses Spiels, 150 Pfade je Klasse, Start an verschiedenen Stellen im Zinszyklus, Marktklima wie im Spiel.
 * Ändern sich die Parameter, die Rechnung wiederholen.
 */
export const RETURN_GUIDE: { label: string; pre: number; post: number; spread: string }[] = [
  { label: "Logistikpark", pre: 0.056, post: 0.048, spread: "ruhig" },
  { label: "Büroturm", pre: 0.056, post: 0.048, spread: "ruhig, Ankerrisiko" },
  { label: "Hotel", pre: 0.064, post: 0.055, spread: "ruhig, Pächterrisiko" },
  { label: "Shoppingcenter", pre: 0.058, post: 0.05, spread: "Einzelhandelskrisen" },
  { label: "Stadtquartier", pre: 0.055, post: 0.047, spread: "sehr ruhig" },
  { label: "Windpark", pre: 0.066, post: 0.049, spread: "Windjahre" },
  { label: "Solarpark", pre: 0.056, post: 0.041, spread: "ruhig" },
  { label: "Rechenzentrum", pre: 0.07, post: 0.053, spread: "Großkunde" },
  { label: "Private Credit (Mix)", pre: 0.075, post: 0.052, spread: "Ausfälle bis Totalverlust" },
  { label: "Dividenden-Aktien", pre: 0.073, post: 0.056, spread: "starke Schwankung" },
  { label: "Tech-Index", pre: 0.088, post: 0.069, spread: "sehr starke Schwankung" },
];
const DC_CUSTOMERS = ["Wolkenwerk Cloud", "Datenstrom AG", "Nordlicht Computing", "Hyperscale Europa"];

// ---------------------------------------------------------------------------
// Private Credit
// ---------------------------------------------------------------------------

export interface GradeDef {
  rate: [number, number];
  /** Ausfallwahrscheinlichkeit im Jahr bei ruhigem Markt. */
  pd: number;
  label: string;
}

export const CREDIT_GRADES: Record<CreditGrade, GradeDef> = {
  A: { rate: [0.07, 0.08], pd: 0.01, label: "A (solide)" },
  B: { rate: [0.08, 0.095], pd: 0.025, label: "B (ordentlich)" },
  C: { rate: [0.095, 0.11], pd: 0.045, label: "C (angespannt)" },
  D: { rate: [0.11, 0.12], pd: 0.08, label: "D (riskant)" },
};
export const CREDIT_REGIME: Record<Regime, number> = { boom: 0.7, normal: 1, weak: 1.6, crash: 2.5 };

interface CollateralDef {
  label: string;
  cover: [number, number];
  quote: [number, number];
}

const COLLATERAL: Record<CreditKind, CollateralDef[]> = {
  mittelstand: [
    { label: "Grundschuld auf das Betriebsgrundstück", cover: [1.1, 1.5], quote: [0.6, 0.75] },
    { label: "Sicherungsübereignung der Maschinen", cover: [1, 1.4], quote: [0.35, 0.5] },
    { label: "Verpfändung der Geschäftsanteile", cover: [1.2, 2], quote: [0.2, 0.35] },
    { label: "Globalzession der Kundenforderungen", cover: [1, 1.3], quote: [0.3, 0.45] },
  ],
  projekt: [
    { label: "Erstrangige Grundschuld auf das Projektgrundstück", cover: [1.1, 1.4], quote: [0.55, 0.7] },
    { label: "Nachrangige Grundschuld (Mezzanine)", cover: [1, 1.2], quote: [0.25, 0.4] },
  ],
};

const BORROWERS: Record<CreditKind, { names: string[]; purposes: string[]; label: string }> = {
  mittelstand: {
    label: "Mittelstand",
    names: ["Maschinenbau Hertel GmbH", "Brauerei Seidl KG", "Kunststofftechnik Brandt GmbH", "Autohaus-Gruppe Lorenz", "Druckerei Albers GmbH", "Pflegedienste Sonnenhof GmbH", "Metallbau Kranz & Söhne"],
    purposes: ["Wachstumsfinanzierung", "Nachfolgefinanzierung", "Zukauf eines Wettbewerbers", "Neue Produktionslinie"],
  },
  projekt: {
    label: "Projektentwickler",
    names: ["Quartiersentwicklung Hafenkante GmbH", "Wohnbau Nord Projekt 7 GmbH", "Gewerbepark Süd Entwicklungs GmbH", "Stadtvillen am Fluss GmbH"],
    purposes: ["Bauzwischenfinanzierung", "Grundstücksankauf", "Fertigstellung eines Wohnprojekts"],
  },
};
export const CREDIT_KIND_LABEL: Record<CreditKind, string> = { mittelstand: BORROWERS.mittelstand.label, projekt: BORROWERS.projekt.label };

/** What reaches the lender from the collateral if the borrower fails: cover × quote, at most the loan. */
export const recoveryOf = (c: Pick<CreditLoan, "cover" | "quote">) => Math.min(1, c.cover * c.quote);

/** Expected loss per year: default chance × share lost. */
export const expectedLoss = (c: Pick<CreditLoan, "grade" | "cover" | "quote">) => CREDIT_GRADES[c.grade].pd * (1 - recoveryOf(c));

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

function emptyAlt(): AltState {
  return { infraOffers: [], creditOffers: [], offersMonth: 0, infra: [], credits: [], record: { infraBought: 0, infraSold: 0, loans: 0, repaid: 0, defaults: 0, losses: 0 } };
}

export function altOf(state: GameState): AltState {
  state.wealth = state.wealth ?? {};
  if (!state.wealth.alt) state.wealth.alt = emptyAlt();
  return state.wealth.alt;
}

export function altRead(state: GameState): AltState {
  return state.wealth?.alt ?? emptyAlt();
}

// ---------------------------------------------------------------------------
// Markt: Strompreis, Wetter, Bewertung
// ---------------------------------------------------------------------------

const powerCache = new Map<string, number>();

/** Strompreis-Index (1 = Niveau beim Spielstart): schwankt um 1 und kehrt dorthin zurück, aus dem Seed. */
export function powerIndex(seed: number, month: number): number {
  const key = `${seed}|${month}`;
  const hit = powerCache.get(key);
  if (hit !== undefined) return hit;
  let x = 1;
  for (let m = 1; m <= month; m++) {
    const r = netRandom(seed, `power|${m}`);
    x = Math.max(0.5, Math.min(1.8, x + 0.08 * (1 - x) + (r() + r() + r() - 1.5) * 0.06));
  }
  if (powerCache.size > 5_000) powerCache.clear();
  powerCache.set(key, x);
  return x;
}

/** Wind- oder Sonnenjahr einer Anlage: um 1, mit der Streuung der Art. */
export function weatherYear(seed: number, s: Pick<InfraStake, "id" | "kind">, month: number): number {
  const def = INFRA[s.kind];
  if (def.weather === 0) return 1;
  const r = netRandom(seed, `infra|wx|${s.id}|${taxYearOf(month)}`);
  const z = (r() + r() + r() - 1.5) * 2;
  return Math.max(0.7, Math.min(1.3, 1 + z * def.weather));
}

/** Share of the income that is earned on the market price (the rest is a fixed tariff or a fixed rent). */
const priceFactor = (def: InfraDef, power: number) => 1 - def.merchant + def.merchant * power;

/** Market value of a stake: power price, rates since purchase, aging, a missing customer. */
export function infraValue(state: GameState, s: InfraStake, month = state.month): number {
  const def = INFRA[s.kind];
  const years = Math.max(0, month - s.bought) / 12;
  const rate = Math.max(0.5, 1 - def.rateSens * (marketRate(month) - s.rate0) * 100);
  const index = Math.pow(1 + def.index, years);
  const customer = s.customer && !(s.vacantUntil !== undefined && s.vacantUntil >= month) ? 1 : 1 - (s.customer?.share ?? 0) * 0.6;
  const aging = Math.max(0.3, 1 - def.aging * years);
  const power = priceFactor(def, powerIndex(state.seed, month)) / priceFactor(def, s.power0);
  return Math.round(s.price * power * rate * index * customer * aging);
}

/** What a loan is worth: the amount while it is served, the expected recovery after a default. */
export function creditValue(c: CreditLoan): number {
  return c.workout !== undefined ? Math.round(c.amount * recoveryOf(c)) : c.amount;
}

export interface AltTotals {
  infraValue: number;
  creditValue: number;
  total: number;
  /** Erträge im Monat: letzte Ausschüttungen plus laufende Zinsen. */
  incomeMonth: number;
  count: number;
}

/** Infrastructure and private credit, optionally only what one owner holds ("p" = privat). */
export function altTotals(state: GameState, owner?: string): AltTotals {
  const a = state.wealth?.alt;
  if (!a) return { infraValue: 0, creditValue: 0, total: 0, incomeMonth: 0, count: 0 };
  const mine = (o?: string) => owner === undefined || (owner === "p" ? !o : o === owner);
  const infra = a.infra.filter((s) => mine(s.owner));
  const credits = a.credits.filter((c) => mine(c.owner));
  const iv = infra.reduce((sum, s) => sum + infraValue(state, s), 0);
  const cv = credits.reduce((sum, c) => sum + creditValue(c), 0);
  const income = infra.reduce((sum, s) => sum + (s.last ?? 0), 0) + credits.filter((c) => c.workout === undefined).reduce((sum, c) => sum + (c.amount * c.rate) / 12, 0);
  return { infraValue: iv, creditValue: cv, total: iv + cv, incomeMonth: Math.round(income), count: infra.length + credits.length };
}

/** Everything in this module that counts towards the net worth (private and in holdings). */
export function altValue(state: GameState): number {
  return state.wealth?.alt ? altTotals(state).total : 0;
}

// ---------------------------------------------------------------------------
// Angebote
// ---------------------------------------------------------------------------

const between = (r: () => number, [a, b]: [number, number]) => a + r() * (b - a);

export function drawAltOffers(state: GameState, month: number): { infra: InfraOffer[]; credit: CreditOffer[] } {
  const r = netRandom(state.seed, `alt|offers|${month}`);
  const infra: InfraOffer[] = INFRA_KINDS.map((kind, i) => {
    const def = INFRA[kind];
    const price = roundTo(between(r, def.price), 500_000);
    const region = pickOf(r, def.regions);
    const offer: InfraOffer = {
      id: `if${month}-${i}`,
      kind,
      name: `${pickOf(r, def.names)} ${region}`,
      region,
      price,
      // Beim hohen Zins zahlen Käufer für denselben Ertrag weniger, genau wie beim Bestand (infraValue).
      yield: Math.round((between(r, def.yield) / Math.max(0.5, 1 - def.rateSens * (marketRate(month) - RATE_BASE) * 100)) * 10_000) / 10_000,
      mw: Math.max(1, Math.round((price / 1_000_000) * def.mwPerMio)),
      expires: month + 2,
    };
    if (kind === "rechenzentrum") offer.customer = { name: pickOf(r, DC_CUSTOMERS), share: Math.round(between(r, [0.6, 0.8]) * 100) / 100, until: month + 12 * (5 + Math.floor(r() * 6)) - 1 };
    return offer;
  });
  const credit: CreditOffer[] = [0, 1, 2].map((i) => {
    const kind: CreditKind = r() < 0.65 ? "mittelstand" : "projekt";
    const x = r();
    const grade: CreditGrade = x < 0.25 ? "A" : x < 0.6 ? "B" : x < 0.85 ? "C" : "D";
    const col = pickOf(r, COLLATERAL[kind]);
    const b = BORROWERS[kind];
    return {
      id: `pc${month}-${i}`,
      kind,
      borrower: pickOf(r, b.names),
      purpose: pickOf(r, b.purposes),
      amount: roundTo(2_000_000 + Math.pow(r(), 1.6) * 48_000_000, 250_000),
      rate: Math.round(between(r, CREDIT_GRADES[grade].rate) * 1_000) / 1_000,
      months: 12 * (2 + Math.floor(r() * 4)),
      grade,
      collateral: col.label,
      cover: Math.round(between(r, col.cover) * 100) / 100,
      quote: Math.round(between(r, col.quote) * 100) / 100,
      expires: month + 2,
    };
  });
  return { infra, credit };
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

function payerHolding(ctx: Ctx, payer: string | undefined) {
  if (!payer || payer === "p") return undefined;
  const h = holdingList(ctx.state).find((x) => x.id === payer);
  if (!h) ctx.fail("Diese Holding gibt es nicht.");
  return h;
}

function pay(ctx: Ctx, payer: string | undefined, amount: number): string | undefined {
  const h = payerHolding(ctx, payer);
  if (h) {
    if (h.cash < amount) ctx.fail(`Dafür fehlt der ${h.name} Geld: ${eur(amount)} nötig.`);
    h.cash -= amount;
    return h.id;
  }
  if (ctx.state.cash < amount) ctx.fail(`Dafür fehlt dir Geld: ${eur(amount)} nötig.`);
  ctx.state.cash -= amount;
  return undefined;
}

function blocker(ctx: Ctx): void {
  if (!premiumUnlocked(ctx.state, ctx.worth())) ctx.fail(`Große Anlagen bieten dir Banken und Fonds ab ${mio(PREMIUM_WORTH)} Vermögen oder mit Family Office an.`);
}

export function buyInfra(ctx: Ctx, offerId: string, payer?: string): void {
  const { state } = ctx;
  blocker(ctx);
  const alt = altOf(state);
  const o = alt.infraOffers.find((x) => x.id === offerId);
  if (!o || o.expires < state.month) ctx.fail("Diese Beteiligung ist nicht mehr zu haben.");
  const costs = Math.round(o.price * ALT.costs);
  payerHolding(ctx, payer);
  ctx.spend("alt", `Beteiligung ${o.name}`, ALT.days.infra);
  const owner = pay(ctx, payer, o.price + costs);
  const s: InfraStake = {
    id: ctx.id("if"),
    kind: o.kind,
    name: o.name,
    region: o.region,
    price: o.price,
    costs,
    bought: state.month,
    yield: o.yield,
    mw: o.mw,
    rate0: marketRate(state.month),
    power0: powerIndex(state.seed, state.month),
    received: 0,
    ...(o.customer ? { customer: { ...o.customer } } : {}),
    ...(owner ? { owner } : {}),
  };
  alt.infra.push(s);
  alt.infraOffers = alt.infraOffers.filter((x) => x.id !== o.id);
  alt.record.infraBought += 1;
  ctx.lesson("infrastruktur");
  const ownerName = owner ? holdingList(state).find((h) => h.id === owner)!.name : null;
  ctx.mail({
    kind: "system",
    from: "Notariat",
    subject: `Beteiligung: ${o.name}`,
    body:
      `${ownerName ? `Die ${ownerName}` : "Du"} ${ownerName ? "hält" : "hältst"} jetzt ${o.name} (${o.mw} MW) für ${eur(o.price)}, dazu ${eur(costs)} Nebenkosten. ` +
      `Erwartete Ausschüttung im Jahr rund ${eur(o.price * o.yield)} (${(o.yield * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %), je nach ${o.kind === "rechenzentrum" ? "Kunde" : o.kind === "wind" ? "Windjahr und Strompreis" : "Sonnenjahr und Strompreis"}. ` +
      (ownerName
        ? "Die Erträge versteuert die Holding mit Körperschaft- und Gewerbesteuer. Achtung: Eine solche Beteiligung beendet die erweiterte Kürzung für Mieten in dieser Holding."
        : "Privat sind das gewerbliche Einkünfte: Nach Abschreibung versteuerst du den Rest zum persönlichen Satz."),
  });
}

export function sellInfra(ctx: Ctx, stakeId: string): void {
  const { state } = ctx;
  const alt = altOf(state);
  const s = alt.infra.find((x) => x.id === stakeId);
  if (!s) ctx.fail("Diese Beteiligung gehört dir nicht.");
  ctx.spend("alt", `Verkauf ${s.name}`, ALT.days.sell);
  const sale = infraSale(state, s);
  const h = s.owner ? holdingList(state).find((x) => x.id === s.owner) : undefined;
  let tax: number;
  if (h) {
    h.cash += sale.proceeds;
    tax = book(state, h.id, "hinfra", sale.gain);
    h.profit = Math.round(h.profit + sale.gain - tax);
  } else {
    state.cash += sale.proceeds;
    tax = book(state, "p", "infra", sale.gain);
  }
  alt.infra = alt.infra.filter((x) => x.id !== s.id);
  alt.record.infraSold += 1;
  ctx.mail({
    kind: "system",
    from: "Notariat",
    subject: `Verkauft: ${s.name}`,
    body: `Verkauft für ${eur(sale.value)}, Kosten ${eur(sale.costs)}. ${h ? `Die ${h.name} bekommt` : "Du bekommst"} ${eur(sale.proceeds)}. ${sale.gain >= 0 ? `Steuerlich ein Gewinn von ${eur(sale.gain)} (Kaufpreis nach Abschreibung zählt): rund ${eur(tax)} Steuer mit dem Bescheid.` : `Steuerlich ein Verlust von ${eur(-sale.gain)}, er mindert die Steuer.`}`,
  });
}

/** Depreciation taken so far on a stake. */
function afaTaken(s: InfraStake, month: number): number {
  const months = Math.min(ALT.afaYears * 12, Math.max(0, month - s.bought));
  return ((s.price + s.costs) * months) / (ALT.afaYears * 12);
}

export function infraSale(state: GameState, s: InfraStake): { value: number; costs: number; proceeds: number; gain: number } {
  const value = infraValue(state, s);
  const costs = Math.round(value * ALT.saleCosts);
  const proceeds = value - costs;
  return { value, costs, proceeds, gain: Math.round(proceeds - (s.price + s.costs - afaTaken(s, state.month))) };
}

export function giveCredit(ctx: Ctx, offerId: string, payer?: string): void {
  const { state } = ctx;
  blocker(ctx);
  const alt = altOf(state);
  const o = alt.creditOffers.find((x) => x.id === offerId);
  if (!o || o.expires < state.month) ctx.fail("Dieses Darlehen hat schon jemand anderes gegeben.");
  payerHolding(ctx, payer);
  ctx.spend("alt", `Darlehen ${o.borrower}`, ALT.days.credit);
  const owner = pay(ctx, payer, o.amount);
  const c: CreditLoan = {
    id: ctx.id("pc"),
    kind: o.kind,
    borrower: o.borrower,
    purpose: o.purpose,
    amount: o.amount,
    rate: o.rate,
    grade: o.grade,
    collateral: o.collateral,
    cover: o.cover,
    quote: o.quote,
    start: state.month,
    until: state.month + o.months,
    received: 0,
    ...(owner ? { owner } : {}),
  };
  alt.credits.push(c);
  alt.creditOffers = alt.creditOffers.filter((x) => x.id !== o.id);
  alt.record.loans += 1;
  ctx.lesson("private_credit");
  ctx.mail({
    kind: "system",
    from: o.borrower,
    subject: `Darlehen ausgezahlt: ${eur(o.amount)}`,
    body: `${o.borrower} bekommt ${eur(o.amount)} für ${o.purpose}, zu ${(o.rate * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % Zins im Jahr, zurück am Ende von ${monthLabel(c.until)}. Sicherheit: ${o.collateral}. Fällt der Kredit aus, bringt die Verwertung nach etwa ${ALT.workout} Monaten rund ${Math.round(recoveryOf(o) * 100)} % zurück.${owner ? " Die Zinsen versteuert die Holding mit Körperschaft- und Gewerbesteuer." : " Privat kostet der Zins Abgeltungsteuer, die du in der Erklärung angibst."}`,
  });
}

// ---------------------------------------------------------------------------
// Monat
// ---------------------------------------------------------------------------

/** Pays income to the owner and books the tax: privately or in the holding. Returns what reaches your account. */
function credit(state: GameState, owner: string | undefined, cash: number, taxable: number, kinds: ["infra" | "loan", "hinfra" | "hloan"]): number {
  const h = owner ? holdingList(state).find((x) => x.id === owner) : undefined;
  if (h) {
    h.cash += cash;
    const tax = taxable !== 0 ? book(state, h.id, kinds[1], taxable) : 0;
    h.profit = Math.round(h.profit + taxable - tax);
    return 0;
  }
  state.cash += cash;
  if (taxable !== 0) book(state, "p", kinds[0], taxable);
  return cash;
}

/** One month: offers, distributions of the stakes (weather, power price, outages, the big customer), interest, defaults, recoveries. */
export function altMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const { state } = ctx;
  const next = month + 1;
  const open = premiumUnlocked(state, ctx.worth());
  if (!state.wealth?.alt && !open) return;
  const alt = altOf(state);
  if (open && (next % 3 === 1 || alt.offersMonth === 0) && alt.offersMonth !== next) {
    const o = drawAltOffers(state, next);
    alt.infraOffers = o.infra;
    alt.creditOffers = o.credit;
    alt.offersMonth = next;
  }
  alt.infraOffers = alt.infraOffers.filter((o) => o.expires >= next);
  alt.creditOffers = alt.creditOffers.filter((o) => o.expires >= next);
  let privateIncome = 0;
  const regime = state.market.regime;
  for (const s of alt.infra) privateIncome += infraMonth(ctx, s, month, regime, notes);
  const keep: CreditLoan[] = [];
  for (const c of alt.credits) {
    const out = creditMonth(ctx, c, month, regime, notes);
    privateIncome += out.income;
    if (!out.done) keep.push(c);
  }
  alt.credits = keep;
  if (privateIncome !== 0) income.anlagen = Math.round((income.anlagen ?? 0) + privateIncome);
}

function infraMonth(ctx: Ctx, s: InfraStake, month: number, regime: Regime, notes: string[]): number {
  const { state } = ctx;
  const def = INFRA[s.kind];
  const r = netRandom(state.seed, `infra|${s.id}|${month}`);
  if (s.outage === undefined || s.outage < month) {
    if (s.outage !== undefined) delete s.outage;
    if (r() < def.outage) {
      s.outage = month + Math.floor(r() * 3);
      notes.push(`${s.name}: Technikausfall bis ${monthLabel(s.outage)}. Die Versicherung zahlt einen Teil, der Ertrag sinkt deutlich.`);
      ctx.lesson("infrastruktur");
    }
  }
  // The big customer of a data centre: renews or leaves at the end of the contract, or leaves early (own building).
  if (s.customer) {
    if (s.vacantUntil !== undefined && s.vacantUntil < month) {
      s.customer = { name: pickOf(r, DC_CUSTOMERS), share: s.customer.share, until: month + 12 * (5 + Math.floor(r() * 4)) - 1 };
      delete s.vacantUntil;
      notes.push(`${s.name}: ${s.customer.name} mietet die freie Fläche bis ${monthLabel(s.customer.until)}.`);
    } else if (s.vacantUntil === undefined) {
      const leaves = s.customer.until <= month ? r() > 0.7 + (regime === "boom" ? 0.1 : regime === "crash" ? -0.2 : regime === "weak" ? -0.1 : 0) : r() < 0.002;
      if (leaves) {
        s.vacantUntil = month + 9;
        ctx.mail({
          kind: "system",
          from: "Betreiber",
          subject: `${s.customer.name} verlässt ${s.name}`,
          body: `Der große Kunde zieht aus. Etwa ${Math.round(s.customer.share * 100)} % des Ertrags fallen weg, bis der Betreiber in rund neun Monaten neue Mieter gefunden hat. Der Wert der Beteiligung sinkt so lange.`,
        });
        ctx.lesson("infrastruktur");
      } else if (s.customer.until <= month) {
        s.customer = { ...s.customer, until: month + 12 * (5 + Math.floor(r() * 4)) };
        notes.push(`${s.name}: ${s.customer.name} verlängert bis ${monthLabel(s.customer.until)}.`);
      }
    }
  }
  const years = Math.max(0, month - s.bought) / 12;
  const customer = s.customer && s.vacantUntil !== undefined ? 1 - s.customer.share : 1;
  const outage = s.outage !== undefined && s.outage >= month ? 0.3 : 1;
  const cash = ((s.price * s.yield) / 12) * weatherYear(state.seed, s, month) * priceFactor(def, powerIndex(state.seed, month)) * Math.pow(1 + def.index, years) * customer * outage;
  const afa = month - s.bought < ALT.afaYears * 12 ? (s.price + s.costs) / (ALT.afaYears * 12) : 0;
  s.last = Math.round(cash);
  s.received = Math.round(s.received + cash);
  return credit(state, s.owner, cash, cash - afa, ["infra", "hinfra"]);
}

function creditMonth(ctx: Ctx, c: CreditLoan, month: number, regime: Regime, notes: string[]): { income: number; done: boolean } {
  const { state } = ctx;
  const ownerName = c.owner ? holdingList(state).find((h) => h.id === c.owner)?.name : undefined;
  if (c.workout !== undefined) {
    if (c.workout > month) return { income: 0, done: false };
    const r = netRandom(state.seed, `credit|recover|${c.id}`);
    const back = Math.round(Math.min(c.amount, c.amount * recoveryOf(c) * (0.85 + r() * 0.3)));
    const loss = c.amount - back;
    // The principal comes back; the loss reduces the tax (privately in the capital income, in the holding as expense).
    credit(state, c.owner, back, -loss, ["loan", "hloan"]);
    const record = altOf(state).record;
    record.losses += loss;
    notes.push(`${c.borrower}: Verwertung abgeschlossen, ${eur(back)} zurück, ${eur(loss)} Verlust.`);
    ctx.mail({
      kind: "system",
      from: "Insolvenzverwalter",
      subject: `Verwertung abgeschlossen: ${c.borrower}`,
      body: `Aus der Sicherheit (${c.collateral}) kommen ${eur(back)} ${ownerName ? `an die ${ownerName}` : "an dich"} zurück, ${Math.round((back / c.amount) * 100)} % des Darlehens. Der Verlust von ${eur(loss)} mindert die Steuer.`,
    });
    return { income: 0, done: true };
  }
  const r = netRandom(state.seed, `credit|${c.id}|${month}`);
  const rateSens = c.kind === "projekt" ? 1 + 8 * Math.max(0, marketRate(month) - 0.034) : 1;
  const pdMonth = (1 - Math.pow(1 - CREDIT_GRADES[c.grade].pd, 1 / 12)) * CREDIT_REGIME[regime] * rateSens;
  if (r() < pdMonth) {
    c.workout = month + ALT.workout;
    altOf(state).record.defaults += 1;
    notes.push(`${c.borrower} zahlt nicht mehr. Die Sicherheit wird verwertet.`);
    ctx.mail({
      kind: "system",
      from: "Kreditüberwachung",
      subject: `Kreditausfall: ${c.borrower}`,
      body: `${c.borrower} hat die Zinsen nicht gezahlt und Insolvenz angemeldet. Wir verwerten die Sicherheit (${c.collateral}). Erwartet: rund ${Math.round(recoveryOf(c) * 100)} % von ${eur(c.amount)}, in etwa ${ALT.workout} Monaten.`,
    });
    ctx.lesson("private_credit");
    return { income: 0, done: false };
  }
  const interest = (c.amount * c.rate) / 12;
  c.received = Math.round(c.received + interest);
  const got = credit(state, c.owner, interest, interest, ["loan", "hloan"]);
  if (c.until > month) return { income: got, done: false };
  credit(state, c.owner, c.amount, 0, ["loan", "hloan"]);
  altOf(state).record.repaid += 1;
  notes.push(`${c.borrower} hat ${eur(c.amount)} pünktlich zurückgezahlt.`);
  return { income: got, done: true };
}
