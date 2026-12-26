import { ABENDE, abende, abendeFrei, homeRead } from "./home-life";
import { meldeKurs, zufall } from "./boerse";
import { kalenderMonat } from "./config";
import { depotErgebnis, kontoVon, kreditRahmen } from "./depotbank";
import { listedOf, listedPrice } from "./market";
import type { Ctx } from "./mna-core";
import { AUSBLICK, ERWARTUNG, HINWEISE, KLEINGEDRUCKT, NACHT_FIRMEN, type NachtFirma } from "./nachtboerse-texte";
import { holdingsOf } from "./tax";
import type { GameState } from "./types";

// Nachtbörse: In den Berichtswochen legen abends nach Börsenschluss in New York große Firmen ihre Zahlen vor.
// Wer mag, setzt sich an den Schreibtisch und handelt mit. Alles steht vorher fest (Zufall aus dem Spielstand):
// Die Hinweise stimmen meistens, das Kleingedruckte verrät die Fragerunde. Es ist freiwillig: Wer schläft, verpasst
// nichts, wer nur zusieht, zahlt nichts.

export const NACHT = {
  /** Ab diesem Vermögen macht die Bank mit. */
  ab: 5_000_000,
  /** Einsatz als Anteil am Vermögen: klein, mittel, groß. */
  einsatz: [0.005, 0.015, 0.03] as const,
  hebel: [1, 4, 10] as const,
  /** Kosten je Seite, bezogen auf den gehebelten Betrag. */
  kosten: 0.004,
  /** Wie oft ein Hinweis stimmt. */
  hinweis: 0.62,
  /** Wie oft die Fragerunde das Kleingedruckte bestätigt. */
  frage: 0.72,
  /** Kursstände je Abschnitt. */
  takte: 48,
  firmen: 3,
};

/** Januar, Februar, April, Mai, Juli, August, Oktober, November. */
export const istBerichtszeit = (month: number) => kalenderMonat(month) % 3 !== 0;
export function naechsteBerichtszeit(month: number): number {
  let m = month + 1;
  while (!istBerichtszeit(m)) m += 1;
  return m;
}

export type Richtung = 1 | -1;
export interface Position {
  owner: string;
  einsatz: number;
  hebel: number;
  richtung: Richtung;
  /** Abschnitt und Takt des Einstiegs. */
  ab: [number, number];
}
export interface Handel extends Position {
  bis: [number, number];
  gewinn: number;
  /** Der Kurs lief so weit dagegen, dass der ganze Einsatz weg war. */
  aus?: boolean;
}
export interface Nacht {
  month: number;
  firma: string;
  /** 0 vor den Zahlen, 1 Zahlen, 2 Ausblick, 3 Fragerunde, 4 vorbei. */
  schritt: 0 | 1 | 2 | 3 | 4;
  position?: Position;
  handel: Handel[];
  /** Was am nächsten Morgen in Europa passiert ist. */
  europa?: { id: string; name: string; pct: number }[];
}
export interface NachtState {
  nacht?: Nacht;
  /** Letzter Kurs je Firma. */
  kurse: Record<string, number>;
  naechte: number;
  gewonnen: number;
  summe: number;
  beste: number;
}

export type NachtAction =
  | { type: "nacht"; move: "start"; firma: string }
  | { type: "nacht"; move: "rein"; takt: number; richtung: Richtung; einsatz: 0 | 1 | 2; hebel: 1 | 4 | 10; owner: string }
  | { type: "nacht"; move: "raus"; takt: number }
  | { type: "nacht"; move: "weiter" }
  | { type: "nacht"; move: "ende" };

export const nachtRead = (state: Pick<GameState, "nachtboerse">): NachtState => state.nachtboerse ?? { kurse: {}, naechte: 0, gewonnen: 0, summe: 0, beste: 0 };
export const nachtFirma = (id: string): NachtFirma => NACHT_FIRMEN.find((f) => f.id === id)!;
export const kursVor = (state: GameState, f: NachtFirma): number => nachtRead(state).kurse[f.id] ?? f.kurs0;

