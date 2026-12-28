import { lacke, lackKosten, lackVon, type Lack } from "./lack";
import { payConsumption, payerCash, consumptionPayer } from "./consumption";
import { between, eur, pickOf, type Ctx } from "./mna-core";
import { contactRead, personOf } from "./network";
import { hausDef } from "./pe";
import { rang } from "./ruf";
import { SZENE } from "./szene";
import { SZENE_FIRMEN } from "./szene-texte";
import { book, holdingList } from "./tax";
import { OP, trustOf } from "./team";
import { chauffeurCar, garageOf, vehicleOf, type VehicleDef } from "./travel";
import type { GameState } from "./types";
import {
  anlassVon, istVergeben, istWeg, klasseVon, passungFolge, passungVon, PLATZ, plaetzeIn, SELTEN, SERVICE, serviceFaellig, serviceKosten, stehtIn, ueberfuehrung, WERT, zuhause,
  type FuhrparkState, type Parkplatz, type WagenStand,
} from "./wagen-regeln";
import { mnaRandom } from "./lbo";
import { wohnRead } from "./wohnen";

// Der Fuhrpark als Betrieb: Wagen stehen irgendwo, altern, müssen zum Service und helfen nur, wo sie hinpassen.
// Seltene Modelle bekommt man über Umwege, Flugzeuge verdienen am Boden mit, und dein Fahrer hört viel.

export type FuhrparkAction =
  | { type: "fuhrpark"; move: "service" | "holen" | "halle" | "zurueck" | "storno" | "abholen"; id: string }
  /** Den Wagen an einen anderen Ort stellen; "alle" nimmt mit, was dort noch nicht steht und dir selbst zur Verfügung steht. */
  | { type: "fuhrpark"; move: "stellen"; id: string; nach: Parkplatz }
  | { type: "fuhrpark"; move: "team"; id: string; wer: string | null }
  | { type: "fuhrpark"; move: "lack"; id: string; lack: Lack }
  | { type: "fuhrpark"; move: "vermieten"; id: string; an: boolean }
  | { type: "fuhrpark"; move: "warteliste" | "kontakt"; id: string; payer: string }
  | { type: "fuhrpark"; move: "bieten"; stufe: 0 | 1 | 2; payer: string }
  | { type: "fuhrpark"; move: "passend" };

/** Neu diesen Monat: Die Farbe ist noch frei wählbar. */
export const lackFrei = (state: Pick<GameState, "fuhrpark" | "month">, id: string) => state.fuhrpark?.wagen[id]?.seit === state.month && state.fuhrpark.wagen[id]!.lack === undefined;

export const FUHRPARK = {
  anzahlung: 0.1,
  lieferung: [4, 8] as const,
  abholen: 6,
  auktion: { abstand: [5, 9] as const, gebote: [0.95, 1.1, 1.25] as const, gegner: [0.88, 1.35] as const, gebuehr: 0.08 },
  kontakt: { waerme: 60, kostet: 15, aufschlag: 1.06, pause: 8 },
  /** Miete im Monat, gemessen am Unterhalt; ist er länger weg, zahlt der Kunde mehr. */
  miete: { monat: [0.45, 1.15] as const, weg: [1.3, 1.6] as const, chance: 0.22, absage: 0.4, verschleiss: 0.0015 },
  dienstwagen: { vertrauen: 10, weg: -18, bis: 75, halten: 15 },
  geschichte: [4, 7] as const,
} as const;

const KUNDEN = [
  "eine Filmproduktion aus Babelsberg", "ein Fußballverein aus Turin", "eine Privatbank aus Zürich", "eine Familie aus Doha", "ein Orchester auf Tournee",
  "ein Modehaus aus Mailand", "ein Vorstand aus Stuttgart", "ein Rennstall aus Brackley", "eine Sängerin auf Welttour", "ein Pharmakonzern aus Basel",
];

