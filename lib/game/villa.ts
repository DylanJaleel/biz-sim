import { payConsumption, sellConsumption } from "./consumption";
import { ziehtMit } from "./fuhrpark";
import { mnaRandom } from "./lbo";
import { guestsOf } from "./lifestyle";
import { eur, roundTo, type Ctx } from "./mna-core";
import { contactOf } from "./network";
import { rang } from "./ruf";
import { bekannter } from "./ruhm";
import { holdingsOf } from "./tax";
import type { GameState } from "./types";
import { FAELLE, FESTE, ORTE, RAEUME, STELLEN, STILE, type FallWahl, type FestArt, type OrtDef, type Platzwahl, type RaumExtra, type Stelle, type Stil, type VillaFall } from "./villa-texte";
import type { EigenId } from "./wohnen";

// Dein eigenes Haus bauen: Bauplatz kaufen, Stil und Räume wählen, in drei Raten zahlen, durch den Rohbau
// gehen, bevor die zweite Rate weg ist, und einziehen. Danach ist es ein Haus wie jedes andere (wohnen.ts).
// Der Bau läuft von Monat zu Monat; er wartet nur, wenn du etwas entscheiden oder zahlen musst.

export const VILLA = {
  ab: 50,
  /** Notar, Steuer und Makler auf den Bauplatz. */
  erwerb: 0.08,
  basis: 4_600_000,
  raeume: { min: 2 },
  raten: [0.3, 0.4, 0.3],
  monate: { basis: 9, jeRaum: 0.6, rohbau: 0.45 },
  blicke: 3,
  maengel: 2,
  tage: { rundgang: 1, einzug: 1 },
  guete: { start: 60, gefunden: 6, uebersehen: -10 },
  spaeter: { von: 7, bis: 18, kosten: 0.05 },
  aufgeben: 0.85,
} as const;

export interface VillaBau {
  haus: EigenId;
  platz: 0 | 1;
  payer: string;
  land: number;
  phase: "entwurf" | "roh" | "rundgang" | "innen" | "schluessel";
  seit: number;
  stil?: Stil;
  raeume?: RaumExtra[];
  /** Baukosten nach Entwurf; Fälle schlagen auf. */
  plan?: number;
  bezahlt: number;
  /** Monat, in dem der laufende Abschnitt fertig ist. */
  bis?: number;
  /** Monat, in dem in diesem Abschnitt jemand anruft. */
  fallAm?: number;
  fall?: string;
  war: string[];
  guete: number;
  naehe: number;
  maengel: Stelle[];
  gesehen: Stelle[];
  log: { month: number; text: string; gut: boolean }[];
}
export interface VillaState {
  bau?: VillaBau;
  spaeter: { month: number; haus: EigenId; name: string; stelle: Stelle; betrag: number }[];
}

export type VillaAction =
  | { type: "villa"; move: "kaufen"; haus: EigenId; platz: 0 | 1; payer: string }
  | { type: "villa"; move: "planen"; stil: Stil; raeume: RaumExtra[] }
  | { type: "villa"; move: "fall"; wahl: 0 | 1 | 2 }
  | { type: "villa"; move: "sehen"; stelle: Stelle }
  | { type: "villa"; move: "weiter" }
  | { type: "villa"; move: "einziehen"; name: string; fest: FestArt }
  | { type: "villa"; move: "aufgeben" };

export const villaRead = (state: Pick<GameState, "villa">): VillaState => state.villa ?? { spaeter: [] };
export const bauOrt = (id: EigenId): OrtDef => ORTE.find((o) => o.id === id)!;
export const bauPlatz = (b: Pick<VillaBau, "haus" | "platz">): Platzwahl => bauOrt(b.haus).plaetze[b.platz];
export const villaFall = (id: string): VillaFall => FAELLE.find((f) => f.id === id)!;
export const landPreis = (p: Platzwahl) => Math.round(p.preis * (1 + VILLA.erwerb));
const stilOf = (s: Stil) => STILE.find((x) => x.id === s)!;
const ref = (haus: EigenId) => `villa-${haus}`;

