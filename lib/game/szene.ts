import { FUND_MAX_DEAL } from "./config";
import { grossreiseRead } from "./grossreise";
import { trendOf } from "./hyper";
import { fundsOf, fundId, investingFundRead, logFundDeal } from "./funds";
import { mnaRandom, targetDeal } from "./lbo";
import { between, eur, mio, roundTo, type Ctx } from "./mna-core";
import { bekanntheitsStufe } from "./ruhm";
import { abrechnenVon, bezahleFrueh, FONDS, kasseVon } from "./scout";
import { STUFEN, SZENE_FIRMEN, SZENE_FONDS, SZENE_KONZERNE, type SzeneDef } from "./szene-texte";
import { holdingsOf } from "./tax";
import type { GameState } from "./types";

// Große Startups: Acht Firmen leben über Jahre im Spiel, wachsen und fallen auch ohne dich. Ab der Series C
// zeichnest du mit, wenn du Zugang hast, oder kaufst Leuten aus der Firma Anteile ab. Wie echt das Wachstum
// ist, siehst du nur, wenn du nachfragst. Am Ende stehen Börse, Verkauf an einen Konzern oder der Absturz.

export const SZENE = {
  /** Ab diesem Vermögen bist du für solche Runden interessant. */
  ab: 20_000_000,
  zahl: 8,
  /** Eine Runde ist so lange offen: diesen und den nächsten Monat. */
  frist: 1,
  min: 1_000_000,
  max: 150_000_000,
  /** Höchstens dieser Teil deines Vermögens in eine Runde, wählbar in drei Schritten. */
  hoechstens: 0.16,
  wahl: [0.2, 0.5, 1],
  zuteilung: [0, 0.1, 0.25, 0.5],
  mitarbeiter: { abschlag: 0.2, anteil: 0.012, pause: 6 },
  pruefung: 40_000,
  /** Ab so viel Prozent hört man auf dich. */
  mitsprache: 0.8,
  ratPause: 12,
  sperre: 6,
  boerseAb: 1_200_000_000,
} as const;

export type SzeneFrage = "wachstum" | "kasse" | "vorrecht";
export type SzeneStatus = "da" | "boerse" | "weg" | "stern";

export interface SzeneRunde {
  stufe: number;
  betrag: number;
  pre: number;
  lead: string;
  bis: number;
  /** So viele Türöffner braucht es für einen Platz: 1 bis 3. */
  andrang: number;
}

export interface SzeneFirma {
  id: string;
  seit: number;
  stufe: number;
  /** Bewertung der letzten Runde, an der Börse der Kurs. */
  wert: number;
  umsatz: number;
  /** Wachstum im Monat. */
  tempo: number;
  /** Verlust im Monat. */
  brennt: number;
  kasse: number;
  /** 0..1, verborgen: wie viel vom Wachstum ohne Werbung bliebe. */
  echt: number;
  /** Geld, das ältere Investoren bei einem Verkauf zuerst bekommen. */
  vorrechte: number;
  naechste: number;
  status: SzeneStatus;
  runde?: SzeneRunde;
  geprueft: SzeneFrage[];
  /** Dein Team hat die Spitze getroffen. */
  kontakt?: true;
  merken?: true;
  rat?: number;
  /** Letzter Kauf von Mitarbeiteranteilen. */
  belegschaft?: number;
  ipo?: number;
  ende?: number;
  uebernommen?: true;
  verlauf: number[];
  log: { month: number; text: string }[];
}

export interface SzeneAnteil {
  id: string;
  firma: string;
  art: "runde" | "mitarbeiter";
  /** "p", eine Holding oder ein Fonds (fundId). */
  von: string;
  pct: number;
  kosten: number;
  seit: number;
}

export interface SzeneState {
  firmen: SzeneFirma[];
  anteile: SzeneAnteil[];
  /** Was zu Ende ging, neueste zuerst. */
  fertig: { month: number; name: string; kosten: number; erloes: number; wie: string }[];
}

export type SzeneAction =
  | { type: "szene"; move: "pruefen"; firma: string; frage: SzeneFrage; payer: string }
  | { type: "szene"; move: "zeichnen"; firma: string; wahl: 0 | 1 | 2; payer: string }
  | { type: "szene"; move: "mitarbeiter"; firma: string; wahl: 0 | 1 | 2; payer: string }
  | { type: "szene"; move: "verkaufen"; anteil: string; teil: 25 | 50 | 100 }
  | { type: "szene"; move: "rat"; firma: string; wahl: "sparen" | "tempo" }
  | { type: "szene"; move: "merken"; firma: string }
  | { type: "szene"; move: "uebernehmen"; firma: string };

const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const szeneDef = (id: string): SzeneDef => SZENE_FIRMEN.find((f) => f.id === id)!;
/** Bewertungen auf eine lesbare Stelle runden. */
const rundWert = (v: number) => roundTo(v, v >= 1e9 ? 50_000_000 : 5_000_000);

