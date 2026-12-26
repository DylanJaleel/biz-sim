import { addBal, contactDef, contactOf, isContact, netRandom, personOf, ringOpen } from "./network";
import { eur, type Ctx } from "./mna-core";
import { payConsumption, payerCash, sellConsumption, type Payer } from "./consumption";
import type { ConsumptionKind } from "./tax-types";
import { calIndex } from "./tax";
import { hausWeg, ziehtMit } from "./fuhrpark";
import { garageUpkeep } from "./travel";
import { HAEUSER, hatMoebel, hausErloes, hausIn, hausOf, istFest, LEER, moebelOf, umzugTage, wohnRead, wohnWert, type HausId, type WohnState } from "./wohnen";
import type { GameState, IncomeLines } from "./types";
import { rang } from "./ruf";

// Lebensstil: Geld ausgeben mit Wirkung. Yacht (Dinner an Bord), Weingut und
// Rennstall. Wer im Verhältnis zum Vermögen zu viel zeigt, bekommt Presse
// und Ärger in der Familie; Maß zahlt sich aus. Alles Bezahlen läuft über
// payLifestyle (Käufe) und billLifestyle (laufende Kosten): eine Stelle, an der
// später auch die Holding als Zahler angeschlossen werden kann.

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export type YachtId = "motor" | "super";
export type RacingTier = "kunden" | "werk";
export type Vintage = "top" | "gut" | "mittel" | "schwach";
export type HostPlace = "yacht" | "winery";
export type BuyItem = "yacht-motor" | "yacht-super" | "winery" | "racing-kunden" | "racing-werk";
export type SellItem = "yacht" | "winery" | "racing";

export interface YachtState {
  id: YachtId;
  bought: number;
  dinner?: number;
}

export interface WineryState {
  bought: number;
  /** Value of the estate: moves with the vintages. */
  value: number;
  tasting?: number;
  vintages: number;
  tops: number;
  last?: { month: number; quality: Vintage; revenue: number };
}

export interface RacingState {
  tier: RacingTier;
  bought: number;
  races: number;
  wins: number;
  podiums: number;
  seasonWins: number;
  titles: number;
}

export interface LifestyleState {
  /** Visible luxury spending per month (already weighted), last twelve months. */
  lux: { m: number; a: number }[];
  yacht?: YachtState;
  winery?: WineryState;
  racing?: RacingState;
  /** Häuser, Wohnsitz und Möbel (wohnen.ts). */
  wohnen?: WohnState;
  /** Month the press called the player a show-off; cleared when spending calms down. */
  protz?: number;
  /** Month of the last praise for a measured lifestyle. */
  praise?: number;
}

export type LifestyleAction =
  | { type: "lifestyle"; move: "buy"; item: BuyItem; payer?: string }
  | { type: "lifestyle"; move: "sell"; item: SellItem }
  | { type: "lifestyle"; move: "host"; place: HostPlace; contactId: string }
  | { type: "lifestyle"; move: "haus"; id: HausId; payer?: string }
  | { type: "lifestyle"; move: "hausWeg"; id: HausId }
  | { type: "lifestyle"; move: "umzug"; id: HausId | "penthouse" }
  | { type: "lifestyle"; move: "moebel"; id: string };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = (state: GameState, purpose: string) => netRandom(state.seed, `lifestyle|${purpose}`);

export function lifestyleOf(state: GameState): LifestyleState {
  if (!state.lifestyle) state.lifestyle = { lux: [] };
  return state.lifestyle;
}

/** Read-only view for pages and tests: never writes into the state. */
export function lifestyleRead(state: GameState): LifestyleState {
  return state.lifestyle ?? { lux: [] };
}

// ---------------------------------------------------------------------------
// Bezahlen: die eine Stelle für alles Geld dieser Seite
// ---------------------------------------------------------------------------