const leer = (): FuhrparkState => ({ wagen: {}, vermieten: [], weg: {}, verdient: {}, bestellt: [], naechsteAuktion: 0, ankunft: [] });
const amBoden = (v: VehicleDef) => v.kind === "car";
/** Eigene Flugzeuge, die man vermieten kann. */
export const vermietbar = (v: VehicleDef) => v.kind === "heli" || v.id === "jet" || v.id === "g700";

/** Freie Stellplätze an einem Ort. Dienstwagen stehen bei deinen Leuten. */
export function freiePlaetze(state: GameState, wo: Parkplatz): number {
  return plaetzeIn(state, wo) - garageOf(state).filter((v) => amBoden(v) && !istVergeben(state, v.id) && stehtIn(state, v.id) === wo).length;
}

/** Legt den Zustand an und gibt jedem Fahrzeug aus älteren Spielständen einen Lebenslauf. */
export function fuhrparkOf(state: GameState): FuhrparkState {
  const f = (state.fuhrpark ??= { ...leer(), naechsteAuktion: state.month + 2 });
  const hier = zuhause(state);
  for (const v of garageOf(state)) {
    if (v.kind === "chauffeur" || v.id === "jetkarte" || f.wagen[v.id]) continue;
    f.wagen[v.id] = { seit: state.month, km: amBoden(v) ? 14_000 : 0, wert: Math.round(v.price * WERT[klasseVon(v)].alt), service: state.month, serviceKm: amBoden(v) ? 14_000 : 0, wo: hier };
  }
  for (const id of Object.keys(f.wagen)) if (!state.garage.includes(id)) delete f.wagen[id];
  return f;
}

/** Ein neues Fahrzeug kommt dazu und steht zuhause, solange dort Platz ist. */
export function bekommt(state: GameState, v: VehicleDef): void {
  const f = fuhrparkOf(state);
  const hier = zuhause(state);
  const wo: Parkplatz = !amBoden(v) || freiePlaetze(state, hier) > 0 ? hier : "halle";
  state.garage = [...state.garage, v.id];
  if (v.kind !== "chauffeur" && v.id !== "jetkarte") f.wagen[v.id] = { seit: state.month, km: 0, wert: Math.round(v.price * WERT[klasseVon(v)].neu), service: state.month, serviceKm: 0, wo };
}

/** Weg ist weg: nichts darf stehen bleiben. */
export function gibtAb(state: GameState, id: string): void {
  const f = fuhrparkOf(state);
  const wer = f.wagen[id]?.team;
  if (wer) nimmtWeg(state, wer);
  state.garage = state.garage.filter((x) => x !== id);
  if (state.ride?.id === id) delete state.ride;
  delete f.wagen[id];
  delete f.weg[id];
  f.vermieten = f.vermieten.filter((x) => x !== id);
}

function nimmtWeg(state: GameState, wer: string): void {
  const m = state.team.find((x) => x.id === wer);
  if (m) m.trust = Math.max(0, trustOf(m) + FUHRPARK.dienstwagen.weg);
}

/** Beim Umzug fährt dein Wagen mit. Die anderen bleiben, wo sie sind. */
export function ziehtMit(state: GameState): void {
  const f = fuhrparkOf(state);
  const hier = zuhause(state);
  const mit = state.ride?.id ?? chauffeurCar(state)?.id ?? garageOf(state).find((v) => amBoden(v) && !istVergeben(state, v.id))?.id;
  if (mit && f.wagen[mit] && freiePlaetze(state, hier) > 0) f.wagen[mit]!.wo = hier;
}

/** Das Haus ist verkauft: Was dort stand, kommt nach Hause, der Rest in die Halle. */
export function hausWeg(state: GameState, haus: Parkplatz): void {
  const f = fuhrparkOf(state);
  const hier = zuhause(state);
  for (const s of Object.values(f.wagen)) if (s.wo === haus) s.wo = hier !== haus && freiePlaetze(state, hier) > 0 ? hier : "halle";
}

/** Der Wagen war nur für diese eine Fahrt gewählt. */
function wiederWieSonst(state: GameState): void {
  if (state.ride?.davor === undefined) return;
  if (state.ride.davor) state.ride = state.ride.davor;
  else delete state.ride;
}