/** Was der Markt gerade für so ein Wachstum zahlt: Vielfaches des Jahresumsatzes. */
export function vielfaches(state: Pick<GameState, "seed" | "month">, f: Pick<SzeneFirma, "id" | "tempo">): number {
  const t = trendOf(state);
  const passt = t.trend.sectors.includes(szeneDef(f.id).sector);
  return (3 + klemm(f.tempo, 0, 0.09) * 170) * (passt ? (t.phase === "heiss" ? 1.45 : t.phase === "kippt" ? 0.75 : 1.1) : 1);
}
const marktwert = (state: GameState, f: SzeneFirma) => f.umsatz * 12 * vielfaches(state, f);

function neueFirma(state: GameState, id: string, stufe: number, month: number): SzeneFirma {
  const r = mnaRandom(state, `szene|${id}|${month}`);
  // Ein Drittel ist wirklich gut, ein Drittel lebt von Werbung, der Rest liegt dazwischen.
  const echt = klemm(0.1 + r() * 0.85, 0.05, 0.95);
  const umsatz = roundTo(between(r, 2.2, 4.6) * 1e6 * Math.pow(1.9, stufe - 3), 100_000);
  const tempo = between(r, 0.045, 0.075) - (stufe - 3) * 0.007;
  const brennt = roundTo(umsatz * between(r, 0.7, 1.5) * (1.25 - echt * 0.6), 100_000);
  const f: SzeneFirma = { id, seit: month, stufe, wert: 0, umsatz, tempo, brennt, kasse: brennt * Math.round(between(r, 7, 15)), echt, vorrechte: 0, naechste: month + Math.round(between(r, 2, 12)), status: "da", geprueft: [], verlauf: [], log: [] };
  f.wert = rundWert(marktwert(state, f));
  f.vorrechte = rundWert(f.wert * between(r, 0.28, 0.5));
  f.verlauf = [Math.round(f.wert * 0.3), Math.round(f.wert * 0.55), f.wert];
  return f;
}

/** Die Szene; vor dem ersten Monatswechsel so, wie sie dann gespeichert wird. */
export function szeneRead(state: GameState): SzeneState {
  if (state.szene) return state.szene;
  const r = mnaRandom(state, "szene|start");
  const ids = SZENE_FIRMEN.map((f) => ({ id: f.id, k: r() })).sort((a, b) => a.k - b.k).slice(0, SZENE.zahl).map((x) => x.id);
  return { firmen: ids.map((id, i) => neueFirma(state, id, i < 3 ? 3 : i < 6 ? 4 : 5, state.month)), anteile: [], fertig: [] };
}
const szeneOf = (state: GameState): SzeneState => (state.szene ??= szeneRead(state));

export const imFondsBesitz = (a: Pick<SzeneAnteil, "von">) => a.von.startsWith(FONDS);
/** Aus der Runde, die gerade läuft? Sie ist zwei Monate offen, zeichnen geht einmal. */
export const ausDieser = (f: Pick<SzeneFirma, "runde">, a: SzeneAnteil) => a.art === "runde" && f.runde !== undefined && a.seit >= f.runde.bis - SZENE.frist;
export const anteileAn = (z: SzeneState, id: string) => z.anteile.filter((a) => a.firma === id);

// ---------------------------------------------------------------------------
// Was Anteile wert sind
// ---------------------------------------------------------------------------

/** Was ein Anteil bei einem Verkauf der ganzen Firma zu diesem Preis bringt. Runden haben Vorrang, Mitarbeiteranteile stehen hinten. */
export function erloesBei(f: Pick<SzeneFirma, "vorrechte">, a: Pick<SzeneAnteil, "art" | "pct" | "kosten">, preis: number): number {
  const teil = (a.pct / 100) * preis;
  if (a.art === "runde") return Math.max(teil, Math.min(a.kosten, preis * (a.kosten / Math.max(1, f.vorrechte))));
  // Weit über den Vorrechten zählt der volle Anteil, darunter bleibt nur der Rest.
  const druck = klemm((f.vorrechte * 1.6 - preis) / (f.vorrechte * 0.6 || 1), 0, 1);
  return (a.pct / 100) * Math.max(0, preis - f.vorrechte * druck);
}

/** Papierwert: zur letzten Bewertung, vorsichtig gerechnet, weil man ihn nicht jederzeit bekommt. */
export function anteilWert(z: SzeneState, a: SzeneAnteil): number {
  const f = z.firmen.find((x) => x.id === a.firma);
  if (!f || f.status === "weg" || f.status === "stern") return 0;
  return erloesBei(f, a, f.wert) * (f.status === "boerse" ? 1 : a.art === "runde" ? 0.9 : 0.75);
}