/** Remembers how much of this month's spending is visible luxury (`show` = its share, 0..1). */
function noteLuxury(state: GameState, amount: number, month = state.month): void {
  if (amount <= 0) return;
  const ls = lifestyleOf(state);
  const entry = ls.lux.find((l) => l.m === month);
  if (entry) entry.a += amount;
  else ls.lux.push({ m: month, a: amount });
  ls.lux = ls.lux.filter((l) => l.m > month - 12);
}

/** True when the payer ("p" or a holding id) cannot cover the amount. A null payer skips the check (the UI offers the choice). */
const short = (state: GameState, payer: Payer | null, amount: number) => payer !== null && payerCash(state, payer) < amount;

/**
 * Pays a purchase of the Lebensstil page: privately ("p") or through a holding (see consumption.ts).
 * `show` is the share that counts as visible luxury for the press (default all of it).
 * `ref` ties the purchase to the item so a later sale pays the proceeds back to the same payer.
 * Throws a rule error when the payer's money is too little.
 */
export function payLifestyle(ctx: Ctx, amount: number, label: string, show = 1, kind: ConsumptionKind = "luxury", payer: Payer = "p", ref = `lux-${kind}-${ctx.state.month}`): void {
  const sum = Math.round(amount);
  if (sum <= 0) return;
  payConsumption(ctx, payer, sum, kind, label, ref);
  noteLuxury(ctx.state, sum * show);
}

/** Books a running cost at the month close (not blocked by an empty account: the overdraft rules apply). */
export function billLifestyle(state: GameState, amount: number, show: number, month: number): void {
  const sum = Math.round(amount);
  if (sum <= 0) return;
  state.cash -= sum;
  noteLuxury(state, sum * show, month);
}

// ---------------------------------------------------------------------------
// Yacht
// ---------------------------------------------------------------------------

export interface YachtDef {
  id: YachtId;
  name: string;
  text: string;
  price: number;
  upkeep: number;
  resale: number;
  reputation: number;
  /** Warmth a dinner on board adds. */
  warmth: number;
  dinner: number;
}

export const YACHTS: Record<YachtId, YachtDef> = {
  motor: {
    id: "motor",
    name: "Motoryacht „Seeschwalbe“",
    text: "18 Meter, Liegeplatz an der Côte d’Azur, Platz für acht Gäste. Ein Abend an Bord öffnet Türen, die im Büro zubleiben.",
    price: 2_800_000,
    upkeep: 14_000,
    resale: 0.65,
    reputation: 50,
    warmth: 22,
    dinner: 6_000,
  },
  super: {
    id: "super",
    name: "Superyacht „Meridian“",
    text: "62 Meter, eigene Crew, Hubschrauberlandeplatz. Wer hier einlädt, wird nicht vergessen. Und beim Thema Protz sicher erwähnt.",
    price: 26_000_000,
    upkeep: 130_000,
    resale: 0.55,
    reputation: 70,
    warmth: 38,
    dinner: 35_000,
  },
};

/** Contacts the player can host: known people from the open rings. */
export function guestsOf(state: GameState): { id: string; name: string; role: string; warmth: number }[] {
  return state.contacts
    .filter((c) => c.met && isContact(c.id) && ringOpen(state, contactDef(c.id).ring))
    .map((c) => {
      const p = personOf(state, c);
      return { id: c.id, name: p.name, role: `${p.role}, ${p.org}`, warmth: c.warmth };
    })
    .sort((a, b) => a.warmth - b.warmth);
}

