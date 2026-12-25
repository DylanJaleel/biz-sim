import { figurFuer } from "./faelle";
import type { Figur } from "./fall-regeln";
import { mnaRandom, targetDeal } from "./lbo";
import { listedOf, listedPrice } from "./market";
import { eur, mio, pickOf, roundTo, type Ctx } from "./mna-core";
import { rang } from "./ruf";
import { PROMIS, STUFEN_RUHM, THEMEN, type PromiDef, type ThemaId } from "./ruhm-texte";
import { applyDelta } from "./sim";
import { setPrice } from "./stakes";
import { book, holdingList, holdingsOf } from "./tax";
import type { GameState, Startup } from "./types";
import { companyValue, jung } from "./venture";

// Bekanntheit: Geld allein macht nicht berühmt. Sie wächst durch Käufe, Verkäufe, Artikel und Auftritte
// und verblasst, wenn nichts passiert. Daraus entsteht Einfluss, den du ausgibst; was daraus wird, siehst
// du Monate später. Der Preis: Verkäufer verlangen mehr, Artikel treffen härter, Fremde stehen vor dem Haus.
// Wer die Öffentlichkeit meidet, kauft billiger und hört Vertrauliches, hat aber wenig Einfluss.

export const RUHM = {
  still: { monate: 6, preis: -0.02, laune: 6, tippPause: 5, tipp: 0.16, nachlass: 0.08 },
  /** Aufschlag, Stimmung am Verhandlungstisch und Wucht von Artikeln je Stufe. */
  preis: 0.01,
  laune: -2,
  wucht: 0.06,
  einfluss: { monat: [0, 1, 2, 3, 4], max: [0, 6, 12, 18, 24] },
  kosten: { empfehlen: 4, thema: 6, bremsen: 3, aktie: 8 },
  schutz: [0, 18_000],
  empfehlenPause: 6,
  aktie: { sprung: 0.07, monate: 3, sperre: 24, strafe: 3, min: 250_000 },
  frist: 2,
  marke: { dauer: 12, min: 150_000, max: 6_000_000, anteil: 0.004 },
  werbung: { dauer: 8, schub: 0.005, schubReif: 0.002 },
} as const;

export type Schutz = 0 | 1;
export type VorgangArt = "promi" | "skandal" | "werk" | "rettung" | "beirat" | "belagerung";
export interface Vorgang {
  art: VorgangArt;
  month: number;
  promi?: string;
  startupId?: string;
  betrag: number;
}
export type Wirkung =
  | { art: "empfehlen"; due: number; startupId: string }
  | { art: "thema"; due: number; thema: ThemaId }
  | { art: "aktie"; due: number; id: string; vorher: number; aktien: number; hoch: boolean }
  | { art: "marke"; due: number; promi: string; einsatz: number; owner?: string }
  | { art: "werbung"; due: number; promi: string; startupId: string }
  | { art: "werk"; due: number; startupId: string; betrag: number }
  | { art: "einbruch"; due: number };

export interface RuhmState {
  wert: number;
  /** Die höchste erreichte Stufe; sie bleibt. */
  stufe: number;
  einfluss: number;
  still?: boolean;
  /** Monat des letzten Wechsels zwischen offen und still. */
  seit?: number;
  schutz: Schutz;
  verlauf: { month: number; plus: number; grund: string }[];
  vorgang?: Vorgang;
  laeuft: Wirkung[];
  zuletzt: Record<string, number>;
  ergebnisse: { month: number; text: string; gut: boolean }[];
}

export type EinsatzArt = { art: "empfehlen"; startupId: string } | { art: "thema"; thema: ThemaId } | { art: "bremsen"; storyId: string } | { art: "aktie"; id: string; hoch: boolean };
export type RuhmAction =
  | { type: "ruhm"; move: "still"; still: boolean }
  | { type: "ruhm"; move: "schutz"; schutz: Schutz }
  | { type: "ruhm"; move: "einsatz"; was: EinsatzArt }
  | { type: "ruhm"; move: "antwort"; wahl: string; payer?: string; startupId?: string };

const klemm = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const promiDef = (id: string | undefined): PromiDef => PROMIS.find((p) => p.id === id) ?? PROMIS[0]!;
export const promiFigur = (p: PromiDef): Figur => figurFuer(p.name, p.female, []);
const wuerfel = (state: GameState, zweck: string) => mnaRandom(state, `ruhm|${zweck}|${state.month}`);

// ---------------------------------------------------------------------------
// Bekanntheit
// ---------------------------------------------------------------------------

/** Wohin deine Bekanntheit von allein strebt: aus Vermögen und Ruf. Alles darüber musst du dir holen. */
export function ruheWert(state: GameState, worth: number, still = state.ruhm?.still ?? false): number {
  const punkte: [number, number][] = [[0, 0], [10e6, 12], [100e6, 32], [500e6, 48], [1e9, 58], [5e9, 74]];
  let geld = 74;
  for (let i = 1; i < punkte.length; i++) {
    const [a, x] = punkte[i - 1]!;
    const [b, y] = punkte[i]!;
    if (worth <= b) {
      geld = x + ((Math.max(0, worth) - a) / (b - a)) * (y - x);
      break;
    }
  }
  return Math.round((geld + rang(state) * 0.2) * (still ? 0.45 : 1));
}

