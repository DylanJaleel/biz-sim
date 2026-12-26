import { zielGroesse } from "./angebot";
import { kalenderMonat } from "./config";
import { withReason } from "./grossdeals";
import { mnaRandom, targetDeal } from "./lbo";
import { mio, roundTo, type Ctx } from "./mna-core";
import { NACHBARN, SAISON, type Folge, type Gabe, type NachbarAbend, type NachbarDef } from "./nachbarn-texte";
import { CONTACTS, contactOf, contactRead, personOf } from "./network";
import { earlyDeal } from "./network-life";
import { applyDelta } from "./sim";
import { landOf, type LandId } from "./standort-regeln";
import { standortRead } from "./standorte";
import type { GameState, IncomeLines, Startup } from "./types";
import { saleValue } from "./venture";
import { hausIn, wohnRead, type HausId } from "./wohnen";

// Nachbarn: Wer in einem deiner Häuser wohnt, trifft dort Leute, die es sonst nirgends gibt. Zwei Abende
// mit jeder Person, jeder mit einer Entscheidung, die Monate später nachwirkt. Wer dir danach vertraut,
// tut einmal im Jahr etwas für dich, aber nur in der Saison und nur, solange du dort wohnst.

export interface Bekannt {
  /** 0 bis 100: wie nah ihr euch seid. */
  naehe: number;
  /** Was du an den bisherigen Abenden gewählt hast. */
  wahl: number[];
  /** Monat des letzten Abends. */
  zuletzt: number;
  antwort: string;
  folgen: (Folge & { month: number })[];
  /** Monat, in dem die Person zuletzt etwas für dich getan hat. */
  gabe?: number;
}

const START = 25;
/** Ab dieser Nähe tut jemand etwas für dich. */
export const VERTRAUT = 60;
const PAUSE_SAISON = 1;
const PAUSE_SONST = 4;
const GABE_PAUSE = 12;
const LAND: Partial<Record<HausId, LandId>> = { provence: "fr", toskana: "it", modern: "es", kueste: "es", hang: "at" };

const klemm = (v: number) => Math.max(0, Math.min(100, v));

export const nachbarOf = (id: string): NachbarDef | undefined => NACHBARN.find((n) => n.id === id);
export const bekanntRead = (state: Pick<GameState, "lifestyle">, id: string): Bekannt | undefined => wohnRead(state).nachbarn?.[id];
export const istSaison = (haus: HausId, month: number) => SAISON[haus].monate.includes(kalenderMonat(month));
export const nachbarnVon = (haus: HausId) => NACHBARN.filter((n) => n.haus === haus);

/** Der nächste Abend mit dieser Person, oder null, wenn ihr euch schon gut kennt. */
export function nachbarAbend(state: Pick<GameState, "lifestyle">, id: string): (NachbarAbend & { einstieg?: string }) | null {
  const wahl = bekanntRead(state, id)?.wahl ?? [];
  const abend = nachbarOf(id)?.abende[wahl.length];
  if (!abend) return null;
  return { ...abend, einstieg: abend.auftakt?.[wahl[0] ?? 0] };
}

/** Warum es diesen Monat keinen Abend mit dieser Person gibt, oder null. */
export function nachbarSperre(state: GameState, id: string): string | null {
  const def = nachbarOf(id);
  if (!def) return "Diese Person gibt es nicht";
  if (wohnRead(state).lives !== def.haus) return `Dafür musst du in ${hausIn(state, def.haus)!.name} wohnen`;
  if (!nachbarAbend(state, id)) return "Ihr kennt euch schon gut";
  const b = bekanntRead(state, id);
  const pause = istSaison(def.haus, state.month) ? PAUSE_SAISON : PAUSE_SONST;
  if (b && state.month - b.zuletzt < pause) return istSaison(def.haus, state.month) ? "Ihr habt euch diesen Monat schon gesehen" : "Außerhalb der Saison selten da";
  return null;
}

/** Rechnet einen Abend ab. Geld und Abend hat home-life.ts schon abgezogen. */
export function spieleNachbar(ctx: Ctx, id: string, choice: number): void {
  const { state } = ctx;
  const def = nachbarOf(id)!;
  const w = nachbarAbend(state, id)!.wahl[choice]!;
  const wohnen = state.lifestyle!.wohnen!;
  const alle = (wohnen.nachbarn ??= {});
  const b = (alle[id] ??= { naehe: klemm(START + (wohnen.owned.find((h) => h.id === def.haus)?.eigen?.naehe ?? 0)), wahl: [], zuletzt: state.month, antwort: "", folgen: [] });
  b.naehe = klemm(b.naehe + w.naehe);
  b.wahl.push(choice);
  b.zuletzt = state.month;
  b.antwort = w.antwort;
  if (w.ruf) ctx.reputation(w.ruf);
  if (!w.folge) return;
  const f = "chance" in w.folge ? (mnaRandom(state, `nachbar|${def.id}|${b.wahl.length}`)() < w.folge.chance ? w.folge.gut : w.folge.schlecht) : w.folge;
  b.folgen.push({ ...f, month: state.month + f.in });
}