function host(ctx: Ctx, place: HostPlace, contactId: string): void {
  const state = ctx.state;
  const ls = lifestyleOf(state);
  const yacht = ls.yacht;
  const winery = ls.winery;
  if (place === "yacht" ? !yacht : !winery) ctx.fail(place === "yacht" ? "Dafür brauchst du eine Yacht." : "Dafür brauchst du ein Weingut.");
  if ((place === "yacht" ? yacht!.dinner : winery!.tasting) === state.month) ctx.fail(place === "yacht" ? "Dieses Monat gab es schon ein Dinner an Bord." : "Dieses Monat gab es schon eine Weinprobe.");
  const guest = guestsOf(state).find((g) => g.id === contactId);
  if (!guest) ctx.fail("Diese Person kennst du noch nicht gut genug für eine Einladung.");
  const c = contactOf(state, contactId)!;
  const def = place === "yacht" ? YACHTS[yacht!.id] : null;
  const cost = def ? def.dinner : 3_500;
  ctx.spend("lifestyle", place === "yacht" ? "Dinner an Bord" : "Weinprobe auf dem Gut", 1);
  payLifestyle(ctx, cost, place === "yacht" ? "Dinner an Bord" : "Weinprobe");
  const trait = personOf(state, c).trait;
  const likes = trait === "gesellig" || trait === "kultur";
  const gain = (def ? def.warmth : 16) + (likes ? 5 : 0);
  c.warmth = clamp(Math.round(c.warmth + gain), 0, 100);
  addBal(c, 1);
  if (place === "yacht") yacht!.dinner = state.month;
  else winery!.tasting = state.month;
  ctx.lesson("netzwerk_events");
}

/** Extra warmth at network events for a host with his own wine. */
export function eventWarmthBonus(state: GameState): number {
  return state.lifestyle?.winery ? 3 : 0;
}

// ---------------------------------------------------------------------------
// Rennstall
// ---------------------------------------------------------------------------

export interface RacingDef {
  tier: RacingTier;
  name: string;
  text: string;
  price: number;
  upkeep: number;
  resale: number;
  reputation: number;
  win: number;
  podium: number;
  crash: number;
  damage: number;
  winPay: number;
  podiumPay: number;
  /** Wins in a season for the title. */
  title: number;
}

export const RACING: Record<RacingTier, RacingDef> = {
  kunden: {
    tier: "kunden",
    name: "Kundensport-Team (GT-Klasse)",
    text: "Zwei Wagen, ein Truck, Fahrer auf Zeit. Man fährt mit, siegt selten und lernt, wie teuer Reifen sein können.",
    price: 4_500_000,
    upkeep: 90_000,
    resale: 0.45,
    reputation: 60,
    win: 0.07,
    podium: 0.24,
    crash: 0.05,
    damage: 300_000,
    winPay: 250_000,
    podiumPay: 80_000,
    title: 2,
  },
  werk: {
    tier: "werk",
    name: "Werksteam (Prototypen-Klasse)",
    text: "Eigene Ingenieure, eigener Windkanal. Die Konkurrenz kennt deinen Namen, und die Rechnungen kennen ihn auch.",
    price: 15_000_000,
    upkeep: 330_000,
    resale: 0.45,
    reputation: 70,
    win: 0.17,
    podium: 0.43,
    crash: 0.05,
    damage: 800_000,
    winPay: 900_000,
    podiumPay: 300_000,
    title: 3,
  },
};

function racingMonth(ctx: Ctx, rs: RacingState, month: number, notes: string[]): number {
  const idx = calIndex(month);
  if (idx < 3 || idx > 9) return 0;
  const def = RACING[rs.tier];
  const r = rand(ctx.state, `race|${month}`);
  let cash = 0;
  rs.races += 1;
  const n = idx - 2;
  if (r() < def.crash) {
    cash -= def.damage;
    notes.push(`Rennstall, Lauf ${n} von 7: Ausfall nach Unfall. Reparatur ${eur(def.damage)}.`);
  } else {
    const x = r();
    if (x < def.win) {
      rs.wins += 1;
      rs.seasonWins += 1;
      cash += def.winPay;
      ctx.reputation(1);
      notes.push(`Rennstall, Lauf ${n} von 7: Sieg! Preisgeld und Sponsoren ${eur(def.winPay)}.`);
    } else if (x < def.podium) {
      rs.podiums += 1;
      cash += def.podiumPay;
      notes.push(`Rennstall, Lauf ${n} von 7: Podium. Preisgeld ${eur(def.podiumPay)}.`);
    } else notes.push(`Rennstall, Lauf ${n} von 7: Mittelfeld, keine Punkte von Bedeutung.`);
  }
  if (idx === 9) {
    if (rs.seasonWins >= def.title) {
      rs.titles += 1;
      ctx.reputation(3);
      notes.push(`Rennstall: Meistertitel mit ${rs.seasonWins} Siegen. Die Fachpresse feiert dein Team.`);
    } else notes.push(`Rennstall: Saison beendet mit ${rs.seasonWins} Siegen. Für den Titel waren ${def.title} nötig.`);
    rs.seasonWins = 0;
  }
  return cash;
}