export function stufeFuer(worth: number, wert: number): number {
  let n = 0;
  STUFEN_RUHM.forEach((s, i) => {
    if (worth >= s.vermoegen && wert >= s.wert) n = i;
  });
  return n;
}

/** Nur lesen. Ältere Spielstände starten dort, wo Vermögen und Ruf sie hinstellen. */
/** Stufe der Bekanntheit, ohne das Vermögen neu zu rechnen. */
export const bekanntheitsStufe = (state: Pick<GameState, "ruhm">) => state.ruhm?.stufe ?? 0;

export function ruhmRead(state: GameState, worth: number): RuhmState {
  if (state.ruhm) return state.ruhm;
  const wert = ruheWert(state, worth);
  const stufe = stufeFuer(worth, wert);
  return { wert, stufe, einfluss: RUHM.einfluss.max[stufe]! / 2, schutz: 0, verlauf: [], laeuft: [], zuletzt: {}, ergebnisse: [] };
}

function ruhmOf(ctx: Ctx): RuhmState {
  ctx.state.ruhm ??= ruhmRead(ctx.state, ctx.worth());
  return ctx.state.ruhm;
}

function gewinne(state: GameState, r: RuhmState, plus: number, grund: string): void {
  // Oben wird es zäher: Von 80 auf 85 braucht es mehr als von 20 auf 25.
  const echt = plus > 0 ? Math.max(1, Math.round(plus * (r.wert > 70 ? 0.5 : 1) * (r.still ? 0.4 : 1))) : plus;
  const vorher = r.wert;
  r.wert = klemm(r.wert + echt, 0, 100);
  if (r.wert !== vorher) r.verlauf = [{ month: state.month, plus: r.wert - vorher, grund }, ...r.verlauf].slice(0, 10);
}

/** Andere Teile des Spiels melden, dass etwas dich bekannter macht. */
export const bekannter = (ctx: Ctx, plus: number, grund: string): void => gewinne(ctx.state, ruhmOf(ctx), plus, grund);

/** Aufschlag auf neue Angebote von Inhabern: 0.03 = 3 % teurer, negativ = billiger. */
export const ruhmPreis = (state: GameState): number => (!state.ruhm || state.ruhm.stufe === 0 ? 0 : state.ruhm.still ? RUHM.still.preis : state.ruhm.stufe * RUHM.preis);
export const ruhmLaune = (state: GameState): number => (!state.ruhm || state.ruhm.stufe === 0 ? 0 : state.ruhm.still ? RUHM.still.laune : state.ruhm.stufe * RUHM.laune);
export const ruhmWucht = (state: GameState): number => (!state.ruhm || state.ruhm.still ? 1 : 1 + state.ruhm.stufe * RUHM.wucht);
export const schutzKosten = (state: GameState): number => RUHM.schutz[state.ruhm?.schutz ?? 0];
/** Anteile an Marken von Prominenten zum Einstandspreis. */
export const markenWert = (state: GameState): number => (state.ruhm?.laeuft ?? []).reduce((n, w) => n + (w.art === "marke" ? w.einsatz : 0), 0);
/** Platz auf der Liste der Reichsten, eine Schätzung nach Vermögen. */
export const reichenPlatz = (worth: number): number | null => (worth < 300e6 ? null : Math.max(1, Math.round(500 * Math.pow(300e6 / worth, 1.05))));

// ---------------------------------------------------------------------------
// Einfluss ausgeben
// ---------------------------------------------------------------------------

const eigene = (state: GameState) => state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake >= 10);
/** Wie wahrscheinlich eine Empfehlung hält, was sie verspricht: Das Produkt entscheidet. */
export const empfehlChance = (s: Startup) => klemm(0.15 + (s.metrics.axes.product / 100) * 0.8, 0.2, 0.92);
export function themaChance(state: GameState, r: RuhmState): number {
  return klemm(0.4 + r.stufe * 0.07 + (state.press?.chief ? 0.08 : 0), 0, 0.85);
}

export function einsatzSperre(state: GameState, r: RuhmState, was: EinsatzArt): string | null {
  const kostet = RUHM.kosten[was.art];
  const ab = was.art === "empfehlen" || was.art === "bremsen" ? 1 : was.art === "thema" ? 2 : 4;
  if (r.stufe < ab) return `Erst als „${STUFEN_RUHM[ab]!.name}“.`;
  if (was.art === "empfehlen") {
    const seit = r.zuletzt[`empfehlen|${was.startupId}`];
    if (seit !== undefined && state.month - seit < RUHM.empfehlenPause) return `Erst in ${seit + RUHM.empfehlenPause - state.month} Monaten wieder, sonst nutzt es sich ab.`;
  }
  if (was.art === "thema" && r.laeuft.some((w) => w.art === "thema")) return "Du kämpfst gerade schon für ein Thema.";
  if (was.art === "aktie") {
    if (r.laeuft.some((w) => w.art === "aktie")) return "Dein letzter Satz wirkt noch nach.";
    if (r.zuletzt.aktiensperre !== undefined && state.month < r.zuletzt.aktiensperre) return `Die Börsenaufsicht hat dir das verboten, noch ${r.zuletzt.aktiensperre - state.month} Monate.`;
  }
  if (r.einfluss < kostet) return `Dafür brauchst du ${kostet} Einfluss, du hast ${Math.floor(r.einfluss)}.`;
  return null;
}

