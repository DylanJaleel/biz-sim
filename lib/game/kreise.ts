import { kalenderMonat } from "./config";
import { merkeFahrt } from "./fahrt";
import { reisekosten } from "./fluss";
import { GUT, KREIS_LEUTE, KREISE, type Gut, type KreisDef, type KreisId, type KreisPerson } from "./kreise-texte";
import type { Mensch } from "./kreis-passung";
import { mnaRandom } from "./lbo";
import { eur, roundTo, type Ctx } from "./mna-core";
import { schenke } from "./nachbarn";
import type { Gabe } from "./nachbarn-texte";
import { addBal, contactDef, contactOf, contactRead, isContact, networkOf, networkRead, personOf, ringOpen } from "./network";
import { rang } from "./ruf";
import { anreise, stadtNach, type City } from "./travel";
import type { GameState, IncomeLines } from "./types";

// Kreise: vier feste Runden an echten Orten, jede mit eigenen Leuten. Man kommt nicht hinein, weil man klickt,
// sondern weil jemand einen mitnimmt oder weil einem der Ort gehört. Wer hier gestürzt ist und Hilfe bekam,
// sitzt später vielleicht beim Käufer einer deiner Firmen. Und wer zwei Leute zusammenbringt, erfährt
// Monate später, was daraus wurde.

export type Hilfe = "geld" | "tag" | "nein";

export interface KreisStand {
  /** 0 bis 100, sinkt um 1 im Monat. */
  naehe: number;
  /** Wie oft du zugehört hast. Ab dem ersten Mal weißt du, was die Person sucht. */
  gehoert: number;
  /** Monat, in dem sie zuletzt etwas für dich getan hat. */
  gabe?: number;
  krise?: { bis: number };
  /** Wie du beim Sturz geantwortet hast und wann sich zeigt, wie es ausgeht. */
  danach?: { art: Hilfe; betrag: number; faellig: number };
  /** Monat des Aufstiegs. */
  oben?: number;
  /** Bis zu diesem Monat trägt sie dir etwas nach. */
  groll?: number;
  /** Letzter Karriereschritt, damit nicht alles auf einmal passiert. */
  wende?: number;
}

export interface Verbindung {
  a: string;
  b: string;
  month: number;
  faellig: number;
  ausgang?: "geschaeft" | "streit" | "nichts";
  text?: string;
}

export interface KreisAbend {
  kreis: KreisId;
  gaeste: string[];
  zeit: number;
  zeiten: number;
  /** Du bist Gastgeber: eigenes Weingut oder eigener Rennstall. */
  eigen: boolean;
  log: string[];
}

export interface KreiseState {
  offen: Partial<Record<KreisId, number>>;
  letzter: Partial<Record<KreisId, number>>;
  leute: Record<string, KreisStand>;
  verbindungen: Verbindung[];
  verdient: number;
  abend?: KreisAbend;
}

export type KreisAction =
  | { type: "kreis"; move: "hin"; kreis: KreisId }
  | { type: "kreis"; move: "hoeren" | "bitten"; person: string }
  | { type: "kreis"; move: "vorstellen" | "verbinden"; a: string; b: string }
  | { type: "kreis"; move: "gehen" }
  | { type: "kreis"; move: "helfen"; person: string; wie: Hilfe };

export const KREIS = {
  /** Ein Abend je Kreis und Quartal. */
  pause: 3,
  /** Ab dieser Nähe kannst du um etwas bitten, ab `sicher` sagt niemand mehr nein. */
  bitte: 40,
  sicher: 60,
  gabePause: 12,
  /** Ab dieser Wärme lässt sich ein alter Kontakt vorstellen. */
  waerme: 25,
  krise: 0.03,
  gastgeber: 3_500,
} as const;