/** Deine Firma, die ein Käufer aus der Nachbarschaft am ehesten haben will. */
function begehrt(state: GameState): Startup | undefined {
  return state.startups
    .filter((s) => s.status === "active" && !s.corporate && !s.platform && !s.verkauf && !s.gang && s.stake > 0 && !s.flags.includes("round_open") && state.month - s.joined >= 6 && saleValue(s) >= 1_000_000)
    .filter((s) => !state.exits.some((e) => e.startupId === s.id && (e.status === "open" || e.status === "negotiating" || state.month - e.month < 6)))
    .sort((a, b) => saleValue(b) - saleValue(a))[0];
}

/** Was die Person heute für dich tun kann, passend zu deinem Spielstand; false, wenn gerade nichts passt. */
export function schenke(ctx: Ctx, def: { id: string; name: string; haus?: HausId }, art: Gabe): boolean {
  const { state } = ctx;
  const r = mnaRandom(state, `gabe|${def.id}|${state.month}`);
  const mail = (subject: string, body: string) => ctx.mail({ kind: "news", from: def.name, subject, body });
  switch (art) {
    case "firma": {
      if (state.startups.filter((s) => s.status === "offered").length >= 4) return false;
      targetDeal(ctx, r, { ev: zielGroesse(ctx, r), source: "referral", from: def.name });
      return true;
    }
    case "kaeufer": {
      const s = begehrt(state);
      if (!s) return schenke(ctx, def, "firma");
      const wert = saleValue(s);
      const price = roundTo(wert * (1.12 + r() * 0.13), 10_000);
      const offer = withReason(state, s, { id: ctx.id("x"), startupId: s.id, month: state.month, buyer: def.name, price, status: "open" });
      state.exits.push({ ...offer, buyer: def.name, price });
      ctx.mail({ kind: "exit", from: def.name, subject: `Angebot für ${s.name}: ${mio(price)}`, body: `Wir haben lange genug über ${s.name} gesprochen. Ich biete ${mio(price)} für das ganze Unternehmen. Das ist mehr, als ein Fremder zahlen würde, weil ich weiß, wie Sie arbeiten. Die Gesellschafter entscheiden.`, startupId: s.id });
      return true;
    }
    case "kontakt": {
      const kalt = CONTACTS.filter((c) => contactRead(state, c.id).met)
        .map((c) => contactOf(state, c.id)!)
        .sort((a, b) => a.warmth - b.warmth)
        .slice(0, 2);
      if (kalt.length === 0) return false;
      for (const c of kalt) c.warmth = klemm(c.warmth + 18);
      const namen = kalt.map((c) => personOf(state, c).name).join(" und ");
      mail(`Ich habe über Sie gesprochen`, `Letzte Woche saß ich mit ${namen} an einem Tisch. Ich habe gesagt, was ich von Ihnen halte. Rufen Sie an, man wartet darauf. (Beide Kontakte sind deutlich wärmer: +18.)`);
      return true;
    }
    case "standort": {
      const land = def.haus && LAND[def.haus];
      const da = standortRead(state).liste.filter((x) => x.land === land && x.status !== "zu");
      if (!land || da.length === 0) return schenke(ctx, def, "kontakt");
      for (const x of da) {
        x.guete = klemm(x.guete + 12);
        x.log.unshift({ month: state.month, text: `${def.name} hat vor Ort Türen geöffnet.` });
      }
      const firmen = da.map((x) => state.startups.find((s) => s.id === x.startupId)?.name ?? x.stadt).join(", ");
      mail(`Ein paar Anrufe für ${firmen}`, `Ich habe mit der Behörde gesprochen und mit zwei Leuten, die hier etwas zu sagen haben. ${firmen} sollte es in ${landOf(land).name} ab jetzt leichter haben. (Güte des Standorts: +12.)`);
      return true;
    }
    case "junge": {
      if (state.startups.filter((s) => s.status === "offered").length >= 4) return false;
      const name = earlyDeal(ctx, r, "seed");
      mail(`${name}, bevor es andere wissen`, `Die Runde von ${name} ist noch nicht offen. Ich habe dort gesagt, dass man zuerst mit Ihnen reden soll. Das Angebot liegt in Ihrer Post.`);
      return true;
    }
    case "grosskunde":
    case "technik":
    case "leute": {
      const meine = state.startups.filter((x) => x.status === "active" && !x.corporate && x.stake > 0 && x.metrics.revenue > 0);
      const nach = (f: (s: Startup) => number) => [...meine].sort((a, b) => f(a) - f(b))[0];
      const s = art === "grosskunde" ? nach((x) => -x.metrics.revenue) : art === "technik" ? nach((x) => x.metrics.axes.product) : nach((x) => x.metrics.axes.management);
      if (!s) return schenke(ctx, def, "firma");
      if (art === "grosskunde") {
        const plus = Math.min(0.05, 300_000 / s.metrics.revenue);
        ctx.replace(applyDelta(s, { revenuePct: plus, trust: 2 }));
        mail(`Ein Rahmenvertrag für ${s.name}`, `${s.name} steht ab sofort auf unserer Liste. Der erste Abruf ist unterschrieben. (Umsatz von ${s.name}: +${(plus * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %, das sind ${Math.round((s.metrics.revenue * plus) / 1000).toLocaleString("de-DE")}.000 € im Monat.)`);
      } else if (art === "technik") {
        ctx.replace(applyDelta(s, { axes: { product: 8 } }));
        mail(`Technik für ${s.name}`, `Wir geben ${s.name} Zugang zu dem, was wir selbst nutzen. Die ersten Leute sitzen schon zusammen. (Produkt von ${s.name}: +8.)`);
      } else {
        ctx.replace(applyDelta(s, { axes: { management: 10 }, morale: 4 }));
        mail(`Jemand für ${s.name}`, `Ich habe jemanden, der zu ${s.name} passt, und das Gespräch ist gut gelaufen. Arbeitsbeginn ist der Erste. (Führung von ${s.name}: +10, Stimmung +4.)`);
      }
      return true;
    }
    case "kunde": {
      const s = state.startups.filter((x) => x.status === "active" && !x.corporate && x.stake > 0 && x.metrics.revenue > 0).sort((a, b) => a.metrics.revenue - b.metrics.revenue)[0];
      if (!s) return schenke(ctx, def, "kontakt");
      const plus = Math.min(0.08, 25_000 / s.metrics.revenue);
      ctx.replace(applyDelta(s, { revenuePct: plus, topCustomer: -0.01, trust: 2 }));
      mail(`Ein Kunde für ${s.name}`, `Ich habe ${s.name} jemandem empfohlen, der viel einkauft und wenig redet. Der erste Auftrag ist unterschrieben. (Umsatz von ${s.name}: +${(plus * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.)`);
      return true;
    }
  }
}