function einsetzen(ctx: Ctx, was: EinsatzArt): void {
  const { state } = ctx;
  const r = ruhmOf(ctx);
  const why = einsatzSperre(state, r, was);
  if (why) ctx.fail(why);
  if (was.art === "empfehlen") {
    const s = eigene(state).find((x) => x.id === was.startupId);
    if (!s) return ctx.fail("Empfehlen kannst du nur Firmen, an denen du mindestens 10 % hältst.");
    ctx.spend("event", `Auftritt für ${s.name}`, 1);
    r.zuletzt[`empfehlen|${s.id}`] = state.month;
    r.laeuft.push({ art: "empfehlen", due: state.month + 3, startupId: s.id });
  } else if (was.art === "thema") {
    ctx.spend("event", `Gespräche in Berlin: ${THEMEN[was.thema].titel}`, 2);
    r.laeuft.push({ art: "thema", due: state.month + 6, thema: was.thema });
  } else if (was.art === "bremsen") {
    const st = state.press?.stories.find((x) => x.id === was.storyId);
    if (!st || st.positive) return ctx.fail("Diese Geschichte läuft nicht mehr.");
    st.heat = Math.round(st.heat * 0.6);
    const p = (state.press!.people[st.lead] ??= { att: 0, memory: [] });
    p.att = klemm(p.att - 10, -100, 100);
    p.memory = [{ month: state.month, text: "Du hast in der Redaktion angerufen", delta: -10 }, ...p.memory].slice(0, 6);
    r.ergebnisse = [{ month: state.month, gut: true, text: `„${st.title}“ rutscht nach hinten. Die Redaktion vergisst den Anruf nicht.` }, ...r.ergebnisse].slice(0, 8);
  } else {
    const d = listedOf(was.id, state.market);
    if (!d) return ctx.fail("Diese Aktie gibt es nicht.");
    const vorher = listedPrice(state.market, d.id);
    setPrice(state.market, d.id, vorher * (1 + (was.hoch ? 1 : -1) * RUHM.aktie.sprung));
    r.laeuft.push({ art: "aktie", due: state.month + RUHM.aktie.monate, id: d.id, vorher, aktien: state.market.stakes?.[d.id]?.shares ?? 0, hoch: was.hoch });
    gewinne(state, r, 2, `Dein Satz über ${d.name}`);
  }
  r.einfluss -= RUHM.kosten[was.art];
}

// ---------------------------------------------------------------------------
// Was auf dem Tisch liegt
// ---------------------------------------------------------------------------

export interface Wahl {
  id: string;
  label: string;
  folge: string;
  /** Kosten, die du oder eine Holding zahlst. */
  zahlst?: number;
  /** Kosten aus der Kasse der Firma. */
  firma?: number;
  tage?: number;
  /** Dafür wählst du eine deiner Firmen. */
  firmaWaehlen?: boolean;
}

/** Was ein Werbevertrag die Firma kostet. */
export const gage = (s: Startup) => roundTo(klemm(s.metrics.revenue * 12 * 0.02, 30_000, 1_500_000), 5_000);
export const werbeFirmen = (state: GameState) => eigene(state).filter((s) => s.metrics.cash >= gage(s) * 1.2);