/** Was die Rollen aus dem alten Netzwerk haben und suchen. Wer nichts zu tauschen hat, steht nicht hier. */
export const ROLLEN: Record<string, { hat: Gut; sucht: Gut }> = {
  vertrieb: { hat: "kunden", sucht: "firmen" },
  recruiter: { hat: "leute", sucht: "kunden" },
  bank: { hat: "kapital", sucht: "kunden" },
  angels: { hat: "kapital", sucht: "technik" },
  growth: { hat: "kunden", sucht: "technik" },
  vcpartner: { hat: "kapital", sucht: "technik" },
  einkauf: { hat: "kunden", sucht: "technik" },
  foerder: { hat: "kapital", sucht: "technik" },
  dealflow: { hat: "firmen", sucht: "kapital" },
  boutique: { hat: "firmen", sucht: "kapital" },
  levfin: { hat: "kapital", sucht: "firmen" },
  interim: { hat: "leute", sucht: "firmen" },
};

const klemm = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const LEER: KreiseState = { offen: {}, letzter: {}, leute: {}, verbindungen: [], verdient: 0 };

export const kreisOf = (id: string): KreisDef | undefined => KREISE.find((k) => k.id === id);
export const kreisPerson = (id: string): KreisPerson | undefined => KREIS_LEUTE.find((p) => p.id === id);
export const kreiseRead = (state: GameState): KreiseState => networkRead(state).kreise ?? LEER;
const kreiseOf = (state: GameState): KreiseState => (networkOf(state).kreise ??= structuredClone(LEER));

export const eigenerOrt = (state: GameState, id: KreisId) => (id === "mosel" ? !!state.lifestyle?.winery : id === "ring" ? !!state.lifestyle?.racing : false);

/** Zwei Orte liegen vor Kölns Tür: Dorthin fährt man ohne Reisetag. */
export function kreisOrt(def: KreisDef): City {
  const city = stadtNach(def.ort);
  return city.km <= 130 ? { ...city, distance: "local" } : city;
}

const warmGenug = (state: GameState, id: string, w: number) => {
  const c = contactRead(state, id);
  return c.met && c.warmth >= w;
};

/** Wege in einen Kreis. Einer genügt. */
export function tueren(state: GameState, id: KreisId): { text: string; da: boolean; href?: string }[] {
  const kennt = (rolle: string, w: number) => ({ text: `${personOf(state, contactRead(state, rolle)).name} nimmt dich mit (ab Wärme ${w})`, da: warmGenug(state, rolle, w), href: `/netzwerk?kontakt=${rolle}` });
  const ruf = (n: number) => ({ text: `Ruf ${n}: Man lädt dich von selbst ein`, da: rang(state) >= n });
  if (id === "luxemburg") return [{ text: "Deine Holding sitzt in Luxemburg", da: (state.holdings ?? []).some((h) => h.lux), href: "/holding" }, kennt("levfin", 50), ruf(75)];
  if (id === "berlin") return [{ text: "Drei Beteiligungen an jungen Firmen", da: state.startups.filter((s) => s.status === "active" && s.venture).length >= 3, href: "/portfolio" }, kennt("angels", 50), ruf(55)];
  if (id === "mosel") return [{ text: "Dir gehört das Weingut Falkenhöhe", da: eigenerOrt(state, id), href: "/lebensstil" }, kennt("boutique", 50), ruf(65)];
  return [{ text: "Dir gehört ein Rennstall", da: eigenerOrt(state, id), href: "/lebensstil" }, kennt("einkauf", 50), ruf(80)];
}

export const istOffen = (state: GameState, id: KreisId) => kreiseRead(state).offen[id] !== undefined || tueren(state, id).some((t) => t.da);

export function abendKosten(state: GameState, def: KreisDef): { tage: number; geld: number; wie: string; ort: City; weg: ReturnType<typeof anreise> } {
  const ort = kreisOrt(def);
  const weg = anreise(state, ort, `kreis|${def.id}|${state.month}`);
  return { tage: 1 + weg.days, geld: weg.cost + (eigenerOrt(state, def.id) ? KREIS.gastgeber : def.ticket), wie: weg.name, ort, weg };
}

