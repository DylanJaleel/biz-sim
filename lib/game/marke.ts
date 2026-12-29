import { HAUS } from "@/lib/haus";
import { MARKENFARBEN, NAME_ERLAUBT, ZEICHEN, type MarkenFarbe, type ZeichenId } from "../marke-zeichen";
import { controlPct } from "./captable";
import { estateCity, estateRead, KINDS } from "./estate";
import { figurFuer } from "./faelle";
import { mnaRandom } from "./lbo";
import { ANFRAGEN, type Anfrage } from "./marke-texte";
import { between, eur, roundTo, type Ctx } from "./mna-core";
import { applyDelta } from "./sim";
import { book, holdingList, holdingsOf } from "./tax";
import type { GameState, Startup } from "./types";
import type { Property } from "./wealth-types";

// Dein Name als Marke: Er hängt an Firmen, Häusern und am Jet. Je stärker er ist, desto mehr bringt er überall.
// Geht irgendwo etwas schief, wo er dransteht, trifft es alles zugleich.

export const MARKE = {
  ab: 50_000_000,
  agentur: 250_000,
  neu: 400_000,
  /** Zusätzliches Wachstum im Monat bei voller Stärke. */
  wachstum: 0.005,
  /** Höhere Miete bei voller Stärke. */
  miete: 0.08,
  schild: 40_000,
  jet: 90_000,
  bewerberAb: 40,
  pruefung: 20_000,
  frist: 2,
  laufzeit: 36,
  gebuehr: { anteil: 0.0006, min: 60_000, max: 1_500_000, mitsprache: 0.6 },
  abstand: [8, 13] as [number, number],
  antwortTage: 1,
} as const;

export type Trage = "voll" | "zusatz";
export interface Lizenz {
  id: string;
  seit: number;
  /** Im Jahr. */
  gebuehr: number;
  mitsprache?: true;
  /** Monat, in dem sich zeigt, was daraus wird. */
  zeigt: number;
  ok?: true;
}
export interface Skandal {
  month: number;
  bis: number;
  grund: string;
  /** Wo es passiert ist: eine Firma oder eine Lizenz. */
  firma?: string;
  schwere: 1 | 2 | 3;
  verlust: number;
}
export interface MarkeState {
  name: string;
  zeichen: ZeichenId;
  farbe: MarkenFarbe;
  kraft: number;
  seit: number;
  firmen: Record<string, Trage>;
  haeuser: string[];
  jet?: true;
  lizenzen: Lizenz[];
  anfrage?: { id: string; month: number; gebuehr: number; geprueft?: true };
  naechste: number;
  war: string[];
  skandal?: Skandal;
  /** Ausgesessen: So lange bröckelt es weiter. */
  schatten?: number;
  /** Öffentlich geradegestanden: Dann zeigt sich, ob man dir glaubt. */
  probe?: { month: number; zurueck: number; grund: string };
  verlauf: { month: number; plus: number; grund: string }[];
}
export type MarkeAction =
  | { type: "marke"; move: "gruenden" | "aendern"; name: string; zeichen: ZeichenId; farbe: MarkenFarbe; payer: string }
  | { type: "marke"; move: "firma"; startupId: string; wie: Trage | "nicht" }
  | { type: "marke"; move: "haus"; id: string; an: boolean }
  | { type: "marke"; move: "jet"; an: boolean; payer: string }
  | { type: "marke"; move: "anfrage"; wahl: "pruefen" | "ja" | "mitsprache" | "nein" }
  | { type: "marke"; move: "skandal"; wahl: "abnehmen" | "stellen" | "aussitzen" };

const klemm = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const anfrageVon = (id: string): Anfrage => ANFRAGEN.find((a) => a.id === id)!;

/** Deine eigene Kontrolle ist nötig, sonst bestimmst du nicht, was auf dem Schild steht. */
export const kannTragen = (s: Startup): boolean => s.status === "active" && !s.corporate && controlPct(s) > 50;
const wucht = (t: Trage) => (t === "voll" ? 1 : 0.5);

export function umbauKosten(s: Startup, wie: Trage | "nicht"): number {
  const ganz = klemm(s.metrics.revenue * 12 * 0.006, 20_000, 2_000_000);
  return roundTo(ganz * (wie === "voll" ? 1 : wie === "zusatz" ? 0.25 : 0.5), 1_000);
}