/** Baukosten für diesen Entwurf auf diesem Grundstück. */
export function villaKosten(b: Pick<VillaBau, "haus" | "platz">, stil: Stil, raeume: RaumExtra[]): number {
  const summe = VILLA.basis + RAEUME.filter((r) => raeume.includes(r.id)).reduce((n, r) => n + r.kosten, 0);
  return roundTo(summe * stilOf(stil).bau * bauPlatz(b).bau, 10_000);
}
export function villaMonate(b: Pick<VillaBau, "haus" | "platz">, stil: Stil, raeume: RaumExtra[]): number {
  return Math.round(VILLA.monate.basis + raeume.length * VILLA.monate.jeRaum) + stilOf(stil).monate + bauPlatz(b).monate;
}
/** Was das Haus wert ist: Grundstück und Bau, mal Lage, Stil und wie gut gebaut wurde. */
export function villaWert(b: Pick<VillaBau, "haus" | "platz" | "land">, stil: Stil, plan: number, guete: number): number {
  return roundTo((b.land / (1 + VILLA.erwerb) + plan) * bauPlatz(b).wert * (1 + bauOrt(b.haus).passt[stil]) * (0.88 + guete / 500), 10_000);
}
/** Betrag der nächsten Rate. Die letzte gleicht aus, was Fälle teurer oder billiger gemacht haben. */
export function rate(b: VillaBau): number {
  const plan = b.plan ?? 0;
  return Math.max(0, Math.round(b.phase === "rundgang" ? plan * (VILLA.raten[0] + VILLA.raten[1]) - b.bezahlt : plan - b.bezahlt));
}

export function villaSperre(state: GameState, haus: EigenId): string | null {
  if (state.villa?.bau) return "Du baust schon. Ein Haus nach dem anderen.";
  if (state.lifestyle?.wohnen?.owned.some((h) => h.id === haus)) return "Hier steht schon dein Haus.";
  return rang(state) < VILLA.ab ? `Solche Grundstücke zeigt der Makler ab ${VILLA.ab} Ruf.` : null;
}

const kopie = (state: GameState): VillaState => (state.villa = structuredClone(villaRead(state)));
const notiere = (state: GameState, b: VillaBau, text: string, gut = true) => b.log.unshift({ month: state.month, text, gut });
const holding = (state: GameState, payer: string) => holdingsOf(state).find((h) => h.id === payer);
const kasse = (state: GameState, payer: string): number => (payer === "p" ? state.cash : (holding(state, payer)?.cash ?? 0));

/** Alle Zahlungen für dieses Haus stehen in der Holding unter einem Posten: So stimmt der Verlust beim Verkauf. */
function zahle(ctx: Ctx, b: Pick<VillaBau, "haus" | "payer">, betrag: number, wofuer: string): void {
  if (betrag <= 0) return;
  const { state } = ctx;
  const h = holding(state, b.payer);
  if (b.payer !== "p" && !h) ctx.fail("Diese Holding gibt es nicht mehr.");
  if (kasse(state, b.payer) < betrag) ctx.fail(`${wofuer} kostet ${eur(betrag)}. So viel liegt ${h ? `in der ${h.name}` : "privat"} nicht auf dem Konto.`);
  const posten = h?.perks?.find((p) => p.id === ref(b.haus));
  if (h && posten) {
    h.cash -= betrag;
    posten.price += betrag;
  } else payConsumption(ctx, b.payer, betrag, "villa", "Eigenes Haus", ref(b.haus));
}

function abschnitt(state: GameState, b: VillaBau, monate: number): void {
  b.bis = state.month + Math.max(2, monate);
  b.fallAm = state.month + Math.max(1, Math.floor(monate / 2));
}

