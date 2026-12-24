import { fluss } from "./fluss";
import { figurFuer } from "./faelle";
import type { Fall, Wirkung } from "./fall-regeln";
import { mnaRandom } from "./lbo";
import { LUX_FAELLE } from "./luxemburg-faelle";
import { LUX_LEITUNG, LUX_REGELN, nachweisWort, type LuxAnlass, type LuxLeitung, type LuxSitz } from "./luxemburg-regeln";
import { eur, type Ctx } from "./mna-core";
import { abroadOf, addEinlage, holdingList, holdingsOf, taxOf, taxYearOf } from "./tax";
import type { HoldingCo } from "./tax-types";
import type { GameState, Gig } from "./types";

// Die Luxemburger Holding zum Anfassen: Wer dort die Geschäfte führt, wie gut sich das belegen
// lässt, und die zwei Termine, zu denen du selbst fährst. Die Steuer rechnet tax.ts über `substance`.

const CHEFS: Record<LuxLeitung, { name: string; female: boolean }[]> = {
  treuhand: [{ name: "Luc Weyland", female: false }, { name: "Martine Schroeder", female: true }],
  vorort: [{ name: "Camille Reuter", female: true }, { name: "Yves Kremer", female: false }],
  senior: [{ name: "Henri de Waha", female: false }, { name: "Colette Bodson", female: true }],
};

const klemm = (n: number) => Math.min(100, Math.max(0, n));

/** Der Sitz mit allen Angaben; ältere Spielstände hatten nur „mit Substanz“. */
export function sitzOf(h: HoldingCo): Required<Pick<LuxSitz, "substance" | "leitung" | "chef" | "nachweis" | "gespart" | "seit">> & LuxSitz {
  const l = h.lux!;
  return { ...l, leitung: l.leitung ?? "vorort", chef: l.chef ?? CHEFS.vorort[0]!, nachweis: l.nachweis ?? 55, gespart: l.gespart ?? 0, seit: l.seit ?? 0 };
}

/** Was Büro und Geschäftsführung im Monat kosten. */
export const luxKosten = (h: HoldingCo) => (h.lux?.substance ? LUX_LEITUNG[h.lux.leitung ?? "vorort"].monat : 0);

export type LuxAction = { type: "luxemburg"; move: "leitung"; holdingId: string; wer: LuxLeitung } | { type: "luxemburg"; move: "aufgeben"; holdingId: string };

const schreibe = (l: LuxSitz, month: number, text: string) => (l.log = [...(l.log ?? []), { month, text }].slice(-12));

export function playLux(ctx: Ctx, a: LuxAction): void {
  const { state } = ctx;
  const h = holdingList(state).find((x) => x.id === a.holdingId && x.lux) ?? ctx.fail("Diese Holding sitzt nicht in Luxemburg.");
  if (a.move === "aufgeben") {
    if (h.lux!.anlass?.art === "pruefung") return ctx.fail("Während einer Prüfung kannst du das Büro nicht schließen.");
    beende(state, h.lux!);
    h.lux = { substance: false, war: h.lux!.war, log: h.lux!.log, geprueft: h.lux!.geprueft };
    schreibe(h.lux, state.month, "Büro geschlossen. Ab jetzt zählen die Erträge wieder zu deinen.");
    return;
  }
  const neu = LUX_LEITUNG[a.wer];
  if (h.lux!.substance && sitzOf(h).leitung === a.wer) return ctx.fail("So ist es schon.");
  if (h.lux!.anlass) return ctx.fail("Erst muss der Termin in Luxemburg vorbei sein.");
  const kosten = neu.monat * 2;
  if (h.cash + Math.max(0, state.cash) < kosten) return ctx.fail(`Einrichten und Suche kosten ${eur(kosten)}.`);
  zahle(state, h, kosten);
  const vorher = h.lux!.substance ? sitzOf(h).nachweis : 20;
  const wahl = CHEFS[a.wer];
  // Wer wechselt, fängt nicht bei null an, verliert aber Akten und Gesichter.
  h.lux = { ...h.lux, substance: true, leitung: a.wer, chef: wahl[Math.floor(mnaRandom(state, `lux|${h.id}|${state.month}`)() * wahl.length)]!, nachweis: Math.round(Math.min(vorher, 60)), gespart: h.lux!.gespart ?? 0, seit: h.lux!.substance ? sitzOf(h).seit : state.month };
  schreibe(h.lux, state.month, `${h.lux.chef!.name} übernimmt (${neu.name}).`);
  ctx.lesson("hinzurechnung");
}

/** Die Holding zahlt; was ihr fehlt, legst du ein. */
function zahle(state: GameState, h: HoldingCo, betrag: number): void {
  const fehlt = Math.max(0, betrag - Math.max(0, h.cash));
  h.cash -= betrag - fehlt;
  if (fehlt > 0) {
    state.cash -= fehlt;
    addEinlage(state, h, fehlt);
    fluss(state, "p", h.id, fehlt, "Zuschuss für Luxemburg");
  }
}

