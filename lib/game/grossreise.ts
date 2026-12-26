import { gefuehrt, warDa } from "./hotel";
import { reisekosten } from "./fluss";
import { REISEZIELE, VORFAELLE, type Fakt, type ReiseZiel, type Treffen, type VorfallId } from "./grossreise-texte";
import { mnaRandom } from "./lbo";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { contactOf, contactRead, personOf } from "./network";
import { rivalsOf } from "./rivals";
import { rang } from "./ruf";
import { bekanntheitsStufe, zahle } from "./ruhm";
import { applyDelta } from "./sim";
import { holdingsOf } from "./tax";
import { verkaufeTeil } from "./teilverkauf";
import { alleWege, CITIES, istMiete, maschineVon, type TravelOption } from "./travel";
import type { GameState, Startup } from "./types";
import { companyValue, jung } from "./venture";

// Große Reisen: drei bis vier im Jahr, jede mit einem Grund. An Bord teilst du deine Zeit ein, unterwegs kommt
// etwas dazwischen, vor Ort überzeugst du drei Leute, und am Ende liegt ein Angebot auf dem Tisch. Wie gut es
// ist, hängt am Vertrauen; wie viel Vertrauen du gewinnst, daran, ob du wach und vorbereitet bist.

export const REISE = {
  /** Unter diesem Vermögen empfängt dich dort niemand. */
  ab: 10_000_000,
  pause: 3,
  jeZiel: 12,
  tage: 3,
  hotel: 14_000,
  treffen: 3,
  /** Unter diesem Vertrauen gibt es kein Angebot. */
  angebotAb: 40,
  muede: 35,
  kraftJeTreffen: 11,
  warm: 20,
} as const;

export type Bordzeit = "lesen" | "reden" | "schlafen";

export interface Angebot {
  /** 0..1: wie gut die Bedingungen sind. */
  guete: number;
  verhandelt?: "besser" | "schlechter";
}

export interface Grossreise {
  month: number;
  ziel: ReiseZiel;
  startupId: string;
  payer?: string;
  weg: { id: string; name: string; mode: TravelOption["mode"]; km: number };
  mit?: string;
  phase: "flug" | "vorfall" | "treffen" | "abschluss";
  /** Freie Abschnitte an Bord. */
  zeit: number;
  getan: Bordzeit[];
  kraft: number;
  vertrauen: number;
  dossier: boolean;
  vorfall: VorfallId;
  treffen: string[];
  i: number;
  log: { text: string; plus: number }[];
  angebot?: Angebot;
}

export interface ReiseBericht {
  month: number;
  ziel: ReiseZiel;
  gut: boolean;
  text: string;
  zeilen: string[];
}

export interface GrossreiseState {
  reise?: Grossreise;
  /** Letzter Monat je Ziel. */
  war: Partial<Record<ReiseZiel, number>>;
  /** Wie gut man dich dort kennt, 0–3. */
  freund: Partial<Record<ReiseZiel, number>>;
  /** Zuletzt getroffen, damit beim nächsten Mal andere am Tisch sitzen. */
  gesehen: string[];
  letzter?: VorfallId;
  berichte: ReiseBericht[];
  einladung?: { ziel: ReiseZiel; startupId: string; bis: number };
}

export type GrossreiseAction =
  | { type: "grossreise"; move: "los"; ziel: ReiseZiel; startupId: string; weg: string; payer?: string; mit?: string }
  | { type: "grossreise"; move: "bord"; was: Bordzeit }
  | { type: "grossreise"; move: "vorfall"; wahl: number }
  | { type: "grossreise"; move: "treffen"; wahl: number }
  | { type: "grossreise"; move: "abschluss"; wahl: "ja" | "verhandeln" | "nein" };

