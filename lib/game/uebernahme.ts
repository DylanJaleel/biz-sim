import { BOERSE, buchVon, meldeKurs, wertJeAktie, zufall } from "./boerse";
import { alleFirmen, listedOf, listedPrice, type ListedDef } from "./market";
import { eur, type Ctx } from "./mna-core";
import { ankerVon, setPrice, stakePct, verkaufAn, type TenderOffer } from "./stakes";
import type { GameState } from "./types";

// Übernahmen an der Börse, bei denen noch jemand am Tisch sitzt: Fremde bieten
// für eine Firma, an der du Aktien hältst, oder ein Konkurrent überbietet dein
// eigenes Angebot. Seine Schmerzgrenze kennst du nicht, nur sein Verhalten.

export const UEBERNAHME = {
  /** Chance per month that a stranger bids for one of the companies. */
  gebot: 0.05,
  /** You may ask for more from this stake (percent). */
  fordernPct: 3,
  /** With this stake you can stop a bid. */
  blockPct: 25,
  runden: 3,
  schritt: 0.03,
} as const;

export const BIETER: { name: string; art: string; stil: string; gier: number }[] = [
  { name: "Harkort Industries", art: "US-Konzern", stil: "Zahlt viel, wenn die Firma ins eigene Netz passt.", gier: 0.34 },
  { name: "Caldera Partners", art: "Finanzinvestor", stil: "Rechnet kühl und geht, sobald es sich nicht mehr lohnt.", gier: 0.2 },
  { name: "Shenmao Group", art: "Konzern aus Schanghai", stil: "Hat Zeit und bietet gern noch einmal nach.", gier: 0.4 },
  { name: "Vandermeer Holding", art: "Familienholding", stil: "Bietet selten, aber mit Bedacht. Drohungen mag sie nicht.", gier: 0.26 },
  { name: "Nordkap Capital", art: "Staatsfonds", stil: "Zahlt für Ruhe. Offener Streit schreckt ab.", gier: 0.3 },
];

export interface Gebot {
  listedId: string;
  bieter: string;
  preis: number;
  /** Hidden: more than this the bidder never pays. */
  limit: number;
  month: number;
  vorher: number;
  /** You asked for more. */
  gefordert?: boolean;
}

export interface Gegenbieter {
  name: string;
  preis: number;
  limit: number;
  runde: number;
}

const runden = (n: number) => Math.round(n * 100) / 100;
const price2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** A bidder's pain limit: a premium on what the business is worth, or on the price if that is higher. */
function limitFuer(state: GameState, d: ListedDef, gier: number, r: () => number): number {
  const basis = wertJeAktie(state.market, d) * 0.6 + listedPrice(state.market, d.id) * 0.4;
  return runden(basis * (1.08 + gier * (0.5 + r())));
}

// ---------------------------------------------------------------------------
// Fremde bieten
// ---------------------------------------------------------------------------

export function gebotStarten(ctx: Ctx, d: ListedDef, month: number, r: () => number): void {
  const { state } = ctx;
  const m = state.market;
  const b = BIETER[Math.floor(r() * BIETER.length) % BIETER.length]!;
  const vorher = listedPrice(m, d.id);
  const preis = runden(vorher * (1.18 + r() * 0.16));
  const limit = Math.max(runden(preis * 1.01), limitFuer(state, d, b.gier, r));
  m.gebot = { listedId: d.id, bieter: b.name, preis, limit, month: month + 1, vorher };
  m.buecher = { ...(m.buecher ?? {}), [d.id]: { ...buchVon(m, d), gebot: month + 1 } };
  setPrice(m, d.id, preis * 0.97);
  const text = `${b.name} (${b.art}) bietet ${price2(preis)} je Aktie, ${Math.round((preis / vorher - 1) * 100)} % über dem letzten Kurs.`;
  meldeKurs(m, { month, id: d.id, art: "gebot", titel: `Kaufangebot für ${d.name}`, text, sprung: (preis * 0.97) / vorher - 1 });
  const pct = stakePct(m.stakes?.[d.id], d);
  if (pct <= 0) return;
  ctx.mail({
    kind: "news",
    from: b.name,
    subject: `Angebot für Ihre Aktien an ${d.name}`,
    body: `${text} Für Ihre ${pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % sind das ${eur(m.stakes![d.id]!.shares * preis)}. Sie haben bis zum Monatsende Zeit. ${b.stil}`,
    listedId: d.id,
  });
}

export type GebotAction = { type: "gebot"; move: "annehmen" | "fordern" };

/** Chance that asking for more works: more shares, more weight. */
export function forderChance(state: GameState, g: Gebot): number {
  const d = listedOf(g.listedId, state.market)!;
  return Math.min(0.85, 0.3 + stakePct(state.market.stakes?.[g.listedId], d) / 45);
}