/** Zählt zu deinem Vermögen; was dein Fonds hält, gehört dem Fonds. */
export const szeneWert = (state: Pick<GameState, "szene">): number => (state.szene ? state.szene.anteile.reduce((n, a) => n + (imFondsBesitz(a) ? 0 : anteilWert(state.szene!, a)), 0) : 0);
export const szeneFondsWert = (state: Pick<GameState, "szene">, id: string): number => (state.szene ? state.szene.anteile.reduce((n, a) => n + (a.von === id ? anteilWert(state.szene!, a) : 0), 0) : 0);

// ---------------------------------------------------------------------------
// Zugang
// ---------------------------------------------------------------------------

export interface Tuer {
  text: string;
  punkte: number;
  da: boolean;
  weg: string;
}

/** Was dir einen Platz in einer überzeichneten Runde verschafft, mit dem Weg dorthin. */
export function tueren(state: GameState, f: SzeneFirma): Tuer[] {
  const z = szeneRead(state);
  const stufe = bekanntheitsStufe(state);
  const d = szeneDef(f.id);
  const eigene = state.startups.find((s) => s.status === "active" && !s.corporate && s.stake > 20 && s.sector === d.sector);
  const freunde = state.contacts.filter((c) => c.met && c.warmth >= 60).length;
  return [
    { text: "Du bist schon in einer früheren Runde eingestiegen", punkte: 2, da: anteileAn(z, f.id).some((a) => a.art === "runde" && !ausDieser(f, a)), weg: "Wer einmal dabei ist, darf in jeder Runde wieder mitziehen." },
    { text: stufe >= 3 ? "Man kennt deinen Namen im ganzen Land" : "Man kennt deinen Namen", punkte: stufe >= 3 ? 2 : 1, da: stufe >= 2, weg: "Ab der Bekanntheit „Name im Wirtschaftsteil“." },
    { text: `Dein Team hat ${d.spitze} getroffen`, punkte: 1, da: Boolean(f.kontakt), weg: "Schick dein Deal-Team unter Käufe und Verkäufe auf Startup-Suche." },
    { text: eigene ? `${eigene.name} kann ihnen helfen` : "Eine deiner Firmen arbeitet in derselben Branche", punkte: 1, da: Boolean(eigene), weg: `Du brauchst mehr als 20 % an einer Firma aus „${d.sector}“.` },
    { text: "In New York legt man ein Wort für dich ein", punkte: 1, da: (grossreiseRead(state).freund.newyork ?? 0) > 0, weg: "Hinterlass auf einer großen Reise nach New York einen guten Eindruck." },
    { text: "Dein Netzwerk spricht für dich", punkte: 1, da: freunde >= 5, weg: `Fünf Kontakte mit Wärme ab 60, du hast ${freunde}.` },
  ];
}
export const zugangPunkte = (state: GameState, f: SzeneFirma) => tueren(state, f).reduce((n, t) => n + (t.da ? t.punkte : 0), 0);

/** 0 kein Platz, 1 kleiner Platz, 2 guter Platz, 3 du führst die Runde an. */
export function platz(state: GameState, f: SzeneFirma): 0 | 1 | 2 | 3 {
  if (!f.runde) return 0;
  return klemm(zugangPunkte(state, f) - f.runde.andrang + 1, 0, 3) as 0 | 1 | 2 | 3;
}

export interface Ticket {
  betrag: number;
  pct: number;
}
const tickets = (worth: number, deckel: number, bewertung: number): Ticket[] =>
  SZENE.wahl.map((w) => {
    const top = Math.min(SZENE.max, deckel, worth * SZENE.hoechstens);
    const betrag = roundTo(klemm(top * w, Math.min(SZENE.min, deckel), deckel), 100_000);
    return { betrag, pct: (betrag / bewertung) * 100 };
  });

/** Drei Größen für deinen Einstieg; doppelte fallen weg, wenn der Platz klein ist. */
export function rundenTickets(state: GameState, f: SzeneFirma, worth: number): Ticket[] {
  if (!f.runde) return [];
  const pre = f.runde.pre;
  return tickets(worth, f.runde.betrag * SZENE.zuteilung[platz(state, f)]!, pre + f.runde.betrag);
}
export const mitarbeiterPreis = (f: SzeneFirma) => f.wert * (1 - SZENE.mitarbeiter.abschlag);
export const mitarbeiterTickets = (f: SzeneFirma, worth: number): Ticket[] => tickets(worth, mitarbeiterPreis(f) * SZENE.mitarbeiter.anteil, mitarbeiterPreis(f));

export function mitarbeiterSperre(state: GameState, f: SzeneFirma): string | null {
  if (f.status !== "da") return "Das geht nur vor dem Börsengang.";
  if (f.runde) return "Während einer Runde darf niemand aus der Belegschaft verkaufen.";
  const rest = f.belegschaft === undefined ? 0 : SZENE.mitarbeiter.pause - (state.month - f.belegschaft);
  return rest > 0 ? `Wieder in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}. Mehr gibt die Firma nicht frei.` : null;
}
export const szeneSperre = (worth: number): string | null => (worth >= SZENE.ab ? null : `Solche Runden beginnen bei Millionen. Ab ${mio(SZENE.ab)} Vermögen nimmt man dich ernst, du hast ${mio(Math.max(0, worth))}.`);