/** Drei Firmen berichten in diesem Monat, im zweiten Monat des Quartals sind es drei andere. */
export function nachtFirmen(state: GameState): NachtFirma[] {
  if (!istBerichtszeit(state.month)) return [];
  const r = zufall(state.seed, `nacht-wahl|${Math.floor(state.month / 3)}`);
  const alle = NACHT_FIRMEN.map((f) => ({ f, w: r() })).sort((a, b) => a.w - b.w).map((x) => x.f);
  const zweite = kalenderMonat(state.month) % 3 === 2;
  return alle.slice(zweite ? NACHT.firmen : 0, zweite ? NACHT.firmen * 2 : NACHT.firmen);
}

const vorzeichen = (r: () => number, p: number): Richtung => (r() < p ? 1 : -1);

/** Alles, was in dieser Nacht passieren wird. */
export function drehbuch(seed: number, month: number, f: NachtFirma) {
  const r = zufall(seed, `nacht|${month}|${f.id}`);
  const zahlen = vorzeichen(r, 0.5);
  const ausblick = (r() < 0.2 ? 0 : vorzeichen(r, 0.5)) as -1 | 0 | 1;
  const erwartung = r() < 0.3 ? "hoch" : r() < 0.43 ? "tief" : "normal";
  const klein = KLEINGEDRUCKT[Math.floor(r() * KLEINGEDRUCKT.length)]!;
  const wirkt = klein.ton === 0 ? 0 : r() < NACHT.frage ? klein.ton : -klein.ton;
  // Drei Hinweise, mindestens einer zum Ausblick und einer zu den Zahlen.
  const passend = HINWEISE.filter((h) => f.ware || !h.ware).map((h) => ({ h, w: r() })).sort((a, b) => a.w - b.w).map((x) => x.h);
  const wahl = [passend.find((h) => h.sagt === "ausblick")!, passend.find((h) => h.sagt === "zahlen")!];
  wahl.push(passend.find((h) => !wahl.includes(h))!);
  const hinweise = wahl.map((h) => {
    const wahr = h.sagt === "zahlen" ? zahlen : ausblick === 0 ? vorzeichen(r, 0.5) : ausblick;
    const ton = r() < NACHT.hinweis ? wahr : -wahr;
    return { sagt: h.sagt, ton: ton as Richtung, text: (ton === 1 ? h.gut : h.schlecht).replace("{p}", f.produkt), stimmt: h.sagt === "ausblick" && ausblick === 0 ? null : ton === wahr };
  });
  const erw = erwartung === "hoch" ? -1 : erwartung === "tief" ? 1 : 0;
  const rausch = () => (r() + r() + r() - 1.5) * 0.36;
  const sprung = [0, zahlen * 0.5 + erw * 0.22 + rausch(), ausblick * 0.72 + rausch(), wirkt * 0.34 + rausch() * 0.7].map((x) => x * f.spanne);
  const kurven = sprung.map((ziel) => {
    // Der Sprung kommt sofort und schießt meist über, danach sucht der Kurs seinen Platz.
    const ueber = 0.75 + r() * 0.7;
    const s: number[] = [0];
    let wackel = 0;
    for (let i = 1; i < NACHT.takte; i++) {
      const t = i / (NACHT.takte - 1);
      const weg = i < 3 ? 0 : ziel * (1 + (ueber - 1) * Math.exp(-t * 5) + (i === 3 ? -0.35 : 0));
      wackel = wackel * 0.82 + (r() - 0.5) * f.spanne * 0.075;
      s.push(weg + wackel * (1 - t ** 6));
    }
    s[NACHT.takte - 1] = ziel;
    return s;
  });
  return { zahlen, ausblick, erwartung: erwartung as keyof typeof ERWARTUNG, klein, wirkt, hinweise, sprung, kurven, r };
}

/** Kurs in Anteilen des Startkurses, am Takt eines Abschnitts. */
export function kursAn(d: ReturnType<typeof drehbuch>, schritt: number, takt: number): number {
  const vor = d.sprung.slice(0, schritt).reduce((a, b) => a + b, 0);
  return 1 + vor + d.kurven[Math.min(3, schritt)]![Math.max(0, Math.min(NACHT.takte - 1, takt))]!;
}

