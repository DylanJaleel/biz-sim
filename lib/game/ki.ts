import { buchVon, kgvVon, wertJeAktie, zufall } from "./boerse";
import { assess } from "./cockpit";
import { generateDeal } from "./dealgen";
import { KI_STUFEN, VERDACHT, type Gebiet } from "./ki-texte";
import { alleFirmen, listedOf, listedPrice, marktIndex } from "./market";
import { DD_MODULES, type DdModule } from "./mna-config";
import { eur, roundTo, type Ctx } from "./mna-core";
import { drehbuch, istBerichtszeit, nachtFirma, nachtFirmen, nachtRead } from "./nachtboerse";
import { bekannter } from "./ruhm";
import { kasseVon, zahleAus } from "./scout";
import { valuation } from "./sim";
import { offerStartup } from "./startups";
import { holdingList, holdingsOf } from "./tax";
import type { FindingKind, GameState, Startup } from "./types";

// Deine eigene KI. Einmal im Monat beantwortet sie eine von vier Fragen, und jede Antwort stützt sich auf das, was
// im Spiel wirklich gilt: die Geschäfte hinter den Aktienkursen, versteckte Mängel eines Kaufobjekts, schon
// angelegte Folgen in deinen Firmen, das Drehbuch der Zahlennacht. Wie oft sie richtig liegt, folgt aus Ausbau und
// Erfahrung. Irrt sie sich, klingt sie genauso überzeugt. Ob sie recht hatte, zeigt später das Spiel selbst.

export const KI = {
  ab: 10_000_000,
  basis: 0.6,
  jeStufe: 0.04,
  jeFall: 0.015,
  lernenMax: 0.09,
  /** So weit streut die genannte Sicherheit um die wirkliche Trefferquote. */
  streuung: 0.07,
  aktieMonate: 6,
  eigeneMonate: 4,
  /** Nachlass, solange dir ein Rechenzentrum gehört. */
  rechenzentrum: 0.35,
  pause: 0.1,
  akten: 24,
  firma: { stufe: 2, faelle: 10, quote: 0.6, startgeld: 6_000_000, anteil: 85, quoteDanach: 0.66 },
  name: /^[\p{L}\p{N} &.'’-]{2,24}$/u,
} as const;

/** An der Börse bleibt Glück im Spiel: Selbst die beste Aktie schlägt den Markt nur in drei von vier Fällen. */
const AKTIE = { basis: 0.58, jeStufe: 0.025, jeFall: 0.01, lernenMax: 0.04, gut: 0.71, schlecht: 0.31 };

export interface KiAkte {
  id: string;
  month: number;
  gebiet: Gebiet;
  /** Aktie, Firma oder Zahlennacht, um die es geht; fehlt bei „alles ruhig“. */
  ziel?: string;
  zielName?: string;
  titel: string;
  text: string;
  /** Wie sicher sie sich gibt, 0 bis 1. */
  sicher: number;
  /** Prüfbereich, den sie empfiehlt. */
  modul?: DdModule;
  /** Nummer des Hinweises, den sie für falsch hält. */
  hinweis?: number;
  /** Nur für die Regeln, nie anzeigen: ob sie recht hat, wo das schon feststeht. */
  wahr?: boolean;
  /** Stand bei der Antwort, an dem sie später gemessen wird. */
  mass?: { preis?: number; index?: number; umsatz?: number; breach?: number; effekte?: string[] };
  bis?: number;
  urteil?: { month: number; richtig: boolean | null; text: string };
}

export interface KiState {
  name: string;
  von: string;
  seit: number;
  stufe: number;
  ausbau?: { stufe: number; fertig: number };
  pause?: boolean;
  /** Monat der letzten Frage. */
  gefragt?: number;
  /** Aufgeklärte Fälle je Gebiet. */
  faelle: Partial<Record<Gebiet, number>>;
  akten: KiAkte[];
  /** Treffer und Urteile insgesamt. */
  treffer: number;
  urteile: number;
  gezahlt: number;
  /** Die ausgegründete Firma. */
  firma?: string;
}

export type KiAction =
  | { type: "ki"; move: "bauen"; name: string; payer: string }
  | { type: "ki"; move: "ausbau" }
  | { type: "ki"; move: "pause" }
  | { type: "ki"; move: "konto"; payer: string }
  | { type: "ki"; move: "frage"; gebiet: Gebiet; ziel?: string }
  | { type: "ki"; move: "gruenden"; name: string };

export const kiRead = (state: Pick<GameState, "ki">): KiState | undefined => state.ki;

/** Ein Rechenzentrum, egal ob privat oder in einer Holding, macht Rechenleistung billiger. */
export const hatRechenzentrum = (state: GameState): boolean => (state.wealth?.alt?.infra ?? []).some((x) => x.kind === "rechenzentrum");
const nachlass = (state: GameState) => (hatRechenzentrum(state) ? 1 - KI.rechenzentrum : 1);
export const kiKaufpreis = (state: GameState, stufe: number): number => roundTo(KI_STUFEN[stufe]!.kauf * nachlass(state), 10_000);
export function kiMonatskosten(state: GameState, k: KiState): number {
  // Nach der Ausgründung trägt die neue Firma den Betrieb.
  if (k.firma) return 0;
  return roundTo(KI_STUFEN[k.stufe]!.monat * nachlass(state) * (k.pause ? KI.pause : 1), 1_000);
}

export function kiQuote(k: KiState, g: Gebiet): number {
  const x = g === "aktie" ? AKTIE : KI;
  const q = x.basis + k.stufe * x.jeStufe + Math.min(x.lernenMax, (k.faelle[g] ?? 0) * x.jeFall);
  return k.firma ? Math.min(q, KI.firma.quoteDanach) : q;
}

export const kiKonten = (state: GameState): { id: string; name: string; cash: number }[] => [{ id: "p", name: "Privat", cash: Math.max(0, Math.round(state.cash)) }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.max(0, Math.round(h.cash)) }))];