export function playGebot(ctx: Ctx, a: GebotAction): void {
  const { state } = ctx;
  const m = state.market;
  const g = m.gebot;
  if (!g) return ctx.fail("Dieses Angebot gibt es nicht mehr.");
  const d = listedOf(g.listedId, m)!;
  const st = m.stakes?.[d.id];
  if (!st || st.shares <= 0) return ctx.fail("Du hältst keine Aktien dieser Firma.");
  if (a.move === "annehmen") {
    if (st.lock && st.lock > state.month) ctx.fail("Deine Aktien sind nach dem Börsengang noch gesperrt.");
    verkaufAn(ctx, d, st, st.shares, g.preis);
    return;
  }
  if (g.gefordert) ctx.fail("Du hast schon mehr verlangt. Jetzt wartest du auf die Antwort.");
  if (stakePct(st, d) < UEBERNAHME.fordernPct) ctx.fail(`Mit weniger als ${UEBERNAHME.fordernPct} % hört dir niemand zu.`);
  ctx.spend("stake", `Mehr Geld von ${g.bieter} verlangen`, 1);
  m.gebot = { ...g, gefordert: true };
}

/** Month end: the bidder answers, wins or walks away. */
export function gebotMonat(ctx: Ctx, month: number, notes: string[]): void {
  const { state } = ctx;
  const m = state.market;
  const g = m.gebot;
  const r = zufall(state.seed, `gebot|${month}`);
  if (!g) {
    if (m.tender || r() >= UEBERNAHME.gebot) return;
    // Cheap companies attract bidders; someone who already bid lately stays away.
    const ziele = alleFirmen(m)
      .filter((d) => stakePct(m.stakes?.[d.id], d) < 50 && !ankerVon(m, d.id) && month - (buchVon(m, d).gebot ?? -99) >= 24)
      .map((d) => ({ d, w: Math.max(0.2, wertJeAktie(m, d) / listedPrice(m, d.id)) ** 3 * ((m.stakes?.[d.id]?.shares ?? 0) > 0 ? 3 : 1) }));
    let x = r() * ziele.reduce((n, z) => n + z.w, 0);
    const ziel = ziele.find((z) => (x -= z.w) <= 0);
    if (ziel) gebotStarten(ctx, ziel.d, month, r);
    return;
  }
  if (g.month > month) return;
  const d = listedOf(g.listedId, m)!;
  const st = m.stakes?.[d.id];
  const pct = stakePct(st, d);
  const dabei = pct > 0;
  const brief = (subject: string, body: string) => {
    notes.push(`${d.name}: ${body}`);
    ctx.mail({ kind: "news", from: g.bieter, subject, body, listedId: d.id });
  };
  if (g.gefordert && dabei) {
    if (r() < forderChance(state, g) && g.limit > g.preis * 1.02) {
      const preis = runden(Math.min(g.limit, g.preis * (1.06 + r() * 0.08)));
      m.gebot = { ...g, preis, month: month + 1, gefordert: preis >= g.limit };
      setPrice(m, d.id, preis * 0.98);
      brief(`${d.name}: Wir legen nach`, `${g.bieter} erhöht auf ${price2(preis)} je Aktie.${preis >= g.limit ? " Mehr gibt es nicht, sagt der Verhandlungsführer, und er klingt, als meint er es so." : ""}`);
      return;
    }
    if (r() < 0.45) {
      delete m.gebot;
      setPrice(m, d.id, g.vorher * 1.02);
      brief(`${d.name}: Wir ziehen uns zurück`, `Deine Forderung war ${g.bieter} zu hoch. Das Angebot ist vom Tisch, der Kurs fällt fast auf den alten Stand.`);
      return;
    }
  }
  delete m.gebot;
  const klappt = pct >= UEBERNAHME.blockPct ? 0.1 : pct >= 10 ? 0.6 : 0.85;
  if (r() < klappt) {
    m.anker = { ...(m.anker ?? {}), [d.id]: { name: g.bieter, pct: Math.round(Math.min(62, 95 - pct)) } };
    setPrice(m, d.id, g.preis);
    meldeKurs(m, { month, id: d.id, art: "gebot", titel: `${g.bieter} übernimmt ${d.name}`, text: `Die Mehrheit der Aktionäre hat zu ${price2(g.preis)} verkauft.`, sprung: 0 });
    if (dabei) brief(`${d.name}: Übernahme gelungen`, `${g.bieter} hat jetzt die Mehrheit. Du bist geblieben und hältst ${pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % neben einem Großaktionär, der allein entscheidet.`);
  } else {
    setPrice(m, d.id, g.vorher * 1.03);
    meldeKurs(m, { month, id: d.id, art: "gebot", titel: `Übernahme von ${d.name} geplatzt`, text: `${g.bieter} bekam nicht genug Aktien.`, sprung: (g.vorher * 1.03) / (g.preis * 0.97) - 1 });
    if (dabei) brief(`${d.name}: Übernahme geplatzt`, `${g.bieter} bekam nicht genug Aktien${pct >= UEBERNAHME.blockPct ? ", weil dein Paket fehlte" : ""}. Der Kurs fällt fast auf den alten Stand.`);
  }
}