// ---------------------------------------------------------------------------
// Weingut
// ---------------------------------------------------------------------------

export const WINERY = {
  name: "Weingut Falkenhöhe",
  text: "Zwölf Hektar Steillage an der Mosel, ein Keller aus dem 18. Jahrhundert. Wirft wenig ab, aber zur Weinprobe kommt jeder gern.",
  price: 2_400_000,
  upkeep: 9_000,
  reputation: 45,
  /** Revenue in a normal year. */
  harvest: 190_000,
  /** Share of the purchase price the estate is counted at. */
  hold: 0.85,
};

export const VINTAGES: Record<Vintage, { label: string; chance: number; revenue: number; value: number }> = {
  top: { label: "Jahrhundertjahrgang", chance: 0.12, revenue: 2.2, value: 0.04 },
  gut: { label: "guter Jahrgang", chance: 0.48, revenue: 1, value: 0.01 },
  mittel: { label: "mittlerer Jahrgang", chance: 0.28, revenue: 0.6, value: 0 },
  schwach: { label: "schwacher Jahrgang (Frost und Hagel)", chance: 0.12, revenue: 0.2, value: -0.03 },
};

function wineryMonth(ctx: Ctx, w: WineryState, month: number, notes: string[]): number {
  if (calIndex(month) !== 9) return 0;
  const r = rand(ctx.state, `vintage|${month}`);
  let x = r();
  let quality: Vintage = "schwach";
  for (const q of ["top", "gut", "mittel"] as const) {
    if (x < VINTAGES[q].chance) {
      quality = q;
      break;
    }
    x -= VINTAGES[q].chance;
  }
  const v = VINTAGES[quality];
  const revenue = Math.round((WINERY.harvest * v.revenue) / 1000) * 1000;
  w.vintages += 1;
  w.value = Math.round(w.value * (1 + v.value));
  w.last = { month, quality, revenue };
  notes.push(`${WINERY.name}: ${v.label}. Der Verkauf der Lese bringt ${eur(revenue)}.`);
  if (quality === "top") {
    w.tops += 1;
    ctx.reputation(1);
    ctx.mail({ kind: "news", from: "Weinjournal", subject: "Jahrhundertjahrgang auf der Falkenhöhe", body: `Die Kritiker sind begeistert: Der neue Jahrgang vom ${WINERY.name} gehört zu den besten der Region. Dein Name steht plötzlich in der Weinwelt.` });
  }
  return revenue;
}

// ---------------------------------------------------------------------------
// Kaufen und Verkaufen
// ---------------------------------------------------------------------------

/** Why something cannot be bought right now, or null. */
export function buyBlocker(state: GameState, item: BuyItem, payer: Payer | null = "p"): string | null {
  const ls = state.lifestyle;
  const need = (reputation: number, who: string) => (rang(state) < reputation ? `${who} nimmt dich ab ${reputation} Ruf.` : null);
  if (item === "yacht-motor" || item === "yacht-super") {
    const def = YACHTS[item === "yacht-motor" ? "motor" : "super"];
    if (ls?.yacht) return "Du hast schon eine Yacht. Verkaufe sie, bevor du tauschst.";
    return need(def.reputation, "Die Marina") ?? (short(state, payer, def.price) ? "Dafür reicht das Konto nicht." : null);
  }
  if (item === "winery") {
    if (ls?.winery) return "Du hast schon ein Weingut.";
    return need(WINERY.reputation, "Der Winzerverband") ?? (short(state, payer, WINERY.price) ? "Dafür reicht das Konto nicht." : null);
  }
  const def = RACING[item === "racing-kunden" ? "kunden" : "werk"];
  if (ls?.racing) return "Du hast schon einen Rennstall.";
  return need(def.reputation, "Das Fahrerlager") ?? (short(state, payer, def.price) ? "Dafür reicht das Konto nicht." : null);
}