/** Stimmt die Anfrage? Steht von Anfang an fest, damit Hinweis, Prüfung und Folge zusammenpassen. */
const sauber = (state: GameState, id: string, month: number): boolean => mnaRandom(state, `marke-sauber|${id}|${month}`)() > 0.42;

// ---------------------------------------------------------------------------
// Wie stark ist der Name, und wovon hängt es ab?
// ---------------------------------------------------------------------------

const guete = (s: Startup) => s.metrics.trust * 0.4 + s.metrics.axes.product * 0.4 + s.metrics.morale * 0.2;

export interface KraftTeil {
  label: string;
  wert: number;
  text: string;
}

export function kraftTeile(state: GameState, m: MarkeState): KraftTeil[] {
  const teile: KraftTeil[] = [{ label: "Grundstock", wert: 10, text: "Ein gutes Zeichen und ein klarer Name" }];
  const bekannt = Math.round((state.ruhm?.wert ?? 0) * 0.3 * (state.ruhm?.still ? 0.5 : 1));
  teile.push({ label: "Deine Bekanntheit", wert: bekannt, text: state.ruhm?.still ? "Du hältst dich zurück, das zählt nur halb" : "Artikel, Auftritte und große Deals" });
  const traeger = state.startups.filter((s) => m.firmen[s.id] && s.status === "active");
  if (traeger.length > 0) {
    const gewicht = traeger.reduce((n, s) => n + wucht(m.firmen[s.id]!), 0);
    const schnitt = traeger.reduce((n, s) => n + guete(s) * wucht(m.firmen[s.id]!), 0) / gewicht;
    const sortiert = [...traeger].sort((a, b) => guete(b) - guete(a));
    const wert = Math.round(klemm((schnitt - 48) * 1.1, -20, 25) + Math.min(10, gewicht * 2));
    const beste = sortiert[0]!;
    const schwach = sortiert.at(-1)!;
    teile.push({ label: "Firmen mit deinem Namen", wert, text: traeger.length === 1 ? beste.name : `${beste.name} zieht hoch, ${schwach.name} am wenigsten` });
  }
  if (m.haeuser.length > 0) teile.push({ label: "Häuser mit deinem Schild", wert: Math.min(8, m.haeuser.length * 2), text: m.haeuser.length === 1 ? "Ein Haus" : `${m.haeuser.length} Häuser` });
  if (m.jet) teile.push({ label: "Dein Jet", wert: 3, text: "Dein Zeichen am Leitwerk" });
  const gut = m.lizenzen.filter((l) => l.ok).length;
  const offen = m.lizenzen.length - gut;
  if (gut > 0) teile.push({ label: "Gute Lizenzen", wert: gut * 3, text: "Andere machen deinen Namen bekannter" });
  if (offen > 1) teile.push({ label: "Zu viele Lizenzen", wert: -2 * (offen - 1), text: "Der Name steht auf vielem, was nicht von dir ist" });
  return teile;
}
export const kraftZiel = (state: GameState, m: MarkeState): number => klemm(kraftTeile(state, m).reduce((n, t) => n + t.wert, 0), 5, 100);

/** Was der Name gerade bringt. */
export const markenWachstum = (m: MarkeState, wie: Trage): number => (MARKE.wachstum * m.kraft * wucht(wie)) / 100;
export const markenMiete = (state: Pick<GameState, "marke">, p: Pick<Property, "id" | "kind">): number =>
  p.kind !== "penthouse" && state.marke?.haeuser.includes(p.id) ? (MARKE.miete * state.marke.kraft) / 100 : 0;

/** Andere Teile des Spiels zeigen deinen Namen her. Ohne eigene Marke passiert nichts. */
export function markeZeigen(state: GameState, plus: number, grund: string): void {
  if (state.marke) bewege(state, state.marke, plus, grund);
}