/** Warum es diesen Monat keinen Abend gibt, oder null. */
export function abendSperre(state: GameState, id: KreisId): string | null {
  const def = kreisOf(id)!;
  if (!istOffen(state, id)) return "Noch kennt dich dort niemand";
  if (def.monate && !def.monate.includes(kalenderMonat(state.month))) return "Winterpause bis April";
  const zuletzt = kreiseRead(state).letzter[id];
  const rest = zuletzt === undefined ? 0 : KREIS.pause - (state.month - zuletzt);
  if (rest > 0) return rest === 1 ? "Der nächste Abend ist im kommenden Monat" : `Der nächste Abend ist in ${rest} Monaten`;
  const k = abendKosten(state, def);
  return state.cash < k.geld ? `Dir fehlen privat ${eur(k.geld - state.cash)}` : null;
}


export function rolleVon(state: GameState, p: KreisPerson): string {
  return kreiseRead(state).leute[p.id]?.oben ? `${p.oben}, ${p.firma}` : p.rolle;
}

/** Alle, die du vorstellen kannst: Leute aus den Kreisen und warme Kontakte aus dem alten Netzwerk. */
export function vorstellbar(state: GameState): Mensch[] {
  const ks = kreiseRead(state);
  const kreis = KREIS_LEUTE.filter((p) => ks.leute[p.id] && !ks.leute[p.id]!.krise).map((p) => ({
    id: p.id,
    name: p.name,
    female: p.female,
    rolle: rolleVon(state, p),
    hat: p.hat,
    ...(ks.leute[p.id]!.gehoert > 0 ? { sucht: p.sucht } : {}),
    stur: !!p.stur,
  }));
  const alt = Object.entries(ROLLEN)
    .filter(([id]) => ringOpen(state, contactDef(id).ring) && warmGenug(state, id, KREIS.waerme))
    .map(([id, g]) => {
      const p = personOf(state, contactRead(state, id));
      return { id, name: p.name, female: p.female, rolle: `${p.role}, ${p.org}`, ...g, stur: false };
    });
  return [...kreis, ...alt];
}

const wahr = (id: string): { hat: Gut; sucht: Gut; stur?: boolean } => kreisPerson(id) ?? ROLLEN[id]!;

/** Was zwischen zwei Leuten hin und her gehen könnte. */
function tausch(a: string, b: string): Gut[] {
  const x = wahr(a);
  const y = wahr(b);
  return [...(x.hat === y.sucht ? [x.hat] : []), ...(y.hat === x.sucht ? [y.hat] : [])];
}

function chancen(a: string, b: string): { geschaeft: number; streit: number } {
  const n = tausch(a, b).length;
  const stur = !!wahr(a).stur && !!wahr(b).stur;
  return { geschaeft: Math.max(0.05, [0.08, 0.62, 0.9][n]! - (stur ? 0.2 : 0)), streit: (n === 0 ? 0.25 : 0.08) + (stur ? 0.3 : 0) };
}

const schluessel = (a: string, b: string) => [a, b].sort().join("~");

/** Warum du diese beiden nicht vorstellen kannst, oder null. */
export function verbindenSperre(state: GameState, a: string, b: string, amAbend = false): string | null {
  if (a === b) return "Das ist dieselbe Person";
  const alle = vorstellbar(state);
  if (![a, b].every((id) => alle.some((x) => x.id === id))) return "Dafür kennst du die beiden nicht gut genug";
  const ks = kreiseRead(state);
  if (ks.verbindungen.some((v) => schluessel(v.a, v.b) === schluessel(a, b) && state.month - v.month < 36)) return "Diese beiden hast du schon vorgestellt";
  if (!amAbend && ks.verbindungen.some((v) => v.month === state.month)) return "Eine Vorstellung im Monat genügt, sonst wirkt es wahllos";
  return null;
}

/** Hilfe beim Sturz: so viel, dass es dir auffällt und der Person wirklich hilft. */
export const hilfeBetrag = (worth: number) => roundTo(Math.max(20_000, Math.min(400_000, worth * 0.001)), 5_000);
const honorar = (worth: number) => roundTo(Math.max(10_000, Math.min(400_000, worth * 0.0006)), 5_000);