/** Was ein Fonds in eine einzelne Firma stecken darf. */
export function szeneKasse(state: GameState, von: string): number {
  const f = von === FONDS ? investingFundRead(state) : undefined;
  return Math.max(0, Math.round(f ? Math.min(f.cash, f.size * FUND_MAX_DEAL) : kasseVon(state, von)));
}

// ---------------------------------------------------------------------------
// Prüfen, Mitsprache, Verkaufen
// ---------------------------------------------------------------------------

/** Als Investor einer Runde bekommst du die Zahlen ohnehin. */
export const kennt = (z: SzeneState, f: SzeneFirma, frage: SzeneFrage) => f.geprueft.includes(frage) || (frage !== "vorrecht" && anteileAn(z, f.id).some((a) => a.art === "runde"));

export function befund(f: SzeneFirma, frage: SzeneFrage): { gut: boolean; text: string } {
  if (frage === "wachstum") {
    const n = Math.round(f.echt * 100);
    return { gut: n >= 50, text: `Von 100 neuen Kunden kommen ${n} von selbst, ${100 - n} nur wegen der Werbung. ${n >= 65 ? "Das Wachstum trägt sich." : n >= 40 ? "Ohne Werbung würde es deutlich langsamer." : "Stoppt die Werbung, stoppt die Firma."}` };
  }
  if (frage === "kasse") {
    const m = Math.floor(f.kasse / Math.max(1, f.brennt));
    return { gut: m >= 9, text: `${mio(f.kasse)} in der Kasse, ${mio(f.brennt)} Verlust im Monat. Das reicht noch ${m === 1 ? "einen Monat" : `${m} Monate`}. ${m >= 12 ? "Niemand muss eilig Geld suchen." : m >= 6 ? "In diesem Jahr braucht es eine neue Runde." : "Kommt die nächste Runde nicht, ist es vorbei."}` };
  }
  const q = f.vorrechte / f.wert;
  return { gut: q < 0.45, text: `Bei einem Verkauf gehen zuerst ${mio(f.vorrechte)} an frühere Investoren, das sind ${Math.round(q * 100)} % der heutigen Bewertung. Wer in einer Runde zeichnet, steht mit ihnen vorn. Mitarbeiteranteile stehen dahinter.` };
}

export const meinAnteil = (z: SzeneState, id: string) => anteileAn(z, id).filter((a) => a.art === "runde").reduce((n, a) => n + a.pct, 0);
export function ratSperre(state: GameState, z: SzeneState, f: SzeneFirma): string | null {
  if (f.status !== "da") return "An der Börse entscheidet der Aufsichtsrat.";
  const pct = meinAnteil(z, f.id);
  if (pct < SZENE.mitsprache) return `Ab ${SZENE.mitsprache.toLocaleString("de-DE")} % aus einer Runde hört man auf dich, du hast ${pct.toLocaleString("de-DE", { maximumFractionDigits: 2 })} %.`;
  const rest = f.rat === undefined ? 0 : SZENE.ratPause - (state.month - f.rat);
  return rest > 0 ? `Dein letzter Rat wirkt noch. Wieder in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}.` : null;
}
export const ratChance = (z: SzeneState, f: SzeneFirma) => klemm(0.35 + meinAnteil(z, f.id) * 0.09, 0.35, 0.9);

export function verkaufSperre(state: GameState, f: SzeneFirma): string | null {
  if (f.status === "boerse") {
    const rest = SZENE.sperre - (state.month - f.ipo!);
    return rest > 0 ? `Nach dem Börsengang gilt eine Sperrfrist, noch ${rest === 1 ? "einen Monat" : `${rest} Monate`}.` : null;
  }
  return f.runde ? null : "Käufer gibt es, wenn die nächste Runde läuft.";
}
/** Zu welcher Bewertung du gerade verkaufen kannst. */
export const verkaufBewertung = (f: SzeneFirma) => (f.status === "boerse" ? f.wert * 0.98 : f.runde ? f.runde.pre * (f.runde.andrang >= 2 ? 0.96 : 0.85) : f.wert * 0.8);
export const verkaufErloes = (f: SzeneFirma, a: SzeneAnteil, teil: number) => Math.round((a.pct / 100) * verkaufBewertung(f) * (a.art === "mitarbeiter" && f.status === "da" ? 0.85 : 1) * (teil / 100));

function schreibe(state: GameState, f: SzeneFirma, text: string): void {
  f.log = [{ month: state.month, text }, ...f.log].slice(0, 14);
}

