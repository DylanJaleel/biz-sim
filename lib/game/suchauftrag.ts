import { holdingsOf } from "./tax";
import { ersparnis, vereint } from "./fusion";
import { mnaRandom, targetDeal } from "./lbo";
import { between, eur, mio, roundTo, times, type Ctx } from "./mna-core";
import type { DdModule } from "./mna-config";
import { BUYOUT_REPUTATION } from "./config";
import { sizeMultiple, annualEbitda } from "./ebitda";
import { controlPct } from "./captable";
import { rang } from "./ruf";
import { strengthOf } from "./team";
import { zahleAus, kasseVon } from "./scout";
import { companyValue } from "./venture";
import { szeneSperre, szeneSuche } from "./szene";
import type { GameState, Startup } from "./types";

// Dein Deal-Team: Du sagst, was du suchst (Branche, Größe, wie gründlich), eine Person aus deinem
// Team geht los. Sie bringt nur vorgeprüfte Firmen und sagt, warum sie passen und was dagegen spricht.

export const AUFTRAG = {
  groesse: {
    klein: { label: "Bis 10 Mio. €", ev: [2_500_000, 10_000_000] },
    mittel: { label: "10 bis 30 Mio. €", ev: [10_000_000, 30_000_000] },
    gross: { label: "30 bis 90 Mio. €", ev: [30_000_000, 90_000_000] },
    riesig: { label: "90 bis 250 Mio. €", ev: [90_000_000, 250_000_000] },
  },
  /** Geld für Berater und Datenbanken: schnell bringt mehr Firmen, gründlich bringt geprüfte. */
  tempo: {
    schnell: { label: "Viele sehen", text: "Oft ein neuer Vorschlag, aber ungeprüft. Die Prüfung machst du.", kosten: 8_000, chance: 0.42, dd: [] as DdModule[] },
    normal: { label: "Vorgeprüft", text: "Die Bücher sind schon geprüft, wenn der Vorschlag kommt.", kosten: 25_000, chance: 0.32, dd: ["financial"] as DdModule[] },
    tief: { label: "Fertig geprüft", text: "Bücher, Verträge und Kunden sind geprüft. Selten, dafür ohne böse Überraschung.", kosten: 60_000, chance: 0.24, dd: ["financial", "legal", "commercial"] as DdModule[] },
  },
  /** Dieser Teil des Preises muss als eigenes Geld da sein, den Rest geben Bank und Verkäufer. */
  eigen: 0.35,
  frist: 2,
} as const;

export type AuftragGroesse = keyof typeof AUFTRAG.groesse;
export type AuftragTempo = keyof typeof AUFTRAG.tempo;
export interface Suchauftrag {
  /** Fehlt bei Familienfirmen. "startup": trifft die Spitze großer Startups (szene.ts). */
  art?: "startup";
  wer: string;
  branche: string | null;
  groesse: AuftragGroesse;
  tempo: AuftragTempo;
  zahlt: string;
  seit: number;
  /** Seit Beginn angesehen, vorgestellt, ausgegeben. */
  gesehen: number;
  gebracht: number;
  kosten: number;
}
export type SuchauftragAction =
  | { type: "suchauftrag"; move: "start"; art?: "startup"; wer: string; branche: string | null; groesse: AuftragGroesse; tempo: AuftragTempo; zahlt: string }
  | { type: "suchauftrag"; move: "stop" };

/** Geld, das du für einen Kauf heute hättest: privat, in den Holdings und im Fonds. */
export function freiesGeld(state: GameState): number {
  const fonds = [state.fund, ...(state.funds?.later ?? [])].reduce((n, f) => n + (f && f.closed === undefined ? f.cash : 0), 0);
  return Math.max(0, state.cash) + holdingsOf(state).reduce((n, h) => n + Math.max(0, h.cash), 0) + fonds;
}

export function auftragSperre(state: GameState): string | null {
  if (rang(state) < BUYOUT_REPUTATION) return `Verkäufer sprechen ab ${BUYOUT_REPUTATION} Ruf mit deinem Team.`;
  if ((state.team ?? []).length === 0) return "Stell zuerst jemanden für dein Team ein. Wer sucht, muss die Inhaber ja besuchen.";
  return null;
}

export function groesseSperre(state: GameState, g: AuftragGroesse): string | null {
  const noetig = AUFTRAG.groesse[g].ev[0] * AUFTRAG.eigen;
  const da = freiesGeld(state);
  return da < noetig ? `Dafür brauchst du etwa ${mio(noetig)} eigenes Geld, frei sind ${mio(da)}.` : null;
}