function verbinde(ctx: Ctx, a: string, b: string): void {
  const { state } = ctx;
  const ks = kreiseOf(state);
  const r = mnaRandom(state, `verbinden|${schluessel(a, b)}|${state.month}`);
  ks.verbindungen = [{ a, b, month: state.month, faellig: state.month + 2 + Math.floor(r() * 3) }, ...ks.verbindungen].slice(0, 40);
  ctx.lesson("netzwerk_events");
}

const nameVon = (state: GameState, id: string) => kreisPerson(id)?.name ?? (isContact(id) ? personOf(state, contactRead(state, id)).name : id);

function naeher(state: GameState, id: string, plus: number): void {
  const k = kreiseOf(state).leute[id];
  if (k) k.naehe = klemm(k.naehe + plus);
  const c = isContact(id) ? contactOf(state, id) : undefined;
  if (c) c.warmth = klemm(c.warmth + plus);
}

function gast(ctx: Ctx, id: string): { p: KreisPerson; k: KreisStand; abend: KreisAbend } {
  const ks = kreiseOf(ctx.state);
  const abend = ks.abend;
  if (!abend || !abend.gaeste.includes(id)) return ctx.fail("Diese Person ist heute Abend nicht da.");
  if (abend.zeit <= 0) return ctx.fail("Der Abend ist zu Ende.");
  return { p: kreisPerson(id)!, k: ks.leute[id]!, abend };
}

/** Ob jemand dir gerade nichts mehr schuldet, oder null, wenn du bitten kannst. */
export function bitteSperre(state: GameState, id: string): string | null {
  const k = kreiseRead(state).leute[id];
  if (!k) return "Ihr kennt euch noch nicht";
  if (k.groll && k.groll > state.month) return "Hat nicht vergessen, dass du damals nicht geholfen hast";
  if (k.naehe < KREIS.bitte) return `Dafür kennt ihr euch noch zu wenig (Nähe ${k.naehe} von ${KREIS.bitte})`;
  const pause = k.oben ? 8 : KREIS.gabePause;
  const rest = k.gabe === undefined ? 0 : pause - (state.month - k.gabe);
  return rest > 0 ? `Hat dir gerade erst geholfen. Wieder in ${rest} ${rest === 1 ? "Monat" : "Monaten"}` : null;
}