function beende(state: GameState, l: LuxSitz): void {
  const gig = state.gigs.find((g) => g.id === l.anlass?.gigId);
  if (gig?.status === "offered") gig.status = "expired";
  delete l.anlass;
}

const TERMIN: Record<LuxAnlass, { titel: string; text: string }> = {
  versammlung: { titel: "Versammlung in Luxemburg", text: "Alle zwei Jahre müssen die Gesellschafter dort tagen, und zwar wirklich." },
  pruefung: { titel: "Steuerprüfung in Luxemburg", text: "Das Finanzamt will sehen, ob dort jemand entscheidet oder nur unterschreibt." },
};

function rufe(ctx: Ctx, h: HoldingCo, art: LuxAnlass): void {
  const { state } = ctx;
  const l = h.lux!;
  const s = sitzOf(h);
  const gig: Gig = { id: ctx.id("g"), month: state.month, kind: "board", client: h.name, title: TERMIN[art].titel, text: TERMIN[art].text, days: 1, fee: 0, status: "offered", city: "luxemburg", lux: h.id };
  state.gigs.push(gig);
  l.anlass = { art, gigId: gig.id, month: state.month };
  ctx.mail({
    kind: "system",
    from: art === "pruefung" ? "Finanzamt" : `${s.chef.name}, ${h.name}`,
    subject: art === "pruefung" ? `${h.name}: Wir prüfen den Sitz in Luxemburg` : `Versammlung in Luxemburg: Kommen Sie?`,
    body:
      art === "pruefung"
        ? `Seit der letzten Prüfung hat ${h.name} durch den Sitz in Luxemburg ${eur(s.gespart)} Steuern gespart. Das ist erlaubt, wenn dort wirklich entschieden wird. Genau das sehen wir uns diesen Monat an. Erkennen wir den Sitz nicht an, sind die ${eur(s.gespart)} mit Zinsen nachzuzahlen.\n\nKommen Sie nicht, spricht ${s.chef.name} allein mit uns.`
        : `Die letzte Versammlung liegt zwei Jahre zurück. Wenn das Finanzamt fragt, zählt, ob Sie hier waren und was wir beschlossen haben.\n\nDer Termin gilt nur in diesem Monat.${LUX_LEITUNG[s.leitung].ohneDich === 0 ? " Schaffen Sie es nicht, halte ich die Versammlung mit Vollmacht ab." : ""}`,
    standortId: h.id,
  });
}

/** Das Ergebnis der Prüfung nach dem heutigen Stand. */
function urteil(ctx: Ctx, h: HoldingCo): void {
  const { state } = ctx;
  const l = h.lux!;
  const s = sitzOf(h);
  l.geprueft = state.month;
  l.gespart = 0;
  if (s.nachweis >= LUX_REGELN.haelt) {
    schreibe(l, state.month, `Prüfung bestanden, ${eur(s.gespart)} Ersparnis bleiben dir.`);
    ctx.mail({ kind: "system", from: "Finanzamt", subject: `${h.name}: Sitz anerkannt`, body: `Wir erkennen an, dass die Geschäfte von ${h.name} in Luxemburg geführt werden. Die ${eur(s.gespart)}, die der Sitz seit der letzten Prüfung gespart hat, bleiben Ihnen. In den nächsten drei Jahren kommen wir nicht wieder.`, standortId: h.id });
    return;
  }
  const betrag = Math.round(s.gespart * (1 + LUX_REGELN.zins));
  taxOf(state).debts.push({ id: ctx.id("st"), subject: "p", kind: "audit", year: taxYearOf(state.month), amount: betrag, open: betrag, surcharge: 0, due: state.month + 1 });
  ctx.reputation(-LUX_REGELN.ruf);
  h.lux = { substance: false, war: l.war, log: l.log, geprueft: state.month };
  schreibe(h.lux, state.month, `Prüfung nicht bestanden: ${eur(betrag)} Nachzahlung.`);
  ctx.mail({
    kind: "system",
    from: "Finanzamt",
    subject: `${h.name}: Sitz nicht anerkannt`,
    body: `Die Entscheidungen von ${h.name} fallen nach unserem Eindruck nicht in Luxemburg. Die gesparten ${eur(s.gespart)} sind mit Zinsen nachzuzahlen, zusammen ${eur(betrag)}, fällig nächsten Monat.\n\n${s.chef.name} hat das Amt niedergelegt. Bis Sie dort neu anfangen, zählen die Erträge der Holding zu Ihren eigenen.`,
    standortId: h.id,
  });
}