export function playSzene(ctx: Ctx, a: SzeneAction): void {
  const { state } = ctx;
  const z = szeneOf(state);
  if (a.move === "verkaufen") return verkaufen(ctx, z, a.anteil, a.teil);
  const f = z.firmen.find((x) => x.id === a.firma);
  if (!f || f.status === "weg") return ctx.fail("Diese Firma gibt es nicht mehr.");
  const d = szeneDef(f.id);
  if (a.move === "merken") {
    if (f.merken) delete f.merken;
    else f.merken = true;
    return;
  }
  if (a.move === "uebernehmen") return uebernehmen(ctx, f);
  const worth = ctx.worth();
  const klein = szeneSperre(worth);
  if (klein) return ctx.fail(klein);
  if (a.move === "rat") {
    const why = ratSperre(state, z, f);
    if (why) return ctx.fail(why);
    ctx.spend("consortium", `${d.name}: Gespräch mit ${d.spitze}`, 1);
    f.rat = state.month;
    const hoert = mnaRandom(state, `szene-rat|${f.id}|${state.month}`)() < ratChance(z, f);
    if (!hoert) return schreibe(state, f, `${d.spitze} hört dir zu und macht es anders.`);
    if (a.wahl === "sparen") {
      f.brennt = Math.round(f.brennt * 0.65);
      f.tempo *= 0.82;
      schreibe(state, f, "Auf deinen Rat spart die Firma: weniger Verlust, langsameres Wachstum.");
    } else {
      f.brennt = Math.round(f.brennt * 1.35);
      f.tempo += 0.013;
      schreibe(state, f, "Auf deinen Rat gibt die Firma Gas: schnelleres Wachstum, höherer Verlust.");
    }
    return;
  }
  if (a.move === "pruefen") {
    if (kennt(z, f, a.frage)) return ctx.fail("Das weißt du schon.");
    if (f.status !== "da") return ctx.fail("An der Börse stehen die Zahlen in der Zeitung.");
    ctx.spend("consortium", `${d.name} prüfen`, 1);
    if (!bezahleFrueh(state, a.payer, SZENE.pruefung)) return ctx.fail(`Dort fehlen ${eur(SZENE.pruefung)} für die Prüfung.`);
    f.geprueft.push(a.frage);
    return;
  }
  const runde = a.move === "zeichnen";
  if (runde ? !f.runde : false) return ctx.fail("Gerade läuft keine Runde.");
  if (runde && platz(state, f) === 0) return ctx.fail("Die Runde ist überzeichnet, für dich ist kein Platz.");
  if (runde && anteileAn(z, f.id).some((x) => ausDieser(f, x))) return ctx.fail("Du hast in dieser Runde schon gezeichnet.");
  if (!runde) {
    const why = mitarbeiterSperre(state, f);
    if (why) return ctx.fail(why);
  }
  const t = (runde ? rundenTickets(state, f, worth) : mitarbeiterTickets(f, worth))[a.wahl];
  if (!t) return ctx.fail("Diese Größe gibt es nicht.");
  if (szeneKasse(state, a.payer) < t.betrag) return ctx.fail(`Dort fehlen ${eur(t.betrag - szeneKasse(state, a.payer))}.`);
  ctx.spend("consortium", runde ? `${d.name}: ${STUFEN[f.runde!.stufe]} zeichnen` : `${d.name}: Anteile aus der Belegschaft`, runde ? 2 : 1);
  const von = bezahleFrueh(state, a.payer, t.betrag);
  if (!von) return ctx.fail("Das Geld ist dort nicht da.");
  if (von.startsWith(FONDS)) {
    const fonds = fundsOf(state).find((x) => fundId(x) === von);
    if (fonds) logFundDeal(state, fonds, { id: `szene-${f.id}`, name: d.name }, t.betrag, "startup");
  }
  // Der Anteil aus einer Runde steht erst nach dem Schließen fest verwässert da; hier schon zum neuen Preis.
  const pct = runde ? t.pct * ((f.runde!.pre + f.runde!.betrag) / f.runde!.pre) : t.pct;
  z.anteile.push({ id: ctx.id("sz"), firma: f.id, art: runde ? "runde" : "mitarbeiter", von, pct, kosten: t.betrag, seit: state.month });
  f.merken = true;
  if (runde) schreibe(state, f, `Du zeichnest ${mio(t.betrag)} in der ${STUFEN[f.runde!.stufe]}${platz(state, f) === 3 ? " und führst die Runde an" : ""}.`);
  else {
    f.belegschaft = state.month;
    schreibe(state, f, `Du kaufst Leuten aus der Firma Anteile für ${mio(t.betrag)} ab.`);
  }
}

function verkaufen(ctx: Ctx, z: SzeneState, id: string, teil: number): void {
  const { state } = ctx;
  const a = z.anteile.find((x) => x.id === id);
  const f = a && z.firmen.find((x) => x.id === a.firma);
  if (!a || !f) return ctx.fail("Diesen Anteil hast du nicht.");
  const why = verkaufSperre(state, f);
  if (why) return ctx.fail(why);
  if (a.seit === state.month) return ctx.fail("Du hast diesen Monat erst gekauft.");
  const erloes = verkaufErloes(f, a, teil);
  ctx.spend("consortium", `${szeneDef(f.id).name}: Anteile verkaufen`, 1);
  auszahlen(state, z, a, teil / 100, erloes, f.status === "boerse" ? "an der Börse verkauft" : "in der Runde verkauft");
  schreibe(state, f, `Du verkaufst ${teil === 100 ? "alles" : `${teil} % deiner Anteile`} für ${mio(erloes)}.`);
}