const klemm = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
export const grossreiseRead = (state: Pick<GameState, "grossreise">): GrossreiseState => state.grossreise ?? { war: {}, freund: {}, gesehen: [], berichte: [] };
const zustand = (state: GameState): GrossreiseState => (state.grossreise ??= grossreiseRead({}));
export const zielDef = (id: ReiseZiel) => REISEZIELE.find((z) => z.id === id)!;
const treffenVon = (z: ReiseZiel, id: string): Treffen => zielDef(z).treffen.find((t) => t.id === id)!;
export const aktuellesTreffen = (g: Grossreise) => treffenVon(g.ziel, g.treffen[g.i]!);
/** Die Antworten in der Reihenfolge, in der sie auf dem Schirm stehen: gemischt, damit die Stelle nichts verrät. */
export function antworten(state: Pick<GameState, "seed">, g: Grossreise): Treffen["wege"][number][] {
  const t = aktuellesTreffen(g);
  const r = mnaRandom(state as GameState, `reise-antwort|${g.month}|${t.id}`);
  return t.wege.map((w) => ({ w, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.w);
}

// ---------------------------------------------------------------------------
// Wer kann wohin
// ---------------------------------------------------------------------------

/** Warum gerade keine Reise geht, unabhängig vom Ziel. */
export function reiseSperre(state: GameState, worth: number): string | null {
  const g = grossreiseRead(state);
  if (g.reise) return "Du bist schon unterwegs.";
  if (worth < REISE.ab) return `Diese Leute empfangen dich ab ${mio(REISE.ab)} Vermögen, du hast ${mio(Math.max(0, worth))}.`;
  const zuletzt = Math.max(-99, ...Object.values(g.war));
  const rest = REISE.pause - (state.month - zuletzt);
  return rest > 0 ? `Zwischen zwei großen Reisen liegen drei Monate. Wieder in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}.` : null;
}

export function zielSperre(state: GameState, ziel: ReiseZiel): string | null {
  const war = grossreiseRead(state).war[ziel];
  const rest = war === undefined ? 0 : REISE.jeZiel - (state.month - war);
  return rest > 0 ? `Du warst gerade erst dort. Wieder in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}.` : null;
}

/** Warum eine Firma für dieses Ziel nicht passt, oder null. */
export function firmaSperre(state: GameState, s: Startup, ziel: ReiseZiel): string | null {
  if (state.rounds.some((r) => r.startupId === s.id && r.status === "open")) return "Erst die offene Runde entscheiden.";
  if (s.verkauf || state.exits.some((e) => e.startupId === s.id && (e.status === "open" || e.status === "negotiating"))) return "Über einen Verkauf wird schon verhandelt.";
  if (ziel === "newyork") return s.notiert || s.gang ? "Holt sich Geld an der Börse." : s.stake <= 50 ? "Dafür brauchst du die Mehrheit." : null;
  if (ziel === "dubai") return s.notiert || s.gang ? "Anteile verkaufst du hier über die Börse." : s.stake < 10 ? "Dafür brauchst du mindestens 10 %." : companyValue(s) < 3_000_000 ? "Unter 3 Mio. € Wert ist sie dem Fonds zu klein." : null;
  if (ziel === "singapur") return s.metrics.grossMargin >= 0.84 ? "Ihre Marge ist schon am Anschlag." : null;
  return null;
}

export const reiseFirmen = (state: GameState) => state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake > 0);
export const reiseWege = (state: GameState, ziel: ReiseZiel) => alleWege(state, CITIES[ziel]!);
/** So viele Abschnitte hat der Flug für dich: Nach Asien sind es drei. */
export const bordzeit = (km: number) => (km > 8_000 ? 3 : 2);

// ---------------------------------------------------------------------------
// Zahlen und Texte
// ---------------------------------------------------------------------------

const jahr = (g: number) => Math.pow(1 + g, 12) - 1;
export function faktStimmt(s: Startup, f: Fakt): boolean {
  const m = s.metrics;
  if (f === "waechst") return jahr(m.growth) >= 0.12;
  if (f === "verdient") return m.revenue * m.grossMargin - m.opex > 0;
  if (f === "breit") return m.topCustomer <= 0.2;
  return m.revenue * 12 >= 20_000_000;
}

const pz = (n: number, d = 0) => `${(n * 100).toLocaleString("de-DE", { maximumFractionDigits: d })} %`;
export function fuelle(text: string, s: Startup | undefined): string {
  if (!s) return text;
  const m = s.metrics;
  return text
    .replaceAll("{firma}", s.name)
    .replaceAll("{umsatz}", mio(m.revenue * 12))
    .replaceAll("{wachstum}", pz(jahr(m.growth)))
    .replaceAll("{marge}", pz(m.grossMargin))
    .replaceAll("{kunde}", pz(m.topCustomer));
}

const firmaVon = (state: GameState, g: Grossreise) => state.startups.find((s) => s.id === g.startupId && s.status === "active");
/** Die Firma, bei der es unterwegs brennt: am liebsten eine andere als die, um die es geht. */
export const andereFirma = (state: GameState, g: Grossreise) => reiseFirmen(state).find((s) => s.id !== g.startupId) ?? firmaVon(state, g);
export const rivaleVon = (state: GameState) => rivalsOf(state)[0]?.name ?? "Nordlicht Equity";

export function vorfallText(state: GameState, g: Grossreise): { titel: string; text: string; wege: { text: string; hinweis: string }[] } {
  const v = VORFAELLE[g.vorfall];
  const f = (t: string) => t.replaceAll("{ziel}", zielDef(g.ziel).name).replaceAll("{rivale}", rivaleVon(state)).replaceAll("{andere}", andereFirma(state, g)?.name ?? "Deine Firma");
  return { titel: f(v.titel), text: f(v.text), wege: v.wege.map((w) => ({ text: f(w.text), hinweis: w.hinweis })) };
}

/** Was auf dem Tisch liegt: dieselbe Rechnung für Anzeige und Unterschrift. */
export function bedingungen(state: GameState, g: Grossreise): { kopf: string; zeilen: string[]; betrag: number } | null {
  const s = firmaVon(state, g);
  if (!s || !g.angebot) return null;
  const q = g.angebot.guete;
  const wert = companyValue(s);
  if (g.ziel === "newyork") {
    const pre = wert * (0.92 + q * 0.3);
    const betrag = roundTo(pre * 0.15, 10_000);
    const pct = (betrag / (pre + betrag)) * 100;
    return { betrag, kopf: `${eur(betrag)} für ${s.name}`, zeilen: [`Bewertung ${mio(pre)}, heute ist die Firma ${mio(wert)} wert.`, `Hudson Pension bekommt ${pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %, dein Anteil sinkt von ${s.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % auf ${(s.stake * (1 - pct / 100)).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.`, "Das Geld geht in die Kasse der Firma."] };
  }
  if (g.ziel === "dubai") {
    const bew = wert * (0.92 + q * 0.3);
    const betrag = Math.round((s.stake / 100) * 0.2 * bew);
    return { betrag, kopf: `${eur(betrag)} für ein Fünftel deiner Anteile`, zeilen: [`Bewertung ${mio(bew)}, heute ist ${s.name} ${mio(wert)} wert.`, `Dir bleiben ${(s.stake * 0.8).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.`, "Steuern gehen wie bei jedem Verkauf ab."] };
  }
  if (g.ziel === "tokio") {
    const schub = 0.004 + q * 0.009;
    return { betrag: 0, kopf: `${s.name} geht nach Japan`, zeilen: [`Zwölf Monate lang ${pz(schub, 1)} mehr Wachstum im Monat.`, ...(jung(s) ? [`Der Markt der Firma wird dauerhaft um ${pz(0.2 + q * 0.4)} größer.`] : []), "Kostet keine Anteile."] };
  }
  const plus = Math.min(0.85 - s.metrics.grossMargin, 0.008 + q * 0.02);
  return { betrag: 0, kopf: `${s.name} kauft über die Tans ein`, zeilen: [`Die Marge steigt dauerhaft um ${(plus * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Punkte.`, `Das sind beim heutigen Umsatz ${eur(roundTo(plus * s.metrics.revenue * 12, 1_000))} im Jahr.`, "Kostet keine Anteile."] };
}

/** Wie wahrscheinlich Nachverhandeln klappt: Vertrauen hilft, Müdigkeit schadet. */
export const verhandelChance = (g: Grossreise) => Math.max(0.1, Math.min(0.85, (g.vertrauen - 25) / 100 + (g.kraft - 40) / 250));

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

export function playGrossreise(ctx: Ctx, a: GrossreiseAction): void {
  if (a.move === "los") return los(ctx, a);
  const g = ctx.state.grossreise?.reise;
  if (!g) return ctx.fail("Du bist gerade nicht auf einer großen Reise.");
  const s = firmaVon(ctx.state, g);
  if (a.move === "bord") return anBord(ctx, g, a.was);
  if (a.move === "vorfall") return vorfall(ctx, g, a.wahl);
  if (a.move === "treffen") {
    if (g.phase !== "treffen") return ctx.fail("Das nächste Treffen beginnt noch nicht.");
    const t = aktuellesTreffen(g);
    const w = antworten(ctx.state, g)[a.wahl];
    if (!w) return ctx.fail("Das geht hier nicht.");
    const traegt = !w.braucht || (s !== undefined && faktStimmt(s, w.braucht));
    const roh = traegt ? w.plus : w.sonst!.minus;
    const muede = g.kraft < REISE.muede;
    // Müde überhörst du Zwischentöne: Gutes wirkt schwächer, Fehler wiegen schwerer.
    const plus = Math.round(roh * (muede ? (roh > 0 ? 0.6 : 1.4) : 1));
    g.vertrauen = klemm(g.vertrauen + plus);
    g.kraft = klemm(g.kraft - REISE.kraftJeTreffen);
    g.log.push({ text: `${t.name}: ${fuelle(traegt ? w.antwort : w.sonst!.antwort, s)}${muede ? " Du bist müde, und man merkt es." : ""}`, plus });
    g.i += 1;
    if (g.i >= g.treffen.length) {
      g.phase = "abschluss";
      if (s && g.vertrauen >= REISE.angebotAb) g.angebot = { guete: Math.min(1, (g.vertrauen - REISE.angebotAb) / 50) };
    }
    return;
  }
  if (g.phase !== "abschluss") return ctx.fail("So weit seid ihr noch nicht.");
  if (a.wahl === "verhandeln") {
    if (!g.angebot || g.angebot.verhandelt) return ctx.fail("Darüber wird nicht mehr verhandelt.");
    const klappt = mnaRandom(ctx.state, `reise-hart|${g.month}|${g.ziel}`)() < verhandelChance(g);
    g.angebot = { guete: Math.max(0, Math.min(1, g.angebot.guete + (klappt ? 0.3 : -0.3))), verhandelt: klappt ? "besser" : "schlechter" };
    g.log.push(klappt ? { text: "Ein Anruf vor der Tür, dann kommt man dir entgegen.", plus: 0 } : { text: "Man sieht sich an und zieht einen Teil des Angebots zurück.", plus: 0 });
    return;
  }
  if (a.wahl === "ja") {
    if (!g.angebot || !s) return ctx.fail("Es liegt kein Angebot auf dem Tisch.");
    return unterschreibe(ctx, g, s);
  }
  heim(ctx, g, false, g.angebot ? "Du hast abgelehnt und bist im Guten gegangen." : "Es kam kein Angebot. Beim nächsten Mal kennt man dich dort schon.");
}

/** Dein eigenes Haus am Ziel: Dort wohnst du, statt Zimmer zu bezahlen. */
export const eigenesHotel = (state: GameState, ziel: string) => gefuehrt(state).find((p) => p.city === ziel);

function los(ctx: Ctx, a: Extract<GrossreiseAction, { move: "los" }>): void {
  const { state } = ctx;
  const why = reiseSperre(state, ctx.worth()) ?? zielSperre(state, a.ziel);
  if (why) return ctx.fail(why);
  const s = reiseFirmen(state).find((x) => x.id === a.startupId);
  if (!s) return ctx.fail("Wähle eine deiner Firmen.");
  const passt = firmaSperre(state, s, a.ziel);
  if (passt) return ctx.fail(`${s.name}: ${passt}`);
  const weg = reiseWege(state, a.ziel).find((w) => w.id === a.weg);
  if (!weg) return ctx.fail("Diesen Weg gibt es nicht.");
  if (weg.locked) return ctx.fail(weg.locked);
  if (a.mit) {
    const c = contactRead(state, a.mit);
    if (!c.met || c.warmth < REISE.warm) return ctx.fail("So gut kennt ihr euch noch nicht.");
  }
  const g = zustand(state);
  const eingeladen = g.einladung?.ziel === a.ziel && g.einladung.bis >= state.month;
  const eigenes = eigenesHotel(state, a.ziel);
  const kosten = weg.cost + (eingeladen || eigenes ? 0 : REISE.hotel);
  const payer = zahle(ctx, a.payer, kosten);
  if (!payer) reisekosten(state, kosten);
  ctx.spend("event", `Große Reise: ${zielDef(a.ziel).name}`, REISE.tage + weg.days);
  if (eigenes) warDa(state, eigenes);
  const r = mnaRandom(state, `reise|${state.month}|${a.ziel}`);
  const misch = <T>(l: readonly T[]) => l.map((x) => ({ x, k: r() })).sort((p, q) => p.k - q.k).map((p) => p.x);
  // Neue Gesichter zuerst, dann wieder die alten.
  const leute = misch(zielDef(a.ziel).treffen.map((t) => t.id)).sort((p, q) => Number(g.gesehen.includes(p)) - Number(g.gesehen.includes(q)));
  const vorfaelle = misch((Object.keys(VORFAELLE) as VorfallId[]).filter((v) => v !== g.letzter));
  const km = CITIES[a.ziel]!.km;
  const freund = g.freund[a.ziel] ?? 0;
  g.reise = {
    month: state.month,
    ziel: a.ziel,
    startupId: s.id,
    ...(payer ? { payer } : {}),
    weg: { id: weg.id, name: weg.name, mode: weg.mode, km },
    ...(a.mit ? { mit: a.mit } : {}),
    phase: "flug",
    zeit: bordzeit(km),
    getan: [],
    kraft: weg.rest ? 58 : 40,
    vertrauen: klemm(26 + rang(state) / 12 + bekanntheitsStufe(state) * 2 + freund * 5 + (eingeladen ? 8 : 0)),
    dossier: false,
    vorfall: vorfaelle[0]!,
    treffen: leute.slice(0, REISE.treffen),
    i: 0,
    log: [],
  };
  g.war[a.ziel] = state.month;
  if (eingeladen) delete g.einladung;
}

/** So viel Kraft bringt ein Abschnitt Schlaf: im G700 hast du ein Bett. */
export const schlafWert = (g: Pick<Grossreise, "weg">) => (maschineVon(g.weg.id) === "g700" ? 30 : g.weg.mode === "jet" ? 24 : g.weg.id === "eco" ? 8 : 18);

export function bordSperre(g: Grossreise, was: Bordzeit): string | null {
  if (was === "lesen" && g.dossier) return "Das Dossier kennst du schon.";
  if (was === "reden") return !g.mit ? "Niemand fliegt mit." : g.getan.includes("reden") ? "Ihr habt euch schon ausgesprochen." : null;
  // Schlafen geht immer, sonst käme man an Bord nicht weiter.
  return null;
}

function anBord(ctx: Ctx, g: Grossreise, was: Bordzeit): void {
  if (g.phase !== "flug") return ctx.fail("Ihr seid schon gelandet.");
  const why = bordSperre(g, was);
  if (why) return ctx.fail(why);
  if (was === "schlafen") g.kraft = klemm(g.kraft + schlafWert(g));
  if (was === "lesen") {
    g.dossier = true;
    g.kraft = klemm(g.kraft - 8);
  }
  if (was === "reden") {
    const c = contactOf(ctx.state, g.mit!);
    if (c) c.warmth = klemm(c.warmth + 8);
    g.vertrauen = klemm(g.vertrauen + 7);
    g.kraft = klemm(g.kraft - 4);
    g.log.push({ text: `${personOf(ctx.state, contactRead(ctx.state, g.mit!)).name} schreibt noch aus der Luft eine Empfehlung für dich.`, plus: 7 });
  }
  g.getan.push(was);
  if (g.getan.length >= g.zeit) g.phase = "vorfall";
}

function vorfall(ctx: Ctx, g: Grossreise, wahl: number): void {
  const { state } = ctx;
  if (g.phase !== "vorfall") return ctx.fail("Gerade ist nichts dazwischengekommen.");
  if (wahl !== 0 && wahl !== 1 && wahl !== 2) return ctx.fail("Das geht hier nicht.");
  /** Was die Entscheidung kostet und bringt. */
  const folge = (kraft: number, text: string, plus = 0) => {
    g.kraft = klemm(g.kraft + kraft);
    g.vertrauen = klemm(g.vertrauen + plus);
    g.log.push({ text, plus });
  };
  const zahl = (n: number) => {
    if (!zahle(ctx, g.payer, n)) reisekosten(state, n);
  };
  const rivale = rivaleVon(state);
  switch (`${g.vorfall}${wahl}` as `${VorfallId}${0 | 1 | 2}`) {
    case "nebel0":
      folge(-20, "Zwei Stunden Warteschleife. Dann reißt es auf.");
      break;
    case "nebel1":
      zahl(22_000);
      folge(-6, "Landung achtzig Kilometer weiter, der Hubschrauber steht schon da.");
      break;
    case "nebel2":
      g.treffen.shift();
      folge(12, "Das erste Treffen fällt aus. Man hat Verständnis, sagt man.");
      break;
    case "rivale0": {
      const neu = !g.dossier;
      g.dossier = true;
      folge(-8, neu ? "Du hörst genug, um zu wissen, worauf die Gastgeber achten." : "Du hörst nichts Neues. Aber du weißt jetzt, was die andere Seite bieten will.", neu ? 0 : 5);
      break;
    }
    case "rivale1": {
      const klappt = mnaRandom(state, `reise-vorfall|${g.month}|${g.vorfall}`)() < 0.2 + rang(state) / 150;
      folge(0, klappt ? `${rivale} klappt den Laptop zu. „Dann verschwenden wir hier unsere Zeit.“` : `${rivale} lächelt. „Möge der Bessere gewinnen.“ Zehn Minuten später klingelt bei deinen Gastgebern das Telefon.`, klappt ? 9 : -7);
      break;
    }
    case "rivale2":
      folge(0, `${rivale} war vor dir da und hat gut geredet.`, -6);
      break;
    case "technik0":
      zahl(38_000);
      folge(0, "Vierzig Minuten später sitzt du in einer anderen Maschine.");
      break;
    case "technik1":
      folge(-22, "Sechs Stunden auf einer Metallbank. Immerhin war der Kaffee warm.");
      break;
    case "technik2":
      folge(-4, "Das Bild ruckelt, der Ton hinkt. Es war ein Termin, aber keine Begegnung.", -6);
      break;
    case "anruf0":
    case "anruf1":
    case "anruf2":
      anruf(ctx, andereFirma(state, g), wahl, folge);
      break;
    case "einladung0":
      folge(-20, "Es wird ein langer Abend, und am Ende kennt man deinen Vornamen.", 11);
      break;
    case "einladung1":
      folge(10, "Dein Brief kommt mit Dank zurück.", -2);
      break;
    case "einladung2":
      folge(-9, "Eine Stunde, zwei gute Gespräche, dann ins Bett.", 5);
      break;
  }
  g.phase = "treffen";
}

/** Bei einer deiner Firmen steht das System still, und du bist am anderen Ende der Welt. */
function anruf(ctx: Ctx, s: Startup | undefined, wahl: number, folge: (kraft: number, text: string) => void): void {
  if (!s) return folge(0, "Die Leitung bricht ab. Es war wohl nicht so wichtig.");
  if (wahl === 0) {
    ctx.replace(applyDelta(s, { trust: 5, morale: 5 }));
    folge(-18, `Um vier Uhr morgens läuft bei ${s.name} alles wieder. Die Leute dort vergessen das nicht.`);
  } else if (wahl === 1) {
    ctx.replace(applyDelta(s, { morale: -2, axes: { management: 5 } }));
    folge(0, `Bei ${s.name} entscheiden sie selbst, und es klappt. Beim nächsten Mal rufen sie nicht mehr an.`);
  } else {
    ctx.replace(applyDelta(s, { morale: -6, cash: -Math.round((s.metrics.revenue * 0.05) / 1000) * 1000 }));
    folge(0, `Bei ${s.name} steht ein ganzer Tag still.`);
  }
}

function unterschreibe(ctx: Ctx, g: Grossreise, s: Startup): void {
  const { state } = ctx;
  const b = bedingungen(state, g)!;
  const q = g.angebot!.guete;
  if (g.ziel === "newyork") {
    const pre = companyValue(s) * (0.92 + q * 0.3);
    const keep = pre / (pre + b.betrag);
    const id = "hudson-pension";
    const pct = (1 - keep) * 100;
    const tafel = s.capTable.map((h) => ({ ...h, pct: h.pct * keep }));
    const da = tafel.find((h) => h.id === id);
    if (da) {
      da.pct += pct;
      da.pref = (da.pref ?? 0) + b.betrag;
    } else tafel.push({ id, name: "Hudson Pension Partners", kind: "investor", pct, pref: b.betrag });
    ctx.replace({ ...s, stake: s.stake * keep, capTable: tafel, metrics: { ...s.metrics, cash: s.metrics.cash + b.betrag }, ...(s.venture ? { venture: { ...s.venture, paper: Math.max(s.venture.paper, pre + b.betrag) } } : {}) });
  } else if (g.ziel === "dubai") {
    ctx.replace(verkaufeTeil(ctx, s, 0.2, companyValue(s) * (0.92 + q * 0.3), "Al Noor Holding"));
  } else if (g.ziel === "tokio") {
    ctx.replace({ ...s, push: [...(s.push ?? []).filter((p) => p.id !== "reise"), { id: "reise", month: state.month, left: 12, growth: 0.004 + q * 0.009 }], ...(jung(s) ? { raum: (s.raum ?? 1) * (1.2 + q * 0.4) } : {}) });
  } else {
    ctx.replace({ ...s, metrics: { ...s.metrics, grossMargin: Math.min(0.85, s.metrics.grossMargin + 0.008 + q * 0.02) } });
  }
  ctx.mail({ kind: "news", from: zielDef(g.ziel).gastgeber, subject: `Unterschrieben: ${b.kopf}`, body: `${b.zeilen.join(" ")} Wir freuen uns auf die Zusammenarbeit und darauf, dich nächstes Jahr wieder hier zu sehen.`, startupId: s.id });
  heim(ctx, g, true, `${b.kopf}. ${b.zeilen[0]}`);
}

function heim(ctx: Ctx, g: Grossreise, gut: boolean, text: string): void {
  const z = zustand(ctx.state);
  z.freund[g.ziel] = Math.min(3, (z.freund[g.ziel] ?? 0) + (g.vertrauen >= 60 ? 1 : 0));
  z.gesehen = [...g.treffen.slice(0, g.i), ...z.gesehen].filter((x, i, l) => l.indexOf(x) === i).slice(0, 14);
  z.letzter = g.vorfall;
  z.berichte = [{ month: g.month, ziel: g.ziel, gut, text, zeilen: g.log.map((l) => l.text) }, ...z.berichte].slice(0, 6);
  delete z.reise;
}

// ---------------------------------------------------------------------------
// Monatsende
// ---------------------------------------------------------------------------

/** Eine Reise endet mit dem Monat; danach melden sich Gastgeber, wenn eine deiner Firmen zu ihnen passt. */
export function grossreiseMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const g = state.grossreise?.reise;
  if (g) {
    notes.push(`Du brichst die Reise nach ${zielDef(g.ziel).name} ab, der Monat ist zu Ende.`);
    heim(ctx, g, false, "Du bist vor dem Abschluss abgereist. Die Gastgeber hätten gern zu Ende geredet.");
    return;
  }
  const z = grossreiseRead(state);
  if (z.einladung && z.einladung.bis < state.month) delete zustand(state).einladung;
  if (reiseSperre(state, ctx.worth()) || state.grossreise?.einladung) return;
  const r = mnaRandom(state, `reise-ruf|${state.month}`);
  if (r() >= 0.4) return;
  const moeglich = REISEZIELE.filter((d) => !zielSperre(state, d.id)).flatMap((d) => {
    const s = reiseFirmen(state).filter((x) => !firmaSperre(state, x, d.id)).sort((a, b) => companyValue(b) - companyValue(a))[0];
    return s ? [{ d, s }] : [];
  });
  const wahl = moeglich[Math.floor(r() * moeglich.length)];
  if (!wahl) return;
  const { d, s } = wahl;
  zustand(state).einladung = { ziel: d.id, startupId: s.id, bis: state.month + 2 };
  ctx.mail({ kind: "news", from: d.gastgeber, subject: `Einladung nach ${d.name}`, body: `Wir haben von ${s.name} gelesen und würden gern reden. ${d.bringt} Das Hotel übernehmen wir. Plane die Reise bis in zwei Monaten unter „Große Reisen“.`, startupId: s.id });
}

/** Für die Auswahl beim Planen. */
export const reiseWegListe = (state: GameState, ziel: ReiseZiel) => reiseWege(state, ziel).map((w) => ({ ...w, miete: istMiete(w.id), schlaf: schlafWert({ weg: { id: w.id, name: w.name, mode: w.mode, km: 0 } }) }));
export const reiseZahler = (state: GameState) => [{ id: "p", name: "Privat", cash: Math.round(state.cash) }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash) }))];
