import { controlPct } from "./captable";
import { GIPFEL, SPITZEN, ZIELE, type GipfelDef, type GipfelId, type ZielDef } from "./gipfel-texte";
import { mnaRandom } from "./lbo";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { reisekosten } from "./fluss";
import { KOLONNEN, type KolonnenGroesse } from "./kolonne";
import { kolonneWar } from "./kolonne-einsatz";
import { modellVon } from "./modell";
import { kolonneKosten, kolonneSperre } from "./travel";
import { withReason } from "./grossdeals";
import { bekannter, bekanntheitsStufe } from "./ruhm";
import { abrechnenVon, zahleAus } from "./scout";
import { applyDelta } from "./sim";
import { szeneKasse, szeneZahler } from "./szene";
import { talentDef } from "./talente";
import { verkaufeTeil } from "./teilverkauf";
import type { GameState, Startup } from "./types";
import { companyValue } from "./venture";

// Die ganz Großen: Sie stehen mit dir auf einer Liste, melden sich, wenn du etwas hast, das sie brauchen, und
// merken sich, wie du mit ihnen umgehst. Wer dir vertraut, sagt dir die Wahrheit. Wer nicht, schmückt aus.

export const GIPFEL_REGEL = {
  ab: 100_000_000,
  pause: [5, 8] as [number, number],
  frist: 2,
  /** Ab hier sind sie ehrlich zu dir, ab hier stehen sie zu dir. */
  ehrlich: 20,
  freund: 50,
  treffen: 6,
  naeher: 14,
  /** Wer große Auftritte mag, kommt dir mit der Kolonne schneller näher, die anderen langsamer. */
  kolonne: { 3: 5, 5: 9 },
  bieten: { klein: 0.03, gross: 0.09, min: 1_000_000, gut: 0.58, dauer: [18, 30] as [number, number] },
  angebot: { mal: 2, teil: 1.6, ab: 20_000_000, groll: 12, tempo: -0.004 },
  wette: { klein: 0.004, gross: 0.015, min: 100_000, monate: 12 },
  leihen: { teil: 0.04, zins: 0.14, monate: 12, ausfall: 0.12, quote: 0.4 },
} as const;

export type VorfallArt = "bieten" | "angebot" | "wette" | "spitze" | "talent" | "leihen";
export interface Vorfall {
  art: VorfallArt;
  wer: GipfelId;
  bis: number;
  ziel?: string;
  firma?: string;
  talent?: string;
  /** Wette: So viel Umsatz im Monat muss die Firma nach zwölf Monaten machen. */
  marke?: number;
  gefragt?: true;
}
export interface GipfelPosten {
  id: string;
  art: "bieten" | "wette" | "leihen";
  wer: GipfelId;
  von: string;
  betrag: number;
  seit: number;
  bis: number;
  ziel?: string;
  firma?: string;
  marke?: number;
  sicher?: true;
}
export interface GipfelState {
  leute: { id: GipfelId; geld: number; nah: number; treffen?: number; verlauf: number[] }[];
  vorfall?: Vorfall;
  naechste: number;
  wunsch?: GipfelId;
  posten: GipfelPosten[];
  war: string[];
  log: { month: number; wer: GipfelId; text: string; gut: boolean }[];
}
export type GipfelAction =
  | { type: "gipfel"; move: "fragen" }
  | { type: "gipfel"; move: "treffen"; wer: GipfelId; kolonne?: KolonnenGroesse }
  | { type: "gipfel"; move: "antwort"; wahl: 0 | 1 | 2; payer?: string };

export const gipfelDef = (id: GipfelId): GipfelDef => GIPFEL.find((g) => g.id === id)!;
const zielDef = (id: string | undefined): ZielDef => ZIELE.find((z) => z.id === id) ?? ZIELE[0]!;
const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mrd = (v: number) => `${(v / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mrd. €`;
const geld = (v: number) => (v >= 1e9 ? mrd(v) : v >= 1e6 ? mio(v) : eur(v));
const rund = (v: number) => roundTo(v, v >= 1e8 ? 5_000_000 : v >= 1e7 ? 500_000 : 50_000);