function buy(ctx: Ctx, item: BuyItem, payer: Payer): void {
  const state = ctx.state;
  const why = buyBlocker(state, item, payer);
  if (why) ctx.fail(why);
  const ls = lifestyleOf(state);
  if (item === "yacht-motor" || item === "yacht-super") {
    const def = YACHTS[item === "yacht-motor" ? "motor" : "super"];
    payLifestyle(ctx, def.price, def.name, 1 - def.resale, "yacht", payer, `lux-yacht-${state.month}`);
    ls.yacht = { id: def.id, bought: state.month };
    if (def.id === "super") ctx.reputation(2);
    return;
  }
  if (item === "winery") {
    payLifestyle(ctx, WINERY.price, WINERY.name, 0.15, "luxury", payer, `lux-winery-${state.month}`);
    ls.winery = { bought: state.month, value: Math.round(WINERY.price * WINERY.hold), vintages: 0, tops: 0 };
    return;
  }
  const tier = item === "racing-kunden" ? "kunden" : "werk";
  const def = RACING[tier];
  payLifestyle(ctx, def.price, def.name, 1 - def.resale, "luxury", payer, `lux-racing-${state.month}`);
  ls.racing = { tier, bought: state.month, races: 0, wins: 0, podiums: 0, seasonWins: 0, titles: 0 };
  ctx.reputation(1);
}

function sell(ctx: Ctx, item: SellItem): void {
  const state = ctx.state;
  const ls = lifestyleOf(state);
  if (item === "yacht") {
    if (!ls.yacht) ctx.fail("Du besitzt keine Yacht.");
    sellConsumption(state, `lux-yacht-${ls.yacht!.bought}`, Math.round(YACHTS[ls.yacht!.id].price * YACHTS[ls.yacht!.id].resale));
    delete ls.yacht;
  } else if (item === "winery") {
    if (!ls.winery) ctx.fail("Du besitzt kein Weingut.");
    sellConsumption(state, `lux-winery-${ls.winery!.bought}`, ls.winery!.value);
    delete ls.winery;
  } else {
    if (!ls.racing) ctx.fail("Du besitzt keinen Rennstall.");
    sellConsumption(state, `lux-racing-${ls.racing!.bought}`, Math.round(RACING[ls.racing!.tier].price * RACING[ls.racing!.tier].resale));
    delete ls.racing;
  }
}

// ---------------------------------------------------------------------------
// Häuser und Möbel (Daten in wohnen.ts)
// ---------------------------------------------------------------------------

function wohnOf(state: GameState): WohnState {
  const ls = lifestyleOf(state);
  ls.wohnen ??= structuredClone(LEER);
  return ls.wohnen;
}

export function hausBlocker(state: GameState, id: HausId, payer: Payer | null = "p"): string | null {
  const def = HAEUSER.find((h) => h.id === id);
  if (!def) return "Dieses Haus gibt es nicht zu kaufen.";
  if (wohnRead(state).owned.some((h) => h.id === id)) return "Das Haus gehört dir schon.";
  if (rang(state) < def.ruf) return `Der Makler zeigt es ab ${def.ruf} Ruf.`;
  return short(state, payer, def.preis) ? "Dafür reicht das Konto nicht." : null;
}

