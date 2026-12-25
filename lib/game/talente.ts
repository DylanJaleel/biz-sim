import { controlPct } from "./captable";
import type { Figur } from "./fall-regeln";
import { trendOf } from "./hyper";
import { mnaRandom } from "./lbo";
import { between, eur, mio, roundTo, type Ctx } from "./mna-core";
import { MODELLE } from "./modell";
import { stakeMitGeld } from "./rivalen";
import { bekanntheitsStufe } from "./ruhm";
import { abrechnenVon, bezahleFrueh, FONDS } from "./scout";
import { applyDelta, dilute } from "./sim";
import { szeneKasse } from "./szene";
import { ANLIEGEN, FARBEN, IDEEN, JAEGER, MOTIVE, NACHNAMEN, ORTE, VORNAMEN_F, VORNAMEN_M, type Anliegen, type AnliegenOption, type Motiv, type MotivDef } from "./talente-texte";
import type { GameState, Startup } from "./types";
import { companyValue } from "./venture";

// „Im Blick“: junge Leute mit eigener, schnell wachsender Firma. Sie machen auch ohne dich Karriere, und andere
// sind ebenfalls hinter ihnen her. Du steigst früh ein oder holst sie in eine deiner Firmen. Dafür musst du
// herausfinden, was jemanden antreibt. Wie frei die Person dort arbeitet, ergibt sich aus deinen Antworten.

export const TALENTE = {
  zahl: 10,
  /** Ab diesem Vermögen nehmen sie dich als Geldgeber ernst. */
  ab: 2_000_000,
  anteile: [2, 5, 10],
  minTicket: 100_000,
  pause: 12,
  /** Nach einem Nein so lange warten. */
  versuch: 3,
  recherche: 15_000,
  umfeldAb: 3,
  aufschlag: { ganz: 1.3, halb: 1.15 },
  /** Dieser Teil des Kaufpreises kommt erst nach vier Jahren, wenn die Person noch da ist. */
  spaeter: 0.25,
  spaeterNach: 48,
  halb: 49,
  boerseAb: 1_500_000_000,
  geht: 18,
} as const;

export type Weg = "ganz" | "halb" | "kopf";

export interface Sparte {
  firma: string;
  weg: Weg;
  seit: number;
  umsatz: number;
  start: number;
  freiheit: number;
  bindung: number;
  /** Was deine Antworten am Tempo geändert haben. */
  tempo: number;
  letzte: number;
  war: string[];
  frage?: { id: string; bis: number };
  rest?: { betrag: number; faellig: number };
}

export interface Talent {
  id: string;
  /** Gründet zum zweiten Mal: Die Person hinter dieser Nummer bleibt. */
  person?: string;
  /** War vorher in deinem Team: Name, Gesicht und Können stehen fest. */
  frueher?: { name: string; female: boolean; figur: Figur; guete: number };
  seit: number;
  umsatz: number;
  tempo: number;
  wert: number;
  status: "da" | "bei" | "weg";
  spuren: number[];
  merken?: true;
  versuch?: number;
  geld?: number;
  bieter?: { wer: string; bis: number };
  ende?: number;
  sparte?: Sparte;
  verlauf: number[];
  log: { month: number; text: string }[];
}

export interface TalentAnteil {
  id: string;
  talent: string;
  von: string;
  pct: number;
  kosten: number;
  seit: number;
}

export interface TalenteState {
  leute: Talent[];
  anteile: TalentAnteil[];
  naechste: number;
  fertig: { month: number; name: string; kosten: number; erloes: number; wie: string }[];
}

export type TalentAction =
  | { type: "talent"; move: "spur"; id: string; spur: 0 | 1 | 2 }
  | { type: "talent"; move: "merken"; id: string }
  | { type: "talent"; move: "beteiligen"; id: string; wahl: 0 | 1 | 2; payer: string }
  | { type: "talent"; move: "holen"; id: string; weg: Weg; firma: string; argument: Motiv; payer: string }
  | { type: "talent"; move: "antwort"; id: string; wahl: 0 | 1 | 2 };

const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rundWert = (v: number) => roundTo(v, v >= 1e8 ? 5_000_000 : v >= 1e7 ? 500_000 : 100_000);

export interface TalentDef {
  name: string;
  vorname: string;
  alter: number;
  female: boolean;
  figur: Figur;
  firma: string;
  was: string;
  sector: string;
  modell: (typeof IDEEN)[number]["modell"];
  ort: string;
  farbe: string;
  motiv: MotivDef;
  /** 0..1, verborgen: Wie viel wirklich in der Person steckt. */
  guete: number;
}

/** m2 passt nicht zu jemandem unter dreißig. */
const GESICHTER_M: Figur[] = ["m1", "m3", "m4", "m5", "m6"];
const GESICHTER_F: Figur[] = ["f1", "f2", "f3", "f4", "f5", "f6"];