// ---------------------------------------------------------------------------
// Was sie sieht
// ---------------------------------------------------------------------------

/** Erwarteter Vorsprung einer Aktie: Abstand zum Wert des Geschäfts und wie gut es gerade läuft. */
export function aktienLage(state: GameState): { id: string; vorsprung: number; kgv: number }[] {
  const m = state.market;
  return alleFirmen(m)
    .filter((d) => !m.eigene?.some((e) => e.id === d.id))
    .map((d) => ({ id: d.id, vorsprung: Math.log(wertJeAktie(m, d) / Math.max(0.01, listedPrice(m, d.id))) * 0.5 + buchVon(m, d).trend * 10, kgv: kgvVon(m, d) ?? 99 }));
}

/** Angebotene Familienfirmen, bei denen noch etwas ungeprüft ist. */
export const kiZiele = (state: GameState): Startup[] => state.startups.filter((s) => s.status === "offered" && s.offer?.ev !== undefined && s.findings !== undefined && DD_MODULES.some((x) => !(s.offer!.dd ?? []).includes(x)));

interface Risiko {
  s: Startup;
  gewicht: number;
  text: string;
  in?: number;
  effekt?: string;
}

/** Was in deinen Firmen schon angelegt ist, das Schwerste zuerst. */
export function risiken(state: GameState): Risiko[] {
  const l: Risiko[] = [];
  for (const s of state.startups.filter((x) => x.status === "active" && !x.corporate)) {
    for (const e of state.effects.filter((x) => x.startupId === s.id && x.due > state.month && x.due <= state.month + KI.eigeneMonate)) {
      const kasse = -(e.delta.cash ?? 0) / Math.max(1, s.metrics.cash + s.metrics.revenue);
      const umsatz = -(e.delta.revenuePct ?? 0);
      const kosten = (e.delta.opex ?? 0) / Math.max(1, s.metrics.revenue);
      const schwere = Math.max(kasse, umsatz * 2, kosten * 2);
      if (schwere < 0.06) continue;
      const altlast = e.itemId.startsWith("finding-");
      l.push({ s, gewicht: 3 + schwere, in: e.due - state.month, effekt: e.itemId, text: altlast ? "Im Kaufvertrag wurde etwas übersehen. Es kommt gerade ans Licht." : umsatz > 0 ? "Eine Entscheidung der letzten Monate kostet bald Umsatz." : "Eine Entscheidung der letzten Monate kostet bald viel Geld." });
    }
    const a = assess(s);
    const schlecht = a.checks.find((c) => c.light === "red") ?? a.checks.find((c) => c.light === "yellow" && (c.id === "runway" || c.id === "leverage"));
    if (schlecht) l.push({ s, gewicht: schlecht.light === "red" ? 2 : 1, text: schlecht.satz });
    else if (s.metrics.topCustomer >= 0.35 && !s.bindung) l.push({ s, gewicht: 0.6, text: `Ein Kunde bringt ${Math.round(s.metrics.topCustomer * 100)} % des Umsatzes, und sein Vertrag ist kündbar.` });
  }
  return l.sort((x, y) => y.gewicht - x.gewicht);
}

