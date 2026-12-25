import { hole } from "./anteile";
import { monthLabel } from "./config";
import { mnaRandom } from "./lbo";
import { between, eur, mio, roundTo, type Ctx } from "./mna-core";
import { buyerReasons } from "./grossdeals";
import { debtService } from "./lbo";
import { abrechnenVon } from "./scout";
import { applyDelta, runwayMonths } from "./sim";
import { holdingsOf } from "./tax";
import type { ExitOffer, GameState, Startup } from "./types";
import { saleValue } from "./venture";

// Jemand will eine deiner Firmen kaufen. Ein bis drei Käufer, jeder mit eigenem
// Grund, eigenen Bedingungen und begrenzter Geduld. Drei Schritte: Gespräch,
// Prüfung, Vertrag. Was du verschweigst, kann später teuer werden.

export type KaeuferArt = "konkurrent" | "konzern" | "fonds" | "fuehrung";
export type Hebel = "preis" | "sofort" | "behalten" | "jobs";

export interface Kaeufer {
  id: string;
  name: string;
  art: KaeuferArt;
  grund: string;
  /** Woher ihr euch kennt. */
  vorher?: string;
  preis: number;
  /** Teil des Preises, der sofort fließt (0 bis 1). */
  sofort: number;
  /** Was für den Rest erreicht werden muss, und wie wahrscheinlich das ist. */
  ziel?: string;
  chance?: number;
  /** Prozent der Firma, die du behältst. */
  behalten: number;
  jobs: boolean;
  geduld: number;
  start: number;
  zug: Hebel[];
  /** Letzte Antwort. */
  sagt?: string;
  weg?: boolean;
}

export interface Fund {
  id: string;
  titel: string;
  text: string;
  /** Preisabzug, wenn die Käufer es selbst finden. */
  abzug: number;
  stand?: "offen" | "gefunden" | "verborgen";
}

export interface Nachlauf {
  id: string;
  art: "ziel" | "rest" | "haftung" | "standort";
  firma: string;
  kaeufer: string;
  betrag: number;
  due: number;
  chance: number;
  von: string;
}

export const KAUFANGEBOT = { preis: 0.05, behalten: 20, zielMonate: 24, restMonate: 36, offenlegen: 0.55, gefunden: 0.6, haftung: 0.35 } as const;

const ART: Record<KaeuferArt, { label: string; sofort: number; geduld: number; preis: number; kostet: Record<Hebel, number> }> = {
  konkurrent: { label: "Konkurrent", sofort: 1, geduld: 3, preis: 1.04, kostet: { preis: 1, sofort: 1, behalten: 2, jobs: 2 } },
  konzern: { label: "Konzern", sofort: 0.85, geduld: 3, preis: 1, kostet: { preis: 1, sofort: 1, behalten: 2, jobs: 1 } },
  fonds: { label: "Finanzinvestor", sofort: 0.8, geduld: 3, preis: 0.97, kostet: { preis: 2, sofort: 2, behalten: 1, jobs: 1 } },
  fuehrung: { label: "Eigene Führung", sofort: 0.6, geduld: 4, preis: 0.9, kostet: { preis: 2, sofort: 3, behalten: 1, jobs: 1 } },
};
export const kaeuferLabel = (a: KaeuferArt): string => ART[a].label;

export const HEBEL: Record<Hebel, { titel: string; text: string }> = {
  preis: { titel: "5 % mehr Preis", text: "Der Kaufpreis steigt um 5 %." },
  sofort: { titel: "Alles sofort zahlen", text: "Kein Teil des Preises hängt mehr an einem Ziel." },
  behalten: { titel: "20 % behalten", text: "Du bekommst weniger Geld heute und verdienst am nächsten Verkauf in drei Jahren mit." },
  jobs: { titel: "Jobs drei Jahre sichern", text: "Niemand wird entlassen, der Standort bleibt. Das merkt sich die Branche." },
};