export function gipfelRead(state: GameState): GipfelState {
  if (state.gipfel) return state.gipfel;
  const r = mnaRandom(state, "gipfel|start");
  return {
    leute: GIPFEL.map((g) => {
      const geldJetzt = roundTo(g.start * (0.85 + r() * 0.3), 1e8);
      // Damit die Kurve von Anfang an etwas erzählt: zwei Jahre Vorgeschichte, rückwärts gerechnet.
      const verlauf = [geldJetzt];
      for (let i = 0; i < 8; i++) verlauf.unshift(roundTo(verlauf[0]! / (1.015 + (r() - 0.5) * 0.12), 1e8));
      return { id: g.id, geld: geldJetzt, nah: 0, verlauf };
    }),
    naechste: state.month + 2 + Math.floor(r() * 3),
    posten: [],
    war: [],
    log: [],
  };
}
const kopie = (state: GameState): GipfelState => (state.gipfel = structuredClone(gipfelRead(state)));
const person = (z: GipfelState, id: GipfelId) => z.leute.find((l) => l.id === id)!;
const naeher = (z: GipfelState, id: GipfelId, plus: number) => {
  const l = person(z, id);
  l.nah = klemm(l.nah + plus, -100, 100);
};
const schreibe = (state: GameState, z: GipfelState, wer: GipfelId, text: string, gut: boolean) => {
  z.log = [{ month: state.month, wer, text, gut }, ...z.log].slice(0, 12);
};

// ---------------------------------------------------------------------------
// Was sie von dir brauchen
// ---------------------------------------------------------------------------

const eigene = (state: GameState) => state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake > 0);
const groesste = (state: GameState, frei = false): Startup | undefined =>
  eigene(state)
    .filter((s) => controlPct(s) > 50 && (!frei || (!s.gang && !s.verkauf && !s.fusion && !s.notiert && !state.exits.some((e) => e.startupId === s.id && e.status === "open"))))
    .sort((a, b) => companyValue(b) - companyValue(a))[0];
const fluessig = (state: GameState) => szeneZahler(state).reduce((n, x) => n + (x.id.startsWith("fonds") ? 0 : x.cash), 0);

/** Hast du gerade, was diese Person braucht? */
export function hatWas(state: GameState, id: GipfelId): boolean {
  const l = eigene(state);
  switch (id) {
    case "okonjo":
      return l.some((s) => ["ki", "technik"].includes(modellVon(s).id) && companyValue(s) >= 20e6);
    case "tanaka":
      return l.some((s) => companyValue(s) >= 100e6);
    case "halberg":
      return l.filter((s) => modellVon(s).id === "betrieb" && controlPct(s) > 50).length >= 2;
    case "solheim":
      return fluessig(state) >= 50e6;
    case "duarte":
      return l.filter((s) => s.venture).length + (state.talente?.anteile.length ?? 0) >= 3;
    case "thal":
      return bekanntheitsStufe(state) >= 2;
  }
}

// ---------------------------------------------------------------------------
// Vorfälle
// ---------------------------------------------------------------------------

/** Steht hinter einem gemeinsamen Kauf wirklich etwas? */
const zielGut = (state: GameState, v: Pick<Vorfall, "ziel" | "wer">, seit: number) => mnaRandom(state, `gipfel-ziel|${v.ziel}|${v.wer}|${seit}`)() < GIPFEL_REGEL.bieten.gut;
const beteiligung = (worth: number, teil: number) => rund(Math.max(GIPFEL_REGEL.bieten.min, worth * teil));