export function vorgangText(state: GameState, v: Vorgang): { titel: string; text: string; von: string; wahl: Wahl[] } {
  const p = promiDef(v.promi);
  const s = state.startups.find((x) => x.id === v.startupId);
  const name = s?.name ?? "deine Firma";
  switch (v.art) {
    case "promi":
      return {
        von: `${p.name}, ${p.beruf}`,
        titel: `${p.name} sucht Geld für „${p.marke}“`,
        text: `${p.idee}. ${p.name} hat dich auf einer Bühne gesehen und will jemanden dabeihaben, der sich mit Firmen auskennt.`,
        wahl: [
          { id: "einsteigen", label: "20 % der Marke kaufen", zahlst: v.betrag, folge: "In einem Jahr zeigt sich, ob die Marke trägt. Viele dieser Marken verschwinden, wenige werden groß." },
          { id: "werben", label: "Nur einen Werbevertrag", firmaWaehlen: true, folge: `${p.name} wirbt ${RUHM.werbung.dauer} Monate für eine deiner Firmen, die Firma zahlt die Gage. Am besten passt: ${p.passt.join(", ")}.` },
          { id: "nein", label: "Freundlich absagen", folge: "Nichts passiert. In ein bis zwei Jahren fragt vielleicht jemand anderes." },
        ],
      };
    case "skandal":
      return {
        von: "Pressestelle",
        titel: `Ärger um ${p.name}`,
        text: `${p.skandal} Das Gesicht hängt gerade auf allen Plakaten von ${name}.`,
        wahl: [
          { id: "trennen", label: "Vertrag sofort beenden", firma: v.betrag, folge: "Die Firma zahlt eine Abfindung und nimmt die Plakate ab. Danach ist Ruhe." },
          { id: "halten", label: "Zur Person stehen", folge: "Stimmt es nicht, bringt das Treue und Kunden. Stimmt es, kostet es der Firma Umsatz und dir Ruf." },
        ],
      };
    case "werk":
      return {
        von: "Ministerium für Wirtschaft",
        titel: "Die Ministerin möchte ein Band durchschneiden",
        text: `In einer Region ohne große Arbeitgeber soll ein Werk entstehen. Sie denkt an ${name}, weil ihr ${Math.round(s?.metrics.team ?? 0).toLocaleString("de-DE")} Leute beschäftigt und du die Mittel hast.`,
        wahl: [
          { id: "ja", label: "Bauen", firma: v.betrag, folge: "Der Markt der Firma wird größer, und du hast 5 Einfluss mehr. Ob genug Leute dort hinziehen, zeigt sich in neun Monaten." },
          { id: "foerderung", label: "Nur mit Förderung", firma: Math.round(v.betrag / 2), folge: "Der Staat zahlt die Hälfte. Die Presse fragt, warum du das nötig hast: 3 Bekanntheit mehr, 1 Ruf weniger." },
          { id: "nein", label: "Ablehnen", folge: "Die Ministerin merkt sich das: 3 Einfluss weniger." },
        ],
      };
    case "rettung":
      return {
        von: "Staatskanzlei",
        titel: "Ein altes Haus steht vor dem Aus",
        text: "Ein Familienbetrieb, den jeder in der Region kennt, findet keinen Käufer. Man bittet dich, bevor es in der Zeitung steht.",
        wahl: [
          { id: "ansehen", label: "Ansehen", folge: "Das Angebot liegt danach bei deinen Nachfolgen, etwa 15 % unter dem üblichen Preis. Die Firma ist schwächer als andere." },
          { id: "nein", label: "Nicht dein Problem", folge: "Jemand anderes kauft. 2 Einfluss weniger." },
        ],
      };
    case "beirat":
      return {
        von: "Bundesregierung",
        titel: "Ein Platz im Zukunftsrat",
        text: "Zwölf Leute beraten die Regierung, was sich für Firmen ändern muss. Ein Platz ist frei.",
        wahl: [
          { id: "ja", label: "Platz annehmen", tage: 2, folge: "8 Einfluss und 3 Bekanntheit mehr. Bei jedem Kauf wird man fragen, ob du etwas vorher wusstest." },
          { id: "nein", label: "Absagen", folge: "Du behältst deine Ruhe. Sonst ändert sich nichts." },
        ],
      };
    case "belagerung":
      return {
        von: "Nachbarschaft",
        titel: "Fremde stehen vor deinem Haus",
        text: "Seit drei Tagen parken dieselben Autos an der Einfahrt. Jemand hat deine Adresse ins Netz gestellt.",
        wahl: [
          { id: "schutz", label: "Personenschutz einstellen", folge: `${eur(RUHM.schutz[1])} im Monat, jederzeit kündbar. Solange jemand da ist, passiert so etwas nicht mehr.` },
          { id: "hotel", label: "Zwei Wochen ins Hotel", zahlst: v.betrag, tage: 1, folge: "Bis dahin haben sie das Interesse verloren. Es kann wieder passieren." },
          { id: "nein", label: "Ignorieren", folge: "Meist geht es gut. Manchmal wird eingebrochen, während du auf Reisen bist." },
        ],
      };
  }
}

/** Privat oder aus einer Holding bezahlen; gibt die Holding zurück. */
export function zahle(ctx: Ctx, payer: string | undefined, betrag: number): string | undefined {
  const { state } = ctx;
  if (!payer || payer === "p") {
    if (state.cash < betrag) ctx.fail(`Dafür fehlen dir privat ${eur(betrag - state.cash)}.`);
    state.cash -= betrag;
    return undefined;
  }
  const h = holdingList(state).find((x) => x.id === payer);
  if (!h) return ctx.fail("Diese Holding gibt es nicht.");
  if (h.cash < betrag) ctx.fail(`Der ${h.name} fehlen ${eur(betrag - h.cash)}.`);
  h.cash -= betrag;
  return h.id;
}