const FAECHER = IDEEN.length * 2;
/** Person und Firma folgen fest aus Partie und Nummer. */
export function talentDef(state: Pick<GameState, "seed">, t: Pick<Talent, "id" | "person" | "seit" | "frueher">): TalentDef {
  const n = Number(t.id.slice(1));
  // Eine Schrittweite ohne gemeinsamen Teiler läuft durch alle Fächer, bevor sich etwas wiederholt.
  const fach = (Math.floor(mnaRandom(state as GameState, "talente|start")() * FAECHER) + n * 23) % FAECHER;
  const idee = IDEEN[fach >> 1]!;
  const wer = t.person ?? t.id;
  const w = Number(wer.slice(1));
  const r = mnaRandom(state as GameState, `talent|${wer}`);
  // Reihum statt gewürfelt: Wer gleichzeitig auf der Liste steht, hat ein eigenes Gesicht und einen eigenen Namen.
  const start = Math.floor(mnaRandom(state as GameState, "talente|namen")() * 640);
  const female = t.frueher?.female ?? (w + start) % 2 === 0;
  const pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const vornamen = female ? VORNAMEN_F : VORNAMEN_M;
  const vorname = t.frueher?.name.replace(/^Dr\. /, "").split(" ")[0] ?? vornamen[(start + (w >> 1) * 7) % vornamen.length]!;
  const name = t.frueher?.name ?? `${vorname} ${NACHNAMEN[(start + w * 5) % NACHNAMEN.length]!}`;
  const gesichter = female ? GESICHTER_F : GESICHTER_M;
  const alter = (t.frueher ? 34 : 21) + Math.floor(r() * 10);
  const motiv = pick(MOTIVE);
  const guete = t.frueher?.guete ?? klemm(0.15 + r() * 0.8, 0.1, 0.95);
  return { name, vorname, alter: alter + Math.floor(Math.max(0, t.seit) / 12) * (t.person ? 1 : 0), female, figur: t.frueher?.figur ?? gesichter[(start + (w >> 1)) % gesichter.length]!, firma: idee.namen[fach & 1]!, was: idee.was, sector: idee.sector, modell: idee.modell, ort: pick(ORTE), farbe: pick(FARBEN), motiv, guete };
}