/** Geld zurück an den, der gezahlt hat; Gewinn oder Verlust kommt in dessen Steuer. */
function auszahlen(state: GameState, z: SzeneState, a: SzeneAnteil, teil: number, erloes: number, wie: string): void {
  const kosten = a.kosten * teil;
  abrechnenVon(state, a.von, Math.round(erloes), Math.round(kosten));
  z.fertig = [{ month: state.month, name: szeneDef(a.firma).name, kosten: Math.round(kosten), erloes: Math.round(erloes), wie }, ...z.fertig].slice(0, 20);
  if (teil >= 1) z.anteile = z.anteile.filter((x) => x.id !== a.id);
  else {
    a.pct *= 1 - teil;
    a.kosten -= kosten;
  }
}

/** Der gesunde Kern eines gefallenen Stars: kostet einen Bruchteil und verdient Geld. */
export const kernPreis = (f: SzeneFirma) => roundTo(klemm(Math.max(...f.verlauf) * 0.05, 8_000_000, 220_000_000), 1_000_000);

function uebernehmen(ctx: Ctx, f: SzeneFirma): void {
  if (f.status !== "stern" || f.uebernommen) return ctx.fail("Diese Firma steht nicht zum Verkauf.");
  const d = szeneDef(f.id);
  ctx.spend("search", `${d.name}: Gespräch mit dem Insolvenzverwalter`, 1);
  const { state } = ctx;
  const neu = targetDeal(ctx, mnaRandom(state, `szene-kern|${f.id}`), { ev: kernPreis(f), source: "market", weg: "startup", gerufen: true, name: d.name, sector: d.sector });
  const s = state.startups.find((x) => x.id === neu.id)!;
  // Kein Familienbetrieb: Der Name bleibt, und nach dem Umbau wächst der Kern wieder.
  ctx.replace({ ...s, name: d.name, tagline: `${d.was}. Nach dem Umbau`, metrics: { ...s.metrics, growth: Math.max(s.metrics.growth, 0.012) } });
  const mail = state.mails.find((m) => m.startupId === s.id);
  if (mail) {
    mail.from = `Insolvenzverwaltung ${d.name}`;
    mail.subject = `${d.name}: Der gesunde Kern steht zum Verkauf`;
    mail.body = `Die Werbung ist gestoppt, zwei Drittel der Leute sind gegangen. Was bleibt, verdient Geld: ${mio(s.metrics.revenue * 12)} Umsatz im Jahr und Kunden, die auch ohne Rabatt bestellen. Der Preis für die ganze Firma liegt bei ${mio(s.offer?.ev ?? kernPreis(f))}. In der Spitze war sie mit ${mio(Math.max(...f.verlauf))} bewertet.`;
  }
  f.uebernommen = true;
  schreibe(state, f, "Du verhandelst über den gesunden Kern.");
}

/** Das Deal-Team auf Startup-Suche: trifft die Spitze einer Firma und bringt eine Antwort mit. */
export function szeneSuche(ctx: Ctx, wer: string, r: () => number, fragen: number): boolean {
  const z = szeneOf(ctx.state);
  const offen = z.firmen.filter((f) => f.status === "da" && !f.kontakt);
  if (offen.length === 0) return false;
  // Wo bald Geld gesucht wird, zuerst.
  const f = [...offen].sort((a, b) => a.naechste - b.naechste)[Math.floor(r() * Math.min(3, offen.length))]!;
  const d = szeneDef(f.id);
  f.kontakt = true;
  f.merken = true;
  const geklaert = (["wachstum", "kasse", "vorrecht"] as const).filter((q) => !f.geprueft.includes(q)).slice(0, fragen);
  f.geprueft.push(...geklaert);
  schreibe(ctx.state, f, `${wer} trifft ${d.spitze}.`);
  ctx.mail({ kind: "deal", from: `${wer}, Deal-Team`, subject: `${d.name}: Ich habe ${d.spitze} getroffen`, body: `${d.was}, zuletzt mit ${mio(f.wert)} bewertet. ${geklaert.map((q) => `${befund(f, q).text} `).join("")}Bei der nächsten Runde denkt man jetzt an dich. Alles Weitere unter „Große Startups“.` });
  return true;
}

// ---------------------------------------------------------------------------
// Der Monat der Szene
// ---------------------------------------------------------------------------