function antworte(ctx: Ctx, a: Extract<RuhmAction, { move: "antwort" }>): void {
  const { state } = ctx;
  const r = ruhmOf(ctx);
  const v = r.vorgang;
  if (!v) return ctx.fail("Gerade wartet niemand auf deine Antwort.");
  const w = vorgangText(state, v).wahl.find((x) => x.id === a.wahl);
  if (!w) return ctx.fail("Diese Antwort gibt es nicht.");
  const s = state.startups.find((x) => x.id === (w.firmaWaehlen ? a.startupId : v.startupId) && x.status === "active");
  if (w.firmaWaehlen && (!s || !werbeFirmen(state).some((x) => x.id === s.id))) return ctx.fail("Diese Firma kann die Gage nicht bezahlen.");
  const kosten = w.firmaWaehlen ? gage(s!) : (w.firma ?? 0);
  if (kosten > 0 && (!s || s.metrics.cash < kosten)) return ctx.fail(`In der Kasse von ${s?.name ?? "der Firma"} liegen keine ${eur(kosten)}.`);
  if (w.tage) ctx.spend("event", vorgangText(state, v).titel, w.tage);
  // Private Kosten wie ein Hotel zahlst du selbst, eine Beteiligung darf die Holding kaufen.
  const owner = w.zahlst ? zahle(ctx, v.art === "promi" ? a.payer : "p", w.zahlst) : undefined;
  if (s && kosten > 0) ctx.replace(applyDelta(s, { cash: -kosten }));
  delete r.vorgang;
  const m = state.month;
  const wahl = `${v.art}:${w.id}`;
  if (wahl === "promi:einsteigen") {
    r.laeuft.push({ art: "marke", due: m + RUHM.marke.dauer, promi: v.promi!, einsatz: v.betrag, ...(owner ? { owner } : {}) });
    gewinne(state, r, 3, `Einstieg bei ${promiDef(v.promi).name}`);
  } else if (wahl === "promi:werben") {
    const passt = promiDef(v.promi).passt.includes(s!.sector);
    const schub = (jung(s!) ? RUHM.werbung.schub : RUHM.werbung.schubReif) * (passt ? 1.4 : 0.8);
    const jetzt = state.startups.find((x) => x.id === s!.id)!;
    ctx.replace({ ...jetzt, push: [...(jetzt.push ?? []).filter((p) => p.id !== "ruhm"), { id: "ruhm", month: m, left: RUHM.werbung.dauer, growth: schub }] });
    r.laeuft.push({ art: "werbung", due: m + RUHM.werbung.dauer, promi: v.promi!, startupId: s!.id });
    gewinne(state, r, 2, `${promiDef(v.promi).name} wirbt für ${s!.name}`);
  } else if (wahl === "skandal:trennen") {
    beendeWerbung(ctx, r, v);
    ergebnis(state, r, `${s!.name} hat sich von ${promiDef(v.promi).name} getrennt.`, true);
  } else if (wahl === "skandal:halten") {
    const wahr = wuerfel(state, `skandal|${v.promi}`)() > promiDef(v.promi).treu * 0.75;
    if (wahr) {
      beendeWerbung(ctx, r, v);
      const jetzt = state.startups.find((x) => x.id === s!.id)!;
      ctx.replace(applyDelta(jetzt, { revenuePct: -0.05, morale: -4 }));
      ctx.reputation(-2);
      ergebnis(state, r, `Die Vorwürfe gegen ${promiDef(v.promi).name} stimmen. ${s!.name} verliert 5 % Umsatz, du 2 Ruf.`, false);
    } else {
      ctx.replace(applyDelta(s!, { revenuePct: 0.03, trust: 4 }));
      ctx.reputation(1);
      ergebnis(state, r, `An den Vorwürfen gegen ${promiDef(v.promi).name} war nichts dran. ${s!.name} gewinnt 3 % Umsatz.`, true);
    }
  } else if (v.art === "werk" && w.id !== "nein") {
    r.laeuft.push({ art: "werk", due: m + 9, startupId: s!.id, betrag: v.betrag });
    if (w.id === "ja") mehrEinfluss(r, 5);
    else {
      gewinne(state, r, 3, "Streit um die Förderung");
      ctx.reputation(-1);
    }
  } else if (wahl === "werk:nein") r.einfluss = Math.max(0, r.einfluss - 3);
  else if (wahl === "rettung:ansehen") {
    const ev = roundTo(klemm(ctx.worth() * 0.03, 4_000_000, 80_000_000), 100_000);
    const neu = targetDeal(ctx, wuerfel(state, "rettung"), { ev, source: "referral", weg: "netzwerk", gerufen: true, from: "Staatskanzlei" });
    guenstiger(state, neu.id, 0.15);
    const jetzt = state.startups.find((x) => x.id === neu.id)!;
    jetzt.metrics = { ...jetzt.metrics, growth: Math.min(jetzt.metrics.growth, -0.002), morale: Math.min(jetzt.metrics.morale, 45) };
    mehrEinfluss(r, 2);
  } else if (wahl === "rettung:nein") r.einfluss = Math.max(0, r.einfluss - 2);
  else if (wahl === "beirat:ja") {
    mehrEinfluss(r, 8);
    gewinne(state, r, 3, "Platz im Zukunftsrat");
    r.zuletzt.rat = m;
  } else if (wahl === "belagerung:schutz") r.schutz = 1;
  else if (wahl === "belagerung:nein") r.laeuft.push({ art: "einbruch", due: m + 2 });
}

const mehrEinfluss = (r: RuhmState, n: number) => {
  // Geschenkter Einfluss darf über die Grenze gehen, nur das monatliche Wachstum nicht.
  r.einfluss += n;
};
function beendeWerbung(ctx: Ctx, r: RuhmState, v: Vorgang): void {
  r.laeuft = r.laeuft.filter((x) => !(x.art === "werbung" && x.promi === v.promi));
  const s = ctx.state.startups.find((x) => x.id === v.startupId);
  if (s) ctx.replace({ ...s, push: (s.push ?? []).filter((p) => p.id !== "ruhm") });
}
function ergebnis(state: GameState, r: RuhmState, text: string, gut: boolean): void {
  r.ergebnisse = [{ month: state.month, text, gut }, ...r.ergebnisse].slice(0, 8);
}
function guenstiger(state: GameState, id: string, nachlass: number): void {
  const o = state.startups.find((x) => x.id === id)?.offer;
  if (!o?.ev) return;
  o.ev = roundTo(o.ev * (1 - nachlass), 10_000);
  o.ticket = roundTo((o.ev * o.stake) / 100, 1_000);
  if (o.multiple) o.multiple = Math.round(o.multiple * (1 - nachlass) * 10) / 10;
}

// ---------------------------------------------------------------------------
// Züge und Monatsende
// ---------------------------------------------------------------------------