export interface GipfelWahl {
  label: string;
  text: string;
  /** Geld, das sofort fließt. */
  betrag: number;
  tage?: number;
  sperre?: string;
}
export function vorfallText(state: GameState, z: GipfelState, v: Vorfall, worth: number): { titel: string; text: string; herkunft: string; frage?: string; antwort?: string; wahl: [GipfelWahl, GipfelWahl, GipfelWahl] } {
  const d = gipfelDef(v.wer);
  const nah = person(z, v.wer).nah;
  const s = state.startups.find((x) => x.id === v.firma);
  const R = GIPFEL_REGEL;
  switch (v.art) {
    case "bieten": {
      const t = zielDef(v.ziel);
      const gut = zielGut(state, v, v.bis);
      const ehrlich = nah >= R.ehrlich;
      const [a, b] = [beteiligung(worth, R.bieten.klein), beteiligung(worth, R.bieten.gross)];
      return {
        titel: `${d.vorname} will ${t.firma} kaufen, mit dir`,
        text: `${t.firma} ${t.was} und kostet ${mrd(t.preis)}. ${d.name} übernimmt die Führung und lässt dich mit hinein.`,
        herkunft: d.will,
        frage: "Warum verkaufen die gerade jetzt?",
        ...(v.gefragt ? { antwort: `„${ehrlich ? (gut ? t.gut : t.schlecht) : t.gut}“ ${ehrlich ? `Ihr kennt euch gut genug, dass ${d.vorname} dir nichts vormacht.` : "Ihr kennt euch kaum. Ob das die ganze Wahrheit ist, weißt du nicht."}` } : {}),
        wahl: [
          { label: "Klein mitgehen", text: `${geld(a)}, gebunden für anderthalb bis zweieinhalb Jahre.`, betrag: a },
          { label: "Groß mitgehen", text: `${geld(b)}, gebunden für anderthalb bis zweieinhalb Jahre. Das merkt man sich.`, betrag: b },
          { label: "Absagen", text: "Kein Risiko. Beim nächsten Mal wird vielleicht jemand anders gefragt.", betrag: 0 },
        ],
      };
    }
    case "angebot": {
      const wert = s ? companyValue(s) : 0;
      const teil = s ? Math.min(20, s.stake * 0.5) : 0;
      return {
        titel: `Das Doppelte für ${s?.name}`,
        text: `${d.name} will ${s?.name} haben und bietet ${geld(rund(wert * R.angebot.mal))}. Das ist das Doppelte dessen, was die Firma heute wert ist.`,
        herkunft: `${s?.name} ist deine wertvollste Firma. So ein Angebot bekommt man nur einmal.`,
        wahl: [
          { label: "Verkaufen", text: "Das Angebot geht an alle Gesellschafter. Du entscheidest dort endgültig.", betrag: 0 },
          { label: `Nur ${Math.round(teil)} % abgeben`, text: `Zum 1,6-Fachen des Werts: rund ${geld((wert * R.angebot.teil * teil) / 100)} vor Steuern für dich oder deine Holding. ${d.vorname} sitzt danach mit am Tisch.`, betrag: 0 },
          { label: "Nicht zu verkaufen", text: nah >= R.ehrlich ? `${d.vorname} lacht und versteht es.` : `${d.vorname} baut dann selbst so etwas. Ein Jahr lang wächst ${s?.name} langsamer.`, betrag: 0 },
        ],
      };
    }
    case "wette": {
      const [a, b] = [rund(Math.max(R.wette.min, worth * R.wette.klein)), rund(Math.max(R.wette.min * 3, worth * R.wette.gross))];
      const plus = s ? (v.marke ?? 0) / s.metrics.revenue - 1 : 0;
      return {
        titel: `${d.vorname} wettet gegen dich`,
        text: `Vor laufender Kamera: „${s?.name} schafft in zwölf Monaten nie ${eur(v.marke ?? 0)} Umsatz im Monat.“ Heute sind es ${eur(s?.metrics.revenue ?? 0)}, es fehlen also ${Math.round(plus * 100)} %.`,
        herkunft: "Alle schauen zu. Du kannst die Wette mit allem gewinnen, was die Firma schneller wachsen lässt.",
        wahl: [
          { label: "Kleine Wette", text: `Du setzt ${geld(a)}. Gewinnst du, bekommst du das Doppelte zurück.`, betrag: a },
          { label: "Große Wette", text: `Du setzt ${geld(b)}. Gewinnst du, kennt dich danach jeder.`, betrag: b },
          { label: "Abwinken", text: "Kostet nichts. Ein paar Leute grinsen.", betrag: 0 },
        ],
      };
    }
    case "spitze":
      return {
        titel: `${d.vorname} stichelt`,
        text: `Auf einer Bühne sagt ${d.name}: ${SPITZEN[Math.floor(mnaRandom(state, `spitze|${v.bis}`)() * SPITZEN.length)]!.replace("{firma}", s?.name ?? "Deine Firma")} Der Ausschnitt läuft überall.`,
        herkunft: "Wer groß wird, wird zur Zielscheibe.",
        wahl: [
          { label: "Öffentlich kontern", text: "Du wirst bekannter, ihr werdet Gegner. Die Geschäftsführung mag keinen Streit.", betrag: 0 },
          { label: "Zum Essen einladen", text: "Ein Abend zu zweit. Oft wird daraus mehr.", betrag: 0, tage: 1 },
          { label: "Nichts sagen", text: `Etwas bleibt hängen: ${s?.name} verliert 4 Punkte Bekanntheit im Markt.`, betrag: 0 },
        ],
      };
    case "talent": {
      const t = state.talente?.leute.find((x) => x.id === v.talent);
      const td = t && talentDef(state, t);
      return {
        titel: `${d.vorname} will auch ${td?.name ?? "das Talent"}`,
        text: `Du hast ${td?.name} auf dem Zettel, ${d.name} auch. ${td?.firma} gibt es nur einmal.`,
        herkunft: "Auf deiner Liste „Im Blick“ steht jemand, den auch andere wollen.",
        wahl: [
          { label: "Um Vortritt bitten", text: `${d.vorname} zieht sich zurück, und du schuldest einen Gefallen.`, betrag: 0, ...(nah < 10 ? { sperre: `So gut kennt ihr euch nicht. Triff ${d.vorname} vorher einmal.` } : {}) },
          { label: "Zusammen fördern", text: `${d.vorname} steckt Geld in ${td?.firma}. Die Firma wird ein Viertel mehr wert und wächst schneller, für dich wird sie teurer.`, betrag: 0 },
          { label: "Den Vortritt lassen", text: `${d.vorname} ist dir dankbar. ${td?.vorname} ist in zwei Monaten wohl weg.`, betrag: 0 },
        ],
      };
    }
    case "leihen": {
      const b = rund(Math.max(1_000_000, worth * R.leihen.teil));
      return {
        titel: `${d.vorname} braucht schnell Geld`,
        text: `Milliarden, aber alle fest gebunden. ${d.name} fragt, ob du für ein Jahr ${geld(b)} leihen kannst.`,
        herkunft: "Auch die ganz Großen sind manchmal knapp bei Kasse. Banken würden Fragen stellen.",
        wahl: [
          { label: "Per Handschlag", text: `14 % Zinsen, kein Pfand. Meistens geht das gut. ${d.vorname} vergisst das nicht.`, betrag: b },
          { label: "Nur mit Pfand", text: "8 % Zinsen, abgesichert mit Aktien. Sicher, aber kühl.", betrag: b },
          { label: "Ablehnen", text: "Kein Risiko. Das Verhältnis kühlt ab.", betrag: 0 },
        ],
      };
    }
  }
}