/** Ergebnis einer Position bis zu einem Zeitpunkt; ist der Einsatz unterwegs aufgebraucht, endet sie dort. */
export function ergebnis(d: ReturnType<typeof drehbuch>, p: Position, bis: [number, number]): { gewinn: number; aus: boolean; bis: [number, number] } {
  const ein = kursAn(d, ...p.ab);
  const wert = (k: number) => p.einsatz * p.hebel * (p.richtung * (k / ein - 1) - 2 * NACHT.kosten);
  let [s, t] = p.ab;
  for (;;) {
    if (wert(kursAn(d, s, t)) <= -p.einsatz) return { gewinn: -p.einsatz, aus: true, bis: [s, t] };
    if (s > bis[0] || (s === bis[0] && t >= bis[1])) break;
    t += 1;
    if (t >= NACHT.takte) [s, t] = [s + 1, 0];
  }
  return { gewinn: Math.round(wert(kursAn(d, ...bis))), aus: false, bis };
}

/** Runde Beträge, die zu deinem Vermögen passen. */
export function einsaetze(worth: number): number[] {
  return NACHT.einsatz.map((q) => {
    const x = worth * q;
    const s = 10 ** Math.max(3, Math.floor(Math.log10(x)) - 1) * 5;
    return Math.max(25_000, Math.round(x / s) * s);
  });
}

/** Was die Bank als Sicherheit gelten lässt: das Konto und die Hälfte dessen, was sie auf das Depot noch leihen würde. */
export function sicherheit(state: GameState, owner: string): number {
  const frei = Math.max(0, kreditRahmen(state, owner) - (state.market.kredit?.[owner]?.balance ?? 0));
  return Math.max(0, kontoVon(state, owner)) + frei / 2;
}

export function nachtSperre(state: GameState, worth: number): string | null {
  if (worth < NACHT.ab && nachtRead(state).naechte === 0) return `Die Bank lässt dich ab ${(NACHT.ab / 1e6).toLocaleString("de-DE")} Mio. € Vermögen mithandeln.`;
  if (!istBerichtszeit(state.month)) return "In diesem Monat legt in New York niemand Zahlen vor.";
  if (nachtRead(state).nacht?.month === state.month) return "Du hast diesen Monat schon mitgehandelt.";
  if (homeRead(state).dinner) return "Deine Gäste sitzen noch am Tisch.";
  if (abendeFrei(state) < 1) return `Deine ${ABENDE} Abende sind diesen Monat verplant.`;
  return null;
}

function schliesse(ctx: Ctx, n: Nacht, d: ReturnType<typeof drehbuch>, takt: number): void {
  const p = n.position;
  if (!p) return;
  const e = ergebnis(d, p, [Math.min(3, n.schritt), takt]);
  n.handel.push({ ...p, bis: e.bis, gewinn: e.gewinn, ...(e.aus ? { aus: true } : {}) });
  delete n.position;
  depotErgebnis(ctx.state, p.owner, e.gewinn);
}

function vorbei(ctx: Ctx, ns: NachtState, n: Nacht, d: ReturnType<typeof drehbuch>, f: NachtFirma): void {
  const { state } = ctx;
  schliesse(ctx, n, d, NACHT.takte - 1);
  n.schritt = 4;
  const ende = kursAn(d, 3, NACHT.takte - 1);
  ns.kurse = { ...ns.kurse, [f.id]: Math.round(kursVor(state, f) * ende * 100) / 100 };
  // Am Morgen zieht Europa nach: ein Teil der Bewegung, je Aktie verschieden.
  const m = state.market;
  const r = zufall(state.seed, `nacht-europa|${n.month}|${f.id}`);
  n.europa = f.europa.flatMap((id) => {
    const l = listedOf(id, m);
    if (!l || m.weg?.includes(id)) return [];
    const pct = Math.max(-0.12, Math.min(0.12, (ende - 1) * (0.28 + r() * 0.2)));
    m.listed = { ...(m.listed ?? {}), [id]: Math.max(1, Math.round(listedPrice(m, id) * (1 + pct) * 100) / 100) };
    const richtung = pct >= 0 ? "zieht mit" : "fällt mit";
    meldeKurs(m, { month: n.month, id, art: "ereignis", titel: `${l.name} ${richtung}`, text: `${f.name} hat in New York ${ende >= 1 ? "überzeugt" : "enttäuscht"}. Am Morgen danach bewegt sich auch ${l.sector} in Europa.`, sprung: pct });
    return [{ id, name: l.name, pct }];
  });
  if (n.handel.length === 0) return;
  const summe = n.handel.reduce((s, h) => s + h.gewinn, 0);
  ns.naechte += 1;
  ns.summe += summe;
  if (summe > 0) ns.gewonnen += 1;
  ns.beste = Math.max(ns.beste, summe);
}