export function playVilla(ctx: Ctx, a: VillaAction): void {
  const { state } = ctx;
  const z = kopie(state);
  if (a.move === "kaufen") {
    const why = villaSperre(state, a.haus);
    if (why) ctx.fail(why);
    const p = bauOrt(a.haus).plaetze[a.platz];
    const land = landPreis(p);
    zahle(ctx, a, land, "Der Bauplatz");
    z.bau = { haus: a.haus, platz: a.platz, payer: a.payer, land, phase: "entwurf", seit: state.month, bezahlt: 0, war: [], guete: VILLA.guete.start, naehe: 0, maengel: [], gesehen: [], log: [] };
    notiere(state, z.bau, `${p.name} gekauft, mit Notar und Steuer ${eur(land)}.`);
    ctx.lesson("eigenes_haus");
    return;
  }
  const b = z.bau ?? ctx.fail("Du baust gerade kein Haus.");
  switch (a.move) {
    case "planen": {
      if (b.phase !== "entwurf") ctx.fail("Der Entwurf steht schon.");
      const raeume = RAEUME.map((r) => r.id).filter((r) => a.raeume.includes(r));
      if (raeume.length < VILLA.raeume.min) ctx.fail(`Such mindestens ${VILLA.raeume.min} Räume aus.`);
      if (raeume.length > bauPlatz(b).raeume) ctx.fail(`Auf dieses Grundstück passen ${bauPlatz(b).raeume} besondere Räume.`);
      const plan = villaKosten(b, a.stil, raeume);
      const erste = Math.round(plan * VILLA.raten[0]);
      zahle(ctx, b, erste, "Die erste Rate");
      Object.assign(b, { stil: a.stil, raeume, plan, phase: "roh" });
      b.bezahlt = erste;
      if (a.stil === "beton") b.naehe -= 6;
      if (a.stil === "stein") b.naehe += 8;
      const r = mnaRandom(state, `villa|${b.haus}|${b.seit}`);
      const pool = STELLEN.map((s) => s.id);
      while (b.maengel.length < VILLA.maengel) b.maengel.push(pool.splice(Math.floor(r() * pool.length), 1)[0]!);
      abschnitt(state, b, Math.round(villaMonate(b, a.stil, raeume) * VILLA.monate.rohbau));
      notiere(state, b, `Baubeginn: ${stilOf(a.stil).name} von ${stilOf(a.stil).von}. Erste Rate ${eur(erste)}.`);
      return;
    }
    case "fall":
      return entscheide(ctx, b, a.wahl);
    case "sehen": {
      if (b.phase !== "rundgang") ctx.fail("Zum Rundgang lädt der Polier ein, wenn der Rohbau steht.");
      if (b.gesehen.includes(a.stelle)) ctx.fail("Dort warst du schon.");
      if (b.gesehen.length >= VILLA.blicke) ctx.fail("Es wird dunkel. Mehr schaffst du heute nicht.");
      if (b.gesehen.length === 0) ctx.spend("estate", "Rundgang durch deinen Rohbau", VILLA.tage.rundgang);
      b.gesehen.push(a.stelle);
      const s = STELLEN.find((x) => x.id === a.stelle)!;
      if (b.maengel.includes(a.stelle)) {
        b.guete += VILLA.guete.gefunden;
        notiere(state, b, `${s.name}: ${s.mangel} Die Firma bessert auf eigene Kosten nach, du hast ja noch nicht bezahlt.`);
      }
      return;
    }
    case "weiter": {
      if (b.phase !== "rundgang") ctx.fail("Gerade ist keine Rate fällig.");
      const betrag = rate(b);
      zahle(ctx, b, betrag, "Die zweite Rate");
      b.bezahlt += betrag;
      b.phase = "innen";
      abschnitt(state, b, Math.round(villaMonate(b, b.stil!, b.raeume!) * (1 - VILLA.monate.rohbau)));
      notiere(state, b, `Zweite Rate gezahlt: ${eur(betrag)}. Jetzt kommen Glas, Stein und Holz.`);
      return;
    }
    case "einziehen":
      return zieheEin(ctx, z, b, a.name, a.fest);
    case "aufgeben": {
      const erloes = roundTo((b.land / (1 + VILLA.erwerb)) * VILLA.aufgeben + b.bezahlt * 0.6, 1_000);
      sellConsumption(state, ref(b.haus), erloes);
      delete z.bau;
      ctx.mail({ kind: "system", from: "Notariat", subject: `${bauPlatz(b).name}: verkauft`, body: `Ein anderer Bauherr übernimmt Grundstück und Baustelle für ${eur(erloes)}. Hineingeflossen waren ${eur(b.land + b.bezahlt)}.` });
    }
  }
}