const SAGT: Record<Hebel, Record<KaeuferArt, string>> = {
  preis: {
    konkurrent: "„Fünf Prozent. Gut. Aber wir wissen beide, was ihr wert seid.“",
    konzern: "„Das kann ich im Vorstand gerade noch vertreten.“",
    fonds: "„Das geht direkt von unserer Rendite ab. Einmal, weil ich die Firma will.“",
    fuehrung: "„Dann nehmen wir privat noch einen Kredit auf. Mehr haben wir nicht.“",
  },
  sofort: {
    konkurrent: "„Einverstanden, wir überweisen am Tag der Unterschrift.“",
    konzern: "„Unser Treasury mag das nicht, aber es geht.“",
    fonds: "„Dann tragen wir das ganze Risiko. Das war jetzt viel verlangt.“",
    fuehrung: "„Dafür müssen wir mit der Bank neu reden. Bitte nicht noch mehr.“",
  },
  behalten: {
    konkurrent: "„Ein Wettbewerber mit einem Fremden am Tisch? Ungern. Aber gut.“",
    konzern: "„Üblich ist das bei uns nicht. Wir machen eine Ausnahme.“",
    fonds: "„Gern. Wer selbst drinbleibt, glaubt an die Firma.“",
    fuehrung: "„Das hilft uns sogar. Dann brauchen wir weniger Kredit.“",
  },
  jobs: {
    konkurrent: "„Ein Teil der Rechnung war, zwei Büros zusammenzulegen. Das ist teuer für uns.“",
    konzern: "„Drei Jahre, schriftlich. Einverstanden.“",
    fonds: "„Solange die Firma wächst, brauchen wir ohnehin alle.“",
    fuehrung: "„Das sind unsere Kollegen. Natürlich.“",
  },
};

const FONDS = ["Alpenblick Private Equity", "Hanse Capital Partners", "Nordkap Buyout Fonds", "Rheintal Capital", "Castell Kapital", "Hohenried Beteiligungen"];
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function artVon(name: string, s: Startup): KaeuferArt {
  if (name === s.names.competitor) return "konkurrent";
  if (FONDS.includes(name) || /Capital|Kapital|Equity|Fonds|Beteiligungen|Invest/.test(name)) return "fonds";
  return "konzern";
}

function zielVon(s: Startup, r: () => number): { ziel: string; chance: number } {
  const g = s.metrics.growth;
  const plus = Math.max(6, Math.round((Math.pow(1 + Math.max(0, g), 24) - 1) * 100 * between(r, 0.6, 0.95)));
  return { ziel: `wenn der Umsatz in zwei Jahren um ${Math.min(300, plus)} % gewachsen ist`, chance: Math.round(Math.min(0.85, Math.max(0.35, 0.5 + (s.metrics.axes.management - 50) / 150 + g * 2 + between(r, -0.08, 0.08))) * 100) / 100 };
}

/** Was eine gründliche Prüfung in dieser Firma heute finden würde. */
export function schwaechen(s: Startup): Fund[] {
  const m = s.metrics;
  const out: Fund[] = [];
  const add = (id: string, titel: string, text: string, abzug: number) => out.push({ id, titel, text, abzug });
  if (m.topCustomer >= 0.25) add("kunde", `${gross(s.names.customer)} macht ${Math.round(m.topCustomer * 100)} % vom Umsatz`, "Der Vertrag lässt sich mit drei Monaten Frist kündigen.", Math.min(0.08, m.topCustomer * 0.16));
  if (m.axes.finance < 50) add("zahlen", "Die Buchhaltung hat Lücken", "Rechnungen aus dem letzten Jahr sind doppelt oder fehlen.", 0.04);
  if (m.morale < 50) add("team", "Zwei Schlüsselleute wollen gehen", "Sie haben schon mit einem Headhunter gesprochen.", 0.05);
  if (m.axes.product < 45) add("technik", "Die Technik ist in die Jahre gekommen", "Eine Erneuerung kostet rund ein Jahr.", 0.05);
  if (runwayMonths(m) < 8) add("kasse", "Das Geld wird knapp", "In wenigen Monaten braucht die Firma neues Kapital.", 0.06);
  if (debtService(s) > 0 && s.lbo?.status !== undefined && s.lbo.status !== "ok") add("bank", "Die Bank sitzt mit am Tisch", "Eine Kreditkennzahl ist gerissen.", 0.06);
  if (m.axes.management < 45) add("leitung", "Alles hängt an einer Person", "Ohne die Geschäftsführung läuft in der Firma wenig.", 0.04);
  return out.sort((a, b) => b.abzug - a.abzug).slice(0, 3);
}