export function szeneMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const z = szeneOf(state);
  const reich = ctx.worth() >= SZENE.ab;
  for (const f of z.firmen) {
    if (f.status === "weg" || f.status === "stern") continue;
    const r = mnaRandom(state, `szene-monat|${f.id}|${state.month}`);
    const nah = Boolean(f.merken) || anteileAn(z, f.id).length > 0;
    const melde = (text: string) => {
      if (nah && reich) notes.push(`${szeneDef(f.id).name}: ${text}`);
    };
    if (f.status === "boerse") {
      boerse(f, r);
      continue;
    }
    f.umsatz *= 1 + f.tempo;
    // Gekauftes Wachstum lässt nach, echtes hält länger.
    const boden = 0.012 + f.echt * 0.026;
    f.tempo = Math.max(0.008, f.tempo + (boden - f.tempo) * 0.035 + (r() - 0.5) * 0.005);
    f.brennt = Math.round(Math.max(0, f.brennt * (1 + f.tempo * (1.05 - f.echt * 0.9))));
    f.kasse -= f.brennt;
    if (f.runde && state.month > f.runde.bis) schliessen(ctx, z, f, melde);
    else if (!f.runde && (state.month >= f.naechste || f.kasse < f.brennt * 5)) oeffnen(ctx, f, r, nah && reich);
    if (!f.runde) schicksal(ctx, z, f, r, melde);
  }
  nachruecken(state, z);
}

function boerse(f: SzeneFirma, r: () => number): void {
  f.umsatz *= 1 + f.tempo * 0.8;
  f.wert = Math.max(20_000_000, Math.round(f.wert * (1 + (f.echt - 0.42) * 0.035 + (r() - 0.5) * 0.15)));
  f.verlauf = [...f.verlauf, f.wert].slice(-24);
}

function oeffnen(ctx: Ctx, f: SzeneFirma, r: () => number, nah: boolean): void {
  const { state } = ctx;
  const heute = marktwert(state, f);
  // Um die Guten reißen sich alle. Ein leichter Platz ist deshalb kein gutes Zeichen.
  const druck = f.echt * 1.2 + (f.tempo > 0.035 ? 0.3 : 0) + r() * 0.6;
  // Eine Runde soll 14 bis 20 Monate reichen und kostet 9 bis 20 % der Firma.
  const pre = rundWert(heute * between(r, 0.92, 1.12));
  const betrag = rundWert(klemm(f.brennt * between(r, 14, 20), pre * 0.09, pre * 0.2));
  f.runde = { stufe: Math.min(6, f.stufe + 1), betrag, pre, lead: SZENE_FONDS[Math.floor(r() * SZENE_FONDS.length)]!, bis: state.month + SZENE.frist, andrang: druck > 1.35 ? 3 : druck > 0.85 ? 2 : 1 };
  f.geprueft = [];
  const d = szeneDef(f.id);
  const p = platz(state, f);
  schreibe(state, f, `${STUFEN[f.runde.stufe]}: ${mio(betrag)} zu einer Bewertung von ${mio(pre)}, angeführt von ${f.runde.lead}.`);
  if (nah || (ctx.worth() >= SZENE.ab && p >= 2))
    ctx.mail({ kind: "deal", from: `${d.spitze}, ${d.name}`, subject: `${d.name} sammelt ${mio(betrag)} ein`, body: `${d.was}. Bewertung ${mio(pre)}, zuletzt waren es ${mio(f.wert)}. ${p === 0 ? "Die Runde ist überzeichnet, im Moment haben wir keinen Platz für dich." : p === 3 ? "Wir würden die Runde am liebsten mit dir anführen." : p === 2 ? "Für dich halten wir einen guten Platz frei." : "Einen kleinen Platz können wir dir freihalten."} Bis Ende nächsten Monats, unter „Große Startups“.` });
}

function schliessen(ctx: Ctx, z: SzeneState, f: SzeneFirma, melde: (t: string) => void): void {
  const { state } = ctx;
  const x = f.runde!;
  const down = x.pre < f.wert * 0.95;
  for (const a of anteileAn(z, f.id)) a.pct *= x.pre / (x.pre + x.betrag);
  f.wert = x.pre + x.betrag;
  f.kasse += x.betrag;
  // In schlechten Runden verlangen neue Investoren mehr als ihr Geld zurück.
  f.vorrechte += Math.round(x.betrag * (down ? 1.5 : 1));
  f.stufe = x.stufe;
  f.verlauf = [...f.verlauf, f.wert].slice(-24);
  delete f.runde;
  f.naechste = state.month + Math.round(between(mnaRandom(state, `szene-naechste|${f.id}|${state.month}`), 11, 18));
  const text = `${STUFEN[f.stufe]} abgeschlossen, Bewertung jetzt ${mio(f.wert)}${down ? ", weniger als zuvor" : ""}.`;
  schreibe(state, f, text);
  melde(text);
}