const setze = (text: string, d: TalentDef, firma = "") => {
  const s = text.replaceAll("{er}", d.female ? "sie" : "er").replaceAll("{ihm}", d.female ? "ihr" : "ihm").replaceAll("{name}", d.name).replaceAll("{firma}", firma);
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** Die Spur beginnt manchmal mit dem Fürwort; am Satzanfang steht es groß. */
export const spurText = (d: TalentDef, i: number) => setze(d.motiv.spuren[i]!, d).replace(/([.?!“] )(sie|er) /g, (_, a: string, b: string) => `${a}${b.charAt(0).toUpperCase()}${b.slice(1)} `);
export const willText = (d: TalentDef) => d.motiv.will.replaceAll("{er}", d.female ? "sie" : "er");

function marktwert(state: GameState, t: Pick<Talent, "umsatz" | "tempo">, d: TalentDef): number {
  const tr = trendOf(state);
  const heiss = tr.trend.sectors.includes(d.sector) ? (tr.phase === "heiss" ? 1.35 : tr.phase === "kippt" ? 0.8 : 1.1) : 1;
  return t.umsatz * 12 * (7 + klemm(t.tempo, 0, 0.2) * 170) * heiss;
}

function neu(state: GameState, n: number, month: number, frueh: boolean, person?: string, frueher?: Talent["frueher"]): Talent {
  const id = `t${n}`;
  const t: Talent = { id, ...(person ? { person } : {}), ...(frueher ? { frueher } : {}), seit: month, umsatz: 0, tempo: 0, wert: 0, status: "da", spuren: person || frueher ? [0, 1, 2] : [], verlauf: [], log: [] };
  const d = talentDef(state, t);
  const r = mnaRandom(state, `talent-start|${id}`);
  t.umsatz = roundTo(between(r, 25_000, 110_000) * (frueh ? 1 : Math.pow(4, r() * 1.6)), 1_000);
  t.tempo = between(r, 0.04, 0.09) + d.guete * 0.05 + (d.modell === "ki" ? 0.03 : 0);
  t.wert = rundWert(marktwert(state, t, d));
  t.verlauf = [Math.round(t.wert * 0.3), Math.round(t.wert * 0.6), t.wert];
  return t;
}

export function talenteRead(state: GameState): TalenteState {
  if (state.talente) return state.talente;
  return { leute: Array.from({ length: TALENTE.zahl }, (_, i) => neu(state, i, state.month, false)), anteile: [], naechste: TALENTE.zahl, fertig: [] };
}
const talenteOf = (state: GameState): TalenteState => (state.talente ??= talenteRead(state));

/** Jemand aus deinem Team gründet: steht ab sofort gemerkt auf der Liste, und du weißt, was die Person antreibt. */
export function talentAusTeam(state: GameState, wer: NonNullable<Talent["frueher"]>, text: string): Talent {
  const z = talenteOf(state);
  const t = neu(state, z.naechste++, state.month, true, undefined, wer);
  t.merken = true;
  t.log = [{ month: state.month, text }];
  z.leute.push(t);
  return t;
}

export const imFonds = (a: Pick<TalentAnteil, "von">) => a.von.startsWith(FONDS);
export const anteilWertT = (z: TalenteState, a: TalentAnteil) => {
  const t = z.leute.find((x) => x.id === a.talent);
  return t && t.status !== "weg" ? (a.pct / 100) * t.wert * 0.85 : 0;
};
export const talenteWert = (state: Pick<GameState, "talente">): number => state.talente?.anteile.reduce((n, a) => n + (imFonds(a) ? 0 : anteilWertT(state.talente!, a)), 0) ?? 0;
export const talenteFondsWert = (state: Pick<GameState, "talente">, id: string): number => state.talente?.anteile.reduce((n, a) => n + (a.von === id ? anteilWertT(state.talente!, a) : 0), 0) ?? 0;

// ---------------------------------------------------------------------------
// Kennenlernen und beteiligen
// ---------------------------------------------------------------------------

export const warmeKontakte = (state: GameState) => state.contacts.filter((c) => c.met && c.warmth >= 60).length;
export function spurSperre(state: GameState, t: Talent, spur: number): string | null {
  if (t.spuren.includes(spur)) return "Das weißt du schon.";
  if (spur === 2 && warmeKontakte(state) < TALENTE.umfeldAb) return `Dafür brauchst du ${TALENTE.umfeldAb} Kontakte mit Wärme ab 60, du hast ${warmeKontakte(state)}.`;
  return null;
}

export const ticketsT = (t: Talent) => TALENTE.anteile.map((pct) => ({ pct, betrag: Math.max(TALENTE.minTicket, roundTo((t.wert * pct) / 100, 10_000)) }));
export function geldSperre(state: GameState, t: Talent, worth: number): string | null {
  if (t.status !== "da") return "Hier wird kein Geld mehr gesucht.";
  if (worth < TALENTE.ab) return `Ab ${mio(TALENTE.ab)} Vermögen nimmt man dich als Geldgeber ernst.`;
  const rest = t.geld === undefined ? 0 : TALENTE.pause - (state.month - t.geld);
  return rest > 0 ? `Mehr Anteile gibt es wieder in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}.` : null;
}

function schreibe(state: GameState, t: Talent, text: string): void {
  t.log = [{ month: state.month, text }, ...t.log].slice(0, 12);
}

// ---------------------------------------------------------------------------
// In die eigene Firma holen
// ---------------------------------------------------------------------------

export function wirtSperre(state: GameState, s: Startup, t: Talent, weg: Weg): string | null {
  if (controlPct(s) < 50) return "Dafür brauchst du die Mehrheit.";
  if (state.talente?.leute.some((x) => x.sparte?.firma === s.id)) return "Dort leitet schon ein junges Talent eine Sparte.";
  if (s.verkauf || s.gang || s.fusion || state.exits.some((e) => e.startupId === s.id && e.status === "open")) return "Während Verkauf, Börsengang oder Zusammenschluss geht das nicht.";
  if (weg !== "kopf" && companyValue(s) < t.wert * 0.4) return `Zu klein: Die Firma sollte mindestens ${mio(t.wert * 0.4)} wert sein.`;
  return null;
}
export const wirte = (state: GameState) => state.startups.filter((s) => s.status === "active" && s.stake > 0 && !s.corporate).sort((a, b) => companyValue(b) - companyValue(a));

export const holPreis = (t: Talent, weg: Weg) => (weg === "ganz" ? rundWert(t.wert * TALENTE.aufschlag.ganz) : weg === "halb" ? rundWert((t.wert * TALENTE.aufschlag.halb * TALENTE.halb) / 100) : roundTo(klemm(t.wert * 0.03, 250_000, 30_000_000), 10_000));
/** Was sofort fließt: Beim Kauf der ganzen Firma kommt ein Viertel erst nach vier Jahren. */
export const sofort = (t: Talent, weg: Weg) => Math.round(holPreis(t, weg) * (weg === "ganz" ? 1 - TALENTE.spaeter : 1));

export interface Grund {
  text: string;
  punkte: number;
}
/** Alles, was unabhängig vom Argument für oder gegen dich spricht, in Punkten von 100. */
export function gruende(state: GameState, z: TalenteState, t: Talent, s: Startup, weg: Weg): Grund[] {
  const d = talentDef(state, t);
  const l: Grund[] = [{ text: "Offenes Ohr", punkte: 12 }];
  const stufe = bekanntheitsStufe(state);
  if (stufe > 0) l.push({ text: "Man kennt dich", punkte: stufe * 4 });
  if (t.spuren.length > 0) l.push({ text: "Du hast dich vorher informiert", punkte: t.spuren.length * 3 });
  if (t.frueher) l.push({ text: "Ihr habt schon zusammen gearbeitet", punkte: 12 });
  if (z.anteile.some((a) => a.talent === t.id)) l.push({ text: "Du bist schon beteiligt", punkte: 10 });
  if (s.sector === d.sector) l.push({ text: `${s.name} arbeitet in derselben Branche`, punkte: 8 });
  if (companyValue(s) >= t.wert * 3) l.push({ text: `${s.name} ist viel größer`, punkte: 6 });
  l.push(weg === "ganz" ? { text: "30 % über dem Marktwert", punkte: 8 } : weg === "halb" ? { text: "Die eigene Firma bleibt bestehen", punkte: 10 } : { text: "Die eigene Firma zurücklassen", punkte: -6 });
  if (t.bieter) l.push({ text: `${t.bieter.wer} bietet auch`, punkte: -8 });
  return l;
}
const TRIFFT = 42;
export function chancen(state: GameState, z: TalenteState, t: Talent, s: Startup, weg: Weg): { trifft: number; daneben: number } {
  const basis = gruende(state, z, t, s, weg).reduce((n, g) => n + g.punkte, 0);
  return { trifft: klemm(basis + TRIFFT, 5, 92), daneben: klemm(basis - 6, 3, 92) };
}

export function versuchSperre(state: GameState, t: Talent): string | null {
  if (t.status !== "da") return "Nicht mehr zu haben.";
  const rest = t.versuch === undefined ? 0 : TALENTE.versuch - (state.month - t.versuch);
  return rest > 0 ? `Nach dem letzten Nein braucht es Zeit. Wieder in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}.` : null;
}

/** Wer den Preis zahlen kann, und warum nicht. */
export function zahlSperre(state: GameState, s: Startup, t: Talent, weg: Weg, payer: string): string | null {
  const jetzt = sofort(t, weg);
  if (payer === "anteile") return weg === "ganz" ? null : "Mit Anteilen geht nur der Kauf der ganzen Firma.";
  if (payer === "kasse") {
    if (weg === "halb") return "Die 49 % kaufst du selbst oder deine Holding.";
    return s.metrics.cash - jetzt < s.metrics.opex * 2 ? `In der Kasse von ${s.name} blieben keine zwei Monatskosten übrig.` : null;
  }
  if (payer.startsWith(FONDS)) return "Ein Fonds darf keine Leute für deine Firmen anwerben.";
  const da = szeneKasse(state, payer);
  return da < jetzt ? `Dort fehlen ${eur(jetzt - da)}.` : null;
}

function zahleAn(state: GameState, z: TalenteState, t: Talent, preis: number, wie: string): void {
  for (const a of z.anteile.filter((x) => x.talent === t.id)) {
    const erloes = Math.round((a.pct / 100) * preis);
    abrechnenVon(state, a.von, erloes, a.kosten);
    z.fertig = [{ month: state.month, name: talentDef(state, t).firma, kosten: a.kosten, erloes, wie }, ...z.fertig].slice(0, 16);
  }
  z.anteile = z.anteile.filter((x) => x.talent !== t.id);
}

function holen(ctx: Ctx, z: TalenteState, t: Talent, a: Extract<TalentAction, { move: "holen" }>): void {
  const { state } = ctx;
  const d = talentDef(state, t);
  const s = state.startups.find((x) => x.id === a.firma);
  if (!s || !wirte(state).some((x) => x.id === s.id)) return ctx.fail("Diese Firma gehört dir nicht.");
  const why = versuchSperre(state, t) ?? wirtSperre(state, s, t, a.weg) ?? zahlSperre(state, s, t, a.weg, a.payer);
  if (why) return ctx.fail(why);
  ctx.spend("search", `${d.name} überzeugen`, 2);
  const trifft = a.argument === d.motiv.id;
  const c = chancen(state, z, t, s, a.weg);
  const ja = mnaRandom(state, `talent-ja|${t.id}|${state.month}`)() * 100 < (trifft ? c.trifft : c.daneben);
  t.merken = true;
  if (!ja) {
    t.versuch = state.month;
    const text = trifft ? "Das Argument saß, trotzdem heute ein Nein. In drei Monaten kann das anders aussehen." : "Höfliches Nein. Was du geboten hast, war nicht das, worum es geht.";
    schreibe(state, t, `Du willst ${d.vorname} zu ${s.name} holen. ${text}`);
    ctx.mail({ kind: "deal", from: d.name, subject: "Danke, aber nein", body: `Danke für das Gespräch über ${s.name}. ${trifft ? "Du hast verstanden, worum es mir geht, das passiert selten. Im Moment fühlt es sich trotzdem falsch an. Frag mich in ein paar Monaten noch einmal." : "Das Angebot ist großzügig. Aber es beantwortet eine Frage, die ich gar nicht habe. Vielleicht reden wir ein anderes Mal darüber, was ich eigentlich vorhabe."}` });
    return;
  }
  const preis = holPreis(t, a.weg);
  const jetzt = sofort(t, a.weg);
  let next: Startup = s;
  let womit = `aus der Kasse von ${s.name}`;
  let von: string | null = null;
  if (a.payer === "kasse") next = { ...s, metrics: { ...s.metrics, cash: s.metrics.cash - jetzt } };
  else if (a.payer === "anteile") {
    const teil = preis / (companyValue(s) + preis);
    next = { ...s, stake: s.stake * (1 - teil), capTable: dilute(s.capTable, teil, { id: `talent-${t.id}`, name: `${d.name} (${d.firma})`, kind: "investor" }) };
    womit = `mit ${(teil * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % neuen Anteilen an ${s.name}`;
  } else {
    von = bezahleFrueh(state, a.payer, jetzt);
    if (!von) return ctx.fail("Das Geld ist dort nicht da.");
    womit = von === "p" ? "mit deinem Geld" : "mit Geld deiner Holding";
    if (a.weg !== "halb") {
      // Dein Geld geht als neues Kapital in die Firma, die damit zahlt.
      const stake = stakeMitGeld(s, jetzt);
      const keep = (100 - stake) / Math.max(0.0001, 100 - s.stake);
      next = { ...s, stake, capTable: s.capTable.map((h) => ({ ...h, pct: h.pct * keep })), playerCost: (s.playerCost ?? 0) + jetzt };
    }
  }
  const mit = a.weg === "ganz" ? t.umsatz : a.weg === "halb" ? t.umsatz * 0.15 : 0;
  const m = next.metrics;
  const marge = 0.6;
  const umsatz = m.revenue + mit;
  const kosten = roundTo(mit * marge * 0.98 + (a.weg === "kopf" ? 60_000 : 25_000), 1_000);
  const start = Math.max(20_000, a.weg === "kopf" ? Math.min(m.revenue * 0.06, t.umsatz * 0.3) : Math.max(mit, m.revenue * 0.05));
  next = {
    ...next,
    ...(next.refRevenue !== undefined ? { refRevenue: next.refRevenue + mit } : {}),
    ...(next.lbo ? { lbo: { ...next.lbo, refRevenue: (next.lbo.refRevenue ?? next.metrics.revenue) + mit } } : {}),
    metrics: {
      ...m,
      revenue: umsatz,
      grossMargin: (m.grossMargin * m.revenue + marge * mit) / Math.max(1, umsatz),
      opex: m.opex + kosten,
      team: m.team + (a.weg === "ganz" ? Math.max(4, Math.round((t.umsatz * 12) / 140_000)) : a.weg === "halb" ? 6 : 2),
      topCustomer: m.topCustomer * (m.revenue / Math.max(1, umsatz)),
      sparte: Math.round(start),
      axes: { ...m.axes, product: Math.min(100, m.axes.product + 5), edge: Math.min(100, m.axes.edge + 8) },
    },
    history: next.history.map((h) => ({ ...h, revenue: h.revenue + mit / Math.pow(1.03, Math.max(0, state.month - h.month)) })),
    ...(a.weg === "ganz" ? { kaeufe: [...(next.kaeufe ?? []), { id: t.id, name: d.firma, art: "technik" as const, month: state.month, ev: preis }] } : {}),
  };
  ctx.replace(next);
  t.status = "bei";
  delete t.bieter;
  t.sparte = {
    firma: s.id, weg: a.weg, seit: state.month, umsatz: start, start, freiheit: 40, bindung: a.weg === "ganz" ? 72 : a.weg === "halb" ? 64 : 52, tempo: 0, letzte: state.month, war: [],
    ...(a.weg === "ganz" && a.payer !== "anteile" ? { rest: { betrag: preis - jetzt, faellig: state.month + TALENTE.spaeterNach } } : {}),
  };
  if (a.weg === "ganz") zahleAn(state, z, t, preis, `Verkauf an ${s.name}`);
  else if (a.weg === "halb") {
    z.anteile.push({ id: ctx.id("ta"), talent: t.id, von: von!, pct: TALENTE.halb, kosten: jetzt, seit: state.month });
    for (const x of z.anteile) if (x.talent === t.id && x.id !== z.anteile.at(-1)!.id) x.pct *= 0.51;
    t.tempo *= 0.55;
  } else {
    t.tempo *= 0.3;
    t.wert = rundWert(t.wert * 0.6);
    ctx.reputation(-2);
  }
  schreibe(state, t, `${d.vorname} kommt zu ${s.name}.`);
  state.news.unshift({ month: state.month, title: a.weg === "ganz" ? `${s.name} kauft ${d.firma}` : `${d.name} wechselt zu ${s.name}`, text: a.weg === "kopf" ? `Die Investoren von ${d.firma} sind wütend: Ohne ${d.vorname} ist die Firma nur noch halb so viel wert.` : `${mio(preis)} für ${a.weg === "ganz" ? "die ganze Firma" : "49 % und den Kopf dahinter"}. ${d.name}, ${d.alter}, leitet dort ab sofort eine eigene Sparte.`, startupIds: [s.id] });
  ctx.lesson("talente");
  ctx.mail({ kind: "founder", from: `${d.name}, ${s.name}`, subject: "Mein erster Tag", body: `Du hast ${trifft ? "genau verstanden, was ich will" : "mich trotzdem überredet"}. Bezahlt wurde ${womit}${a.weg === "ganz" && a.payer !== "anteile" ? `, der Rest von ${mio(preis - jetzt)} kommt in vier Jahren` : ""}.\n\nIch baue bei ${s.name} jetzt eine eigene Sparte auf, zu Beginn mit ${eur(Math.round(start))} Umsatz im Monat. In den nächsten Monaten werde ich dich um Dinge bitten. Was du antwortest, entscheidet, wie weit wir kommen.`, startupId: s.id });
}

// ---------------------------------------------------------------------------
// Die Sparte
// ---------------------------------------------------------------------------

export const freiheitText = (n: number) => (n < 22 ? "arbeitet streng nach deinen Vorgaben" : n < 48 ? "entscheidet den Alltag selbst" : n < 72 ? "führt die Sparte wie eine eigene Firma" : "macht, was der eigene Kopf für richtig hält");
export const bindungText = (n: number) => (n < 25 ? "auf dem Sprung" : n < 45 ? "unzufrieden" : n < 70 ? "zufrieden" : "fest an deiner Seite");
export const anliegenDef = (id: string): Anliegen => ANLIEGEN.find((x) => x.id === id)!;
export const einmaligBetrag = (sp: Sparte, o: AnliegenOption) => (o.einmalig ? roundTo(Math.max(80_000, sp.umsatz * o.einmalig), 10_000) : 0);
export const laufendBetrag = (sp: Sparte, o: AnliegenOption) => (o.laufend ? roundTo(Math.max(5_000, sp.umsatz * o.laufend), 1_000) : 0);

/** Wachstum der Sparte im Monat: Können, Freiheit, Zufriedenheit und wie groß sie schon ist. */
export function spartenTempo(state: Pick<GameState, "seed" | "startups">, t: Talent): number {
  const sp = t.sparte!;
  const d = talentDef(state, t);
  const groesse = Math.max(0, Math.log2(sp.umsatz / (400_000 * MODELLE[d.modell].raum))) * 0.012;
  // Kunden und Wege der großen Firma stehen offen: Je mehr davon noch ungenutzt sind, desto schneller geht es.
  const wirt = state.startups.find((x) => x.id === sp.firma)?.metrics.revenue ?? sp.umsatz;
  const wege = klemm(Math.log2(Math.max(1, wirt / sp.umsatz)) * 0.008, 0, 0.03);
  const kraft = 0.012 + wege + d.guete * 0.045 + (sp.freiheit / 100) * 0.015 + (d.modell === "ki" ? 0.015 : 0) + sp.tempo;
  return klemm(kraft * klemm(0.4 + sp.bindung / 85, 0.4, 1.15) - groesse, -0.02, 0.17);
}

function antworte(ctx: Ctx, t: Talent, wahl: number, selbst: boolean, notes?: string[]): void {
  const { state } = ctx;
  const sp = t.sparte!;
  const a = anliegenDef(sp.frage!.id);
  const o = a.options[wahl]!;
  const d = talentDef(state, t);
  const s = state.startups.find((x) => x.id === sp.firma)!;
  const einmalig = einmaligBetrag(sp, o);
  if (einmalig > 0 && s.metrics.cash < einmalig) return ctx.fail(`In der Kasse von ${s.name} fehlen ${eur(einmalig - s.metrics.cash)}.`);
  const klappt = o.chance === undefined || mnaRandom(state, `talent-klappt|${t.id}|${a.id}|${state.month}`)() < o.chance;
  const doppelt = o.fuer?.includes(d.motiv.id) && o.bindung > 0;
  sp.freiheit = klemm(sp.freiheit + o.freiheit * (d.motiv.id === "freiheit" && o.freiheit < 0 ? 1.3 : 1), 0, 100);
  sp.bindung = klemm(sp.bindung + o.bindung * (doppelt ? 1.8 : 1), 0, 100);
  sp.tempo = klemm(sp.tempo + (klappt ? o.tempo : -0.004), -0.03, 0.04);
  sp.war = [a.id, ...sp.war].slice(0, 6);
  sp.letzte = state.month;
  delete sp.frage;
  ctx.replace(applyDelta(s, { cash: -einmalig, opex: laufendBetrag(sp, o), morale: o.stimmung ?? 0 }));
  const wie = `${klappt ? "" : "Es hat leider nicht geklappt, das Geld ist weg. "}${d.vorname} ${freiheitText(sp.freiheit)} und ist ${bindungText(sp.bindung)}.`;
  schreibe(state, t, `${setze(a.titel, d, s.name)}: ${selbst ? "" : "ohne dich entschieden, "}„${setze(o.label, d, s.name)}“. ${wie}`);
  if (!selbst) notes?.push(`${s.name}: ${d.name} hat keine Antwort von dir bekommen. ${wie}`);
}

function geht(ctx: Ctx, z: TalenteState, t: Talent, notes: string[]): void {
  const { state } = ctx;
  const sp = t.sparte!;
  const d = talentDef(state, t);
  const s = state.startups.find((x) => x.id === sp.firma)!;
  const teil = Math.min(0.5, sp.umsatz / Math.max(1, s.metrics.revenue));
  const next = applyDelta(s, { revenuePct: -teil * 0.35, morale: -7 });
  ctx.replace({ ...next, push: next.push?.filter((p) => p.id !== "sparte"), metrics: { ...next.metrics, sparte: undefined } });
  t.status = "weg";
  t.ende = state.month;
  delete t.sparte;
  // Wer im Streit geht, fängt neu an und steht wieder auf der Liste.
  const n = neu(state, z.naechste++, state.month, true, t.person ?? t.id);
  schreibe(state, n, `Hat bis eben eine Sparte bei ${s.name} geleitet und gründet jetzt wieder selbst.`);
  n.merken = true;
  z.leute.push(n);
  notes.push(`${d.name} verlässt ${s.name} und gründet ${talentDef(state, n).firma}. Ein Teil der Kunden geht mit.`);
  state.news.unshift({ month: state.month, title: `${d.name} verlässt ${s.name}`, text: `Gemeinsam war es zuletzt schwierig. Die neue Firma heißt ${talentDef(state, n).firma}.`, startupIds: [s.id] });
  ctx.mail({ kind: "founder", from: d.name, subject: "Ich gehe", body: `Ich habe es dir einige Male gesagt, vielleicht nicht laut genug. Bei ${s.name} kann ich nicht das tun, wofür ich gekommen bin. Ein paar Kunden und zwei Leute kommen mit.\n\nWir sehen uns wieder, vermutlich auf der anderen Seite des Tisches.`, startupId: s.id });
}

function sparteMonat(ctx: Ctx, z: TalenteState, t: Talent, notes: string[]): void {
  const { state } = ctx;
  const sp = t.sparte!;
  const d = talentDef(state, t);
  let s = state.startups.find((x) => x.id === sp.firma);
  // Zusammengelegt: Die Sparte zieht mit um.
  if (s?.status === "merged" && s.mergedInto) {
    const ziel = state.startups.find((x) => x.id === s!.mergedInto);
    if (ziel) sp.firma = ziel.id;
    s = ziel;
  }
  if (!s || s.status !== "active" || s.stake <= 0) {
    t.status = "weg";
    t.ende = state.month;
    delete t.sparte;
    schreibe(state, t, "Bleibt bei der Firma, die dir nicht mehr gehört.");
    return;
  }
  const r = mnaRandom(state, `talent-sparte|${t.id}|${state.month}`);
  if (sp.frage && state.month > sp.frage.bis) {
    const a = anliegenDef(sp.frage.id);
    // Ohne Antwort gilt das Übliche, und es kränkt ein wenig. Was die Kasse nicht hergibt, fällt aus.
    const geht = (i: number) => einmaligBetrag(sp, a.options[i]!) <= Math.max(0, s!.metrics.cash);
    antworte(ctx, t, geht(a.sonst) ? a.sonst : [2, 1, 0].find(geht)!, false, notes);
    sp.bindung = Math.max(0, sp.bindung - 4);
    s = state.startups.find((x) => x.id === sp.firma)!;
  }
  sp.bindung = Math.max(0, sp.bindung - 0.5 - (d.motiv.id === "freiheit" && sp.freiheit < 40 ? 0.8 : 0));
  if (sp.rest && state.month >= sp.rest.faellig) {
    ctx.replace({ ...s, metrics: { ...s.metrics, cash: s.metrics.cash - sp.rest.betrag } });
    notes.push(`${s.name} zahlt ${d.name} die vereinbarten ${mio(sp.rest.betrag)} nach vier Jahren.`);
    delete sp.rest;
    sp.bindung = Math.max(0, sp.bindung - 12);
    s = state.startups.find((x) => x.id === sp.firma)!;
  }
  if (sp.bindung <= TALENTE.geht && r() < 0.35) return geht(ctx, z, t, notes);
  const tempo = spartenTempo(state, t);
  const vorher = sp.umsatz;
  sp.umsatz = Math.min(s.metrics.revenue * 0.95, sp.umsatz * (1 + tempo));
  const anteil = Math.min(0.95, vorher / Math.max(1, s.metrics.revenue));
  ctx.replace({ ...s, metrics: { ...s.metrics, sparte: Math.round(sp.umsatz) }, push: [...(s.push ?? []).filter((p) => p.id !== "sparte"), { id: "sparte", month: state.month, left: 2, growth: Math.max(0, anteil * tempo) }] });
  if (!sp.frage && state.month - sp.letzte >= 4 && r() < 0.4) {
    const offen = ANLIEGEN.filter((a) => !sp.war.includes(a.id));
    const a = offen[Math.floor(r() * offen.length)]!;
    sp.frage = { id: a.id, bis: state.month + 1 };
    ctx.mail({ kind: "founder", from: `${d.name}, ${s.name}`, subject: setze(a.titel, d, s.name), body: `${setze(a.text, d, s.name)}\n\nAntworte unter Rangliste, „Im Blick“.`, startupId: s.id, action: "talent" });
  }
}

// ---------------------------------------------------------------------------
// Züge und Monat
// ---------------------------------------------------------------------------

export function playTalent(ctx: Ctx, a: TalentAction): void {
  const { state } = ctx;
  const z = talenteOf(state);
  const t = z.leute.find((x) => x.id === a.id);
  if (!t || t.status === "weg") return ctx.fail("Diese Person ist nicht mehr auf der Liste.");
  const d = talentDef(state, t);
  if (a.move === "antwort") {
    if (!t.sparte?.frage) return ctx.fail("Hier wartet gerade keine Frage.");
    ctx.spend("search", `Gespräch mit ${d.name}`, 1);
    return antworte(ctx, t, a.wahl, true);
  }
  if (a.move === "merken") {
    if (t.merken) delete t.merken;
    else t.merken = true;
    return;
  }
  if (t.status !== "da") return ctx.fail(`${d.name} arbeitet schon für dich.`);
  if (a.move === "spur") {
    const why = spurSperre(state, t, a.spur);
    if (why) return ctx.fail(why);
    if (a.spur === 1) {
      if (!bezahleFrueh(state, "p", TALENTE.recherche)) return ctx.fail(`Dir fehlen ${eur(TALENTE.recherche - state.cash)} für die Recherche.`);
    } else ctx.spend("search", a.spur === 0 ? `Mittagessen mit ${d.name}` : `Umhören über ${d.name}`, 1);
    t.spuren.push(a.spur);
    t.merken = true;
    return;
  }
  if (a.move === "beteiligen") {
    const why = geldSperre(state, t, ctx.worth());
    if (why) return ctx.fail(why);
    const k = ticketsT(t)[a.wahl]!;
    if (szeneKasse(state, a.payer) < k.betrag) return ctx.fail(`Dort fehlen ${eur(k.betrag - szeneKasse(state, a.payer))}.`);
    ctx.spend("consortium", `Einstieg bei ${d.firma}`, 1);
    const von = bezahleFrueh(state, a.payer, k.betrag);
    if (!von) return ctx.fail("Das Geld ist dort nicht da.");
    z.anteile.push({ id: ctx.id("ta"), talent: t.id, von, pct: (k.betrag / t.wert) * 100, kosten: k.betrag, seit: state.month });
    t.geld = state.month;
    t.merken = true;
    // Neues Geld bringt Tempo.
    t.tempo += k.pct * 0.0012;
    schreibe(state, t, `Du steigst mit ${eur(k.betrag)} ein.`);
    return;
  }
  holen(ctx, z, t, a);
}

export function talenteMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const z = talenteOf(state);
  for (const t of [...z.leute]) {
    if (t.status === "weg") continue;
    const d = talentDef(state, t);
    const r = mnaRandom(state, `talent-monat|${t.id}|${state.month}`);
    if (t.sparte) sparteMonat(ctx, z, t, notes);
    const meine = z.anteile.some((a) => a.talent === t.id);
    if (t.status !== "da" && !meine) continue;
    const nah = Boolean(t.merken) || meine;
    t.umsatz = Math.round(t.umsatz * (1 + t.tempo));
    const boden = t.status === "bei" ? 0.01 : 0.008 + d.guete * 0.04;
    t.tempo = klemm(t.tempo + (boden - t.tempo) * 0.025 + (r() - 0.5) * 0.008, -0.03, 0.22);
    t.wert = Math.max(500_000, rundWert(t.wert + (marktwert(state, t, d) - t.wert) * 0.35));
    t.verlauf = [...t.verlauf, t.wert].slice(-24);
    const ende = (preis: number, wie: string, titel: string, text: string) => {
      const kosten = z.anteile.filter((a) => a.talent === t.id).reduce((n, a) => n + a.kosten, 0);
      const pct = z.anteile.filter((a) => a.talent === t.id).reduce((n, a) => n + a.pct, 0);
      zahleAn(state, z, t, preis, wie);
      if (!t.sparte) {
        t.status = "weg";
        t.ende = state.month;
      }
      delete t.bieter;
      schreibe(state, t, text);
      if (nah || preis > 3e8) state.news.unshift({ month: state.month, title: titel, text, startupIds: [] });
      if (nah) notes.push(`${text}${kosten > 0 ? ` Aus deinen ${mio(kosten)} werden ${mio((pct / 100) * preis)}.` : ""}`);
    };
    const w = r();
    if (w < 0.0015 + Math.pow(1 - d.guete, 2) * 0.022) {
      ende(0, "Insolvenz", `${d.firma} gibt auf`, `${d.firma} ist zahlungsunfähig. ${d.name} macht erst einmal Pause.`);
      continue;
    }
    if (t.wert >= TALENTE.boerseAb && w > 0.93) {
      ende(t.wert, "Börsengang", `${d.firma} geht an die Börse`, `${d.firma} geht mit ${mio(t.wert)} an die Börse, geführt von ${d.name}, ${d.alter}.`);
      continue;
    }
    if (t.status !== "da") continue;
    if (t.bieter) {
      if (state.month > t.bieter.bis) {
        if (r() < 0.65) ende(t.wert * 1.2, `Verkauf an ${t.bieter.wer}`, `${t.bieter.wer} holt ${d.name}`, `${t.bieter.wer} kauft ${d.firma} für ${mio(t.wert * 1.2)}. ${d.name} ist damit vergeben.`);
        else {
          schreibe(state, t, `Sagt ${t.bieter.wer} ab.`);
          if (nah) notes.push(`${d.name} hat ${t.bieter.wer} abgesagt.`);
          delete t.bieter;
        }
      }
    } else if (state.month - t.seit >= 4 && r() < 0.012 + d.guete * 0.018) {
      t.bieter = { wer: JAEGER[Math.floor(r() * JAEGER.length)]!, bis: state.month + 1 };
      schreibe(state, t, `${t.bieter.wer} macht ein Angebot.`);
      if (nah) ctx.mail({ kind: "deal", from: "Deine Assistenz", subject: `${t.bieter.wer} will ${d.name}`, body: `${t.bieter.wer} hat ein Angebot für ${d.firma} gemacht. ${d.name} entscheidet sich bis Ende des nächsten Monats. Willst du ${d.vorname} für eine deiner Firmen, dann jetzt.`, action: "talent" });
    }
  }
  z.leute = z.leute.filter((t) => t.status !== "weg" || state.month - (t.ende ?? 0) <= 3);
  z.leute = z.leute.filter((t) => t.status !== "bei" || t.sparte || z.anteile.some((a) => a.talent === t.id));
  if (z.leute.filter((t) => t.status === "da").length < TALENTE.zahl && mnaRandom(state, `talent-neu|${state.month}`)() < 0.6) {
    const t = neu(state, z.naechste++, state.month, true);
    schreibe(state, t, "Neu auf der Liste.");
    z.leute.push(t);
  }
}

/** Was auf dich wartet: Fragen deiner Talente und Angebote anderer für jemanden, den du dir gemerkt hast. */
export const talentAufgaben = (state: Pick<GameState, "talente">) => state.talente?.leute.filter((t) => t.sparte?.frage || (t.bieter && t.merken)).length ?? 0;
