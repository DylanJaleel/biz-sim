import { kalenderMonat } from "./config";
import { annualEbitda } from "./ebitda";
import { mnaRandom } from "./lbo";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { bekannter } from "./ruhm";
import { applyDelta } from "./sim";
import type { GameState, Notierung, Startup } from "./types";

// Die großen Indizes: Viermal im Jahr prüft die Börse, wer groß genug ist. Wer aufsteigt, wird von
// Fonds gekauft, die den Index nachbilden; wer zu klein wird, bekommt ein Quartal Zeit.

export type IndexId = "sdax" | "mdax" | "dax" | "stoxx" | "sp500";
export type Botschaft = "wachstum" | "gewinn" | "sicherheit";
export type IndexAction =
  | { type: "indizes"; startupId: string; move: "tag"; botschaft: Botschaft }
  | { type: "indizes"; startupId: string; move: "rueckkauf" }
  | { type: "indizes"; startupId: string; move: "umzug"; weg: "umzug" | "zukauf" };
export interface IndexStand {
  id: IndexId;
  seit: number;
  /** Zu klein geworden: Bis zu dieser Prüfung muss der Wert wieder reichen. */
  warn?: number;
}

export interface IndexDef {
  id: IndexId;
  name: string;
  /** Börsenwert für die Aufnahme, im achten Jahr. Danach wächst die Latte mit dem Markt. */
  ab: number;
  plaetze: number;
  /** So viel mehr zahlt die Börse auf Dauer, und so weit springt der Kurs bei der Aufnahme. */
  bonus: number;
  sprung: number;
  ruhm: number;
  text: string;
}
export const INDIZES: IndexDef[] = [
  { id: "sdax", name: "SDAX", ab: 1e9, plaetze: 70, bonus: 0.04, sprung: 0.04, ruhm: 3, text: "Die 70 größten nach DAX und MDAX. Der Kurs steht jeden Tag in der Zeitung." },
  { id: "mdax", name: "MDAX", ab: 4e9, plaetze: 50, bonus: 0.07, sprung: 0.04, ruhm: 5, text: "50 mittelgroße Firmen. Ab hier kaufen Fonds aus dem Ausland mit." },
  { id: "dax", name: "DAX", ab: 15e9, plaetze: 40, bonus: 0.12, sprung: 0.06, ruhm: 12, text: "Die 40 größten Firmen Deutschlands. Die Tagesschau nennt den Kurs." },
  { id: "stoxx", name: "EURO STOXX 50", ab: 60e9, plaetze: 50, bonus: 0.16, sprung: 0.05, ruhm: 12, text: "Die 50 größten der Eurozone. Im DAX bleibt die Firma trotzdem." },
  { id: "sp500", name: "S&P 500", ab: 20e9, plaetze: 500, bonus: 0.2, sprung: 0.08, ruhm: 15, text: "Die wichtigsten 500 Firmen der USA. Verlangt einen Sitz dort und Gewinn." },
];
const LEITER: IndexId[] = ["sdax", "mdax", "dax", "stoxx"];

export const INDEX = {
  /** Die Latte steigt so viel im Jahr. */
  latte: 0.04,
  /** Erst unter diesem Anteil der Latte wird es eng. */
  unten: 0.85,
  raus: 0.06,
  tag: { pause: 12, gut: 0.06, schlecht: -0.04, tage: 2 },
  rueckkauf: { anteil: 0.05, kurs: 0.05, pause: 6 },
  usa: { ab: 10e9, umzug: 0.02, zukauf: 0.08, umsatz: 0.12 },
} as const;

export const indexDef = (id: IndexId): IndexDef => INDIZES.find((x) => x.id === id)!;
/** Nächste Prüfung: März, Juni, September und Dezember. */
export const istPruefung = (month: number): boolean => kalenderMonat(month) % 3 === 0;
export const naechstePruefung = (month: number): number => {
  let m = month + 1;
  while (!istPruefung(m)) m++;
  return m;
};
export const schwelle = (d: IndexDef, month: number): number => roundTo(d.ab * Math.pow(1 + INDEX.latte, Math.max(0, month - 96) / 12), 1e7);
/** Was die Börse für die Zugehörigkeit auf Dauer mehr zahlt (notiert.ts). */
export const indexBonus = (n: Notierung): number => (n.index ? indexDef(n.index.id).bonus : 0);
const verdient = (s: Startup) => annualEbitda(s.metrics) > 0;
const marge = (s: Startup) => annualEbitda(s.metrics) / Math.max(1, s.metrics.revenue * 12);