export function playNacht(ctx: Ctx, a: NachtAction): void {
  const { state } = ctx;
  const ns = (state.nachtboerse ??= { kurse: {}, naechte: 0, gewonnen: 0, summe: 0, beste: 0 });
  if (a.move === "start") {
    const grund = nachtSperre(state, ctx.worth());
    if (grund) ctx.fail(grund);
    const f = nachtFirmen(state).find((x) => x.id === a.firma);
    if (!f) ctx.fail("Diese Firma legt heute Nacht keine Zahlen vor.");
    abende(ctx, 1);
    ns.nacht = { month: state.month, firma: f!.id, schritt: 0, handel: [] };
    return;
  }
  const n = ns.nacht;
  if (!n || n.month !== state.month || n.schritt === 4) return ctx.fail("Heute Nacht läuft nichts mehr.");
  const f = nachtFirma(n.firma);
  const d = drehbuch(state.seed, n.month, f);
  // Ist der Einsatz unterwegs aufgebraucht, hat die Bank schon geschlossen.
  const takt = "takt" in a ? Math.max(0, Math.min(NACHT.takte - 1, a.takt)) : NACHT.takte - 1;
  if (a.move === "rein") {
    if (n.position) ctx.fail("Du bist schon drin. Steig erst aus.");
    if (n.handel.length >= 4) ctx.fail("Vier Geschäfte in einer Nacht sind genug.");
    if (a.owner !== "p" && !holdingsOf(state).some((h) => h.id === a.owner)) ctx.fail("Diese Holding gibt es nicht.");
    const einsatz = einsaetze(ctx.worth())[a.einsatz]!;
    if (sicherheit(state, a.owner) < einsatz) ctx.fail("Dafür reichen Konto und Depot nicht als Sicherheit.");
    n.position = { owner: a.owner, einsatz, hebel: a.hebel, richtung: a.richtung, ab: [n.schritt, takt] };
    return;
  }
  if (a.move === "raus") {
    if (!n.position) ctx.fail("Du hast gerade nichts laufen.");
    if (n.position!.ab[0] === n.schritt && takt < n.position!.ab[1]) ctx.fail("So schnell geht es nicht.");
    return schliesse(ctx, n, d, takt);
  }
  if (a.move === "weiter" && n.schritt < 3) {
    if (n.position && ergebnis(d, n.position, [n.schritt, takt]).aus) schliesse(ctx, n, d, takt);
    n.schritt = (n.schritt + 1) as Nacht["schritt"];
    return;
  }
  vorbei(ctx, ns, n, d, f);
}

/** Wer mitten in der Nacht den Monat abschließt, steigt zum letzten Kurs aus. */
export function nachtMonat(ctx: Ctx): void {
  const ns = ctx.state.nachtboerse;
  const n = ns?.nacht;
  if (!ns || !n) return;
  if (n.schritt !== 4) {
    const f = nachtFirma(n.firma);
    vorbei(ctx, ns, n, drehbuch(ctx.state.seed, n.month, f), f);
  }
}

export const ausblickText = (d: ReturnType<typeof drehbuch>, month: number) => {
  const l = d.ausblick > 0 ? AUSBLICK.gut : d.ausblick < 0 ? AUSBLICK.schlecht : AUSBLICK.mittel;
  return l[month % l.length]!;
};
export const erwartungText = (d: ReturnType<typeof drehbuch>) => ERWARTUNG[d.erwartung];