/** Zu Monatsbeginn, nachdem die neuen Aufträge stehen. */
export function luxMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const month = state.month;
  for (const { id } of holdingsOf(state).filter((x) => x.lux?.substance)) {
    const h = holdingList(state).find((x) => x.id === id)!;
    const l = h.lux!;
    const s = sitzOf(h);
    const art = LUX_LEITUNG[s.leitung];
    // Der Nachweis wandert langsam dorthin, wo die Leitung ihn von selbst hält.
    l.nachweis = s.nachweis + Math.sign(art.ziel - s.nachweis);
    if (l.anlass && l.anlass.month < month) {
      const pruefung = l.anlass.art === "pruefung";
      l.nachweis = klemm(l.nachweis + (pruefung ? Math.min(-4, art.ohneDich) : art.ohneDich));
      beende(state, l);
      if (pruefung) {
        notes.push(`${h.name}: ${s.chef.name} war bei der Prüfung in Luxemburg allein.`);
        urteil(ctx, h);
        continue;
      }
      l.versammlung = month;
      schreibe(l, month, art.ohneDich === 0 ? "Versammlung mit Vollmacht abgehalten." : "Versammlung ohne dich. Das Protokoll ist sehr kurz.");
      if (art.ohneDich < 0) notes.push(`${h.name}: Zur Versammlung in Luxemburg war niemand da.`);
    }
    if (l.anlass) continue;
    if (!abroadOf(state) && s.gespart >= LUX_REGELN.pruefMin && month - s.seit >= LUX_REGELN.pruefAb && month - (l.geprueft ?? -99) >= LUX_REGELN.pruefPause && mnaRandom(state, `luxpruefung|${id}|${month}`)() < LUX_REGELN.pruefChance) rufe(ctx, h, "pruefung");
    else if (month >= (l.versammlung === undefined ? s.seit + LUX_REGELN.erste : l.versammlung + LUX_REGELN.takt)) rufe(ctx, h, "versammlung");
  }
}

/** Der Fall zum Termin: der, der am längsten nicht dran war. */
export function luxFall(state: GameState, gig: Gig): Fall | null {
  const h = holdingsOf(state).find((x) => x.id === gig.lux && x.lux);
  if (!h) return null;
  const s = sitzOf(h);
  const art = s.anlass?.gigId === gig.id ? s.anlass.art : LUX_FAELLE.find((f) => f.id === gig.trip?.fall)?.anlass;
  if (!art) return null;
  const pool = LUX_FAELLE.filter((f) => f.anlass === art);
  const war = s.war ?? [];
  const fall = pool.find((f) => f.id === gig.trip?.fall) ?? [...pool].sort((a, b) => war.lastIndexOf(a.id) - war.lastIndexOf(b.id))[0]!;
  const f = s.chef.female;
  const text = JSON.stringify({ id: fall.id, titel: fall.titel, lage: fall.lage, vorab: fall.vorab, start: fall.start, knoten: fall.knoten })
    .replaceAll("{chef}", s.chef.name)
    .replaceAll("{holding}", h.name)
    .replaceAll("r.l..", "r.l.")
    .replaceAll("{er}", f ? "sie" : "er")
    .replaceAll("{Er}", f ? "Sie" : "Er")
    .replaceAll("{ihm}", f ? "ihr" : "ihm")
    .replaceAll("{ihn}", f ? "sie" : "ihn")
    .replaceAll("{sein}", f ? "ihr" : "sein");
  return { ...(JSON.parse(text) as Omit<Fall, "person" | "kind">), kind: "board", person: fall.person ?? { name: s.chef.name, rolle: `Geschäftsführung ${h.name}`, figur: figurFuer(s.chef.name, f) } };
}

/** Rechnet deinen Termin ab. Nach einer Prüfung fällt sofort das Urteil. */
export function luxBesuch(ctx: Ctx, gig: Gig, wirkungen: readonly Wirkung[], fallId?: string): void {
  const { state } = ctx;
  const h = holdingList(state).find((x) => x.id === gig.lux && x.lux);
  if (!h) return;
  const l = h.lux!;
  const pruefung = l.anlass?.art === "pruefung";
  const plus = Math.round(wirkungen.reduce((a, w) => a + (w.guete ?? 0), 0));
  const kasse = wirkungen.reduce((a, w) => a + (w.kasse ?? 0), 0);
  if (kasse > 0) h.cash += kasse;
  else if (kasse < 0) zahle(state, h, -kasse);
  l.nachweis = klemm(sitzOf(h).nachweis + plus);
  if (fallId) l.war = [...(l.war ?? []).filter((x) => x !== fallId), fallId];
  delete l.anlass;
  if (pruefung) return urteil(ctx, h);
  l.versammlung = state.month;
  schreibe(l, state.month, plus > 8 ? "Versammlung vor Ort, mit echten Beschlüssen." : plus >= 0 ? "Versammlung vor Ort." : "Versammlung vor Ort, aber entschieden hast du allein.");
}

export { nachweisWort };