function bewege(state: GameState, m: MarkeState, plus: number, grund: string): void {
  const vorher = m.kraft;
  m.kraft = klemm(m.kraft + plus, 0, 100);
  const echt = Math.round(m.kraft - vorher);
  if (echt !== 0) m.verlauf = [{ month: state.month, plus: echt, grund }, ...m.verlauf].slice(0, 12);
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

function bezahle(ctx: Ctx, payer: string, betrag: number): void {
  const { state } = ctx;
  if (payer === "p") {
    if (state.cash < betrag) ctx.fail(`Dafür fehlen dir privat ${eur(betrag - state.cash)}.`);
    state.cash -= betrag;
    return;
  }
  const h = holdingList(state).find((x) => x.id === payer);
  if (!h) return ctx.fail("Diese Holding gibt es nicht.");
  if (h.cash < betrag) ctx.fail(`Der ${h.name} fehlen ${eur(betrag - h.cash)}.`);
  h.cash -= betrag;
  h.profit -= betrag;
}

export function playMarke(ctx: Ctx, a: MarkeAction): void {
  const { state } = ctx;
  if (a.move === "gruenden" || a.move === "aendern") {
    const name = a.name.trim().replace(/\s+/g, " ");
    if (!NAME_ERLAUBT.test(name)) return ctx.fail("Der Name braucht 2 bis 16 Buchstaben oder Ziffern.");
    if (a.move === "aendern") {
      const alt = state.marke;
      if (!alt) return ctx.fail("Du hast noch keine Marke.");
      if (alt.name === name && alt.zeichen === a.zeichen && alt.farbe === a.farbe) return ctx.fail("Es ändert sich nichts.");
      // Das eigene Zeichen ersetzt ein Muster aus dem Katalog: Das ist kein neuer Auftritt.
      if (eigenesZeichen(alt, { name, zeichen: a.zeichen, farbe: a.farbe })) {
        state.marke = { ...structuredClone(alt), name, zeichen: a.zeichen };
        return;
      }
      bezahle(ctx, a.payer, MARKE.neu);
      state.marke = { ...structuredClone(alt), name, zeichen: a.zeichen, farbe: a.farbe };
      bewege(state, state.marke, -8, "Neuer Auftritt: Viele müssen dich erst wiedererkennen");
      return;
    }
    if (state.marke) return ctx.fail("Deine Marke gibt es schon.");
    if (ctx.worth() < MARKE.ab) return ctx.fail(`Eine Marke lohnt sich ab ${eur(MARKE.ab)} Vermögen.`);
    bezahle(ctx, a.payer, MARKE.agentur);
    ctx.spend("platform", `Marke ${name}`, 1);
    const m: MarkeState = { name, zeichen: a.zeichen, farbe: a.farbe, kraft: 0, seit: state.month, firmen: {}, haeuser: [], lizenzen: [], naechste: state.month + 3, war: [], verlauf: [] };
    state.marke = m;
    bewege(state, m, Math.min(30, kraftZiel(state, m)), "Die Marke steht");
    ctx.lesson("dachmarke");
    return;
  }
  if (!state.marke) return ctx.fail("Du hast noch keine Marke.");
  const m = structuredClone(state.marke);
  state.marke = m;
  if (a.move === "firma") return setzeFirma(ctx, m, a.startupId, a.wie);
  if (a.move === "haus") {
    const p = estateRead(state).owned.find((x) => x.id === a.id);
    if (!p || p.kind === "penthouse") return ctx.fail("Dieses Haus gehört dir nicht.");
    if (!a.an) {
      m.haeuser = m.haeuser.filter((x) => x !== a.id);
      return;
    }
    if (m.haeuser.includes(a.id)) return;
    bezahle(ctx, p.owner && holdingsOf(state).some((h) => h.id === p.owner) ? p.owner : "p", MARKE.schild);
    m.haeuser.push(a.id);
    return;
  }
  if (a.move === "jet") {
    if (!a.an) {
      m.jet = undefined;
      return;
    }
    if (!state.garage.includes("jet") && !state.garage.includes("g700")) return ctx.fail("Dir gehört kein Jet.");
    if (m.jet) return;
    bezahle(ctx, a.payer, MARKE.jet);
    m.jet = true;
    return;
  }
  if (a.move === "anfrage") return antworte(ctx, m, a.wahl);
  if (a.move === "skandal") krise(ctx, m, a.wahl);
}

function setzeFirma(ctx: Ctx, m: MarkeState, id: string, wie: Trage | "nicht"): void {
  const { state } = ctx;
  const s = state.startups.find((x) => x.id === id);
  if (!s || !kannTragen(s)) return ctx.fail("Hier bestimmst du nicht allein, was auf dem Schild steht.");
  const jetzt = m.firmen[id] ?? "nicht";
  if (jetzt === wie) return;
  const kosten = umbauKosten(s, wie);
  if (s.metrics.cash < kosten) return ctx.fail(`${s.name} hat nicht genug Geld für neue Schilder, Wagen und Verpackungen: ${eur(kosten)}.`);
  let next = applyDelta(s, { cash: -kosten });
  if (wie === "voll") {
    // Alte Stammkunden hängen am alten Namen, Gründerinnen und Gründer an ihrem eigenen.
    next = s.metrics.valuedOn === "ebitda" ? applyDelta(next, { revenuePct: -0.01, morale: -3 }) : applyDelta(next, { trust: -5 });
  }
  if (wie === "nicht") {
    delete m.firmen[id];
    next = { ...next, push: (next.push ?? []).filter((p) => p.id !== "marke") };
  } else {
    m.firmen[id] = wie;
    next = mitSchub(state, m, next);
  }
  ctx.replace(next);
}

const mitSchub = (state: GameState, m: MarkeState, s: Startup): Startup => ({
  ...s,
  push: [...(s.push ?? []).filter((p) => p.id !== "marke"), { id: "marke" as const, month: state.month, left: 2, growth: Math.round(markenWachstum(m, m.firmen[s.id]!) * 10_000) / 10_000 }],
});

function antworte(ctx: Ctx, m: MarkeState, wahl: "pruefen" | "ja" | "mitsprache" | "nein"): void {
  const { state } = ctx;
  const a = m.anfrage;
  if (!a) return ctx.fail("Gerade fragt niemand nach deinem Namen.");
  const d = anfrageVon(a.id);
  if (wahl === "pruefen") {
    if (a.geprueft) return ctx.fail("Das hast du schon prüfen lassen.");
    if (state.cash < MARKE.pruefung) return ctx.fail(`Die Prüfung kostet ${eur(MARKE.pruefung)}.`);
    ctx.spend("platform", `Prüfung ${d.firma}`, MARKE.antwortTage);
    state.cash -= MARKE.pruefung;
    a.geprueft = true;
    return;
  }
  m.anfrage = undefined;
  if (wahl === "nein") {
    bewege(state, m, 1, `${d.firma} abgesagt: Dein Name steht nicht auf allem`);
    return;
  }
  m.lizenzen.push({
    id: a.id,
    seit: a.month,
    gebuehr: roundTo(a.gebuehr * (wahl === "mitsprache" ? MARKE.gebuehr.mitsprache : 1), 1_000),
    zeigt: state.month + 9 + Math.floor(mnaRandom(state, `marke-zeigt|${a.id}|${a.month}`)() * 5),
    ...(wahl === "mitsprache" ? { mitsprache: true as const } : {}),
  });
}

function krise(ctx: Ctx, m: MarkeState, wahl: "abnehmen" | "stellen" | "aussitzen"): void {
  const { state } = ctx;
  const k = m.skandal;
  if (!k) return ctx.fail("Gerade gibt es keinen Skandal.");
  if (wahl === "abnehmen") {
    const s = k.firma ? state.startups.find((x) => x.id === k.firma && x.status === "active") : undefined;
    if (!s || !m.firmen[s.id]) return ctx.fail("Hier gibt es kein Schild, das du abnehmen könntest.");
    setzeFirma(ctx, m, s.id, "nicht");
    ctx.replace(applyDelta(state.startups.find((x) => x.id === s.id)!, { morale: -7, trust: -5 }));
    bewege(state, m, k.verlust * 0.5, `Name bei ${s.name} abgenommen`);
  } else if (wahl === "stellen") {
    ctx.spend("platform", "Öffentliche Erklärung", MARKE.antwortTage);
    m.probe = { month: state.month + 3, zurueck: Math.round(k.verlust * 0.75), grund: k.grund };
  } else m.schatten = state.month + 6;
  m.skandal = undefined;
}

/**
 * Etwas ist schiefgegangen, wo dein Name dransteht: Alles, was ihn trägt, bekommt es ab.
 * Eine Firma ohne deinen Namen trifft die Marke nicht.
 */
export function markenSkandal(ctx: Ctx, grund: string, schwere: 1 | 2 | 3, firma?: string): void {
  const { state } = ctx;
  if (!state.marke) return;
  const wie = firma ? state.marke.firmen[firma] : "voll";
  if (!wie || state.marke.skandal) return;
  const m = structuredClone(state.marke);
  state.marke = m;
  const verlust = Math.round((6 + schwere * 6) * wucht(wie));
  bewege(state, m, -verlust, grund);
  m.skandal = { month: state.month, bis: state.month + MARKE.frist, grund, schwere, verlust, ...(firma ? { firma } : {}) };
  const andere = state.startups.filter((s) => m.firmen[s.id] && s.id !== firma && s.status === "active");
  for (const s of andere) {
    const w = wucht(m.firmen[s.id]!) * schwere;
    ctx.replace(applyDelta(s, { revenuePct: -0.006 * w, trust: -2 * w }));
  }
  ctx.lesson("dachmarke");
  ctx.mail({
    kind: "news",
    from: "Dein Büro",
    subject: `${m.name}: ${grund}`,
    body: `Es steht überall, und überall steht dein Name dabei. Die Marke verliert ${verlust} Punkte${andere.length > 0 ? `, und Kunden zögern jetzt auch bei ${andere.length === 1 ? andere[0]!.name : `${andere.length} anderen Firmen`}` : ""}. Entscheide bis nächsten Monat, wie du damit umgehst.`,
    action: "marke",
    ...(firma ? { startupId: firma } : {}),
  });
}

// ---------------------------------------------------------------------------
// Jeden Monat
// ---------------------------------------------------------------------------

export function markeMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  if (!state.marke) return;
  let m = structuredClone(state.marke);
  state.marke = m;
  // Verkaufte Firmen und Häuser nehmen das Schild ab, eine Pleite bleibt an dir hängen.
  for (const id of Object.keys(m.firmen)) {
    const s = state.startups.find((x) => x.id === id);
    if (s && kannTragen(s)) continue;
    if (s?.status === "dead") {
      markenSkandal(ctx, `${s.name} ist pleite`, 2, id);
      m = state.marke;
    } else notes.push(`${s?.name ?? "Eine Firma"} trägt deinen Namen nicht mehr, du bestimmst dort nicht mehr allein.`);
    delete m.firmen[id];
  }
  m.haeuser = m.haeuser.filter((id) => estateRead(state).owned.some((p) => p.id === id));
  if (m.jet && !state.garage.includes("jet") && !state.garage.includes("g700")) m.jet = undefined;

  if (m.skandal && state.month > m.skandal.bis) {
    // Keine Antwort ist auch eine: Es bröckelt weiter.
    m.schatten = state.month + 6;
    notes.push(`${m.name}: Du hast zu „${m.skandal.grund}“ geschwiegen. Das kostet noch ein halbes Jahr Vertrauen.`);
    m.skandal = undefined;
  }
  if (m.probe && state.month >= m.probe.month) {
    const glaubt = mnaRandom(state, `marke-probe|${m.probe.month}`)() < klemm(0.35 + state.reputation / 180, 0.35, 0.9);
    bewege(state, m, glaubt ? m.probe.zurueck : -4, glaubt ? "Man hat dir deine Erklärung geglaubt" : "Deine Erklärung hat niemanden überzeugt");
    notes.push(`${m.name}: ${glaubt ? "Deine offenen Worte haben gewirkt, das Vertrauen kommt zurück" : "Deine Erklärung kam zu glatt an, es wurde noch schlimmer"}.`);
    m.probe = undefined;
  }
  if (m.schatten !== undefined) {
    if (state.month >= m.schatten) m.schatten = undefined;
    else bewege(state, m, -1, "Du hast den Skandal ausgesessen");
  } else if (!m.skandal && !m.probe) {
    const ziel = kraftZiel(state, m);
    const teile = kraftTeile(state, m).filter((t) => t.label !== "Grundstock").sort((x, y) => y.wert - x.wert);
    const schritt = klemm((ziel - m.kraft) * 0.15, -1.6, 2.2);
    if (Math.abs(schritt) >= 0.5) bewege(state, m, Math.round(schritt) || Math.sign(schritt), schritt > 0 ? (teile[0]?.label ?? "Man erkennt dein Zeichen") : (teile.at(-1)?.label ?? "Es wird ruhiger um dich"));
  }
  lizenzMonat(ctx, m, notes);
  m = state.marke;
  for (const s of state.startups.filter((x) => m.firmen[x.id])) {
    let next = mitSchub(state, m, s);
    if (m.firmen[s.id] === "voll" && m.kraft >= MARKE.bewerberAb && next.metrics.morale < 78) next = applyDelta(next, { morale: 1 });
    ctx.replace(next);
  }
  if (!m.anfrage && !m.skandal && state.month >= m.naechste && m.kraft >= 15) neueAnfrage(ctx, m, notes);
}