/** So klingt ein Verdacht, hinter dem nichts steckt. */
function scheinRisiko(state: GameState, r: () => number, nicht: string | undefined): Omit<Risiko, "gewicht"> | null {
  const ruhig = new Set(risiken(state).filter((x) => x.gewicht >= 1).map((x) => x.s.id));
  const l = state.startups.filter((s) => s.status === "active" && !s.corporate && s.id !== nicht && !ruhig.has(s.id));
  if (l.length === 0) return null;
  const s = l[Math.floor(r() * l.length)]!;
  const texte = [
    ...(s.lbo && state.month - s.lbo.acquired < 12 ? ["Im Kaufvertrag wurde etwas übersehen. Es kommt gerade ans Licht."] : []),
    `Ein Kunde bringt ${Math.max(6, Math.round(s.metrics.topCustomer * 100))} % des Umsatzes, und sein Vertrag ist kündbar.`,
    "Eine Entscheidung der letzten Monate kostet bald Umsatz.",
  ];
  return { s, text: texte[Math.floor(r() * texte.length)]!, in: 1 + Math.floor(r() * KI.eigeneMonate) };
}

// ---------------------------------------------------------------------------
// Fragen und Antworten
// ---------------------------------------------------------------------------

export function frageSperre(state: GameState, g?: Gebiet): string | null {
  const k = state.ki;
  if (!k) return "Du hast noch keine eigene KI.";
  if (k.pause) return `${k.name} pausiert.`;
  if (k.gefragt === state.month) return "Ein Auftrag im Monat. Im nächsten Monat ist sie wieder frei.";
  if (g === "firma" && kiZiele(state).length === 0) return "Gerade liegt kein Übernahmeangebot mit offenen Fragen vor.";
  if (g === "eigene" && !state.startups.some((s) => s.status === "active" && !s.corporate)) return "Dir gehört noch keine Firma.";
  if (g === "nacht") {
    if (!istBerichtszeit(state.month)) return "In diesem Monat legt in New York niemand Zahlen vor.";
    if (nachtRead(state).nacht?.month === state.month) return "Die Zahlennacht dieses Monats läuft schon oder ist vorbei.";
  }
  return null;
}

const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const kurs = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