function starte(ctx: Ctx, z: GipfelState, r: () => number, notes: string[], wer?: GipfelId): boolean {
  const { state } = ctx;
  const worth = ctx.worth();
  const da = GIPFEL.filter((g) => (wer ? g.id === wer : hatWas(state, g.id)) && !z.posten.some((p) => p.wer === g.id));
  if (da.length === 0) return false;
  const d = da[Math.floor(r() * da.length)]!;
  const nah = person(z, d.id).nah;
  const s = groesste(state);
  const frei = groesste(state, true);
  const talent = state.talente?.leute.find((t) => t.status === "da" && !t.bieter && (t.merken || state.talente!.anteile.some((a) => a.talent === t.id)));
  const arten: VorfallArt[] = ["bieten"];
  if (frei && companyValue(frei) >= GIPFEL_REGEL.angebot.ab && person(z, d.id).geld > companyValue(frei) * 3) arten.push("angebot");
  if (s && s.metrics.revenue > 0 && !z.posten.some((p) => p.art === "wette")) arten.push("wette");
  if (s && nah < GIPFEL_REGEL.freund) arten.push("spitze");
  if (talent) arten.push("talent");
  arten.push("leihen");
  // Was am längsten nicht dran war, kommt zuerst; bei Gleichstand entscheidet der Zufall.
  const alt = (a: VorfallArt) => z.war.lastIndexOf(a);
  const beste = Math.min(...arten.map(alt));
  const topf = arten.filter((a) => alt(a) === beste);
  const art = topf[Math.floor(r() * topf.length)]!;
  const ziele = ZIELE.filter((t) => !z.war.includes(`ziel-${t.id}`));
  const ziel = (ziele.length > 0 ? ziele : ZIELE)[Math.floor(r() * (ziele.length || ZIELE.length))]!;
  const firma = art === "angebot" ? frei : s;
  // Die Marke liegt etwas über dem, was die Firma ohne Zutun schaffen würde.
  const jahr = s ? klemm(Math.pow(1 + Math.max(0, s.metrics.growth), 12) - 1, 0.04, 6) : 0;
  z.vorfall = {
    art,
    wer: d.id,
    bis: state.month + GIPFEL_REGEL.frist,
    ...(art === "bieten" ? { ziel: ziel.id } : {}),
    ...(["angebot", "wette", "spitze"].includes(art) ? { firma: firma!.id } : {}),
    ...(art === "wette" ? { marke: roundTo(s!.metrics.revenue * (1 + jahr * 1.2), 1_000) } : {}),
    ...(art === "talent" ? { talent: talent!.id } : {}),
  };
  z.war = [...z.war, art, ...(art === "bieten" ? [`ziel-${ziel.id}`] : [])].slice(-24);
  z.naechste = state.month + GIPFEL_REGEL.pause[0] + Math.floor(r() * (GIPFEL_REGEL.pause[1] - GIPFEL_REGEL.pause[0] + 1));
  z.wunsch = undefined;
  const t = vorfallText(state, z, z.vorfall, worth);
  notes.push(`${d.name}: ${t.titel}.`);
  ctx.mail({ kind: "news", from: d.name, subject: t.titel, body: `${t.text} Antworte in den nächsten zwei Monaten.`, action: "gipfel" });
  return true;
}