function schicksal(ctx: Ctx, z: SzeneState, f: SzeneFirma, r: () => number, melde: (t: string) => void): void {
  const { state } = ctx;
  const d = szeneDef(f.id);
  const knapp = f.kasse < f.brennt * 6;
  const kippt = trendOf(state).phase === "kippt";
  const sturz = 0.0015 + Math.pow(1 - f.echt, 2) * 0.024 * (knapp ? 2 : 1) * (kippt ? 1.6 : 1);
  const w = r();
  const bekannt = (betreff: string, text: string) => state.news.unshift({ month: state.month, title: betreff, text, startupIds: [] });
  if (w < sturz) {
    const rest = f.wert * between(r, 0.03, 0.16);
    f.status = "stern";
    f.ende = state.month;
    f.verlauf = [...f.verlauf, Math.round(rest)].slice(-24);
    schreibe(state, f, "Das Geld ist weg, kein Investor zieht mehr mit. Die Firma meldet Insolvenz an.");
    bekannt(`${d.name} ist zahlungsunfähig`, `In der Spitze war die Firma ${mio(Math.max(...f.verlauf))} wert. Ein Verwalter sucht Käufer für den gesunden Kern.`);
    alleRaus(state, z, f, rest, "Insolvenz", melde, "ist insolvent.");
    if (!anteileAn(z, f.id).length) melde("Die Firma ist insolvent. Der gesunde Kern steht zum Verkauf.");
    return;
  }
  if (w < sturz + 0.006) {
    const preis = rundWert(Math.max(marktwert(state, f), f.wert * 0.6) * between(r, 0.75, 1.35));
    const wer = SZENE_KONZERNE[Math.floor(r() * SZENE_KONZERNE.length)]!;
    f.status = "weg";
    f.ende = state.month;
    schreibe(state, f, `${wer} kauft die Firma für ${mio(preis)}.`);
    bekannt(`${wer} kauft ${d.name}`, `${mio(preis)} für ${d.was}.`);
    alleRaus(state, z, f, preis, `Verkauf an ${wer}`, melde, `wird für ${mio(preis)} an ${wer} verkauft.`);
    return;
  }
  if (f.stufe >= 5 && f.wert >= SZENE.boerseAb && f.echt > 0.4 && !kippt && w < sturz + 0.006 + 0.07) {
    f.status = "boerse";
    f.ipo = state.month;
    f.wert = rundWert(Math.max(marktwert(state, f), f.wert * 0.8) * between(r, 0.95, 1.3));
    f.vorrechte = 0;
    f.verlauf = [...f.verlauf, f.wert].slice(-24);
    schreibe(state, f, `Börsengang zu ${mio(f.wert)}.`);
    bekannt(`${d.name} geht an die Börse`, `Zum Start ist die Firma ${mio(f.wert)} wert.`);
    melde(`Börsengang zu ${mio(f.wert)}. In sechs Monaten darfst du verkaufen.`);
  }
}

function alleRaus(state: GameState, z: SzeneState, f: SzeneFirma, preis: number, wie: string, melde: (t: string) => void, text: string): void {
  const meine = anteileAn(z, f.id);
  if (meine.length === 0) return;
  let kosten = 0;
  let erloes = 0;
  for (const a of meine) {
    const e = Math.round(erloesBei(f, a, preis));
    kosten += a.kosten;
    erloes += e;
    auszahlen(state, z, a, 1, e, wie);
  }
  melde(`${text} Aus ${mio(kosten)} werden ${mio(erloes)}.`);
}

/** Wer gegangen ist, macht nach einiger Zeit Platz für eine neue Firma. */
function nachruecken(state: GameState, z: SzeneState): void {
  const m = state.month;
  z.firmen = z.firmen.filter((f) => !(f.ende !== undefined && m - f.ende > 14) && !(f.status === "boerse" && m - f.ipo! > 30 && anteileAn(z, f.id).length === 0));
  const da = z.firmen.filter((f) => f.status === "da").length;
  if (da >= SZENE.zahl || m % 2 !== 0) return;
  const frei = SZENE_FIRMEN.filter((d) => !z.firmen.some((f) => f.id === d.id) && !state.startups.some((s) => s.name === d.name));
  if (frei.length === 0) return;
  const d = frei[Math.floor(mnaRandom(state, `szene-neu|${m}`)() * frei.length)]!;
  const f = neueFirma(state, d.id, 3, m);
  schreibe(state, f, `Neu unter den Großen: ${d.was}.`);
  z.firmen.push(f);
}

/** Für die Auswahl, wer zahlt: du, deine Holdings, dein Fonds. */
export function szeneZahler(state: GameState): { id: string; name: string; cash: number }[] {
  const f = investingFundRead(state);
  return [{ id: "p", name: "Privat", cash: szeneKasse(state, "p") }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: szeneKasse(state, h.id) })), ...(f ? [{ id: FONDS, name: f.name, cash: szeneKasse(state, FONDS) }] : [])];
}

/** Offene Runden mit einem Platz für dich, für den Zähler im Menü. */
export const szeneAufgaben = (state: GameState, worth: number) => (worth < SZENE.ab || !state.szene ? 0 : state.szene.firmen.filter((f) => f.runde && platz(state, f) > 0 && !anteileAn(state.szene!, f.id).some((a) => ausDieser(f, a))).length);