function lizenzMonat(ctx: Ctx, m: MarkeState, notes: string[]): void {
  const { state } = ctx;
  if (m.anfrage && state.month - m.anfrage.month >= MARKE.frist) m.anfrage = undefined;
  const summe = m.lizenzen.reduce((n, l) => n + l.gebuehr / 12, 0);
  if (summe > 0) {
    const h = holdingList(state)[0];
    if (h) {
      h.cash += Math.round(summe);
      h.profit += Math.round(summe - book(state, h.id, "marke", Math.round(summe)));
    } else {
      state.cash += Math.round(summe);
      book(state, "p", "marke", Math.round(summe));
    }
  }
  for (const l of [...m.lizenzen]) {
    const d = anfrageVon(l.id);
    if (!l.ok && state.month >= l.zeigt) {
      if (sauber(state, l.id, l.seit)) {
        l.ok = true;
        bewege(state, m, 3, `${d.firma}: gute Zusammenarbeit`);
        notes.push(`${d.firma}: ${d.erfolg}`);
      } else {
        m.lizenzen = m.lizenzen.filter((x) => x !== l);
        if (l.mitsprache) {
          bewege(state, m, -2, `Vertrag mit ${d.firma} beendet`);
          notes.push(`${d.firma}: ${d.geprueftSchlecht} Weil du mitreden durftest, bist du rechtzeitig ausgestiegen.`);
        } else markenSkandal(ctx, d.zeile, 2);
        if (state.marke !== m) {
          state.marke!.lizenzen = m.lizenzen;
          return;
        }
      }
    } else if (l.ok && state.month - l.seit >= MARKE.laufzeit) {
      m.lizenzen = m.lizenzen.filter((x) => x !== l);
      notes.push(`Der Vertrag mit ${d.firma} ist nach drei Jahren ausgelaufen.`);
    }
  }
}