export function stillSperre(state: GameState, r: RuhmState): string | null {
  if (r.stufe === 0) return "Noch kennt dich niemand, da gibt es nichts zu verbergen.";
  if (r.seit !== undefined && state.month - r.seit < RUHM.still.monate) return `Das glaubt dir erst in ${r.seit + RUHM.still.monate - state.month} Monaten wieder jemand.`;
  return null;
}

export function playRuhm(ctx: Ctx, a: RuhmAction): void {
  const { state } = ctx;
  const r = ruhmOf(ctx);
  if (a.move === "einsatz") return einsetzen(ctx, a.was);
  if (a.move === "antwort") return antworte(ctx, a);
  if (a.move === "schutz") {
    if (a.schutz === r.schutz) ctx.fail("So ist es schon.");
    r.schutz = a.schutz;
    return;
  }
  if (Boolean(r.still) === a.still) ctx.fail("So lebst du gerade.");
  const why = stillSperre(state, r);
  if (why) ctx.fail(why);
  r.still = a.still;
  r.seit = state.month;
}

function wirke(ctx: Ctx, r: RuhmState, w: Wirkung, notes: string[]): void {
  const { state } = ctx;
  const melde = (text: string, gut: boolean, betreff: string, body = text) => {
    ergebnis(state, r, text, gut);
    notes.push(text);
    ctx.mail({ kind: "news", from: "Dein Büro", subject: betreff, body, ...("startupId" in w ? { startupId: w.startupId } : {}) });
  };
  const s = "startupId" in w ? state.startups.find((x) => x.id === w.startupId && x.status === "active") : undefined;
  if ("startupId" in w && !s) return;
  switch (w.art) {
    case "empfehlen": {
      const ok = wuerfel(state, `empfehlen|${s!.id}`)() < empfehlChance(s!);
      const plus = ok ? 0.03 + r.stufe * 0.012 : 0.01;
      ctx.replace(applyDelta(s!, ok ? { revenuePct: plus, axes: { market: 2 } } : { revenuePct: plus, trust: -4, morale: -3 }));
      if (!ok) {
        ctx.reputation(-1);
        gewinne(state, r, -2, `Enttäuschte Kunden bei ${s!.name}`);
      }
      return melde(ok ? `Deine Empfehlung zieht: ${s!.name} macht ${(plus * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % mehr Umsatz.` : `Viele haben ${s!.name} wegen dir ausprobiert und waren enttäuscht. 1 Ruf weniger.`, ok, ok ? `${s!.name}: Deine Empfehlung wirkt` : `${s!.name}: Enttäuschte Kunden`);
    }
    case "thema": {
      const t = THEMEN[w.thema];
      if (wuerfel(state, `thema|${w.thema}`)() >= themaChance(state, r)) {
        ctx.reputation(-1);
        gewinne(state, r, 2, "Streit im Fernsehen");
        return melde(`${t.nein} 1 Ruf weniger.`, false, t.titel);
      }
      if (w.thema === "nachfolge") {
        const z = wuerfel(state, "nachfolge");
        for (let i = 0; i < 2; i++) targetDeal(ctx, z, { ev: roundTo(klemm(ctx.worth() * (0.015 + z() * 0.03), 3_000_000, 90_000_000), 100_000), source: "referral", weg: "netzwerk", gerufen: true, from: "Dein Name in der Debatte" });
      }
      for (const x of eigene(state)) {
        if (w.thema === "gruender" && jung(x)) ctx.replace({ ...x, push: [...(x.push ?? []).filter((p) => p.id !== "startgeld"), { id: "startgeld", month: state.month, left: 12, growth: 0.004 }] });
        if (w.thema === "energie" && !jung(x)) ctx.replace(applyDelta(x, { opex: -x.metrics.opex * 0.015 }));
      }
      gewinne(state, r, 4, t.titel);
      return melde(t.ja, true, t.titel);
    }
    case "aktie": {
      const d = listedOf(w.id, state.market);
      if (!d) return;
      const heute = state.market.stakes?.[w.id]?.shares ?? 0;
      const kurs = listedPrice(state.market, w.id);
      setPrice(state.market, w.id, kurs * (1 - (w.hoch ? 1 : -1) * RUHM.aktie.sprung * 0.6));
      // Erst reden, dann handeln: Verkauf nach Lob oder Kauf nach Kritik ist Marktmanipulation.
      const gedreht = w.hoch ? w.aktien - heute : heute - w.aktien;
      if (gedreht > Math.max(1, w.aktien * 0.02)) {
        const strafe = roundTo(Math.max(RUHM.aktie.min, gedreht * w.vorher * RUHM.aktie.sprung * RUHM.aktie.strafe), 1_000);
        state.cash -= strafe;
        r.zuletzt.aktiensperre = state.month + RUHM.aktie.sperre;
        ctx.reputation(-6);
        return melde(`Die Börsenaufsicht hat deine Geschäfte mit ${d.name} geprüft: ${eur(strafe)} Bußgeld, 6 Ruf weniger, zwei Jahre keine Aussagen zu Aktien.`, false, `Bußgeld wegen ${d.name}`);
      }
      return melde(`Der Effekt deines Satzes über ${d.name} ist verflogen. Der Kurs folgt wieder den Zahlen.`, true, `${d.name} beruhigt sich`);
    }
    case "marke": {
      const p = promiDef(w.promi);
      const z = wuerfel(state, `marke|${w.promi}`)();
      const mal = z < 0.55 - p.talent * 0.45 ? 0.15 : z < 0.93 - p.talent * 0.12 ? 1.35 : 4.5;
      const erloes = roundTo(w.einsatz * mal, 1_000);
      const gewinn = erloes - w.einsatz;
      const h = w.owner ? holdingList(state).find((x) => x.id === w.owner) : undefined;
      if (h) {
        h.cash += erloes;
        h.profit = Math.round(h.profit + gewinn - book(state, h.id, "h8b", gewinn));
      } else {
        state.cash += erloes;
        book(state, "p", "stake", gewinn);
      }
      const text = mal < 1 ? `„${p.marke}“ von ${p.name} gibt auf. Von ${eur(w.einsatz)} kommen ${eur(erloes)} zurück.` : mal < 2 ? `${p.name} kauft deinen Anteil an „${p.marke}“ zurück: ${eur(erloes)} für ${eur(w.einsatz)}.` : `Ein Konzern übernimmt „${p.marke}“. Aus ${eur(w.einsatz)} werden ${mio(erloes)}.`;
      if (mal > 2) gewinne(state, r, 5, `„${p.marke}“ wird verkauft`);
      return melde(`${text} Das Geld liegt ${h ? `bei der ${h.name}` : "auf deinem Privatkonto"}.`, mal > 1, `${p.name}: So ging es aus`);
    }
    case "werbung":
      return melde(`Der Vertrag zwischen ${promiDef(w.promi).name} und ${s!.name} ist ausgelaufen. Umsatz heute: ${eur(s!.metrics.revenue)} im Monat.`, true, `${s!.name}: Werbevertrag beendet`);
    case "werk": {
      const ok = wuerfel(state, `werk|${s!.id}`)() < 0.65;
      ctx.replace(applyDelta(s!, ok ? { raum: 1.35, revenuePct: 0.05, team: Math.round(s!.metrics.team * 0.06) } : { raum: 1.1, opex: s!.metrics.opex * 0.02, morale: -3 }));
      return melde(ok ? `Das neue Werk von ${s!.name} ist voll besetzt. Der Markt der Firma ist um ein Drittel größer.` : `Dem neuen Werk von ${s!.name} fehlen Leute. Die Kosten steigen, der Markt wächst nur wenig.`, ok, `${s!.name}: Das neue Werk`);
    }
    case "einbruch": {
      if (r.schutz > 0 || wuerfel(state, "einbruch")() > 0.4) return ergebnis(state, r, "Die Leute vor deinem Haus sind von allein verschwunden.", true);
      const schaden = roundTo(klemm(ctx.worth() * 0.0005, 20_000, 900_000), 1_000);
      state.cash -= schaden;
      return melde(`Bei dir wurde eingebrochen, während du unterwegs warst. Uhren und Bargeld im Wert von ${eur(schaden)} sind weg.`, false, "Einbruch in deinem Haus");
    }
  }
}