/** Du bist vorgefahren: Kilometer, Standort und was der Wagen beim Gegenüber auslöst. */
export function angekommen(state: GameState, halt: string, titel: string, wegId: string, km: number): void {
  const anlass = anlassVon(state, halt);
  const wagen = wegId === "fahrer" ? chauffeurCar(state, anlass) : vehicleOf(wegId);
  wiederWieSonst(state);
  if (!wagen || !(wagen.kind === "kolonne" || (wagen.kind === "car" && state.garage.includes(wagen.id)))) return;
  const f = fuhrparkOf(state);
  // Eine gemietete Kolonne hat keinen Tacho bei dir.
  const s = f.wagen[wagen.id];
  const hier = zuhause(state);
  if (s) s.km += Math.round(km);
  if (s && wagen.kind === "car" && s.wo !== hier && freiePlaetze(state, hier) > 0) s.wo = hier;
  const p = passungVon(wagen.id, anlass);
  if (p === 0) return;
  const [art, id] = halt.split("|");
  const vertrauen = (sid: string | undefined) => {
    state.startups = state.startups.map((x) => (x.id === sid ? { ...x, metrics: { ...x.metrics, trust: Math.min(100, Math.max(0, x.metrics.trust + 3 * p)) } } : x));
  };
  if (art === "dd") vertrauen(id);
  else if (art === "gv") vertrauen(state.rounds.find((r) => r.id === id)?.startupId);
  else if (art === "verkauf") {
    for (const k of state.exits.find((e) => e.id === id)?.kaeufer ?? []) k.geduld = Math.max(1, k.geduld + p);
  } else if (art === "zahlen" || art === "event") state.reputation = Math.min(100, Math.max(0, state.reputation + p));
  f.ankunft = [{ month: state.month, wagen: wagen.name, titel, folge: passungFolge(halt, p), gut: p > 0 }, ...f.ankunft].slice(0, 4);
}

function rohZahlung(ctx: Ctx, payer: string, betrag: number): void {
  const { state } = ctx;
  if (betrag > 0 && payerCash(state, payer) < betrag) ctx.fail("Dafür reicht das Konto nicht.");
  if (payer === "p") state.cash -= betrag;
  else {
    const h = holdingList(state).find((x) => x.id === payer);
    if (h) h.cash -= betrag;
    else state.cash -= betrag;
  }
}

/** Warum es dieses seltene Modell gerade nicht für dich gibt. */
export function seltenSperre(state: GameState, v: VehicleDef): string | null {
  if (state.garage.includes(v.id)) return "Hast du schon.";
  if (rang(state) < v.reputation) return `Braucht ${v.reputation} Ruf.`;
  return null;
}

/** Wer in deinem Netzwerk jemanden kennt, der verkauft. */
export function wagenKontakt(state: GameState): { id: string; name: string } | null {
  const c = state.contacts.filter((x) => x.met && x.warmth >= FUHRPARK.kontakt.waerme).sort((a, b) => b.warmth - a.warmth)[0];
  return c ? { id: c.id, name: personOf(state, contactRead(state, c.id)).name } : null;
}

export function kontaktSperre(state: GameState): string | null {
  const wann = (state.fuhrpark?.gefallen ?? -99) + FUHRPARK.kontakt.pause;
  if (wann > state.month) return "Du hast erst vor Kurzem jemanden darum gebeten.";
  return wagenKontakt(state) ? null : `Braucht einen Kontakt mit Wärme ${FUHRPARK.kontakt.waerme}.`;
}

/** Orte, an denen deine Wagen stehen können: das Penthouse, deine Häuser und die Halle. */
export const parkplaetze = (state: GameState): Parkplatz[] => ["penthouse", ...wohnRead(state).owned.map((h) => h.id), "halle"];

/** Was sich dorthin bringen lässt: deine Autos, die noch woanders stehen und die niemand aus dem Team fährt. */
export const umstellbar = (state: GameState, nach: Parkplatz): string[] =>
  garageOf(state)
    .filter((v) => v.kind === "car" && !istVergeben(state, v.id) && stehtIn(state, v.id) !== nach)
    .map((v) => v.id);