/** Gibt jedem offenen Angebot seine Käufer. Gilt auch für Angebote aus alten Spielständen. */
export function kaeuferPflegen(state: GameState): void {
  for (const o of state.exits) {
    if (o.status !== "open" || o.ipo || o.kaeufer) continue;
    const s = state.startups.find((x) => x.id === o.startupId);
    if (!s || s.status !== "active") continue;
    const r = mnaRandom(state, `kaeufer|${o.id}`);
    const bonus = state.reputation >= 70 ? 1 : 0;
    const gruende = buyerReasons(s);
    const namen = new Set<string>();
    const kaeufer: Kaeufer[] = [];
    const add = (name: string, art: KaeuferArt, preis: number, grund: string, vorher?: string) => {
      if (namen.has(name) || (state.verprellt ?? []).includes(name)) return;
      namen.add(name);
      const a = ART[art];
      kaeufer.push({ id: `k${kaeufer.length + 1}`, name, art, grund, ...(vorher ? { vorher } : {}), preis: roundTo(preis, 10_000), sofort: a.sofort, ...(a.sofort < 1 ? zielVon(s, r) : {}), behalten: 0, jobs: false, geduld: a.geduld + bonus, start: a.geduld + bonus, zug: [] });
    };
    if (o.bids) for (const b of o.bids) add(b.name, artVon(b.name, s), b.price, b.reason);
    else {
      const frueher = state.exits.findLast((e) => e.startupId === s.id && e.id !== o.id && e.buyer === o.buyer);
      add(o.buyer, artVon(o.buyer, s), o.price, o.reason ?? gruende[0]!, frueher ? `Hat schon im ${monthLabel(frueher.month)} ${mio(frueher.price)} geboten` : undefined);
      // Wer hört, dass verkauft wird, meldet sich auch.
      const wert = Math.max(o.price, saleValue(s) * 0.9);
      if (o.price >= 3_000_000 && r() < 0.65) add(s.names.competitor, "konkurrent", wert * between(r, 0.88, 1.03), `Wir treffen uns seit Jahren bei denselben Kunden. Zusammen müssten wir uns nicht mehr unterbieten.`, "Euer größter Konkurrent");
      if (o.price >= 3_000_000 && r() < 0.45) {
        const chef = s.board.find((b) => b.seat === "ceo")!;
        add(`${chef.name} und das Führungsteam`, "fuehrung", wert * between(r, 0.84, 0.95), "Wir haben das aufgebaut. Bevor es an Fremde geht, kaufen wir es selbst.", "Leitet die Firma für dich");
      }
      if (kaeufer.length < 3 && o.price >= 8_000_000 && r() < 0.5) add(FONDS[Math.floor(r() * FONDS.length) % FONDS.length]!, "fonds", wert * between(r, 0.9, 1.04), gruende[1] ?? gruende[0]!);
    }
    if (kaeufer.length === 0) {
      kaeufer.push({ id: "k1", name: o.buyer, art: "konzern", grund: o.reason ?? gruende[0]!, preis: o.price, sofort: 0.85, ...zielVon(s, r), behalten: 0, jobs: false, geduld: 3, start: 3, zug: [] });
    }
    o.kaeufer = kaeufer;
    o.wahl = kaeufer[0]!.id;
    o.phase = "gespraech";
    o.funde = schwaechen(s);
    uebernimm(o);
  }
}

export const gewaehlt = (o: ExitOffer): Kaeufer | undefined => o.kaeufer?.find((k) => k.id === o.wahl);