/** Monatsende: Frühere Abende wirken nach, und wer dir vertraut, meldet sich in der Saison. */
export function nachbarMonat(ctx: Ctx, income: IncomeLines, notes: string[]): void {
  const { state } = ctx;
  const w = state.lifestyle?.wohnen;
  if (!w?.nachbarn) return;
  for (const [id, b] of Object.entries(w.nachbarn)) {
    const def = nachbarOf(id);
    if (!def) continue;
    const reif = b.folgen.filter((f) => f.month <= state.month);
    b.folgen = b.folgen.filter((f) => f.month > state.month);
    for (const f of reif) {
      b.naehe = klemm(b.naehe + (f.naehe ?? 0));
      if (f.geld) {
        state.cash += f.geld;
        income.lifestyle = (income.lifestyle ?? 0) + f.geld;
      }
      if (f.ruf) ctx.reputation(f.ruf);
      ctx.mail({ kind: "news", from: `Neues von ${def.name}`, subject: (f.geld ?? 0) > 0 ? "Der Abend von damals hat sich gelohnt" : "Was aus dem Abend wurde", body: f.text });
    }
  }
  if (!w.lives || !istSaison(w.lives, state.month)) return;
  // Höchstens eine Person im Monat, wer am längsten gewartet hat, zuerst.
  const bereit = nachbarnVon(w.lives)
    .map((def) => ({ def, b: w.nachbarn![def.id] }))
    .filter((x): x is { def: NachbarDef; b: Bekannt } => x.b !== undefined && x.b.wahl.length >= x.def.abende.length && x.b.naehe >= VERTRAUT && state.month > x.b.zuletzt && state.month - (x.b.gabe ?? -GABE_PAUSE) >= GABE_PAUSE)
    .sort((a, b) => (a.b.gabe ?? 0) - (b.b.gabe ?? 0));
  for (const { def, b } of bereit) {
    if (!schenke(ctx, def, def.gabe)) continue;
    b.gabe = state.month;
    notes.push(`${def.name} hat etwas für dich getan. Die Nachricht liegt in der Post.`);
    return;
  }
}