function neueAnfrage(ctx: Ctx, m: MarkeState, notes: string[]): void {
  const { state } = ctx;
  const r = mnaRandom(state, `marke-anfrage|${state.month}`);
  let frei = ANFRAGEN.filter((a) => !m.war.includes(a.id) && !m.lizenzen.some((l) => l.id === a.id));
  if (frei.length === 0) {
    m.war = m.war.slice(-3);
    frei = ANFRAGEN.filter((a) => !m.war.includes(a.id) && !m.lizenzen.some((l) => l.id === a.id));
  }
  m.naechste = state.month + Math.round(between(r, MARKE.abstand[0], MARKE.abstand[1]));
  const d = frei[Math.floor(r() * frei.length) % Math.max(1, frei.length)];
  if (!d) return;
  const g = MARKE.gebuehr;
  const gebuehr = roundTo(klemm(ctx.worth() * g.anteil, g.min, g.max) * klemm(m.kraft / 50, 0.5, 1.8), 10_000);
  m.anfrage = { id: d.id, month: state.month, gebuehr };
  m.war = [...m.war, d.id];
  notes.push(`${d.firma} möchte deinen Namen benutzen.`);
  ctx.mail({ kind: "news", from: `${d.von}, ${d.firma}`, subject: d.titel, body: `${d.text} Wir zahlen ${eur(gebuehr)} im Jahr. ${sauber(state, d.id, state.month) ? d.gut : d.schlecht}`, action: "marke" });
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface MarkenLogo {
  name: string;
  zeichen: ZeichenId;
  farbe: MarkenFarbe;
}
/** Nur das Zeichen wird durch dein eigenes ersetzt, sonst bleibt alles: Das kostet nichts. */
export const eigenesZeichen = (alt: MarkenLogo, neu: MarkenLogo): boolean => neu.farbe === alt.farbe && ((neu.zeichen === "dj" && alt.zeichen !== "dj" && (neu.name === alt.name || neu.name === HAUS)) || (neu.name === HAUS && alt.name !== HAUS && neu.zeichen === alt.zeichen));

/** Trägt diese Maschine dein Zeichen am Leitwerk? Nur die eigenen Jets, gemietete bleiben neutral. */
export const jetMitZeichen = (state: Pick<GameState, "marke" | "garage">, id: string): boolean => state.marke?.jet === true && state.marke.zeichen === "dj" && (id === "jet" || id === "g700") && state.garage.includes(id);

export const logoVon = (state: Pick<GameState, "marke">): MarkenLogo | null => (state.marke ? { name: state.marke.name, zeichen: state.marke.zeichen, farbe: state.marke.farbe } : null);

/** Dein Zeichen, wenn diese Firma ganz deinen Namen trägt. */
export const zeichenVon = (state: Pick<GameState, "marke">, id: string): MarkenLogo | null => (state.marke?.firmen[id] === "voll" ? logoVon(state) : null);

const imJahr = (monat: number) => (1 + monat) ** 12 - 1;

export function markeView(state: GameState, worth: number) {
  const m = state.marke;
  const zahler = [{ id: "p", name: "Privat", cash: Math.round(state.cash) }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash) }))];
  const jets = state.garage.includes("g700") ? "g700" : state.garage.includes("jet") ? "jet" : null;
  if (!m) return { marke: null, sperre: worth < MARKE.ab ? `Ab ${eur(MARKE.ab)} Vermögen. Vorher kennt dich kaum jemand, und ein Schild ändert daran nichts.` : null, zahler, vorschlag: HAUS } as const;
  const a = m.anfrage;
  const d = a ? anfrageVon(a.id) : null;
  const ok = a ? sauber(state, a.id, a.month) : false;
  const k = m.skandal;
  const kf = k?.firma ? state.startups.find((s) => s.id === k.firma && s.status === "active") : undefined;
  return {
    marke: { name: m.name, zeichen: m.zeichen, farbe: m.farbe, kraft: Math.round(m.kraft), ziel: Math.round(kraftZiel(state, m)), seit: m.seit },
    zahler,
    teile: kraftTeile(state, m),
    schatten: m.schatten ?? null,
    probe: m.probe ? m.probe.month : null,
    wirkung: { voll: imJahr(markenWachstum(m, "voll")), zusatz: imJahr(markenWachstum(m, "zusatz")), miete: (MARKE.miete * m.kraft) / 100, bewerber: m.kraft >= MARKE.bewerberAb },
    firmen: state.startups
      .filter(kannTragen)
      .sort((x, y) => y.metrics.revenue - x.metrics.revenue)
      .map((s) => ({ id: s.id, name: s.name, tagline: s.tagline, wie: (m.firmen[s.id] ?? "nicht") as Trage | "nicht", guete: Math.round(guete(s)), kosten: { voll: umbauKosten(s, "voll"), zusatz: umbauKosten(s, "zusatz"), nicht: umbauKosten(s, "nicht") }, kasse: Math.round(s.metrics.cash), betrieb: s.metrics.valuedOn === "ebitda" })),
    haeuser: estateRead(state).owned.filter((p) => p.kind !== "penthouse").map((p) => ({ id: p.id, name: `${KINDS[p.kind].label}, ${estateCity(p.city).name}`, an: m.haeuser.includes(p.id), plus: Math.round((p.rent * MARKE.miete * m.kraft) / 100) })),
    jet: jets ? { art: jets as "jet" | "g700", an: Boolean(m.jet) } : null,
    anfrage:
      a && d
        ? { titel: d.titel, von: d.von, firma: d.firma, text: d.text, figur: figurFuer(d.von, d.female), sagt: ok ? d.gut : d.schlecht, gebuehr: a.gebuehr, mitsprache: roundTo(a.gebuehr * MARKE.gebuehr.mitsprache, 1_000), befund: a.geprueft ? { gut: ok, text: ok ? d.geprueftGut : d.geprueftSchlecht } : null }
        : null,
    lizenzen: m.lizenzen.map((l) => ({ firma: anfrageVon(l.id).firma, titel: anfrageVon(l.id).titel, gebuehr: l.gebuehr, ok: Boolean(l.ok), bis: l.seit + MARKE.laufzeit })),
    skandal: k ? { grund: k.grund, verlust: k.verlust, bis: k.bis, firma: kf && m.firmen[kf.id] ? { name: kf.name, kosten: umbauKosten(kf, "nicht"), kasse: kf.metrics.cash } : null, glaube: Math.round(klemm(0.35 + state.reputation / 180, 0.35, 0.9) * 100) } : null,
    verlauf: m.verlauf,
  } as const;
}
export type MarkeView = ReturnType<typeof markeView>;
export const markeAufgaben = (state: GameState): number => (state.marke?.skandal ? 1 : 0) + (state.marke?.anfrage ? 1 : 0);
export const markeGueltig = (zeichen: unknown, farbe: unknown): boolean => typeof zeichen === "string" && Object.hasOwn(ZEICHEN, zeichen) && typeof farbe === "string" && Object.hasOwn(MARKENFARBEN, farbe);