export function playSuchauftrag(ctx: Ctx, a: SuchauftragAction): void {
  const { state } = ctx;
  if (a.move === "stop") {
    if (!state.suchauftrag) ctx.fail("Dein Team sucht gerade nicht.");
    delete state.suchauftrag;
    return;
  }
  const why = auftragSperre(state) ?? (a.art ? szeneSperre(ctx.worth()) : groesseSperre(state, a.groesse));
  if (why) ctx.fail(why);
  const wer = state.team!.find((m) => m.id === a.wer);
  if (!wer) ctx.fail("Diese Person arbeitet nicht für dich.");
  if (a.zahlt !== "p" && !holdingsOf(state).some((h) => h.id === a.zahlt)) ctx.fail("Diese Holding gibt es nicht.");
  const alt = state.suchauftrag;
  if (!alt) ctx.spend("search", `Suchauftrag für ${wer!.name}`, 1);
  state.suchauftrag = { seit: state.month, gesehen: 0, gebracht: 0, kosten: 0, ...alt, ...(a.art ? { art: a.art } : { art: undefined }), wer: a.wer, branche: a.branche, groesse: a.groesse, tempo: a.tempo, zahlt: a.zahlt };
}

/** Eigene Firmen, zu denen eine andere passt: gleiche Branche, deine Mehrheit. Mit dem Wert, den beide zusammen hätten. */
export function passtZu(state: GameState, s: Startup): { id: string; name: string; spart: number; zusammen: number }[] {
  return state.startups
    .filter((x) => x.id !== s.id && x.status === "active" && !x.corporate && !x.notiert && x.sector === s.sector && (x.metrics.valuedOn === "ebitda") === (s.metrics.valuedOn === "ebitda") && controlPct(x) > 50)
    .map((x) => {
      const [a, b] = companyValue(x) >= companyValue(s) ? [x, s] : [s, x];
      const spart = ersparnis(a, b, "voll");
      const z = vereint({ ...a, stake: a.stake || 100 }, { ...b, stake: b.stake || 100 });
      return { id: x.id, name: x.name, spart: spart * 12, zusammen: companyValue({ ...z, metrics: { ...z.metrics, opex: z.metrics.opex - spart } }) };
    })
    .sort((p, q) => q.zusammen - p.zusammen);
}