/** Ist noch da, worum es ging? Firmen können verkauft, Talente vergeben sein. */
function gueltig(state: GameState, v: Vorfall): boolean {
  if (v.firma) {
    const s = state.startups.find((x) => x.id === v.firma);
    if (!s || s.status !== "active" || s.stake <= 0) return false;
    if (v.art === "angebot" && (s.gang || s.verkauf || s.fusion || s.notiert)) return false;
  }
  if (v.talent) return state.talente?.leute.some((t) => t.id === v.talent && t.status === "da") ?? false;
  return true;
}

export function playGipfel(ctx: Ctx, a: GipfelAction): void {
  const { state } = ctx;
  const z = kopie(state);
  if (a.move === "treffen") {
    const why = treffenSperre(state, z, a.wer, ctx.worth());
    if (why) return ctx.fail(why);
    const d = gipfelDef(a.wer);
    const kosten = a.kolonne ? kolonneKosten(state, a.kolonne) : 0;
    const zu = a.kolonne && kolonneSperre(state, a.kolonne);
    if (zu) return ctx.fail(`${zu}.`);
    if (kosten > state.cash) return ctx.fail("Für die Kolonne reicht dein Privatkonto nicht.");
    ctx.spend("search", `Treffen mit ${d.name}`, 1);
    person(z, a.wer).treffen = state.month;
    naeher(z, a.wer, GIPFEL_REGEL.naeher + (a.kolonne ? d.kolonne.mag * GIPFEL_REGEL.kolonne[a.kolonne] : 0));
    if (a.kolonne) {
      state.cash -= kosten;
      reisekosten(state, kosten);
      kolonneWar(ctx, a.kolonne, `bei ${d.name}`);
    }
    if (!z.vorfall) {
      z.wunsch = a.wer;
      z.naechste = Math.min(z.naechste, state.month + 1);
    }
    schreibe(state, z, a.wer, `${a.kolonne ? `${d.kolonne.sagt} ` : ""}Ein langes Gespräch zu zweit. Ihr versteht euch besser als vorher.`, true);
    return;
  }
  const v = z.vorfall;
  if (!v) return ctx.fail("Gerade wartet niemand auf eine Antwort.");
  if (!gueltig(state, v)) return ctx.fail("Das hat sich inzwischen erledigt.");
  if (a.move === "fragen") {
    if (v.art !== "bieten" || v.gefragt) return ctx.fail("Mehr erfährst du nicht.");
    v.gefragt = true;
    return;
  }
  antworte(ctx, z, v, a.wahl, a.payer ?? "p");
}