function stelle(ctx: Ctx, f: FuhrparkState, ids: string[], nach: Parkplatz): void {
  const { state } = ctx;
  if (!parkplaetze(state).includes(nach)) ctx.fail("Dort hast du keinen Stellplatz.");
  if (ids.length === 0) ctx.fail("Dort stehen schon alle deine Wagen.");
  for (const id of ids) {
    const v = vehicleOf(id);
    const s = state.garage.includes(id) ? f.wagen[id] : undefined;
    if (!v || !s) return ctx.fail("Das hast du nicht.");
    if (v.kind !== "car") ctx.fail("Flugzeuge stehen am Flughafen.");
    if (s.team) ctx.fail("Diesen Wagen fährt jemand aus deinem Team.");
    if (s.wo === nach) ctx.fail("Er steht schon hier.");
  }
  if (freiePlaetze(state, nach) < ids.length) ctx.fail(`${PLATZ[nach].name}: ${ids.length > 1 ? "nicht genug Plätze" : "kein Platz"} frei.`);
  const kosten = ids.reduce((n, id) => n + ueberfuehrung(state, id, nach), 0);
  if (state.cash < kosten) ctx.fail("Dafür reicht dein Konto nicht.");
  state.cash -= kosten;
  for (const id of ids) f.wagen[id]!.wo = nach;
}