function kaufeHaus(ctx: Ctx, id: HausId, payer: Payer): void {
  const why = hausBlocker(ctx.state, id, payer);
  if (why) ctx.fail(why);
  const def = hausOf(id)!;
  payLifestyle(ctx, def.preis, def.name, 0.05, "villa", payer, `villa-${id}`);
  const w = wohnOf(ctx.state);
  w.owned.push({ id, bought: ctx.state.month, paid: def.preis });
  w.lives = id;
  ziehtMit(ctx.state);
}

function verkaufeHaus(ctx: Ctx, id: HausId): void {
  const w = wohnOf(ctx.state);
  const h = w.owned.find((x) => x.id === id);
  if (!h) return ctx.fail("Dieses Haus gehört dir nicht.");
  sellConsumption(ctx.state, `villa-${id}`, hausErloes(h, ctx.state.month));
  w.owned = w.owned.filter((x) => x !== h);
  if (w.lives === id) delete w.lives;
  hausWeg(ctx.state, id);
}

function zieheUm(ctx: Ctx, id: HausId | "penthouse"): void {
  const w = wohnOf(ctx.state);
  if ((w.lives ?? "penthouse") === id) return;
  const tage = umzugTage(w.lives, id);
  if (tage > 0 && (id === "penthouse" || w.owned.some((h) => h.id === id))) ctx.spend("estate", id === "penthouse" ? "Zurück ins Penthouse" : `Reise nach ${hausIn(ctx.state, id)!.name}`, tage);
  if (id === "penthouse") {
    delete w.lives;
    ziehtMit(ctx.state);
    return;
  }
  if (!w.owned.some((h) => h.id === id)) ctx.fail("Dieses Haus gehört dir nicht.");
  w.lives = id;
  ziehtMit(ctx.state);
}

/** Kauft ein Stück, wenn es noch fehlt, und stellt es hin. */
function stelleHin(ctx: Ctx, id: string): void {
  const m = moebelOf(id);
  if (!m) return ctx.fail("Dieses Stück gibt es nicht.");
  const w = wohnOf(ctx.state);
  if (!hatMoebel(w, m)) {
    payLifestyle(ctx, m.preis, m.name);
    w.moebel.push(id);
  }
  w.steht[m.platz] = id;
}

/** Was der Wohnsitz im Lauf des Jahres bewirkt. */
function wohnMonat(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  const def = wohnRead(state).lives && hausIn(state, wohnRead(state).lives!);
  if (!def) return;
  if (def.id === "land" && state.wealth?.dynasty && month % 3 === 0) {
    cohesion(state, 1);
    notes.push(`Familienwochenende auf ${def.name}: Der Zusammenhalt wächst.`);
  }
  if (!istFest(month)) return;
  const gaeste = guestsOf(state)
    .filter((g) => g.warmth < 95)
    .reverse()
    .slice(0, def.fest.gaeste);
  for (const g of gaeste) contactOf(state, g.id)!.warmth = clamp(g.warmth + def.fest.waerme, 0, 100);
  if (def.fest.ruf > 0) ctx.reputation(def.fest.ruf);
  notes.push(`Sommerfest in ${def.name}: ${gaeste.length > 0 ? `${gaeste.map((g) => g.name).join(", ")} feiern mit.` : "Nachbarn und Freunde kommen."}${def.fest.ruf > 0 ? ` Ruf +${def.fest.ruf}.` : ""}`);
}

export function playLifestyle(ctx: Ctx, action: LifestyleAction): void {
  switch (action.move) {
    case "buy":
      return buy(ctx, action.item, action.payer ?? "p");
    case "sell":
      return sell(ctx, action.item);
    case "host":
      return host(ctx, action.place, action.contactId);
    case "haus":
      return kaufeHaus(ctx, action.id, action.payer ?? "p");
    case "hausWeg":
      return verkaufeHaus(ctx, action.id);
    case "umzug":
      return zieheUm(ctx, action.id);
    case "moebel":
      return stelleHin(ctx, action.id);
  }
}

// ---------------------------------------------------------------------------
// Wert und laufende Kosten
// ---------------------------------------------------------------------------