function uebernimm(o: ExitOffer): void {
  const k = gewaehlt(o);
  if (!k) return;
  if (o.ev && o.price > 0) o.ev = Math.round(o.ev + (k.preis - o.price));
  o.buyer = k.name;
  o.price = k.preis;
  o.reason = k.grund;
}

/** Der Käufer geht. Ist noch ein anderer da, sprichst du mit dem weiter. */
function gehtWeg(ctx: Ctx, o: ExitOffer, s: Startup, text: string): void {
  const k = gewaehlt(o)!;
  k.weg = true;
  k.sagt = text;
  const rest = o.kaeufer!.filter((x) => !x.weg).sort((a, b) => b.preis - a.preis);
  if (rest[0]) {
    o.wahl = rest[0].id;
    o.phase = "gespraech";
    uebernimm(o);
    return;
  }
  o.status = "withdrawn";
  ctx.replace(applyDelta(s, { trust: -4 }));
  ctx.mail({ kind: "exit", from: k.name, subject: `${s.name}: Wir steigen aus`, body: `${text} Damit ist kein Käufer mehr da, die Firma bleibt in deinem Portfolio.`, startupId: s.id, exitId: o.id });
}

export const hebelKostet = (k: Kaeufer, h: Hebel): number => ART[k.art].kostet[h];

export function hebelSperre(k: Kaeufer, h: Hebel): string | null {
  if (h === "sofort" && k.sofort >= 1) return "Zahlt schon alles sofort";
  if (h === "behalten" && k.behalten > 0) return "Schon vereinbart";
  if (h === "jobs" && k.jobs) return "Schon vereinbart";
  if (h === "preis" && k.zug.filter((x) => x === "preis").length >= 2) return "Beim Preis geht nichts mehr";
  return null;
}

export function zieheHebel(ctx: Ctx, o: ExitOffer, s: Startup, h: Hebel, vorOrt: boolean): void {
  const k = gewaehlt(o);
  if (!k || o.phase !== "gespraech") return ctx.fail("Darüber wird nicht mehr verhandelt.");
  const nein = hebelSperre(k, h);
  if (nein) return ctx.fail(`${nein}.`);
  // Wer am Tisch sitzt, hat einmal mehr Kredit.
  if (vorOrt && k.zug.length === 0) {
    k.geduld += 1;
    k.start += 1;
  }
  const kostet = hebelKostet(k, h);
  const r = mnaRandom(ctx.state, `hebel|${o.id}|${k.id}|${k.zug.length}|${h}`);
  k.zug.push(h);
  if (kostet > k.geduld && r() < 0.55) return gehtWeg(ctx, o, s, "„Das war eine Forderung zu viel. Viel Erfolg euch.“");
  k.geduld = Math.max(0, k.geduld - kostet);
  if (h === "preis") k.preis = roundTo(k.preis * (1 + KAUFANGEBOT.preis), 10_000);
  if (h === "sofort") {
    k.sofort = 1;
    delete k.ziel;
    delete k.chance;
  }
  if (h === "behalten") k.behalten = KAUFANGEBOT.behalten;
  if (h === "jobs") k.jobs = true;
  k.sagt = SAGT[h][k.art];
  uebernimm(o);
}

export function waehle(ctx: Ctx, o: ExitOffer, id: string): void {
  const k = o.kaeufer?.find((x) => x.id === id);
  if (!k || k.weg) return ctx.fail("Dieser Käufer ist nicht mehr da.");
  if (o.phase !== "gespraech") return ctx.fail("Die Prüfung läuft schon mit einem Käufer.");
  o.wahl = id;
  uebernimm(o);
}