export function playFuhrpark(ctx: Ctx, a: FuhrparkAction): void {
  const { state } = ctx;
  const f = fuhrparkOf(state);
  if (a.move === "passend") {
    delete state.ride;
    return;
  }
  if (a.move === "stellen") return stelle(ctx, f, a.id === "alle" ? umstellbar(state, a.nach) : [a.id], a.nach);
  if (a.move === "bieten") return biete(ctx, f, a.stufe, a.payer);
  const v = vehicleOf(a.id) ?? ctx.fail("Dieses Fahrzeug gibt es nicht.");
  const meins = (): WagenStand => (state.garage.includes(v.id) && f.wagen[v.id]) || ctx.fail("Das hast du nicht.");
  switch (a.move) {
    case "service": {
      const s = meins();
      if (!serviceFaellig(state, v.id)) ctx.fail("Der nächste Service ist noch nicht fällig.");
      const kosten = serviceKosten(v.price);
      if (state.cash < kosten) ctx.fail("Dafür reicht dein Konto nicht.");
      state.cash -= kosten;
      s.service = state.month;
      s.serviceKm = s.km;
      return;
    }
    case "holen":
      meins();
      return stelle(ctx, f, [v.id], zuhause(state));
    case "halle":
      meins();
      return stelle(ctx, f, [v.id], "halle");
    case "lack": {
      const s = meins();
      if (!lacke(v.id).some((l) => l.id === a.lack)) ctx.fail("Diese Farbe gibt es für den Wagen nicht.");
      if (lackVon(state, v.id) === a.lack) ctx.fail("So ist er schon lackiert.");
      // Im Monat der Lieferung suchst du die Farbe noch frei aus.
      const kosten = lackFrei(state, v.id) ? 0 : lackKosten(v.price);
      if (state.cash < kosten) ctx.fail("Dafür reicht dein Konto nicht.");
      state.cash -= kosten;
      s.lack = a.lack;
      return;
    }
    case "team": {
      const s = meins();
      if (!amBoden(v)) ctx.fail("Als Dienstwagen geht nur ein Auto.");
      if (a.wer !== null && !state.team.some((m) => m.id === a.wer)) ctx.fail("Diese Person arbeitet nicht für dich.");
      if (a.wer === (s.team ?? null)) return;
      if (a.wer !== null && Object.values(f.wagen).some((x) => x.team === a.wer)) ctx.fail("Diese Person hat schon einen Dienstwagen.");
      if (s.team) nimmtWeg(state, s.team);
      if (a.wer === null) {
        delete s.team;
        s.wo = freiePlaetze(state, zuhause(state)) > 0 ? zuhause(state) : "halle";
        return;
      }
      s.team = a.wer;
      if (state.ride?.id === v.id) delete state.ride;
      const m = state.team.find((x) => x.id === a.wer)!;
      m.trust = Math.min(100, trustOf(m) + FUHRPARK.dienstwagen.vertrauen);
      return;
    }
    case "vermieten":
      meins();
      if (!vermietbar(v)) ctx.fail("Das lässt sich nicht vermieten.");
      f.vermieten = a.an ? [...new Set([...f.vermieten, v.id])] : f.vermieten.filter((x) => x !== v.id);
      return;
    case "zurueck": {
      const w = istWeg(state, v.id) ?? ctx.fail("Das Flugzeug steht am Boden.");
      const kosten = Math.round(w.ertrag * FUHRPARK.miete.absage);
      if (state.cash < kosten) ctx.fail("Dafür reicht dein Konto nicht.");
      state.cash -= kosten;
      delete f.weg[v.id];
      return;
    }
    case "warteliste": {
      const nein = seltenSperre(state, v);
      if (nein) ctx.fail(nein);
      if (!(SELTEN as readonly string[]).includes(v.id)) ctx.fail("Diesen Wagen kannst du sofort kaufen.");
      if (f.bestellt.some((b) => b.id === v.id)) ctx.fail("Du stehst schon auf der Liste.");
      const anzahlung = Math.round(v.price * FUHRPARK.anzahlung);
      rohZahlung(ctx, a.payer, anzahlung);
      const r = mnaRandom(state, `warteliste|${v.id}|${state.month}`);
      f.bestellt.push({ id: v.id, da: state.month + Math.round(between(r, ...FUHRPARK.lieferung)), anzahlung, payer: a.payer });
      return;
    }
    case "storno": {
      const b = f.bestellt.find((x) => x.id === v.id) ?? ctx.fail("Dafür gibt es keine Bestellung.");
      f.bestellt = f.bestellt.filter((x) => x !== b);
      rohZahlung(ctx, b.payer, -Math.round(b.anzahlung / 2));
      return;
    }
    case "abholen": {
      const b = f.bestellt.find((x) => x.id === v.id && x.bereit) ?? ctx.fail("Er ist noch nicht fertig.");
      const payer = b.payer === "p" || holdingList(state).some((h) => h.id === b.payer) ? b.payer : "p";
      if (payerCash(state, payer) < v.price - b.anzahlung) ctx.fail(`Dafür fehlen ${eur(v.price - b.anzahlung - payerCash(state, payer))}.`);
      rohZahlung(ctx, payer, -b.anzahlung);
      payConsumption(ctx, payer, v.price, "car", v.name, v.id);
      f.bestellt = f.bestellt.filter((x) => x !== b);
      bekommt(state, v);
      return;
    }
    case "kontakt": {
      const nein = seltenSperre(state, v) ?? kontaktSperre(state);
      if (nein) ctx.fail(nein);
      const c = wagenKontakt(state)!;
      payConsumption(ctx, a.payer, Math.round(v.price * FUHRPARK.kontakt.aufschlag), "car", v.name, v.id);
      state.contacts = state.contacts.map((x) => (x.id === c.id ? { ...x, warmth: x.warmth - FUHRPARK.kontakt.kostet } : x));
      f.gefallen = state.month;
      f.bestellt = f.bestellt.filter((x) => x.id !== v.id || (rohZahlung(ctx, x.payer, -x.anzahlung), false));
      bekommt(state, v);
      return;
    }
  }
}