export function playKreis(ctx: Ctx, a: KreisAction): void {
  const { state } = ctx;
  switch (a.move) {
    case "hin": {
      const def = kreisOf(a.kreis) ?? ctx.fail("Diesen Kreis gibt es nicht.");
      const ks = kreiseOf(state);
      if (ks.abend) ctx.fail("Du bist gerade auf einem anderen Abend.");
      const nein = abendSperre(state, def.id);
      if (nein) ctx.fail(`${nein}.`);
      const k = abendKosten(state, def);
      merkeFahrt(state, `kreis|${def.id}|${state.month}`, def.abend, k.ort, { id: k.weg.id, days: k.weg.days, cost: k.weg.cost }, k.weg.anteil);
      ctx.spend("event", def.abend, k.tage);
      state.cash -= k.geld;
      reisekosten(state, k.geld);
      const eigen = eigenerOrt(state, def.id);
      const r = mnaRandom(state, `kreis|${def.id}|${state.month}`);
      // Wer gerade gestürzt ist, bleibt zuhause. Zuerst kommen die, die du am längsten nicht gesehen hast.
      const da = KREIS_LEUTE.filter((p) => p.kreis === def.id && !ks.leute[p.id]?.krise && !(ks.leute[p.id]?.danach && !ks.leute[p.id]?.oben))
        .map((p) => ({ p, r: r() + (ks.leute[p.id] ? 0 : 0.35) }))
        .sort((x, y) => y.r - x.r)
        .slice(0, eigen ? 4 : 3)
        .map((x) => x.p);
      for (const p of da) {
        const neu = !ks.leute[p.id];
        const s = (ks.leute[p.id] ??= { naehe: 15, gehoert: 0 });
        if (!neu || eigen) s.naehe = klemm(s.naehe + (eigen ? 8 : 3));
      }
      ks.offen[def.id] ??= state.month;
      ks.letzter[def.id] = state.month;
      const zeiten = eigen ? 4 : 3;
      ks.abend = { kreis: def.id, gaeste: da.map((p) => p.id), zeit: zeiten, zeiten, eigen, log: [eigen ? "Du begrüßt alle an der Tür. Es ist dein Haus, und das merkt man den Gesprächen an." : "Ein paar Blicke, ein Nicken. Man weiß, dass du kommst."] };
      ctx.lesson("netzwerk_events");
      return;
    }
    case "hoeren": {
      const { p, k, abend } = gast(ctx, a.person);
      abend.zeit -= 1;
      abend.log.push(p.erzaehlt[k.gehoert % 3]!);
      const erst = k.gehoert === 0;
      k.gehoert += 1;
      k.naehe = klemm(k.naehe + (erst ? 16 : 11));
      return;
    }
    case "bitten": {
      const { p, k, abend } = gast(ctx, a.person);
      const nein = bitteSperre(state, p.id);
      if (nein) ctx.fail(`${nein}.`);
      abend.zeit -= 1;
      const r = mnaRandom(state, `bitte|${p.id}|${state.month}`);
      if (k.naehe < KREIS.sicher && r() > (k.naehe - KREIS.bitte + 6) / (KREIS.sicher - KREIS.bitte + 6)) {
        k.naehe = klemm(k.naehe - 8);
        abend.log.push(`${p.name} sieht kurz zur Seite. „Lassen Sie uns erst noch ein paar Abende verbringen.“`);
        return;
      }
      if (!schenke(ctx, p, kreisOf(p.kreis)!.gabe)) {
        abend.zeit += 1;
        abend.log.push(`„Gerade wüsste ich nichts, was zu Ihnen passt.“ ${p.name} meint es ernst. Frag später noch einmal.`);
        return;
      }
      k.gabe = state.month;
      k.naehe = klemm(k.naehe - 12);
      abend.log.push(`${p.name} nickt. „Sie bekommen Post.“ Mehr wird dazu heute nicht gesagt.`);
      return;
    }
    case "vorstellen": {
      const x = gast(ctx, a.a);
      const y = gast(ctx, a.b);
      const nein = verbindenSperre(state, a.a, a.b, true);
      if (nein) ctx.fail(`${nein}.`);
      x.abend.zeit -= 1;
      verbinde(ctx, a.a, a.b);
      x.abend.log.push(`Du stellst ${x.p.name} und ${y.p.name} einander vor und gehst dann weiter. Als du dich umdrehst, reden sie noch.`);
      return;
    }
    case "gehen":
      delete kreiseOf(state).abend;
      return;
    case "verbinden": {
      const nein = verbindenSperre(state, a.a, a.b);
      if (nein) ctx.fail(`${nein}.`);
      ctx.spend("event", `${nameVon(state, a.a)} und ${nameVon(state, a.b)} vorstellen`, 1);
      verbinde(ctx, a.a, a.b);
      return;
    }
    case "helfen": {
      const p = kreisPerson(a.person);
      const k = p && kreiseOf(state).leute[p.id];
      if (!p || !k?.krise) return ctx.fail("Hier wartet niemand mehr auf eine Antwort.");
      const betrag = a.wie === "geld" ? hilfeBetrag(ctx.worth()) : 0;
      if (betrag > state.cash) ctx.fail(`Dafür fehlen dir privat ${eur(betrag - state.cash)}. Du kannst dir stattdessen einen Tag nehmen.`);
      if (a.wie === "tag") ctx.spend("event", `Für ${p.name} einstehen`, 1);
      state.cash -= betrag;
      antworte(state, p, k, a.wie, betrag);
      ctx.lesson("reziprozitaet");
      return;
    }
  }
}