function antworte(ctx: Ctx, z: GipfelState, v: Vorfall, wahl: 0 | 1 | 2, payer: string): void {
  const { state } = ctx;
  const d = gipfelDef(v.wer);
  const w = vorfallText(state, z, v, ctx.worth()).wahl[wahl];
  if (w.sperre) return ctx.fail(w.sperre);
  if (w.betrag > 0) {
    if (payer.startsWith("fonds")) return ctx.fail("Das Geld deiner Investoren ist dafür nicht da.");
    if (szeneKasse(state, payer) < w.betrag) return ctx.fail(`Dort fehlen ${eur(w.betrag - szeneKasse(state, payer))}.`);
  }
  if (w.tage) ctx.spend("search", `Abendessen mit ${d.name}`, w.tage);
  const s = state.startups.find((x) => x.id === v.firma);
  const R = GIPFEL_REGEL;
  const r = mnaRandom(state, `gipfel-antwort|${v.art}|${state.month}`);
  const posten = (p: Omit<GipfelPosten, "id" | "wer" | "von" | "betrag" | "seit">) => {
    zahleAus(state, payer, -w.betrag);
    z.posten.push({ id: ctx.id("g"), wer: v.wer, von: payer, betrag: w.betrag, seit: state.month, ...p });
  };
  z.vorfall = undefined;
  ctx.lesson("gipfel");
  switch (v.art) {
    case "bieten":
      if (wahl === 2) {
        naeher(z, v.wer, -4);
        return schreibe(state, z, v.wer, `Du sagst bei ${zielDef(v.ziel).firma} ab.`, true);
      }
      // Ob die Sache gut ist, stand schon fest, bevor du gefragt hast.
      posten({ art: "bieten", ziel: v.ziel, bis: state.month + R.bieten.dauer[0] + Math.floor(r() * (R.bieten.dauer[1] - R.bieten.dauer[0] + 1)), ...(zielGut(state, v, v.bis) ? { sicher: true } : {}) });
      naeher(z, v.wer, wahl === 1 ? 16 : 7);
      bekannter(ctx, wahl === 1 ? 4 : 2, `Mit ${d.name} bei ${zielDef(v.ziel).firma}`);
      return schreibe(state, z, v.wer, `Ihr kauft ${zielDef(v.ziel).firma}. Du bist mit ${geld(w.betrag)} dabei.`, true);
    case "angebot": {
      if (!s) return;
      if (wahl === 0) {
        const price = rund(companyValue(s) * R.angebot.mal);
        const offer = withReason(state, s, { id: ctx.id("x"), startupId: s.id, month: state.month, buyer: d.name, price, status: "open" });
        state.exits.push({ ...offer, buyer: d.name, price });
        ctx.mail({ kind: "exit", from: d.name, subject: `Angebot für ${s.name}: ${geld(price)}`, body: `Wie besprochen: ${geld(price)} für ${s.name}, das Doppelte des heutigen Werts. Die Gesellschafter entscheiden.`, startupId: s.id });
        naeher(z, v.wer, 6);
        return schreibe(state, z, v.wer, `Das Angebot für ${s.name} liegt auf dem Tisch.`, true);
      }
      if (wahl === 1) {
        const teil = Math.min(20, s.stake * 0.5) / s.stake;
        ctx.replace(verkaufeTeil(ctx, s, teil, companyValue(s) * R.angebot.teil, d.name));
        naeher(z, v.wer, 18);
        bekannter(ctx, 4, `${d.name} steigt bei ${s.name} ein`);
        return schreibe(state, z, v.wer, `${d.vorname} ist jetzt an ${s.name} beteiligt.`, true);
      }
      if (person(z, v.wer).nah >= R.ehrlich) return schreibe(state, z, v.wer, `Du behältst ${s.name}. Kein böses Blut.`, true);
      naeher(z, v.wer, -16);
      ctx.replace({ ...s, push: [...(s.push ?? []).filter((p) => p.id !== "gipfel"), { id: "gipfel", month: state.month, left: R.angebot.groll, growth: R.angebot.tempo }] });
      return schreibe(state, z, v.wer, `Du behältst ${s.name}. ${d.vorname} baut jetzt selbst so etwas auf.`, false);
    }
    case "wette":
      if (wahl === 2) return schreibe(state, z, v.wer, "Du nimmst die Wette nicht an.", true);
      posten({ art: "wette", firma: v.firma, marke: v.marke, bis: state.month + R.wette.monate });
      naeher(z, v.wer, 5);
      return schreibe(state, z, v.wer, `Die Wette gilt: ${s?.name} muss auf ${eur(v.marke ?? 0)} im Monat kommen.`, true);
    case "spitze":
      if (wahl === 0) {
        naeher(z, v.wer, -20);
        bekannter(ctx, 5, `Schlagabtausch mit ${d.name}`);
        if (s) ctx.replace(applyDelta(s, { trust: -4 }));
        return schreibe(state, z, v.wer, "Dein Konter läuft auf allen Kanälen. Ihr grüßt euch nicht mehr.", false);
      }
      if (wahl === 1) {
        naeher(z, v.wer, 22);
        return schreibe(state, z, v.wer, `Nach dem Hauptgang sagt ${d.vorname}: „Das war unnötig von mir.“`, true);
      }
      if (s) ctx.replace(applyDelta(s, { axes: { market: -4 } }));
      return schreibe(state, z, v.wer, `Du schweigst. Bei ${s?.name} fragen ein paar Kunden nach.`, false);
    case "talent": {
      const t = structuredClone(state.talente!.leute.find((x) => x.id === v.talent)!);
      const td = talentDef(state, t);
      if (wahl === 0) {
        naeher(z, v.wer, -10);
        schreibe(state, z, v.wer, `${d.vorname} lässt dir bei ${td.name} den Vortritt.`, true);
      } else if (wahl === 1) {
        naeher(z, v.wer, 10);
        t.wert = roundTo(t.wert * 1.25, 100_000);
        t.tempo += 0.015;
        t.log = [{ month: state.month, text: `${d.name} steigt ein. Die Firma ist jetzt ${geld(t.wert)} wert.` }, ...t.log].slice(0, 12);
        schreibe(state, z, v.wer, `Ihr fördert ${td.firma} gemeinsam.`, true);
      } else {
        naeher(z, v.wer, 14);
        t.bieter = { wer: d.name, bis: state.month + 2 };
        schreibe(state, z, v.wer, `${d.vorname} darf bei ${td.name} zuerst.`, true);
      }
      state.talente = { ...state.talente!, leute: state.talente!.leute.map((x) => (x.id === t.id ? t : x)) };
      return;
    }
    case "leihen":
      if (wahl === 2) {
        naeher(z, v.wer, -10);
        return schreibe(state, z, v.wer, "Du leihst nichts.", true);
      }
      posten({ art: "leihen", bis: state.month + R.leihen.monate, ...(wahl === 1 ? { sicher: true } : {}) });
      naeher(z, v.wer, wahl === 0 ? 15 : -2);
      return schreibe(state, z, v.wer, `Du leihst ${geld(w.betrag)} für ein Jahr, ${wahl === 0 ? "per Handschlag" : "gegen Pfand"}.`, true);
  }
}