/** What the Lebensstil assets count for in net worth: boat and team at resale. */
export function lifestyleValue(state: GameState): number {
  const ls = state.lifestyle;
  // Auch ohne Haus oder Yacht: Eine Baustelle ist schon etwas wert.
  let sum = wohnWert(state);
  if (!ls) return sum;
  if (ls.yacht) sum += Math.round(YACHTS[ls.yacht.id].price * YACHTS[ls.yacht.id].resale);
  if (ls.winery) sum += ls.winery.value;
  if (ls.racing) sum += Math.round(RACING[ls.racing.tier].price * RACING[ls.racing.tier].resale);
  return sum;
}

export interface CostLine {
  id: string;
  label: string;
  /** Money out per month. */
  amount: number;
  /** Share that counts as visible luxury. */
  show: number;
}

/** The fixed monthly costs of everything owned; prizes and the harvest come on top at the close. */
export function monthlyCosts(state: GameState): CostLine[] {
  const ls = state.lifestyle;
  if (!ls) return [];
  const out: CostLine[] = [];
  if (ls.yacht) out.push({ id: "yacht", label: "Yacht: Crew, Liegeplatz, Wartung", amount: YACHTS[ls.yacht.id].upkeep, show: 1 });
  if (ls.winery) out.push({ id: "winery", label: "Weingut: Kellerei und Lohn", amount: WINERY.upkeep, show: 0.5 });
  for (const h of ls.wohnen?.owned ?? []) {
    const def = hausIn(state, h.id)!;
    out.push({ id: `haus-${h.id}`, label: `${def.name}: Personal, Garten, Heizung`, amount: def.unterhalt, show: 0.3 });
  }
  if (ls.racing) out.push({ id: "racing", label: "Rennstall: Team und Transport", amount: RACING[ls.racing.tier].upkeep, show: 1 });
  return out;
}

// ---------------------------------------------------------------------------
// Protz-Effekt
// ---------------------------------------------------------------------------

/** Share of net worth shown in luxury over the last twelve months above which the press takes notice. */
export const PROTZ_SHARE = 0.06;
/** Between these shares the lifestyle counts as measured. */
export const MEASURED_FROM = 0.008;
export const MEASURED_TO = 0.04;
const PROTZ_MIN = 400_000;
const PRAISE_MIN = 150_000;

export function luxuryYear(state: GameState, month = state.month): number {
  return (state.lifestyle?.lux ?? []).filter((l) => l.m > month - 12 && l.m <= month).reduce((sum, l) => sum + l.a, 0);
}

export type Protz = "none" | "measured" | "high" | "flagged";

/** Where the player stands with the press, for the page. */
export function protzState(state: GameState, worth: number): { level: Protz; share: number; amount: number } {
  const amount = luxuryYear(state);
  const share = worth > 0 ? amount / worth : amount > 0 ? 1 : 0;
  const flagged = state.lifestyle?.protz !== undefined;
  const level: Protz = flagged ? "flagged" : share >= PROTZ_SHARE && amount >= PROTZ_MIN ? "high" : share >= MEASURED_FROM && share <= MEASURED_TO && amount >= PRAISE_MIN ? "measured" : "none";
  return { level, share, amount };
}

function cohesion(state: GameState, delta: number): void {
  const d = state.wealth?.dynasty;
  if (d) d.cohesion = clamp(d.cohesion + delta, 0, 100);
}