function entscheide(ctx: Ctx, b: VillaBau, wahl: 0 | 1 | 2): void {
  const { state } = ctx;
  if (!b.fall) ctx.fail("Gerade ist nichts zu entscheiden.");
  const def = villaFall(b.fall);
  const w: FallWahl = def.wahl[wahl];
  const schief = w.risiko !== undefined && mnaRandom(state, `villafall|${def.id}|${b.seit}|${wahl}`)() < w.risiko.chance;
  // Was es mehr oder weniger kostet, steht in der nächsten Rate.
  const mehr = Math.round(b.plan! * ((w.geld ?? 0) + (schief ? w.risiko!.geld : 0)));
  b.plan! += mehr;
  b.bis = Math.max(state.month + 1, b.bis! + (w.monate ?? 0) + (schief ? (w.risiko!.monate ?? 0) : 0));
  b.guete = Math.max(0, Math.min(100, b.guete + (w.guete ?? 0)));
  b.naehe += w.naehe ?? 0;
  if (w.ruf) ctx.reputation(w.ruf);
  if (schief && def.id === "drohne") ctx.reputation(-2);
  const geld = mehr === 0 ? "" : mehr > 0 ? ` Die nächste Rate steigt um ${eur(mehr)}.` : ` Die nächste Rate sinkt um ${eur(-mehr)}.`;
  notiere(state, b, `${def.titel}: ${schief ? w.risiko!.text : w.danach}${geld}`, !schief);
  delete b.fall;
}

function zieheEin(ctx: Ctx, z: VillaState, b: VillaBau, name: string, art: FestArt): void {
  const { state } = ctx;
  if (b.phase !== "schluessel") ctx.fail("Das Haus ist noch nicht fertig.");
  const sauber = name.trim().slice(0, 32);
  if (sauber.length < 2) ctx.fail("Gib deinem Haus einen Namen.");
  const letzte = rate(b);
  const fest = FESTE[art];
  if (kasse(state, b.payer) < letzte + (b.payer === "p" ? fest.preis : 0)) ctx.fail(`Für die letzte Rate${b.payer === "p" ? " und das Fest" : ""} fehlt Geld auf dem Konto.`);
  zahle(ctx, b, letzte, "Die letzte Rate");
  payConsumption(ctx, "p", fest.preis, "event", fest.name, `villafest-${b.haus}`);
  ctx.spend("estate", `Einzug: ${sauber}`, VILLA.tage.einzug);
  b.bezahlt += letzte;
  const offen = b.maengel.filter((m) => !b.gesehen.includes(m));
  const r = mnaRandom(state, `villaspaeter|${b.haus}|${b.seit}`);
  for (const stelle of offen) {
    b.guete += VILLA.guete.uebersehen;
    z.spaeter.push({ month: state.month + VILLA.spaeter.von + Math.floor(r() * (VILLA.spaeter.bis - VILLA.spaeter.von)), haus: b.haus, name: sauber, stelle, betrag: roundTo(b.plan! * VILLA.spaeter.kosten, 1_000) });
  }
  const naehe = b.naehe + (art === "nachbarn" ? 14 : art === "presse" ? -6 : 0);
  const wohnen = (state.lifestyle ??= { lux: [] }).wohnen ?? (state.lifestyle.wohnen = { owned: [], moebel: [], steht: {} });
  // Übersehene Mängel kennt heute niemand: Der Wert rechnet mit dem, was man sieht.
  const wert = villaWert(b, b.stil!, b.plan!, b.guete - offen.length * VILLA.guete.uebersehen);
  wohnen.owned.push({ id: b.haus, bought: state.month, paid: wert, eigen: { name: sauber, stil: b.stil!, raeume: b.raeume!, platz: b.platz, naehe } });
  wohnen.lives = b.haus;
  ziehtMit(state);
  let folge = "Die Nachbarn sind bis Mitternacht geblieben.";
  if (art === "partner") {
    const gaeste = guestsOf(state).filter((g) => g.warmth < 95).reverse().slice(0, 5);
    for (const g of gaeste) contactOf(state, g.id)!.warmth = Math.min(100, g.warmth + 8);
    folge = gaeste.length > 0 ? `${gaeste.map((g) => g.name).join(", ")} waren da.` : "Ein paar Freunde waren da.";
  } else if (art === "presse") {
    ctx.reputation(1);
    bekannter(ctx, 6, `${sauber} in ${bauOrt(b.haus).ort} eröffnet`);
    state.news.unshift({ month: state.month, title: `${sauber}: So wohnt man jetzt in ${bauOrt(b.haus).ort.split(",")[0]}`, text: `${stilOf(b.stil!).name}, entworfen von ${stilOf(b.stil!).von}. Zur Eröffnung kamen zweihundert Gäste.`, startupIds: [] });
    folge = "Zweihundert Gäste, und am nächsten Tag steht es in der Zeitung.";
  }
  const kosten = b.land + b.bezahlt;
  ctx.mail({ kind: "system", from: stilOf(b.stil!).von, subject: `Willkommen in ${sauber}`, body: `Das Haus ist deins. ${folge} Hineingeflossen sind ${eur(kosten)}, heute ist es ${eur(wert)} wert.` });
  delete z.bau;
}