export function treffenSperre(state: GameState, z: GipfelState, id: GipfelId, worth: number): string | null {
  const d = gipfelDef(id);
  if (worth < GIPFEL_REGEL.ab) return `Ab ${mio(GIPFEL_REGEL.ab)} Vermögen bekommst du einen Termin.`;
  if (!hatWas(state, id)) return d.fehlt;
  const l = person(z, id);
  const rest = l.treffen === undefined ? 0 : GIPFEL_REGEL.treffen - (state.month - l.treffen);
  return rest > 0 ? `Ihr habt euch gerade erst gesehen. Wieder in ${rest === 1 ? "einem Monat" : `${rest} Monaten`}.` : null;
}

// ---------------------------------------------------------------------------
// Jeden Monat
// ---------------------------------------------------------------------------

export function gipfelMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const z = kopie(state);
  const r = mnaRandom(state, `gipfel|${state.month}`);
  const lage = { boom: 0.012, normal: 0.005, weak: -0.004, crash: -0.03 }[state.market.regime];
  for (const l of z.leute) {
    l.geld = roundTo(Math.max(2e9, l.geld * (1 + lage + (r() - 0.5) * 0.05)), 1e7);
    if (state.month % 3 === 0) l.verlauf = [...l.verlauf, l.geld].slice(-20);
    // Wer sich nicht meldet, rückt langsam wieder in die Mitte.
    if (l.nah !== 0) l.nah -= Math.sign(l.nah) * 0.5;
  }
  if (z.vorfall && (state.month > z.vorfall.bis || !gueltig(state, z.vorfall))) {
    if (gueltig(state, z.vorfall)) {
      naeher(z, z.vorfall.wer, -8);
      schreibe(state, z, z.vorfall.wer, "Du hast nicht geantwortet. Das macht man hier nicht.", false);
    }
    z.vorfall = undefined;
  }
  for (const p of z.posten.filter((x) => state.month >= x.bis || (x.art === "wette" && !state.startups.some((s) => s.id === x.firma && s.status === "active")))) abschluss(ctx, z, p, r, notes);
  z.posten = z.posten.filter((p) => state.month < p.bis && (p.art !== "wette" || state.startups.some((s) => s.id === p.firma && s.status === "active")));
  if (!z.vorfall && state.month >= z.naechste && ctx.worth() >= GIPFEL_REGEL.ab) {
    if (!starte(ctx, z, r, notes, z.wunsch && hatWas(state, z.wunsch) ? z.wunsch : undefined)) z.naechste = state.month + 2;
  }
}