function neuerVorgang(ctx: Ctx, r: RuhmState): Vorgang | undefined {
  const { state } = ctx;
  const m = state.month;
  const lange = (id: string, monate: number) => r.zuletzt[id] === undefined || m - r.zuletzt[id]! >= monate;
  const z = wuerfel(state, "vorgang");
  for (const w of r.laeuft) {
    if (w.art !== "werbung" || !lange(`skandal|${w.promi}`, 24)) continue;
    const s = state.startups.find((x) => x.id === w.startupId && x.status === "active");
    if (s && z() < (1 - promiDef(w.promi).treu) * 0.16) return { art: "skandal", month: m, promi: w.promi, startupId: s.id, betrag: roundTo(gage(s) * 0.3, 1_000) };
  }
  // Einmal im Quartal höchstens, sonst wird Ruhm zu Arbeit.
  if (!lange("vorgang", 3) || z() > 0.45) return undefined;
  const worth = ctx.worth();
  const gross = eigene(state).filter((s) => !jung(s) && s.stake > 50 && companyValue(s) > 20_000_000 && s.metrics.cash > 2_000_000).sort((a, b) => companyValue(b) - companyValue(a))[0];
  const liste: Vorgang[] = [];
  const betrag = roundTo(klemm(worth * RUHM.marke.anteil, RUHM.marke.min, RUHM.marke.max), 10_000);
  const frei = PROMIS.filter((p) => lange(`promi|${p.id}`, 48));
  if (r.stufe >= 2 && !r.still && frei.length > 0) liste.push({ art: "promi", month: m, promi: pickOf(z, frei).id, betrag });
  if (r.stufe >= 3 && !r.still) {
    if (gross && lange("werk", 30)) liste.push({ art: "werk", month: m, startupId: gross.id, betrag: roundTo(gross.metrics.cash * 0.3, 10_000) });
    if (lange("beirat", 60)) liste.push({ art: "beirat", month: m, betrag: 0 });
    if (r.schutz === 0 && lange("belagerung", 14)) liste.push({ art: "belagerung", month: m, betrag: 60_000 });
  }
  if (r.stufe >= 2 && lange("rettung", 24)) liste.push({ art: "rettung", month: m, betrag: 0 });
  // Was am längsten nicht dran war, zuerst.
  const alter = (v: Vorgang) => m - (r.zuletzt[v.art] ?? -60) + z() * 12;
  return liste.map((v) => ({ v, a: alter(v) })).sort((x, y) => y.a - x.a)[0]?.v;
}