export function villaMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  if (!state.villa) return;
  const z = kopie(state);
  for (const m of z.spaeter.filter((x) => x.month <= state.month)) {
    if (!state.lifestyle?.wohnen?.owned.some((h) => h.id === m.haus && h.eigen?.name === m.name)) continue;
    const s = STELLEN.find((x) => x.id === m.stelle)!;
    state.cash -= m.betrag;
    notes.push(`${m.name}: Reparatur ${eur(m.betrag)}.`);
    ctx.mail({ kind: "system", from: "Hausverwaltung", subject: `${m.name}: ${s.name}`, body: `${s.spaeter} Beim Rundgang warst du dort nicht, jetzt ist die Rate bezahlt und die Firma weit weg. Die Reparatur kostet ${eur(m.betrag)}.` });
  }
  z.spaeter = z.spaeter.filter((x) => x.month > state.month);
  const b = z.bau;
  if (!b || (b.phase !== "roh" && b.phase !== "innen")) return;
  if (b.fall) {
    // Ohne Antwort geht auf der Baustelle nichts voran.
    b.bis! += 1;
    return;
  }
  if (b.fallAm !== undefined && state.month >= b.fallAm) {
    const teil = b.phase === "roh" ? 1 : 2;
    const pool = FAELLE.filter((f) => f.teil === teil && (!f.nur || f.nur === b.haus) && !b.war.includes(f.id));
    const f = pool[Math.floor(mnaRandom(state, `villafaelle|${b.haus}|${b.seit}|${teil}`)() * pool.length)];
    delete b.fallAm;
    if (f) {
      b.fall = f.id;
      b.war.push(f.id);
      if (state.month >= b.bis!) b.bis = state.month + 1;
      ctx.mail({ kind: "system", from: f.wer, subject: `${bauPlatz(b).name}: ${f.titel}`, body: `${f.text} Bis du entscheidest, steht die Baustelle still.`, action: "villa" });
      return;
    }
  }
  if (state.month < b.bis!) return;
  if (b.phase === "roh") {
    b.phase = "rundgang";
    notiere(state, b, "Der Rohbau steht.");
    notes.push("Der Rohbau deines Hauses steht.");
    const verrat = STELLEN.find((s) => s.id === b.maengel[0])!;
    ctx.mail({ kind: "system", from: "Polier Murat Demir", subject: "Der Rohbau steht, kommen Sie vorbei?", body: `Bevor Sie die zweite Rate zahlen, gehen wir einmal durch. Bis es dunkel wird, schaffen wir drei Stellen. ${verrat.hinweis}`, action: "villa" });
  } else {
    b.phase = "schluessel";
    notiere(state, b, "Alles ist fertig. Der Schlüssel liegt bereit.");
    notes.push("Dein eigenes Haus ist fertig.");
    ctx.mail({ kind: "system", from: stilOf(b.stil!).von, subject: "Ihr Haus ist fertig", body: `Der Schlüssel liegt bereit. Offen ist die letzte Rate über ${eur(rate(b))}. Und ein Name fehlt noch.`, action: "villa" });
  }
}

/** Was gerade auf dich wartet, für die Zahl im Menü. */
export const villaAufgaben = (state: GameState): number => {
  const b = state.villa?.bau;
  return b && (b.fall || b.phase === "entwurf" || b.phase === "rundgang" || b.phase === "schluessel") ? 1 : 0;
};