function antwort(state: GameState, k: KiState, g: Gebiet, ziel: string | undefined): Omit<KiAkte, "id" | "month" | "gebiet"> | null {
  const r = zufall(state.seed, `ki|${state.month}|${g}|${ziel ?? ""}|${k.urteile}`);
  const q = klemm(kiQuote(k, g) + (r() * 2 - 1) * KI.streuung, 0.5, g === "aktie" ? 0.76 : 0.93);
  const wurf = r();
  if (g === "aktie") {
    const gut = wurf < klemm((q - AKTIE.schlecht) / (AKTIE.gut - AKTIE.schlecht), 0, 1);
    // Was sie in den letzten zwei Monaten schon genannt hat, wiederholt sie nicht.
    const alt = new Set(k.akten.filter((x) => x.gebiet === "aktie" && x.month >= state.month - 2).map((x) => x.ziel));
    const lage = aktienLage(state).filter((x) => !alt.has(x.id));
    // Daneben heißt: Sie fällt auf eine Aktie herein, die billig aussieht.
    const wahl = gut ? [...lage].sort((a, b) => b.vorsprung - a.vorsprung).slice(0, 1) : lage.filter((x) => x.vorsprung < 0).sort((a, b) => a.kgv - b.kgv).slice(0, 4);
    const x = wahl[Math.floor(r() * wahl.length)] ?? lage[0];
    if (!x) return null;
    const m = state.market;
    const d = listedOf(x.id, m)!;
    const preis = listedPrice(m, x.id);
    const wert = preis * (gut ? klemm(wertJeAktie(m, d) / preis, 1.08, 1.7) : 1.12 + r() * 0.3);
    const b = buchVon(m, d);
    return {
      ziel: x.id,
      zielName: d.name,
      titel: `${d.name} ist zu billig`,
      text: `Gehandelt wird sie zu ${kurs(preis)}. Aus ${b.umsatz >= 1e9 ? `${(b.umsatz / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mrd.` : `${Math.round(b.umsatz / 1e6)} Mio.`} € Umsatz und ${(b.marge * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} % Marge komme ich auf ${kurs(wert)}.`,
      sicher: q,
      mass: { preis, index: marktIndex(m) },
      bis: state.month + KI.aktieMonate,
    };
  }
  const recht = wurf < q;
  if (g === "firma") {
    const s = kiZiele(state).find((x) => x.id === ziel);
    if (!s) return null;
    const offen = DD_MODULES.filter((x) => !(s.offer!.dd ?? []).includes(x));
    const echt = s.findings!.filter((f) => !f.found && offen.includes(f.module)).sort((a, b) => b.priceCut - a.priceCut)[0];
    const falsche = (Object.keys(VERDACHT) as FindingKind[]).filter((x) => offen.includes(VERDACHT[x].modul) && !s.findings!.some((f) => f.module === VERDACHT[x].modul));
    // Falsch heißt: Sie übersieht etwas, oder sie schlägt im falschen Bereich Alarm.
    const kind = recht ? echt?.kind : echt && (falsche.length === 0 || r() < 0.5) ? undefined : falsche[Math.floor(r() * falsche.length)];
    const wahr = kind ? kind === echt?.kind : !echt;
    const v = kind ? VERDACHT[kind] : undefined;
    return { ziel: s.id, zielName: s.name, titel: v ? v.titel : "Ich finde nichts", text: v ? v.text : `In den Unterlagen von ${s.name} passt alles zusammen.`, sicher: q, wahr, ...(v ? { modul: v.modul } : {}) };
  }
  if (g === "eigene") {
    const echt = risiken(state).find((x) => x.gewicht >= 1);
    const schein = scheinRisiko(state, r, echt?.s.id);
    const x = recht ? echt : echt && (!schein || r() < 0.4) ? undefined : (schein ?? undefined);
    const firmen = Object.fromEntries(state.startups.filter((s) => s.status === "active").map((s) => [s.id, s]));
    if (!x) return { titel: "In den nächsten Monaten bleibt es ruhig", text: `Ich habe ${Object.keys(firmen).length === 1 ? "deine Firma" : `alle ${Object.keys(firmen).length} Firmen`} durchgesehen und finde nichts, was bald Ärger macht.`, sicher: q, bis: state.month + KI.eigeneMonate, wahr: !echt };
    return {
      ziel: x.s.id,
      zielName: x.s.name,
      titel: `${x.s.name} bekommt ein Problem`,
      text: `${x.text}${x.in ? ` Ich rechne damit in ${x.in === 1 ? "einem Monat" : `${x.in} Monaten`}.` : ""}`,
      sicher: q,
      mass: { umsatz: x.s.metrics.revenue, breach: x.s.lbo?.breach ?? 0, ...("effekt" in x && x.effekt ? { effekte: [x.effekt] } : {}) },
      bis: state.month + KI.eigeneMonate,
    };
  }
  const f = nachtFirmen(state).find((x) => x.id === ziel);
  if (!f) return null;
  const d = drehbuch(state.seed, state.month, f);
  const falsch = d.hinweise.flatMap((h, i) => (h.stimmt === false ? [i] : []));
  const andere = d.hinweise.flatMap((h, i) => (h.stimmt === false ? [] : [i]));
  const nr = recht ? falsch[0] : falsch.length && (andere.length === 0 || r() < 0.5) ? undefined : andere[Math.floor(r() * andere.length)];
  return {
    ziel: f.id,
    zielName: f.name,
    titel: nr === undefined ? `${f.name}: Alle drei Hinweise passen` : `${f.name}: Eine falsche Spur`,
    text: nr === undefined ? "Ich finde keinen Hinweis, der den anderen Daten widerspricht." : `„${d.hinweise[nr]!.text}“ Das passt nicht zu den Kartendaten und Bestellungen, die ich sehe. Nimm eher das Gegenteil an.`,
    sicher: q,
    wahr: nr === undefined ? falsch.length === 0 : falsch.includes(nr),
    ...(nr !== undefined ? { hinweis: nr } : {}),
  };
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

function bezahle(ctx: Ctx, k: Pick<KiState, "von">, betrag: number): void {
  const da = Math.max(0, kasseVon(ctx.state, k.von));
  if (da < betrag) ctx.fail(`Auf diesem Konto fehlen ${eur(betrag - da)}.`);
  zahleAus(ctx.state, k.von, -betrag);
}
const kontoDa = (state: GameState, von: string) => von === "p" || holdingsOf(state).some((h) => h.id === von);

export function playKi(ctx: Ctx, a: KiAction): void {
  const { state } = ctx;
  if (a.move === "bauen") {
    if (state.ki) ctx.fail(`Du hast schon eine KI: ${state.ki!.name}.`);
    if (ctx.worth() < KI.ab) ctx.fail(`Ab ${eur(KI.ab)} Vermögen lohnt sich eine eigene KI.`);
    if (!KI.name.test(a.name)) ctx.fail("Der Name braucht 2 bis 24 Buchstaben oder Ziffern.");
    if (!kontoDa(state, a.payer)) ctx.fail("Dieses Konto gibt es nicht.");
    const preis = kiKaufpreis(state, 0);
    bezahle(ctx, { von: a.payer }, preis);
    state.ki = { name: a.name.trim(), von: a.payer, seit: state.month, stufe: 0, faelle: {}, akten: [], treffer: 0, urteile: 0, gezahlt: preis };
    ctx.lesson("eigene_ki");
    return;
  }
  const k = state.ki ? (state.ki = structuredClone(state.ki)) : ctx.fail("Du hast noch keine eigene KI.");
  if (a.move === "konto") {
    if (!kontoDa(state, a.payer)) ctx.fail("Dieses Konto gibt es nicht.");
    k.von = a.payer;
    return;
  }
  if (a.move === "pause") {
    if (k.firma) ctx.fail("Der Betrieb läuft jetzt über die Firma.");
    if (k.pause) delete k.pause;
    else k.pause = true;
    return;
  }
  if (a.move === "ausbau") {
    if (k.firma) ctx.fail("Der Ausbau ist jetzt Sache der Firma.");
    if (k.ausbau) ctx.fail(`Der Ausbau läuft schon: ${KI_STUFEN[k.ausbau.stufe]!.name}.`);
    if (k.stufe >= KI_STUFEN.length - 1) ctx.fail("Mehr geht nicht.");
    const preis = kiKaufpreis(state, k.stufe + 1);
    bezahle(ctx, k, preis);
    k.gezahlt += preis;
    k.ausbau = { stufe: k.stufe + 1, fertig: state.month + KI_STUFEN[k.stufe + 1]!.dauer };
    return;
  }
  if (a.move === "gruenden") return gruende(ctx, k, a.name);
  const grund = frageSperre(state, a.gebiet);
  if (grund) ctx.fail(grund);
  const x = antwort(state, k, a.gebiet, a.ziel);
  if (!x) return ctx.fail("Dazu gibt es gerade nichts zu fragen.");
  k.gefragt = state.month;
  k.akten = [{ id: ctx.id("ki"), month: state.month, gebiet: a.gebiet, ...x }, ...k.akten].slice(0, KI.akten);
}

// ---------------------------------------------------------------------------
// Urteile
// ---------------------------------------------------------------------------

/** Was inzwischen über eine Antwort feststeht; null, solange es offen ist. */
function urteilZu(state: GameState, a: KiAkte): { richtig: boolean | null; text: string } | null {
  if (a.gebiet === "aktie") {
    const m = state.market;
    const d = listedOf(a.ziel!, m);
    if (!d || m.weg?.includes(a.ziel!)) return { richtig: null, text: "Die Aktie wird nicht mehr gehandelt." };
    if (state.month < a.bis!) return null;
    const rendite = listedPrice(m, d.id) / a.mass!.preis! - 1;
    const markt = marktIndex(m) / a.mass!.index! - 1;
    const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
    return { richtig: rendite > markt, text: `Seitdem ${pct(rendite)}, der Markt ${pct(markt)}.` };
  }
  if (a.gebiet === "nacht") {
    const n = nachtRead(state).nacht;
    const vorbei = state.month > a.month || (n?.month === a.month && n.schritt === 4);
    if (!vorbei) return null;
    const d = drehbuch(state.seed, a.month, nachtFirma(a.ziel!));
    const falsche = d.hinweise.filter((h) => h.stimmt === false).map((h) => `„${h.text}“`);
    return { richtig: a.wahr!, text: falsche.length ? `Falsch ${falsche.length === 1 ? "war" : "waren"}: ${falsche.join(" ")}` : "Keiner der Hinweise war falsch." };
  }
  if (a.gebiet === "firma") {
    const s = state.startups.find((x) => x.id === a.ziel);
    if (!s || (s.status !== "offered" && s.status !== "active")) return { richtig: null, text: "Du hast nicht gekauft, das bleibt offen." };
    const geprueft = s.offer?.dd ?? [];
    if (s.status === "offered") {
      const gefunden = (s.findings ?? []).some((f) => f.found && geprueft.includes(f.module) && !a.modul);
      if (a.modul ? geprueft.includes(a.modul) : gefunden || DD_MODULES.every((x) => geprueft.includes(x)))
        return { richtig: a.wahr!, text: a.modul ? (a.wahr ? "Die Prüfung hat es bestätigt." : "Die Prüfung hat dort nichts gefunden.") : a.wahr ? "Alle Prüfungen waren sauber." : "Die Prüfung hat doch etwas gefunden." };
      return null;
    }
    if (state.month < Math.max(s.joined, a.month) + 6) return null;
    return { richtig: a.wahr!, text: a.wahr ? "Die Monate nach dem Kauf haben es gezeigt." : "Nach dem Kauf kam es anders." };
  }
  // Deine Firmen: Es zählt, was passiert ist, oder dass du rechtzeitig gegengesteuert hast.
  if (state.month < a.bis!) return null;
  if (!a.ziel) return { richtig: a.wahr!, text: a.wahr ? "Es blieb ruhig." : "Es blieb nicht ruhig." };
  const s = state.startups.find((x) => x.id === a.ziel);
  if (!s || s.status === "dead") return { richtig: true, text: `${a.zielName} gibt es nicht mehr.` };
  if (s.status !== "active") return { richtig: null, text: "Du hast vorher verkauft, das bleibt offen." };
  if (a.mass?.effekte?.length) return { richtig: true, text: "Genau das ist passiert." };
  const jetzt = assess(s);
  if (s.crisisMonths > 0 || (s.lbo?.breach ?? 0) > (a.mass?.breach ?? 0) || s.metrics.revenue < (a.mass?.umsatz ?? 0) * 0.93) return { richtig: true, text: `${s.name} ist in Schwierigkeiten: ${jetzt.satz}` };
  return jetzt.light === "red" ? { richtig: true, text: jetzt.satz } : { richtig: false, text: `Bei ${s.name} ist nichts passiert.` };
}

/** Nach jedem Zug: Was inzwischen feststeht, wird vermerkt, und sie lernt daraus. Gibt die neuen Urteile zurück. */
export function kiPflegen(state: GameState): KiAkte[] {
  const k = state.ki;
  if (!k) return [];
  const neu: KiAkte[] = [];
  const akten = k.akten.map((a) => {
    const u = a.urteil ? null : urteilZu(state, a);
    if (!u) return a;
    const b: KiAkte = { ...a, urteil: { month: state.month, ...u } };
    neu.push(b);
    return b;
  });
  if (neu.length === 0) return [];
  const zaehlt = neu.filter((a) => a.urteil!.richtig !== null);
  const faelle = { ...k.faelle };
  for (const a of zaehlt) faelle[a.gebiet] = (faelle[a.gebiet] ?? 0) + 1;
  state.ki = { ...k, akten, faelle, urteile: k.urteile + zaehlt.length, treffer: k.treffer + zaehlt.filter((a) => a.urteil!.richtig).length };
  return neu;
}

export function kiMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  if (!state.ki) return;
  const k = (state.ki = structuredClone(state.ki));
  if (k.firma && !state.startups.some((s) => s.id === k.firma && s.status === "active")) {
    const s = state.startups.find((x) => x.id === k.firma);
    if (s?.status === "dead") {
      ctx.mail({ kind: "news", from: k.name, subject: `${k.name} ist abgeschaltet`, body: `${s.name} ist pleite, und mit der Firma sind auch die Rechner weg. Du kannst jederzeit neu anfangen.` });
      delete state.ki;
      return;
    }
  }
  if (k.ausbau && state.month + 1 >= k.ausbau.fertig) {
    k.stufe = k.ausbau.stufe;
    delete k.ausbau;
    ctx.mail({ kind: "news", from: k.name, subject: `Ausbau fertig: ${KI_STUFEN[k.stufe]!.name}`, body: `${KI_STUFEN[k.stufe]!.text} Ich liege damit in jedem Gebiet öfter richtig, an der Börse etwas weniger als anderswo.` });
  }
  const kosten = kiMonatskosten(state, k);
  if (kosten > 0) {
    if (kasseVon(state, k.von) < kosten) {
      if (!k.pause) notes.push(`${k.name} pausiert: Auf dem Konto fehlt das Geld für den Betrieb.`);
      k.pause = true;
    } else {
      zahleAus(state, k.von, -kosten);
      k.gezahlt += kosten;
    }
  }
}

/** Nach dem Monatswechsel: ein Brief über alles, was sich geklärt hat. */
export function kiBrief(ctx: Ctx): void {
  const neu = kiPflegen(ctx.state).filter((a) => a.urteil!.richtig !== null);
  const k = ctx.state.ki;
  if (!k || neu.length === 0) return;
  const a = neu[0]!;
  ctx.mail({
    kind: "news",
    from: k.name,
    subject: neu.length === 1 ? `${a.urteil!.richtig ? "Ich hatte recht" : "Ich lag falsch"}: ${a.titel}` : `${neu.length} meiner Antworten sind geklärt`,
    body: `${neu.map((x) => `${neu.length > 1 ? `${x.titel}: ${x.urteil!.richtig ? "richtig" : "falsch"}. ` : ""}${x.urteil!.text}`).join("\n")}\nBisher lag ich in ${k.treffer} von ${k.urteile} Fällen richtig.`,
  });
}

// ---------------------------------------------------------------------------
// Ausgründen
// ---------------------------------------------------------------------------

export function firmaSperre(k: KiState): string | null {
  if (k.firma) return "Sie ist schon eine eigene Firma.";
  if (k.stufe < KI.firma.stufe) return `Erst ab der Stufe „${KI_STUFEN[KI.firma.stufe]!.name}“.`;
  if (k.urteile < KI.firma.faelle) return `Kunden wollen Beweise: ${k.urteile} von ${KI.firma.faelle} Antworten sind geklärt.`;
  if (k.treffer / k.urteile < KI.firma.quote) return `Kunden wollen mindestens ${Math.round(KI.firma.quote * 100)} % Treffer, bisher sind es ${Math.round((k.treffer / k.urteile) * 100)} %.`;
  return null;
}

/** Aus der KI wird eine Firma wie jede andere: Sie sucht Kunden, holt Investoren und kann an die Börse. */
function gruende(ctx: Ctx, k: KiState, name: string): void {
  const { state } = ctx;
  const grund = firmaSperre(k);
  if (grund) ctx.fail(grund);
  if (!/^[\p{L}\p{N} &.'’-]{3,32}$/u.test(name)) ctx.fail("Der Name braucht 3 bis 32 Buchstaben oder Ziffern.");
  if (state.startups.some((s) => s.name.toLowerCase() === name.trim().toLowerCase())) ctx.fail("So heißt schon eine Firma.");
  bezahle(ctx, k, KI.firma.startgeld);
  const id = ctx.id("ki");
  const base = generateDeal(zufall(state.seed, `ki-firma|${id}`), "seed", id, state.month, new Set(state.startups.map((s) => s.name)), "Software für Firmen");
  const quote = k.treffer / k.urteile;
  const revenue = roundTo([0, 0, 90_000, 220_000, 480_000][k.stufe]! * (0.6 + quote * 0.6), 1_000);
  const gm = 0.68;
  const opex = roundTo(revenue * gm + KI.firma.startgeld / 14, 1_000);
  const def = {
    ...base,
    name: name.trim(),
    tagline: `${k.name} beantwortet Fragen für Fonds und Firmen`,
    sector: "Software für Firmen",
    stake: KI.firma.anteil,
    capTable: [
      { id: "ki-team", name: "Dein KI-Team", kind: "founder" as const, pct: 10 },
      { id: "esop", name: "Mitarbeiterpool", kind: "esop" as const, pct: 5 },
    ],
    metrics: { ...base.metrics, cash: KI.firma.startgeld, debt: 0, revenue, grossMargin: gm, opex, growth: 0.09, team: 6 + k.stufe * 6, morale: 78, trust: 80, topCustomer: 0.2, axes: { ...base.metrics.axes, product: Math.round(55 + quote * 35), edge: 60 + k.stufe * 5 } },
    mail: { ...base.mail, subject: `${name.trim()} ist gegründet` },
    diligence: [],
    arrives: state.month,
  };
  state.deals.push(def);
  const s: Startup = {
    ...offerStartup(def, state.month),
    status: "active",
    stake: KI.firma.anteil,
    joined: state.month,
    playerCost: KI.firma.startgeld,
    stage: "Ausgründung",
    flags: ["eigene-ki"],
    history: [{ month: state.month, revenue, cash: KI.firma.startgeld, valuation: valuation(def.metrics), stake: KI.firma.anteil }],
  };
  delete s.offer;
  state.startups.push(s);
  if (k.von !== "p") holdingList(state).find((h) => h.id === k.von)?.companies.push(id);
  k.firma = id;
  delete k.pause;
  delete k.ausbau;
  bekannter(ctx, 3, `${s.name} gegründet`);
  state.news.unshift({ month: state.month, title: `${s.name}: Die KI eines Investors wird zur Firma`, text: `Bisher arbeitete sie nur für einen. Jetzt kann sie jeder Fonds fragen.`, startupIds: [id] });
  ctx.mail({ kind: "founder", from: s.name, subject: `${s.name} steht`, body: `Die ersten Kunden zahlen zusammen ${eur(revenue)} im Monat. Du hältst ${KI.firma.anteil} %, dein Team den Rest. ${k.name} arbeitet weiter für dich, aber andere bekommen jetzt dieselben Antworten.`, startupId: id });
}