function antworte(state: GameState, p: KreisPerson, k: KreisStand, art: Hilfe, betrag: number): void {
  delete k.krise;
  const r = mnaRandom(state, `danach|${p.id}|${state.month}`);
  k.danach = { art, betrag, faellig: state.month + 8 + Math.floor(r() * 9) };
  k.naehe = klemm(k.naehe + (art === "geld" ? 20 : art === "tag" ? 16 : -30));
}

const AUFSTIEG: Record<Hilfe, number> = { geld: 0.75, tag: 0.62, nein: 0.4 };
const NACH: Record<Gut, Gabe> = { kapital: "junge", kunden: "grosskunde", technik: "technik", leute: "leute", firmen: "firma" };

/** Monatsende: Vorstellungen gehen auf, Karrieren kippen, und wer Hilfe bekam, erinnert sich. */
export function kreisMonat(ctx: Ctx, income: IncomeLines, notes: string[]): void {
  const { state } = ctx;
  for (const def of KREISE) {
    if (kreiseRead(state).offen[def.id] !== undefined || !istOffen(state, def.id)) continue;
    kreiseOf(state).offen[def.id] = state.month;
    ctx.mail({ kind: "network", from: def.name, subject: `Einladung nach ${def.ort}`, body: `${def.text} Ab jetzt bist du dort willkommen: ${def.abend}, einmal im Quartal. Du findest die Abende im Netzwerk unter „Kreise“.` });
  }
  const ks = state.network?.kreise;
  if (!ks) return;
  delete ks.abend;
  for (const v of ks.verbindungen.filter((x) => !x.ausgang && x.faellig <= state.month)) loese(ctx, v, income, notes);
  let ruhe = Object.values(ks.leute).some((k) => k.krise);
  for (const p of KREIS_LEUTE) {
    const k = ks.leute[p.id];
    if (!k) continue;
    k.naehe = Math.max(Math.min(k.naehe, 10), k.naehe - 1);
    if (k.krise && k.krise.bis <= state.month) {
      notes.push(`${p.name} hat vergeblich auf deine Antwort gewartet.`);
      antworte(state, p, k, "nein", 0);
    } else if (k.danach && k.danach.faellig <= state.month) wende(ctx, p, k, income);
    else if (!ruhe && !k.danach && !k.oben && k.gehoert > 0 && state.month - (k.wende ?? -99) >= 36) {
      if (mnaRandom(state, `sturz|${p.id}|${state.month}`)() >= KREIS.krise) continue;
      ruhe = true;
      k.krise = { bis: state.month + 2 };
      k.wende = state.month;
      ctx.mail({
        kind: "network",
        from: p.name,
        subject: "Es ist gerade nicht mein bestes Jahr",
        body: `Sie werden es gehört haben. (${p.sturz}.) Die meisten rufen nicht mehr zurück. Ich frage Sie nicht gern, aber ich frage. Antwort bis Ende übernächsten Monats im Netzwerk unter „Kreise“.`,
        action: "kreis",
        kreisPerson: p.id,
      });
    }
  }
}