/** Warum diese Firma, und was dagegen spricht: nur, was in den Zahlen wirklich steht. */
export function gruendeFuer(state: GameState, s: Startup): { dafuer: string[]; dagegen: string[] } {
  const m = s.metrics;
  const dafuer: string[] = [];
  const dagegen: string[] = [];
  const passt = passtZu(state, s)[0];
  if (passt) dafuer.push(`Passt zu ${passt.name}: gleiche Branche, zusammengelegt etwa ${mio(passt.spart)} weniger Kosten im Jahr.`);
  const regel = sizeMultiple(annualEbitda(m));
  const preis = s.offer?.multiple ?? regel;
  if (preis <= regel * 0.98) dafuer.push(`Der Preis liegt bei ${times(preis)} des Jahresgewinns, üblich sind ${times(Math.round(regel * 10) / 10)}.`);
  if (preis >= regel * 1.08) dagegen.push(`Teuer: ${times(preis)} des Jahresgewinns, üblich sind ${times(Math.round(regel * 10) / 10)}.`);
  const kunde = `${Math.round(m.topCustomer * 100)} %`;
  if (m.topCustomer <= 0.2) dafuer.push(`Kein Klumpen: Der größte Kunde bringt nur ${kunde} vom Umsatz.`);
  if (m.topCustomer >= 0.35) dagegen.push(`Ein einziger Kunde bringt ${kunde} vom Umsatz.`);
  const jahr = (1 + m.growth) ** 12 - 1;
  const wachstum = `${Math.abs(jahr * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
  if (jahr >= 0.02) dafuer.push(`Der Umsatz wächst um ${wachstum} im Jahr.`);
  if (jahr <= -0.01) dagegen.push(`Der Umsatz schrumpft um ${wachstum} im Jahr.`);
  const marge = annualEbitda(m) / Math.max(1, m.revenue * 12);
  if (marge >= 0.14) dafuer.push(`Verdient gut: ${Math.round(marge * 100)} % vom Umsatz bleiben als Gewinn vor Zinsen und Steuern.`);
  if (marge < 0.08) dagegen.push(`Dünne Marge: nur ${Math.round(marge * 100)} % vom Umsatz bleiben übrig.`);
  if (dafuer.length === 0) dafuer.push("Solider Betrieb in der gesuchten Größe, der Inhaber spricht bisher nur mit uns.");
  return { dafuer, dagegen };
}

/** Month start: the team looks around, and now and then brings a company. */
export function auftragMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const a = state.suchauftrag;
  if (!a) return;
  const wer = (state.team ?? []).find((m) => m.id === a.wer);
  if (!wer) {
    delete state.suchauftrag;
    notes.push("Dein Suchauftrag ruht: Die Person, die gesucht hat, arbeitet nicht mehr für dich.");
    return;
  }
  const t = AUFTRAG.tempo[a.tempo];
  if (kasseVon(state, a.zahlt) < t.kosten) {
    notes.push(`Suchauftrag: Für die Berater fehlen ${eur(t.kosten)}. ${wer.name} wartet.`);
    return;
  }
  zahleAus(state, a.zahlt, -t.kosten);
  a.kosten += t.kosten;
  const r = mnaRandom(state, `suchauftrag|${state.month}`);
  a.gesehen += Math.round(between(r, 3, 9));
  if (a.art === "startup") {
    if (state.month === a.seit || r() >= t.chance + 0.15 + strengthOf(wer, "startup") / 400) return;
    if (szeneSuche(ctx, wer.name, r, t.dd.length)) a.gebracht += 1;
    else {
      delete state.suchauftrag;
      notes.push(`${wer.name} hat inzwischen alle großen Startups getroffen. Der Suchauftrag ist beendet.`);
    }
    return;
  }
  if (state.startups.some((s) => s.status === "offered" && s.offer?.source === "team")) return;
  const staerke = strengthOf(wer, "mittelstand");
  if (state.month > a.seit && r() < t.chance + staerke / 400) {
    const [lo, hi] = AUFTRAG.groesse[a.groesse].ev;
    const top = Math.max(lo * 1.1, Math.min(hi, freiesGeld(state) / AUFTRAG.eigen));
    const deal = targetDeal(ctx, r, { ev: roundTo(between(r, lo, top), 100_000), source: "team", from: wer.name, ...(a.branche ? { sector: a.branche } : {}) });
    const s = state.startups.find((x) => x.id === deal.id)!;
    for (const f of s.findings ?? []) if (t.dd.includes(f.module)) f.found = true;
    s.offer = { ...s.offer!, dd: [...t.dd], expires: state.month + AUFTRAG.frist };
    a.gebracht += 1;
    const g = gruendeFuer(state, s);
    const mail = state.mails.find((m) => m.startupId === s.id);
    if (mail) mail.body = `${g.dafuer.join(" ")}${g.dagegen.length > 0 ? ` Dagegen spricht: ${g.dagegen.join(" ")}` : ""} ${mail.body}`;
    return;
  }
  if ((state.month - a.seit) % 3 === 0 && state.month > a.seit)
    ctx.mail({
      kind: "deal",
      from: `${wer.name}, Deal-Team`,
      subject: "Suchauftrag: noch nichts, das ich dir zeigen will",
      body: `Bisher habe ich ${a.gesehen} Firmen angesehen und ${a.gebracht === 0 ? "keine" : a.gebracht === 1 ? "eine" : a.gebracht} vorgestellt. Zuletzt war ${pickGrund(r)}. ${a.branche ? `Wenn du die Branche ${a.branche} öffnest, finde ich schneller etwas.` : "Ich bleibe dran."}`,
    });
}

const pickGrund = (r: () => number) =>
  ["das meiste zu teuer oder schon vergeben", "bei den guten Betrieben die Familie noch nicht so weit", "bei zwei Firmen fast der ganze Umsatz an einem Kunden", "bei der besten ein Neffe schneller, der doch übernimmt"][Math.floor(r() * 4) % 4]!;

export interface AuftragView {
  sperre: string | null;
  /** Warum dein Team noch keine großen Startups suchen kann. */
  startupSperre: string | null;
  laeuft?: Suchauftrag & { name: string; monat: number };
  leute: { id: string; name: string; staerke: number; startup: number }[];
  groessen: { id: AuftragGroesse; label: string; sperre: string | null }[];
  tempi: { id: AuftragTempo; label: string; text: string; kosten: number }[];
  zahler: { id: string; name: string; cash: number }[];
}

export function auftragView(state: GameState, worth: number): AuftragView {
  const a = state.suchauftrag;
  const holdings = holdingsOf(state);
  const name = a && (state.team ?? []).find((m) => m.id === a.wer)?.name;
  return {
    sperre: auftragSperre(state),
    startupSperre: szeneSperre(worth),
    ...(a && name ? { laeuft: { ...a, name, monat: AUFTRAG.tempo[a.tempo].kosten } } : {}),
    leute: (state.team ?? []).map((m) => ({ id: m.id, name: m.name, staerke: strengthOf(m, "mittelstand"), startup: strengthOf(m, "startup") })).sort((p, q) => q.staerke - p.staerke),
    groessen: (Object.keys(AUFTRAG.groesse) as AuftragGroesse[]).map((id) => ({ id, label: AUFTRAG.groesse[id].label, sperre: groesseSperre(state, id) })),
    tempi: (Object.keys(AUFTRAG.tempo) as AuftragTempo[]).map((id) => ({ id, label: AUFTRAG.tempo[id].label, text: AUFTRAG.tempo[id].text, kosten: AUFTRAG.tempo[id].kosten })),
    zahler: [{ id: "p", name: "Du privat", cash: Math.floor(state.cash) }, ...holdings.map((h) => ({ id: h.id, name: h.name, cash: Math.floor(h.cash) }))],
  };
}