function abschluss(ctx: Ctx, z: GipfelState, p: GipfelPosten, r: () => number, notes: string[]): void {
  const { state } = ctx;
  const d = gipfelDef(p.wer);
  let erloes = 0;
  let text = "";
  let gut = true;
  if (p.art === "bieten") {
    const t = zielDef(p.ziel);
    gut = Boolean(p.sicher);
    erloes = Math.round(p.betrag * (gut ? 1.5 + r() * 1.3 : 0.2 + r() * 0.7));
    text = `${t.firma}: ${gut ? t.ausGut : t.ausSchlecht} Aus ${geld(p.betrag)} werden ${geld(erloes)}.`;
    naeher(z, p.wer, gut ? 8 : -3);
    if (gut) bekannter(ctx, 3, `${t.firma} mit Gewinn verkauft`);
  } else if (p.art === "wette") {
    const s = state.startups.find((x) => x.id === p.firma);
    if (!s || s.status !== "active") {
      erloes = p.betrag;
      text = "Die Firma gehört dir nicht mehr. Ihr löst die Wette auf, jeder bekommt seinen Einsatz zurück.";
    } else {
      gut = s.metrics.revenue >= (p.marke ?? 0);
      erloes = gut ? p.betrag * 2 : 0;
      text = gut ? `${s.name} macht ${eur(s.metrics.revenue)} im Monat. ${d.vorname} zahlt ${geld(p.betrag)} vor laufender Kamera.` : `${s.name} kommt auf ${eur(s.metrics.revenue)}, nötig waren ${eur(p.marke ?? 0)}. Dein Einsatz von ${geld(p.betrag)} ist weg.`;
      bekannter(ctx, gut ? 6 : 2, `Wette mit ${d.name} ${gut ? "gewonnen" : "verloren"}`);
      naeher(z, p.wer, gut ? 6 : 3);
      if (gut) ctx.reputation(2);
    }
  } else {
    const zins = p.sicher ? 0.08 : GIPFEL_REGEL.leihen.zins;
    gut = Boolean(p.sicher) || r() >= GIPFEL_REGEL.leihen.ausfall;
    erloes = Math.round(p.betrag * (gut ? 1 + zins : GIPFEL_REGEL.leihen.quote));
    text = gut ? `${d.vorname} zahlt pünktlich zurück: ${geld(erloes)} mit Zinsen.` : `${d.vorname} hat sich verhoben. Du bekommst nur ${geld(erloes)} von ${geld(p.betrag)} zurück.`;
    naeher(z, p.wer, gut ? 6 : -30);
  }
  abrechnenVon(state, p.von, erloes, p.betrag);
  schreibe(state, z, p.wer, text, gut);
  notes.push(`${d.name}: ${text}`);
  ctx.mail({ kind: "news", from: d.name, subject: p.art === "bieten" ? `${zielDef(p.ziel).firma}: Abrechnung` : p.art === "wette" ? "Unsere Wette" : "Dein Geld", body: text });
}

/** Gebundenes Geld zählt zum Vermögen, solange nichts entschieden ist. */
export const gipfelWert = (state: Pick<GameState, "gipfel">): number => (state.gipfel?.posten ?? []).reduce((n, p) => n + (p.art === "wette" ? 0 : p.betrag), 0);
export const gipfelAufgaben = (state: GameState): number => (state.gipfel?.vorfall ? 1 : 0);

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export function naehe(nah: number): string {
  return nah >= GIPFEL_REGEL.freund ? "steht zu dir" : nah >= GIPFEL_REGEL.ehrlich ? "vertraut dir" : nah > -10 ? "kennt dich kaum" : nah > -40 ? "ist kühl" : "ist dein Gegner";
}
export function gipfelView(state: GameState, worth: number) {
  const z = gipfelRead(state);
  const v = z.vorfall && gueltig(state, z.vorfall) ? z.vorfall : undefined;
  return {
    ab: GIPFEL_REGEL.ab,
    worth,
    kolonnen: KOLONNEN.filter((n) => !kolonneSperre(state, n)).map((n) => ({ n, kosten: kolonneKosten(state, n), reicht: kolonneKosten(state, n) <= state.cash })),
    liste: [
      ...z.leute.map((l) => {
        const d = gipfelDef(l.id);
        return { ...d, geld: l.geld, nah: Math.round(l.nah), naehe: naehe(l.nah), verlauf: l.verlauf, hat: hatWas(state, l.id), sperre: treffenSperre(state, z, l.id, worth), du: false as const };
      }),
      { id: "du" as const, name: "Du", geld: Math.round(worth), du: true as const },
    ].sort((a, b) => b.geld - a.geld),
    vorfall: v ? { ...vorfallText(state, z, v, worth), wer: gipfelDef(v.wer), bis: v.bis, art: v.art } : null,
    zahler: szeneZahler(state).filter((x) => !x.id.startsWith("fonds")),
    posten: z.posten.map((p) => ({ id: p.id, wer: gipfelDef(p.wer).name, was: p.art === "bieten" ? zielDef(p.ziel).firma : p.art === "wette" ? `Wette: ${state.startups.find((s) => s.id === p.firma)?.name} auf ${eur(p.marke ?? 0)} im Monat` : "Geliehenes Geld", stand: p.art === "wette" ? `heute ${eur(state.startups.find((s) => s.id === p.firma)?.metrics.revenue ?? 0)}` : "", betrag: p.betrag, bis: p.bis })),
    log: z.log.map((l) => ({ ...l, wer: gipfelDef(l.wer).name })),
  };
}
export type GipfelView = ReturnType<typeof gipfelView>;