// ---------------------------------------------------------------------------
// Jemand überbietet dich
// ---------------------------------------------------------------------------

/** A stingy offer for a cheap company calls others in. */
export function gegenChance(state: GameState, o: TenderOffer): number {
  const d = listedOf(o.listedId, state.market)!;
  const luft = wertJeAktie(state.market, d) / o.price - 1;
  return Math.min(0.7, Math.max(0.05, 0.42 - o.premium * 1.1 + luft * 0.6));
}

/**
 * Month end of your own offer. Returns true when the offer goes into another
 * month because someone bids against you, or when you lost it.
 */
export function gegengebot(ctx: Ctx, month: number, notes: string[]): boolean {
  const { state } = ctx;
  const m = state.market;
  const o = m.tender!;
  const d = listedOf(o.listedId, m);
  if (!d) return false;
  const r = zufall(state.seed, `gegen|${d.id}|${month}`);
  const brief = (subject: string, body: string) => {
    notes.push(body);
    ctx.mail({ kind: "news", from: "Assistenz", subject, body, listedId: d.id });
  };
  if (!o.gegen) {
    if (ankerVon(m, d.id) && ankerVon(m, d.id)!.pct >= 50) return false;
    if (r() >= gegenChance(state, o)) return false;
    const b = BIETER[Math.floor(r() * BIETER.length) % BIETER.length]!;
    const preis = runden(o.price * (1.03 + r() * 0.05));
    const limit = Math.max(preis, limitFuer(state, d, b.gier, r));
    m.tender = { ...o, month: month + 1, gegen: { name: b.name, preis, limit, runde: 1 } };
    setPrice(m, d.id, preis * 0.99);
    meldeKurs(m, { month, id: d.id, art: "gebot", titel: `Bietergefecht um ${d.name}`, text: `${b.name} überbietet dich mit ${price2(preis)} je Aktie.`, sprung: 0 });
    brief(
      `${d.name}: ${b.name} überbietet dich`,
      `${b.name} (${b.art}) bietet ${price2(preis)} je Aktie, du ${price2(o.price)}. ${b.stil} Du kannst bis Monatsende erhöhen, dein Paket an ${b.name} verkaufen oder aussteigen und deine Aktien behalten.`,
    );
    return true;
  }
  const g = o.gegen;
  if (o.price > g.preis) {
    const antwort = runden(o.price * (1 + UEBERNAHME.schritt + r() * 0.02));
    if (g.runde < UEBERNAHME.runden && antwort <= g.limit) {
      m.tender = { ...o, month: month + 1, gegen: { ...g, preis: antwort, runde: g.runde + 1 } };
      setPrice(m, d.id, antwort * 0.99);
      brief(`${d.name}: ${g.name} geht mit`, `${g.name} erhöht auf ${price2(antwort)}. ${antwort > g.limit * 0.97 ? "Die Antwort kam erst am letzten Tag, und der Aufschlag war klein. Viel Luft ist da nicht mehr." : "Die Antwort kam nach zwei Stunden. Das klingt nach vollen Kassen."}`);
      return true;
    }
    meldeKurs(m, { month, id: d.id, art: "gebot", titel: `${g.name} steigt aus`, text: `Das Bietergefecht um ${d.name} ist entschieden.`, sprung: 0 });
    notes.push(`${g.name} steigt aus dem Bietergefecht um ${d.name} aus. Dein Angebot zu ${price2(o.price)} gilt.`);
    return false;
  }
  verloren(ctx, d, g, month);
  brief(`${d.name} geht an ${g.name}`, `Du hast nicht erhöht. ${g.name} bekommt die Mehrheit zu ${price2(g.preis)} je Aktie. Deine Aktien behältst du, das Sagen hat jetzt ein anderer.`);
  return true;
}

export function verloren(ctx: Ctx, d: ListedDef, g: Gegenbieter, month: number): void {
  const m = ctx.state.market;
  delete m.tender;
  const pct = stakePct(m.stakes?.[d.id], d);
  m.anker = { ...(m.anker ?? {}), [d.id]: { name: g.name, pct: Math.round(Math.min(62, 95 - pct)) } };
  setPrice(m, d.id, g.preis);
  meldeKurs(m, { month, id: d.id, art: "gebot", titel: `${g.name} übernimmt ${d.name}`, text: `Zu ${price2(g.preis)} je Aktie, nach einem Bietergefecht.`, sprung: 0 });
}

export const paketPreis = (price: number) => price * (1 - BOERSE.paketAbschlag);