/** Die Käufer schauen in die Bücher. Offen Gesagtes kostet weniger als Gefundenes. */
export function pruefe(ctx: Ctx, o: ExitOffer, s: Startup, offen: string[]): void {
  const k = gewaehlt(o);
  if (!k || o.phase !== "gespraech") return ctx.fail("Die Prüfung ist schon vorbei.");
  const r = mnaRandom(ctx.state, `pruefung|${o.id}|${k.id}`);
  let ab = 0;
  o.funde = (o.funde ?? []).map((f) => {
    if (offen.includes(f.id)) {
      ab += f.abzug * KAUFANGEBOT.offenlegen;
      return { ...f, stand: "offen" as const };
    }
    if (r() < KAUFANGEBOT.gefunden + (k.art === "fonds" ? 0.12 : 0) + (k.art === "fuehrung" ? 0.4 : 0)) {
      ab += f.abzug * 1.6;
      k.geduld -= 1;
      return { ...f, stand: "gefunden" as const };
    }
    return { ...f, stand: "verborgen" as const };
  });
  const gefunden = o.funde.filter((f) => f.stand === "gefunden");
  k.preis = roundTo(k.preis * (1 - ab), 10_000);
  if (k.geduld < 0) return gehtWeg(ctx, o, s, `„${gefunden[0]!.titel}, und ihr habt nichts gesagt. So machen wir keine Geschäfte.“`);
  k.sagt = gefunden.length > 0 ? `„${gefunden[0]!.titel}. Das hätten wir lieber von euch gehört.“` : ab > 0 ? "„Danke, dass ihr das offen gesagt habt. Damit können wir rechnen.“" : "„Saubere Bücher. Wir können unterschreiben.“";
  o.phase = "vertrag";
  uebernimm(o);
}

export interface Aufteilung {
  jetzt: number;
  spaeter: number;
  rest: number;
}

/** Wie sich dein Erlös auf heute, später und den behaltenen Anteil verteilt. */
export function aufteilung(o: ExitOffer, mine: number): Aufteilung {
  const k = gewaehlt(o);
  if (!k) return { jetzt: mine, spaeter: 0, rest: 0 };
  const rest = Math.round((mine * k.behalten) / 100);
  const verkauft = mine - rest;
  const jetzt = Math.round(verkauft * k.sofort);
  return { jetzt, spaeter: Math.round(verkauft - jetzt), rest };
}

/** Nach der Unterschrift: was in den nächsten Jahren noch kommt. */
export function nachVerkauf(ctx: Ctx, o: ExitOffer, s: Startup, a: Aufteilung, von: string): string {
  const { state } = ctx;
  const k = gewaehlt(o);
  if (!k) return "";
  const list = (state.nachlauf ??= []);
  const neu = (art: Nachlauf["art"], betrag: number, monate: number, chance: number) => list.push({ id: ctx.id("nl"), art, firma: s.name, kaeufer: k.name, betrag, due: state.month + monate, chance, von });
  const texte: string[] = [];
  if (a.spaeter > 0) {
    neu("ziel", a.spaeter, KAUFANGEBOT.zielMonate, k.chance ?? 0.5);
    texte.push(`${eur(a.spaeter)} kommen in zwei Jahren, ${k.ziel}.`);
  }
  if (a.rest > 0) {
    neu("rest", a.rest, KAUFANGEBOT.restMonate, 1);
    texte.push(`Du behältst ${k.behalten} % deiner Anteile, heute ${eur(a.rest)} wert, bis die Firma in etwa drei Jahren weiterverkauft wird.`);
  }
  const verborgen = (o.funde ?? []).filter((f) => f.stand === "verborgen");
  const r = mnaRandom(state, `nachlauf|${o.id}`);
  if (verborgen.length > 0 && r() < KAUFANGEBOT.haftung + 0.1 * (verborgen.length - 1)) neu("haftung", roundTo((a.jetzt + a.spaeter) * verborgen[0]!.abzug * 1.8, 1000), 6 + Math.floor(r() * 8), 1);
  if (k.jobs) {
    ctx.reputation(2);
    texte.push("Die Jobs sind drei Jahre sicher. Das spricht sich herum.");
  } else if (k.art === "konkurrent" && r() < 0.5) neu("standort", 0, 7, 1);
  return texte.length > 0 ? ` ${texte.join(" ")}` : "";
}