function biete(ctx: Ctx, f: FuhrparkState, stufe: 0 | 1 | 2, payer: string): void {
  const { state } = ctx;
  const auk = f.auktion;
  if (!auk || auk.month !== state.month) return ctx.fail("Gerade läuft keine Auktion.");
  const v = vehicleOf(auk.id)!;
  const { gebote, gegner, gebuehr } = FUHRPARK.auktion;
  const grenze = Math.round(auk.schaetz * gebote[stufe]);
  if (payerCash(state, payer) < grenze * (1 + gebuehr)) ctx.fail(`Mit Aufgeld brauchst du bis zu ${eur(grenze * (1 + gebuehr))}.`);
  const anderer = auk.schaetz * between(mnaRandom(state, `auktion|${auk.id}|${auk.month}`), ...gegner);
  delete f.auktion;
  if (grenze <= anderer) {
    ctx.mail({ kind: "system", from: "Auktionshaus Berghoff", subject: `${v.name}: überboten`, body: `Der Hammer fiel bei ${eur(anderer * 1.02)}, an einen Telefonbieter. Dein Limit lag bei ${eur(grenze)}. Die nächste Auktion kommt bestimmt.` });
    return;
  }
  const preis = Math.round(Math.max(anderer * 1.02, auk.schaetz * 0.85) * (1 + gebuehr));
  payConsumption(ctx, payer, preis, "car", v.name, v.id);
  f.bestellt = f.bestellt.filter((x) => x.id !== v.id || (rohZahlung(ctx, x.payer, -x.anzahlung), false));
  bekommt(state, v);
  ctx.mail({ kind: "system", from: "Auktionshaus Berghoff", subject: `${v.name}: Er gehört dir`, body: `Zum Ersten, zum Zweiten, zum Dritten. Mit Aufgeld zahlst du ${eur(preis)}. ${stehtIn(state, v.id) === "halle" ? "Zuhause war kein Platz frei, er steht in der Sammlerhalle." : "Er steht heute Abend in deiner Garage."}` });
}

/** Service, um den sich dein Fahrer oder deine Assistenz kümmert. Gibt die Kosten zurück. */
export function serviceVonSelbst(state: GameState): number {
  if (!state.garage.includes("fahrer") && !state.assistenz) return 0;
  const f = fuhrparkOf(state);
  let kosten = 0;
  for (const v of garageOf(state)) {
    const s = f.wagen[v.id];
    if (!s || !serviceFaellig(state, v.id)) continue;
    kosten += serviceKosten(v.price);
    s.service = state.month;
    s.serviceKm = s.km;
  }
  return kosten;
}