function protzCheck(ctx: Ctx, month: number, notes: string[]): void {
  const ls = ctx.state.lifestyle!;
  const worth = ctx.worth();
  const { share, amount } = protzState(ctx.state, worth);
  const high = share >= PROTZ_SHARE && amount >= PROTZ_MIN;
  const family = ctx.state.wealth?.dynasty !== undefined;
  if (high) {
    if (ls.protz === undefined) {
      ls.protz = month;
      ctx.reputation(-3);
      cohesion(ctx.state, -4);
      notes.push(`Presse: „Protz-Investor“. Du hast in zwölf Monaten ${eur(amount)} sichtbar ausgegeben (${Math.round(share * 100)} % deines Vermögens). Ruf −3.`);
      ctx.mail({
        kind: "news",
        from: "Wirtschaftsblatt",
        subject: "Der Protz-Investor",
        body: `Yacht, Rennwagen, Jet: ${eur(amount)} in einem Jahr für sichtbaren Luxus, das sind ${Math.round(share * 100)} % des Vermögens. ${family ? "In der Familie wird der Ton schärfer: Der Zusammenhalt leidet. " : ""}Wer Maß hält, wird weiter ernst genommen. Mehr als etwa ${Math.round(PROTZ_SHARE * 100)} % im Jahr wirkt schnell wie Angeberei.`,
      });
    } else if ((month - ls.protz) % 3 === 0) {
      ctx.reputation(-1);
      cohesion(ctx.state, -2);
      notes.push("Presse: Die Debatte um deinen Lebensstil reißt nicht ab. Ruf −1.");
    }
  } else if (ls.protz !== undefined && share < MEASURED_TO) {
    delete ls.protz;
    notes.push("Presse: Über deinen Lebensstil schreibt niemand mehr. Die Aufregung hat sich gelegt.");
  } else if (ls.protz === undefined && share >= MEASURED_FROM && share <= MEASURED_TO && amount >= PRAISE_MIN && (ls.praise === undefined || month - ls.praise >= 12)) {
    ls.praise = month;
    ctx.reputation(1);
    cohesion(ctx.state, 2);
    notes.push("Presse: Ein Porträt lobt dich als Genussmenschen mit Maß. Ruf +1.");
  }
}

// ---------------------------------------------------------------------------
// Monatsabschluss
// ---------------------------------------------------------------------------

/** Costs, prizes, seasons and the press: once per month close, after the account has moved. */
export function lifestyleMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const state = ctx.state;
  const ls = state.lifestyle;
  if (ls) {
    let net = 0;
    for (const c of monthlyCosts(state)) {
      billLifestyle(state, c.amount, c.show, month);
      net -= c.amount;
    }
    // The cars and the jet are part of what people see.
    noteLuxury(state, garageUpkeep(state), month);
    let prizes = 0;
    if (ls.racing) prizes += racingMonth(ctx, ls.racing, month, notes);
    if (ls.winery) prizes += wineryMonth(ctx, ls.winery, month, notes);
    state.cash += prizes;
    net += prizes;
    if (net !== 0) income.lifestyle = Math.round(net);
    wohnMonat(ctx, month, notes);
    protzCheck(ctx, month, notes);
  }
}

// ---------------------------------------------------------------------------
// Ältere Spielstände: Kunst, Fußballclub und Galas gibt es nicht mehr
// ---------------------------------------------------------------------------

/** Was die Mehrheit an den Vereinen beim Kauf gekostet hat. */
const CLUB_PREIS: Record<string, number> = { elbhafen: 15_800_000, lindenau: 16_760_000, rothenstein: 60_640_000, kaiserbach: 67_780_000 };

/** Pays back in full what art and a club once cost, to whoever paid. Returns the sum, or null when there was nothing. */
export function raeumeLebensstil(state: GameState): number | null {
  const ls = state.lifestyle as (LifestyleState & { art?: { owned: { id: string; paid: number; bought: number }[] }; club?: { id: string; since: number }; gala?: unknown }) | undefined;
  if (!ls || !(ls.art || ls.club || ls.gala)) return null;
  let sum = 0;
  const zurueck = (ref: string, amount: number) => {
    sellConsumption(state, ref, amount);
    sum += amount;
  };
  for (const o of ls.art?.owned ?? []) zurueck(`lux-art-${o.id}-${o.bought}`, o.paid);
  if (ls.club) zurueck(`lux-club-${ls.club.since}`, CLUB_PREIS[ls.club.id] ?? 0);
  delete ls.art;
  delete ls.club;
  delete ls.gala;
  return sum;
}