export const nachlaufWert = (state: GameState): number => (state.nachlauf ?? []).reduce((n, x) => n + (x.art === "ziel" ? x.betrag * x.chance : x.art === "rest" ? x.betrag : 0), 0);

export function kaufMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const faellig = (state.nachlauf ?? []).filter((x) => x.due <= state.month);
  if (faellig.length === 0) return;
  state.nachlauf = state.nachlauf!.filter((x) => x.due > state.month);
  for (const x of faellig) {
    const r = mnaRandom(state, `faellig|${x.id}`);
    const wohin = holdingsOf(state).find((h) => h.id === x.von)?.name ?? "dein Konto";
    const melde = (subject: string, body: string) => {
      ctx.mail({ kind: "exit", from: x.kaeufer, subject: `${x.firma}: ${subject}`, body });
      notes.push(`${x.firma}: ${body}`);
    };
    if (x.art === "ziel") {
      if (r() < x.chance) {
        abrechnenVon(state, x.von, x.betrag, 0);
        melde("Ziel erreicht, die zweite Zahlung ist da", `Der Umsatz ist gewachsen wie vereinbart. ${eur(x.betrag)} gehen an ${wohin}.`);
      } else melde("Ziel verfehlt", `Der Umsatz blieb unter der Marke im Vertrag. Die spätere Zahlung von ${eur(x.betrag)} entfällt.`);
    } else if (x.art === "rest") {
      const f = 0.45 + Math.pow(r(), 1.4) * 2.6;
      const erloes = roundTo(x.betrag * f, 1000);
      abrechnenVon(state, x.von, erloes, 0);
      melde("Dein behaltener Anteil ist verkauft", `Die Firma ist weiterverkauft. Aus ${eur(x.betrag)} sind ${eur(erloes)} geworden, das Geld geht an ${wohin}.`);
    } else if (x.art === "haftung") {
      hole(state, x.von, x.betrag);
      melde("Wir haben etwas gefunden", `Ihr kanntet das Problem und habt es vor der Unterschrift nicht genannt. Aus der Garantie im Vertrag fordern wir ${eur(x.betrag)} zurück, und bekommen sie.`);
    } else {
      ctx.reputation(-3);
      state.news.unshift({ month: state.month, title: `${x.kaeufer} schließt das Büro von ${x.firma}`, text: "Kurz nach dem Kauf verlieren viele ihre Stelle. In der Stadt fragen sie, warum der Verkäufer nichts vereinbart hat.", startupIds: [] });
      melde("Wir legen die Büros zusammen", "Der Standort schließt zum Quartalsende. Im Vertrag stand dazu nichts. Dein Ruf leidet mit.");
    }
  }
}

/**
 * Monatsende mit offenem Angebot. Wer schon prüft, wartet einen Monat. Wer nur
 * hingehalten wurde, geht, wenn du die Mehrheit hast; sonst entscheiden die anderen.
 */
export function monatsendeAngebot(ctx: Ctx, o: ExitOffer, s: Startup, notes: string[]): "wartet" | "geht" | "abstimmen" {
  if (!o.kaeufer) return "abstimmen";
  const k = gewaehlt(o)!;
  if ((o.phase === "vertrag" || k.zug.length > 0) && !o.verlaengert) {
    o.verlaengert = true;
    notes.push(`${s.name}: ${k.name} wartet noch einen Monat auf deine Entscheidung.`);
    return "wartet";
  }
  if (s.stake <= 50) return "abstimmen";
  o.status = "withdrawn";
  const { state } = ctx;
  state.verprellt = [...(state.verprellt ?? []), k.name].slice(-12);
  const text = `Wir haben auf eine Antwort gewartet. Jetzt kaufen wir woanders, und beim nächsten Mal fragen wir nicht mehr bei dir an.`;
  notes.push(`${s.name}: ${k.name} hat keine Antwort bekommen und zieht weiter.`);
  ctx.mail({ kind: "exit", from: k.name, subject: `${s.name}: Dann eben nicht`, body: text, startupId: s.id, exitId: o.id });
  return "geht";
}