/** Zu Monatsbeginn: Werte, Kilometer, Lieferungen, Vermietung, Auktion und was der Fahrer gehört hat. */
export function fuhrparkMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  if ((state.garage ?? []).length === 0 && !state.fuhrpark?.bestellt.length) return;
  const f = fuhrparkOf(state);
  const r = mnaRandom(state, `fuhrpark|${state.month}`);
  wiederWieSonst(state);
  const alltag = state.ride?.id ?? chauffeurCar(state)?.id;
  for (const v of garageOf(state)) {
    const s = f.wagen[v.id];
    if (!s) continue;
    if (s.team && !state.team.some((m) => m.id === s.team)) {
      delete s.team;
      s.wo = "halle";
      notes.push(`${v.name}: Der Dienstwagen ist zurück und steht in der Halle.`);
    }
    if (amBoden(v)) {
      const km = s.team ? 2_200 : v.id === alltag ? 700 : 60;
      s.km += km;
      s.wert *= 1 - km * SERVICE.jeKm;
    }
    s.wert *= (1 + WERT[klasseVon(v)].jahr) ** (1 / 12) - (serviceFaellig(state, v.id) ? SERVICE.versaeumt : 0);
    s.wert = Math.round(Math.max(s.wert, v.price * 0.08));
    if (s.team) {
      const m = state.team.find((x) => x.id === s.team)!;
      if (trustOf(m) < FUHRPARK.dienstwagen.bis) m.trust = trustOf(m) + 0.5;
    }
    if (vermietbar(v)) vermiete(ctx, f, v, s, r, notes);
  }
  for (const b of [...f.bestellt]) {
    const v = vehicleOf(b.id)!;
    if (!b.bereit && state.month >= b.da) {
      b.bereit = true;
      ctx.mail({ kind: "system", from: "Dein Händler", subject: `${v.name} steht bereit`, body: `Du bist an der Reihe. Offen sind noch ${eur(v.price - b.anzahlung)}. Du kannst ihn die nächsten sechs Monate im Fuhrpark abholen.` });
    } else if (b.bereit && state.month >= b.da + FUHRPARK.abholen) {
      f.bestellt = f.bestellt.filter((x) => x !== b);
      rohZahlung(ctx, b.payer, -Math.round(b.anzahlung / 2));
      ctx.mail({ kind: "system", from: "Dein Händler", subject: `${v.name}: Platz verfallen`, body: `Du hast ihn nicht abgeholt, jetzt bekommt ihn der Nächste. Die Hälfte der Anzahlung, ${eur(b.anzahlung / 2)}, ist wieder auf deinem Konto.` });
    }
  }
  if (f.auktion && f.auktion.month < state.month) delete f.auktion;
  if (state.month >= f.naechsteAuktion) {
    f.naechsteAuktion = state.month + Math.round(between(r, ...FUHRPARK.auktion.abstand));
    const kandidaten = SELTEN.map((id) => vehicleOf(id)!).filter((v) => !seltenSperre(state, v) && v.price < Math.max(state.cash, ...holdingList(state).map((h) => h.cash)));
    if (kandidaten.length > 0) {
      const v = pickOf(r, kandidaten);
      f.auktion = { id: v.id, month: state.month, schaetz: Math.round((v.price * between(r, 0.9, 1.1)) / 1_000) * 1_000 };
      ctx.mail({ kind: "system", from: "Auktionshaus Berghoff", subject: `${v.name} unter dem Hammer`, body: `Diesen Monat versteigern wir einen ${v.name}. Unsere Schätzung: ${eur(f.auktion.schaetz)}. Du gibst im Fuhrpark einmal ein Limit ab.` });
    }
  }
  geschichte(ctx, f, r);
}

function vermiete(ctx: Ctx, f: FuhrparkState, v: VehicleDef, s: WagenStand, r: () => number, notes: string[]): void {
  const { state } = ctx;
  const w = f.weg[v.id];
  const zurueck = w && w.bis < state.month ? w : undefined;
  if (zurueck) delete f.weg[v.id];
  if (f.weg[v.id]) return;
  const an = f.vermieten.includes(v.id);
  const m = FUHRPARK.miete;
  const ertrag = Math.round((zurueck ? zurueck.ertrag : an ? v.upkeep * between(r, ...m.monat) : 0) / 100) * 100;
  if (ertrag > 0) {
    s.wert *= 1 - m.verschleiss;
    f.verdient[v.id] = (f.verdient[v.id] ?? 0) + ertrag;
    const payer = consumptionPayer(state, v.id);
    const h = payer === "p" ? undefined : holdingList(state).find((x) => x.id === payer);
    if (h) {
      h.cash += ertrag;
      h.profit += Math.round(ertrag - book(state, h.id, "charter", ertrag));
    } else {
      state.cash += ertrag;
      book(state, "p", "charter", ertrag);
    }
    notes.push(`${v.name} vermietet: ${eur(ertrag)}${h ? ` an die ${h.name}` : ""}.`);
  }
  if (an && !zurueck && r() < m.chance) {
    const wer = pickOf(r, KUNDEN);
    f.weg[v.id] = { bis: state.month, wer, ertrag: Math.round((v.upkeep * between(r, ...m.weg)) / 100) * 100 };
    ctx.mail({ kind: "system", from: "Dein Flugbetrieb", subject: `${v.name} ist diesen Monat unterwegs`, body: `Gebucht hat ${wer}, das bringt ${eur(f.weg[v.id]!.ertrag)}. Brauchst du selbst ein Flugzeug, kannst du eins mieten. Oder du holst deins im Fuhrpark zurück, dann zahlst du ${eur(f.weg[v.id]!.ertrag * m.absage)} Entschädigung.` });
  }
}