/** Der höchste Index, für den die Firma heute groß genug ist. */
export function passend(s: Startup, month: number): IndexDef | null {
  const n = s.notiert;
  if (!n) return null;
  const moeglich = n.sitz === "usa" ? (verdient(s) ? [indexDef("sp500")] : []) : LEITER.map(indexDef);
  return moeglich.filter((d) => n.kurs >= schwelle(d, month)).at(-1) ?? null;
}

// ---------------------------------------------------------------------------
// Jeden Monat
// ---------------------------------------------------------------------------

export function indexMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  if (!istPruefung(state.month)) return;
  for (const s of state.startups.filter((x) => x.notiert && x.status === "active")) pruefe(ctx, s, notes);
}

function pruefe(ctx: Ctx, s: Startup, notes: string[]): void {
  const { state } = ctx;
  const n = s.notiert!;
  const ziel = passend(s, state.month);
  const heute = n.index ? indexDef(n.index.id) : null;
  if (ziel && (!heute || ziel.ab > heute.ab || (ziel.id === "sp500" && heute.id !== "sp500"))) {
    ctx.replace({ ...s, notiert: { ...n, index: { id: ziel.id, seit: state.month }, kurs: roundTo(n.kurs * (1 + ziel.sprung), 10_000), aufschlag: n.aufschlag * (1 + ziel.sprung) } });
    ctx.reputation(ziel.id === "sdax" ? 2 : 4);
    bekannter(ctx, ziel.ruhm, `${s.name} steigt in den ${ziel.name} auf`);
    ctx.lesson("index");
    const text = `${s.name} steigt in den ${ziel.name} auf. Fonds, die den Index nachbilden, müssen jetzt kaufen: Der Kurs springt um ${Math.round(ziel.sprung * 100)} %. ${ziel.text}`;
    notes.push(text);
    state.news.unshift({ month: state.month, title: `${s.name} steigt in den ${ziel.name} auf`, text: `${mio(n.kurs)} Börsenwert, Platz ${platz(ziel, n.kurs, state.month)} von ${ziel.plaetze}.`, startupIds: [s.id] });
    ctx.mail({ kind: "exit", from: "Deutsche Börse, Indexteam", subject: `${s.name}: Willkommen im ${ziel.name}`, body: `${text} Geprüft wird jedes Quartal. Fällt der Wert deutlich unter ${mio(schwelle(ziel, state.month))}, bleibt ein Quartal, um das zu ändern.`, startupId: s.id });
    return;
  }
  if (!heute || !n.index) return;
  const latte = schwelle(heute, state.month);
  const sicher = n.kurs >= latte * INDEX.unten && (heute.id !== "sp500" || n.sitz === "usa");
  if (sicher) {
    if (n.index.warn !== undefined) {
      ctx.replace({ ...s, notiert: { ...n, index: { id: n.index.id, seit: n.index.seit } } });
      notes.push(`${s.name} bleibt im ${heute.name}. Das war knapp.`);
    }
    return;
  }
  if (n.index.warn === undefined) {
    const bis = naechstePruefung(state.month);
    ctx.replace({ ...s, notiert: { ...n, index: { ...n.index, warn: bis } } });
    const text = `${mio(n.kurs)} Börsenwert reichen für den ${heute.name} auf Dauer nicht. Bis zur nächsten Prüfung braucht die Firma mindestens ${mio(latte * INDEX.unten)}, sonst steigt sie ab. Ein Tag mit den großen Fonds oder ein Aktienrückkauf kann helfen.`;
    notes.push(`${s.name}: ${text}`);
    ctx.mail({ kind: "exit", from: "Deutsche Börse, Indexteam", subject: `${s.name}: Der Platz im ${heute.name} wackelt`, body: `${text} Beides findest du auf der Seite der Firma unter „Gesellschafter“.`, startupId: s.id, action: "indizes" });
    return;
  }
  // Abgestiegen: Die Firma fällt dahin, wo sie heute hingehört.
  const neu = ziel ? { id: ziel.id, seit: state.month } : undefined;
  ctx.replace({ ...applyDelta(s, { morale: -4 }), notiert: { ...n, index: neu, kurs: roundTo(n.kurs * (1 - INDEX.raus), 10_000), aufschlag: n.aufschlag * (1 - INDEX.raus) } });
  const text = `${s.name} steigt aus dem ${heute.name} ab${ziel ? ` in den ${ziel.name}` : ""}. Die Indexfonds verkaufen, der Kurs fällt um ${Math.round(INDEX.raus * 100)} %.`;
  notes.push(text);
  state.news.unshift({ month: state.month, title: `${s.name} fliegt aus dem ${heute.name}`, text: "Die Indexfonds müssen verkaufen.", startupIds: [s.id] });
  ctx.mail({ kind: "exit", from: "Deutsche Börse, Indexteam", subject: `${s.name}: Abstieg aus dem ${heute.name}`, body: `${text} Zurück geht es bei jeder Prüfung, sobald der Wert wieder reicht.`, startupId: s.id });
}