function wende(ctx: Ctx, p: KreisPerson, k: KreisStand, income: IncomeLines): void {
  const { state } = ctx;
  const { art, betrag } = k.danach!;
  delete k.danach;
  k.wende = state.month;
  const hoch = mnaRandom(state, `wende|${p.id}|${state.month}`)() < AUFSTIEG[art];
  const zurueck = betrag > 0 ? (hoch ? betrag : roundTo(betrag / 2, 1_000)) : 0;
  if (zurueck > 0) {
    state.cash += zurueck;
    income.mandates = (income.mandates ?? 0) + zurueck;
  }
  const geld = zurueck > 0 ? ` Das Geld von damals ist ${hoch ? "ganz" : "zur Hälfte"} zurück: ${eur(zurueck)}.` : "";
  if (!hoch) {
    ctx.mail({ kind: "network", from: p.name, subject: "Ein ruhigeres Leben", body: `Aus der Rückkehr wurde nichts, ich mache jetzt etwas Kleineres.${art === "nein" ? "" : " Dass Sie damals ans Telefon gegangen sind, vergesse ich trotzdem nicht."}${geld}` });
    if (art !== "nein") k.naehe = klemm(k.naehe + 10);
    return;
  }
  k.oben = state.month;
  if (art === "nein") {
    k.naehe = 0;
    k.groll = state.month + 24;
    ctx.mail({ kind: "news", from: "Wirtschaftsblatt, Personalien", subject: `${p.name} ist zurück`, body: `${p.oben} bei ${p.firma}: ${p.name} hat es wieder nach oben geschafft. Wer damals nicht zurückgerufen hat, bekommt vorerst keinen Termin. Du gehörst dazu, etwa zwei Jahre lang.` });
    return;
  }
  k.naehe = klemm(Math.max(k.naehe, 70));
  ctx.mail({ kind: "network", from: p.name, subject: "Ich sitze jetzt woanders", body: `${p.oben} bei ${p.firma}. Als es mir schlecht ging, haben Sie ${art === "geld" ? "mir Geld geliehen, ohne zu fragen, wann es zurückkommt" : "sich hingestellt und für mich gesprochen"}. Das habe ich hier am ersten Tag erzählt.${geld} ${p.firma} hat sich Ihre Firmen angesehen, Sie bekommen Post.` });
  schenke(ctx, { id: p.id, name: p.firma }, "kaeufer");
}

function loese(ctx: Ctx, v: Verbindung, income: IncomeLines, notes: string[]): void {
  const { state } = ctx;
  const ks = kreiseOf(state);
  const [a, b] = [nameVon(state, v.a), nameVon(state, v.b)];
  const c = chancen(v.a, v.b);
  const x = mnaRandom(state, `ausgang|${schluessel(v.a, v.b)}|${v.month}`)();
  v.ausgang = x < c.geschaeft ? "geschaeft" : x > 1 - c.streit ? "streit" : "nichts";
  for (const id of [v.a, v.b]) naeher(state, id, v.ausgang === "geschaeft" ? 12 : v.ausgang === "streit" ? -18 : 0);
  if (v.ausgang === "geschaeft") {
    const was = tausch(v.a, v.b)[0] ?? wahr(v.a).hat;
    const geld = honorar(ctx.worth());
    state.cash += geld;
    ks.verdient += geld;
    income.mandates = (income.mandates ?? 0) + geld;
    for (const id of [v.a, v.b]) {
      const alt = isContact(id) ? contactOf(state, id) : undefined;
      if (alt) addBal(alt, 1);
    }
    v.text = `Ein Geschäft: ${GUT[was]}. ${eur(geld)} Honorar für dich`;
    ctx.mail({ kind: "network", from: `${a} und ${b}`, subject: "Aus Ihrer Vorstellung wurde etwas", body: `Wir haben unterschrieben. Es ging um ${GUT[was]}, und ohne Sie hätten wir nie miteinander gesprochen. ${eur(geld)} Honorar sind überwiesen. Und wir haben noch etwas für Sie, das kommt getrennt.` });
    schenke(ctx, { id: `${v.a}-${v.b}`, name: a }, NACH[was]);
    return;
  }
  v.text = v.ausgang === "streit" ? "Zerstritten. Beide tragen es dir nach" : "Ein nettes Gespräch, mehr nicht";
  if (v.ausgang === "streit") ctx.mail({ kind: "network", from: a, subject: `Zu ${b}`, body: `Stellen Sie mir so jemanden bitte nie wieder vor. Nach zwanzig Minuten ging es nur noch ums Rechthaben. (Beide sind dir gegenüber kühler: 18 Punkte weniger.)` });
  else notes.push(`${a} und ${b} haben sich nett unterhalten, ein Geschäft wurde nicht daraus.`);
}