/** Fahrer warten zusammen vor denselben Häusern. Was sie sagen, stimmt und lässt sich nutzen. */
function geschichte(ctx: Ctx, f: FuhrparkState, r: () => number): void {
  const { state } = ctx;
  if (!state.garage.includes("fahrer")) return;
  if (f.naechsteGeschichte === undefined) f.naechsteGeschichte = state.month + 1;
  if (state.month < f.naechsteGeschichte) return;
  const alle: { id: string; titel: string; text: string; tut?: () => void }[] = [];
  if (ctx.worth() >= SZENE.ab)
    for (const x of state.szene?.firmen ?? []) {
      const d = SZENE_FIRMEN.find((y) => y.id === x.id);
      if (!d || x.status !== "da" || x.geprueft.includes("wachstum") || (x.echt > 0.45 && x.echt < 0.75)) continue;
      const tut = () => void x.geprueft.push("wachstum");
      if (x.echt <= 0.45) alle.push({ id: `sz-${x.id}`, titel: `Etwas über ${d.name}`, text: `Der Fahrer vom Chef dort wartet jeden Abend vor einem halb leeren Büro. Die Kunden kommen wegen der Rabatte, sagt er, und gehen wieder. Bei den großen Startups habe ich dir aufgeschrieben, was er weiß.`, tut });
      else alle.push({ id: `sz-${x.id}`, titel: `Etwas über ${d.name}`, text: `Der Fahrer vom Chef dort sagt, um zehn brennt noch überall Licht, und seine halbe Familie ist Kunde geworden, ohne Werbung. Bei den großen Startups habe ich dir aufgeschrieben, was er weiß.`, tut });
    }
  for (const m of state.team) if (trustOf(m) < 45) alle.push({ id: `tm-${m.id}-${Math.floor(state.month / 12)}`, titel: `Wegen ${m.name}`, text: `${m.name} hat sich diese Woche zweimal von einem Headhunter zum Essen abholen lassen. Vielleicht solltest du reden, bevor es andere tun. Ein Dienstwagen wirkt manchmal mehr als Geld. Unter Vertrauen ${OP.trustLeave} geht so jemand.` });
  for (const h of state.pe?.haeuser ?? [])
    for (const x of h.firmen) {
      const noch = x.muss - state.month;
      if (noch > 0 && noch <= 8 && !x.deal) alle.push({ id: `pe-${x.id}`, titel: `${x.name} soll weg`, text: `Der Kollege von ${hausDef(h.id).name} fährt seinen Chef gerade jede Woche zu ${x.name}. Sie müssen in ${noch} ${noch === 1 ? "Monat" : "Monaten"} verkaufen und haben noch niemanden. Unter Private Equity kannst du anfragen.` });
    }
  for (const e of state.exits)
    if (e.status === "open" && e.kaeufer?.length) {
      const k = e.kaeufer[0]!;
      alle.push({ id: `ex-${e.id}`, titel: `${k.name} will unbedingt`, text: `Der Fahrer von ${k.name} hat im Auto mitgehört. Die haben intern schon gefeiert und gehen beim Preis noch mit. Lass dich nicht hetzen.`, tut: () => void (k.geduld += 1) });
    }
  for (const c of state.contacts) if (c.met && c.warmth > 0 && c.warmth < 30) alle.push({ id: `ko-${c.id}-${Math.floor(state.month / 12)}`, titel: `Du wurdest erwähnt`, text: `${personOf(state, contactRead(state, c.id)).name} saß gestern bei einem Kollegen im Wagen und sagte, von dir höre man nur noch, wenn du etwas brauchst. Ein Anruf würde helfen.` });
  const neu = alle.filter((x) => !(f.erzaehlt ?? []).includes(x.id));
  if (neu.length === 0) return;
  const g = pickOf(r, neu);
  g.tut?.();
  f.erzaehlt = [...(f.erzaehlt ?? []), g.id].slice(-40);
  f.naechsteGeschichte = state.month + Math.round(between(r, ...FUHRPARK.geschichte));
  ctx.mail({ kind: "network", from: "Matthias, dein Fahrer", subject: g.titel, body: g.text });
}