// ---------------------------------------------------------------------------
// Was du tun kannst
// ---------------------------------------------------------------------------

const BOTSCHAFT: Record<Botschaft, { label: string; text: string; ok: (s: Startup) => boolean; zahl: (s: Startup) => string }> = {
  wachstum: { label: "Wir wachsen weiter", text: "Fonds rechnen nach, ob das Tempo hält.", ok: (s) => s.metrics.growth >= 0.012, zahl: (s) => `Wachstum heute ${pct(s.metrics.growth)} im Monat` },
  gewinn: { label: "Wir verdienen gutes Geld", text: "Wer Dividenden will, hört hier zu.", ok: (s) => marge(s) >= 0.15, zahl: (s) => `Marge heute ${pct(marge(s))}` },
  sicherheit: { label: "Uns wirft nichts um", text: "Versicherer und Pensionskassen mögen breite Kundschaft und volle Kassen.", ok: (s) => s.metrics.topCustomer <= 0.12 && s.metrics.cash >= s.metrics.opex * 6, zahl: (s) => `Größter Kunde ${pct(s.metrics.topCustomer)}, Kasse für ${Math.min(99, Math.floor(s.metrics.cash / Math.max(1, s.metrics.opex)))} Monate Kosten` },
};
const pct = (v: number) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })}\u00a0%`;

export const tagKosten = (n: Notierung): number => roundTo(Math.min(1_000_000, Math.max(50_000, n.kurs * 0.0002)), 10_000);
export const rueckkaufSumme = (s: Startup): number => {
  const frei = s.capTable.find((h) => h.id === "boerse")?.pct ?? 0;
  return roundTo(Math.max(0, Math.min(s.notiert!.kurs * INDEX.rueckkauf.anteil, s.metrics.cash * 0.5, (s.notiert!.kurs * frei) / 200)), 10_000);
};
const pause = (month: number, war: number | undefined, dauer: number): string | null => (war !== undefined && month - war < dauer ? `Wieder in ${dauer - (month - war)} Monaten` : null);

export function tagSperre(state: GameState, s: Startup): string | null {
  return pause(state.month, s.notiert!.tag, INDEX.tag.pause) ?? (s.metrics.cash < tagKosten(s.notiert!) ? "Dafür fehlt der Firma das Geld" : null);
}
export function rueckkaufSperre(state: GameState, s: Startup): string | null {
  if (s.notiert!.aktivist) return "Erst dem Aktionärsfonds antworten";
  return pause(state.month, s.notiert!.rueckkauf, INDEX.rueckkauf.pause) ?? (rueckkaufSumme(s) < 100_000 ? "Zu wenig Geld in der Kasse der Firma" : null);
}
export function usaSperre(s: Startup, weg: "umzug" | "zukauf"): string | null {
  const n = s.notiert!;
  if (n.kurs < INDEX.usa.ab) return `Lohnt sich ab ${mio(INDEX.usa.ab)} Börsenwert`;
  const kosten = usaKosten(s, weg);
  return s.metrics.cash < kosten ? `Der Firma fehlen ${eur(kosten - s.metrics.cash)}` : null;
}
export const usaKosten = (s: Startup, weg: "umzug" | "zukauf"): number => roundTo(s.notiert!.kurs * INDEX.usa[weg], 100_000);

export function playIndizes(ctx: Ctx, s: Startup, a: IndexAction): void {
  const { state } = ctx;
  const n = s.notiert;
  if (!n || s.status !== "active") return ctx.fail("Die Firma ist nicht an der Börse.");
  if (a.move === "tag") {
    const why = tagSperre(state, s);
    if (why) return ctx.fail(`${why}.`);
    const b = BOTSCHAFT[a.botschaft];
    const ok = b.ok(s);
    const kosten = tagKosten(n);
    ctx.spend("platform", `Tag mit den Fonds: ${s.name}`, INDEX.tag.tage);
    const f = 1 + (ok ? INDEX.tag.gut : INDEX.tag.schlecht);
    ctx.replace({ ...s, metrics: { ...s.metrics, cash: s.metrics.cash - kosten }, notiert: { ...n, tag: state.month, kurs: roundTo(n.kurs * f, 10_000), aufschlag: n.aufschlag * f } });
    ctx.mail({
      kind: "exit",
      from: `${s.name}, Investor Relations`,
      subject: `${s.name}: So lief der Tag mit den Fonds`,
      body: ok
        ? `Achtzig Fonds im Saal, und deine Botschaft „${b.label}“ hielt jeder Nachfrage stand. ${b.zahl(s)}. Der Kurs steigt um ${Math.round(INDEX.tag.gut * 100)} %.`
        : `Die dritte Frage kam von einer Analystin, und danach war es still. „${b.label}“ passt nicht zu den Zahlen: ${b.zahl(s)}. Der Kurs fällt um ${Math.round(-INDEX.tag.schlecht * 100)} %.`,
      startupId: s.id,
    });
    return;
  }
  if (a.move === "rueckkauf") {
    const why = rueckkaufSperre(state, s);
    if (why) return ctx.fail(`${why}.`);
    const geld = rueckkaufSumme(s);
    const weg = (geld / n.kurs) * 100;
    const f = 100 / (100 - weg);
    ctx.spend("platform", `Aktienrückkauf ${s.name}`, 1);
    ctx.replace({
      ...s,
      stake: s.stake * f,
      capTable: s.capTable.map((h) => (h.id === "boerse" ? { ...h, pct: (h.pct - weg) * f } : { ...h, pct: h.pct * f })),
      metrics: { ...s.metrics, cash: s.metrics.cash - geld },
      notiert: { ...n, rueckkauf: state.month, kurs: roundTo(n.kurs * (1 + INDEX.rueckkauf.kurs), 10_000), aufschlag: n.aufschlag * (1 + INDEX.rueckkauf.kurs) },
    });
    return;
  }
  if (n.sitz === "usa") return ctx.fail("Der Sitz ist schon in den USA.");
  const why = usaSperre(s, a.weg);
  if (why) return ctx.fail(`${why}.`);
  const kosten = usaKosten(s, a.weg);
  ctx.spend("platform", `${s.name} geht in die USA`, 2);
  const kauf = a.weg === "zukauf";
  const next = applyDelta(s, kauf ? { revenuePct: INDEX.usa.umsatz, opex: roundTo(s.metrics.opex * INDEX.usa.umsatz, 1_000), axes: { market: 6 } } : { morale: -8, trust: -4 });
  ctx.replace({ ...next, raum: (next.raum ?? 1) * (kauf ? 1.5 : 1.25), metrics: { ...next.metrics, cash: next.metrics.cash - kosten }, notiert: { ...n, sitz: "usa", index: undefined } });
  if (!kauf) ctx.reputation(-5);
  bekannter(ctx, 5, `${s.name} geht nach New York`);
  state.news.unshift({ month: state.month, title: kauf ? `${s.name} kauft in Amerika zu und zieht um` : `${s.name} kehrt Deutschland den Rücken`, text: kauf ? "Der neue Sitz ist Austin, die Werke in Deutschland bleiben." : "Politiker sprechen von einem Schlag für den Standort. Die Aktionäre freuen sich.", startupIds: [s.id] });
  ctx.mail({ kind: "exit", from: `${s.name}, Rechtsabteilung`, subject: `${s.name}: Der Sitz ist jetzt in den USA`, body: `${kauf ? `Wir haben Harlan Systems in Austin für ${eur(kosten)} gekauft und den Sitz dorthin verlegt. Der Umsatz steigt um ${Math.round(INDEX.usa.umsatz * 100)} %.` : `Steuern und Anwälte kosten ${eur(kosten)}. In Deutschland kommt der Umzug schlecht an, das kostet dich Ruf.`} In deutschen Indizes ist die Firma nicht mehr. Der S&P 500 nimmt sie bei der nächsten Prüfung auf, wenn sie ${mio(schwelle(indexDef("sp500"), state.month))} wert ist und Gewinn macht.`, startupId: s.id });
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

const spitze = (d: IndexDef) => (d.id === "sp500" ? 150 : d.id === "stoxx" ? 6 : d.id === "dax" ? 15 : 4.5);
/** Platz im Index, geschätzt nach dem Abstand zur Latte. */
export function platz(d: IndexDef, kurs: number, month: number): number {
  const hoch = Math.log(Math.max(1, kurs / schwelle(d, month))) / Math.log(spitze(d));
  return Math.max(1, Math.round(d.plaetze - (d.plaetze - 1) * Math.min(1, hoch)));
}

const NACHBARN: Record<IndexId, string[]> = {
  sdax: ["Hanseatic Pumpen", "Lorch Medizintechnik", "Nordsee Reederei", "Brauhaus Gruppe", "Kessler Sensorik", "Alpina Sportwaren", "Weser Papier", "Ruhr Logistik"],
  mdax: ["Rheintal Chemie", "Vogt Maschinenbau", "Isar Immobilien", "Falke Verpackung", "Stella Kosmetik", "Baltic Energie", "Morgenroth Medien", "Oberland Bank"],
  dax: ["Teuto Versicherung", "Nordwerk Stahl", "Helios Pharma", "Kronberg Automobil", "Merkur Handel", "Danubia Energie", "Bergmann Chemie", "Atlas Luftfahrt"],
  stoxx: ["Lutèce Luxus", "Banca Adriatica", "Oranje Halbleiter", "Iberia Strom", "Provence Pharma", "Brabant Bier", "Milano Motoren", "Loire Wein"],
  sp500: ["Granite Software", "Pacific Freight", "Lone Star Oil", "Beacon Health", "Summit Retail", "Hudson Payments", "Prairie Foods", "Cascade Chips"],
};

export interface IndexView {
  kurs: number;
  leiter: { id: IndexId; name: string; ab: number; text: string; da: boolean; anteil: number; hinweis?: string }[];
  heute?: { name: string; seit: number; platz: number; plaetze: number; warn?: number; braucht: number };
  naechster?: { name: string; fehlt: number };
  tabelle: { platz: number; name: string; wert: number; du: boolean }[];
  pruefung: number;
  usa: boolean;
  botschaften: { id: Botschaft; label: string; text: string; zahl: string }[];
  tag: { sperre: string | null; kosten: number; tage: number };
  rueckkauf: { sperre: string | null; geld: number; anteil: number };
  umzug: { id: "umzug" | "zukauf"; label: string; text: string; kosten: number; sperre: string | null }[];
}

export function indexView(state: GameState, s: Startup): IndexView | null {
  const n = s.notiert;
  if (!n || s.status !== "active") return null;
  const m = state.month;
  const usa = n.sitz === "usa";
  const heute = n.index ? indexDef(n.index.id) : null;
  const bahn = (usa ? (["sp500"] as IndexId[]) : LEITER).map(indexDef);
  const next = bahn.find((d) => (!heute || d.ab > heute.ab) && n.kurs < schwelle(d, m));
  const rund = heute ?? next ?? bahn.at(-1)!;
  const geld = rueckkaufSumme(s);
  return {
    kurs: n.kurs,
    leiter: [...LEITER.map(indexDef), indexDef("sp500")].map((d) => ({
      id: d.id,
      name: d.name,
      ab: schwelle(d, m),
      text: d.text,
      da: heute?.id === d.id || (heute?.id === "stoxx" && d.id === "dax"),
      anteil: Math.min(1, n.kurs / schwelle(d, m)),
      ...(d.id === "sp500" ? { hinweis: !usa ? "Nur mit Sitz in den USA" : verdient(s) ? undefined : "Die Firma muss Gewinn machen" } : usa ? { hinweis: "Nur mit Sitz in Europa" } : {}),
    })),
    ...(heute ? { heute: { name: heute.name, seit: n.index!.seit, platz: platz(heute, n.kurs, m), plaetze: heute.plaetze, warn: n.index!.warn, braucht: schwelle(heute, m) * INDEX.unten } } : {}),
    ...(next ? { naechster: { name: next.name, fehlt: schwelle(next, m) - n.kurs } } : {}),
    tabelle: nachbarn(state, s, rund, Boolean(heute)),
    pruefung: istPruefung(m) ? naechstePruefung(m) : naechstePruefung(m),
    usa,
    botschaften: (Object.keys(BOTSCHAFT) as Botschaft[]).map((id) => ({ id, label: BOTSCHAFT[id].label, text: BOTSCHAFT[id].text, zahl: BOTSCHAFT[id].zahl(s) })),
    tag: { sperre: tagSperre(state, s), kosten: tagKosten(n), tage: INDEX.tag.tage },
    rueckkauf: { sperre: rueckkaufSperre(state, s), geld, anteil: s.stake * (100 / (100 - (geld / n.kurs) * 100)) },
    umzug: usa
      ? []
      : [
          { id: "umzug", label: "Den Sitz verlegen", text: "Der Markt der Firma wird um ein Viertel größer. Kostet dich 5 Punkte Ruf, die Belegschaft ist enttäuscht.", kosten: usaKosten(s, "umzug"), sperre: usaSperre(s, "umzug") },
          { id: "zukauf", label: "In Amerika zukaufen", text: `${Math.round(INDEX.usa.umsatz * 100)} % mehr Umsatz, der Markt wird anderthalbmal so groß. Niemand nimmt es dir übel.`, kosten: usaKosten(s, "zukauf"), sperre: usaSperre(s, "zukauf") },
        ],
  };
}

/** Wer vor und wer hinter deiner Firma steht. Die Werte bewegen sich jeden Monat ein wenig. */
function nachbarn(state: GameState, s: Startup, d: IndexDef, drin: boolean): IndexView["tabelle"] {
  const kurs = s.notiert!.kurs;
  const mein = drin ? platz(d, kurs, state.month) : d.plaetze + 1;
  const r = mnaRandom(state, `index|${d.id}`);
  const start = Math.floor(r() * 8);
  const reihe = [-2, -1, 1, 2].map((k, i) => {
    const phase = r() * 6;
    const abstand = 1 + Math.abs(k) * 0.055 + 0.02 * Math.sin(phase + state.month / 5);
    // Steht die Firma noch draußen, sind die Nachbarn die Letzten im Index.
    const basis = drin ? kurs : Math.max(kurs * 1.02, schwelle(d, state.month));
    return { platz: mein + k, name: NACHBARN[d.id][(start + i) % 8]!, wert: roundTo(k < 0 ? basis * abstand : kurs / abstand, 1e6), du: false };
  });
  return [...reihe, { platz: mein, name: s.name, wert: kurs, du: true }].filter((x) => x.platz >= 1).sort((a, b) => a.platz - b.platz);
}