/** Nach dem Monatswechsel: was passiert ist, zählt für die Bekanntheit; alte Einsätze gehen aus. */
export function ruhmMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const worth = ctx.worth();
  if (!state.ruhm && stufeFuer(worth, ruheWert(state, worth)) === 0) return;
  const neuHier = !state.ruhm;
  const r = ruhmOf(ctx);
  const zuvor = state.month - 1;
  if (!neuHier) {
    for (const s of state.startups) if (s.status === "active" && s.joined === zuvor && !s.corporate && companyValue(s) * (s.stake / 100) >= 5_000_000) gewinne(state, r, Math.min(6, 2 + Math.floor(companyValue(s) / 40_000_000)), `Kauf von ${s.name}`);
    for (const e of state.exits) if (e.status === "accepted" && e.month === zuvor && e.price >= 5_000_000) gewinne(state, r, Math.min(8, 3 + Math.floor(e.price / 60_000_000)), `Verkauf von ${state.startups.find((s) => s.id === e.startupId)?.name ?? "einer Firma"}`);
    for (const p of state.press?.past.filter((x) => x.month === zuvor) ?? []) gewinne(state, r, 2, `Artikel: „${p.title}“`);
    for (const p of state.results?.past.filter((x) => x.month === zuvor) ?? []) gewinne(state, r, 2, `Zahlentag ${p.name}`);
    const ruhe = ruheWert(state, worth);
    if (r.wert < ruhe) gewinne(state, r, Math.min(2, ruhe - r.wert), "Dein Vermögen spricht sich herum");
    else if (r.wert > ruhe && !r.verlauf.some((v) => v.month === state.month && v.plus > 0)) gewinne(state, r, -1, r.still ? "Du hältst dich zurück" : "Ein Monat ohne Schlagzeile");
  }
  const stufe = stufeFuer(worth, r.wert);
  if (neuHier || stufe > r.stufe) {
    r.stufe = Math.max(stufe, r.stufe);
    const d = STUFEN_RUHM[r.stufe]!;
    ctx.mail({ kind: "news", from: "Dein Büro", subject: `Du bist jetzt: ${d.name}`, body: `${d.neu} Was du daraus machst, entscheidest du unter Bekanntheit: Einfluss nutzen oder dich zurückziehen.` });
    notes.push(`Bekanntheit: ${d.name}.`);
  }
  const max = RUHM.einfluss.max[r.stufe]!;
  if (r.einfluss < max) r.einfluss = Math.min(max, r.einfluss + RUHM.einfluss.monat[r.stufe]! * (r.still ? 0.5 : 1));
  const faellig = r.laeuft.filter((w) => w.due <= state.month);
  r.laeuft = r.laeuft.filter((w) => w.due > state.month);
  for (const w of faellig) wirke(ctx, r, w, notes);
  if (r.vorgang && state.month - r.vorgang.month >= RUHM.frist) {
    // Wer nicht antwortet, hat auch geantwortet: die Absage, mit ihren Folgen.
    const v = r.vorgang;
    const id = v.art === "skandal" ? "halten" : "nein";
    antworte(ctx, { type: "ruhm", move: "antwort", wahl: id });
    notes.push(`Keine Antwort auf „${vorgangText(state, v).titel}“: ${id === "halten" ? "Der Vertrag lief einfach weiter." : "Das gilt als Absage."}`);
  }
  if (!r.vorgang) {
    const v = neuerVorgang(ctx, r);
    if (v) {
      r.vorgang = v;
      r.zuletzt[v.art] = state.month;
      if (v.art !== "skandal") r.zuletzt.vorgang = state.month;
      if (v.promi) r.zuletzt[`${v.art}|${v.promi}`] = state.month;
      const t = vorgangText(state, v);
      ctx.mail({ kind: "news", from: t.von, subject: t.titel, body: `${t.text} Antworte unter Bekanntheit, spätestens nächsten Monat.` });
    }
  }
  // Wer nicht in der Zeitung steht, erfährt Dinge, die dort nicht stehen sollen.
  if (r.still && r.stufe > 0 && (r.zuletzt.tipp === undefined || state.month - r.zuletzt.tipp >= RUHM.still.tippPause)) {
    const z = wuerfel(state, "tipp");
    if (z() < RUHM.still.tipp) {
      r.zuletzt.tipp = state.month;
      const s = targetDeal(ctx, z, { ev: roundTo(klemm(worth * (0.02 + z() * 0.03), 3_000_000, 120_000_000), 100_000), source: "referral", weg: "netzwerk", gerufen: true, from: "Vertraulich, nur für dich" });
      guenstiger(state, s.id, RUHM.still.nachlass);
      ergebnis(state, r, `${s.name} steht leise zum Verkauf. Man hat nur dich gefragt, ${Math.round(RUHM.still.nachlass * 100)} % unter dem üblichen Preis.`, true);
      notes.push(`Vertraulich: ${s.name} steht zum Verkauf, und nur du weißt es.`);
    }
  }
}

/** Wer eine Beteiligung zahlen kann. */
export const zahler = (state: GameState) => [{ id: "p", name: "Privat", cash: Math.round(state.cash) }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash) }))];
