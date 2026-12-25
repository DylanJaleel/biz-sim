import { zielGroesse } from "./angebot";
import { kalenderMonat } from "./config";
import { reisekosten } from "./fluss";
import { withReason } from "./grossdeals";
import { GEGENTEIL, THEMEN } from "./home-life";
import { mnaRandom, targetDeal } from "./lbo";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { addBal, contactOf, contactRead, networkOf, personOf, tieKey } from "./network";
import type { GameState, Startup } from "./types";
import { saleValue } from "./venture";

// Ein Wochenende an Bord: drei Tage, sechs Momente, drei bis fünf Gäste. Jeder hat ein Anliegen, das er
// erst im Gespräch verrät. Wer zuhört, findet Geschäfte, die es an Land nicht gibt; wer die Falschen
// zusammensetzt, hat Streit auf engem Raum. Diese Datei kennt nur Regeln, gezeigt wird es in components/toern.

export type RouteId = "monaco" | "mallorca" | "sardinien";
export type AnliegenArt = "firma" | "kaeufer" | "sorge" | "gibt" | "sucht";

export interface RouteDef {
  id: RouteId;
  name: string;
  weg: string;
  text: string;
  /** Aufschlag auf die Kosten der Yacht. */
  faktor: number;
  laune: number;
  /** Wie wahrscheinlich Fotografen auftauchen. */
  presse: number;
}

export const ROUTEN: RouteDef[] = [
  { id: "mallorca", name: "Rund um Mallorca", weg: "Palma, Cala Deià, Formentor", text: "Ruhige Buchten, kaum Fotografen. Die Gäste tauen schnell auf.", faktor: 1, laune: 8, presse: 0.12 },
  { id: "sardinien", name: "Costa Smeralda", weg: "Porto Cervo, La Maddalena, Cala di Volpe", text: "Wer hier ankert, meint es ernst. Käufer zahlen etwas mehr.", faktor: 1.35, laune: 3, presse: 0.3 },
  { id: "monaco", name: "Monaco und Portofino", weg: "Port Hercule, Menton, Portofino", text: "Sehen und gesehen werden. Die größten Geschäfte, die meisten Kameras.", faktor: 1.8, laune: 0, presse: 0.6 },
];
/** Kosten eines Wochenendes auf der kleineren Strecke: Diesel, Liegeplätze, Küche. */
export const TOERN = { tage: 2, momente: 6, pause: 3, saison: [4, 5, 6, 7, 8, 9, 10], kosten: { motor: 26_000, super: 140_000 }, gaeste: { motor: 3, super: 5 }, warm: 20 } as const;
/** Ab dieser Laune redet jemand offen, ab dieser geht er auf eine hohe Forderung ein. */
export const OFFEN = 50;
export const LOCKER = 72;

export interface ToernGast {
  id: string;
  laune: number;
  art: AnliegenArt;
  offen: boolean;
  fertig: boolean;
}

export interface Toern {
  month: number;
  route: RouteId;
  gaeste: ToernGast[];
  /** Verbrauchte Momente. */
  moment: number;
  streit?: { a: string; b: string };
  gemeinsam: string[];
  presse?: "da" | "weg";
  log: string[];
}

export interface ToernBericht {
  month: number;
  route: RouteId;
  kopf: string;
  zeilen: string[];
  gaeste: { name: string; laune: number; waerme: number }[];
}

export interface ToernState {
  zuletzt?: number;
  fahrt?: Toern;
  bericht?: ToernBericht;
  zahl: number;
}

export type Gemeinsam = "tauchen" | "dinner" | "landgang";
export const GEMEINSAM: Record<Gemeinsam, { name: string; text: string; kosten: number; laune: number }> = {
  tauchen: { name: "Ankern und schwimmen", text: "Alle ins Wasser. Kostet nichts, Laune +7", kosten: 0, laune: 7 },
  dinner: { name: "Dinner an Deck", text: "Der Koch zeigt, was er kann. 4.500 €, Laune +11", kosten: 4_500, laune: 11 },
  landgang: { name: "Landgang mit Reservierung", text: "Der beste Tisch am Hafen. 9.000 €, Laune +14, aber jeder sieht euch", kosten: 9_000, laune: 14 },
};

export type ToernAction =
  | { type: "toern"; move: "los"; route: RouteId; gaeste: string[] }
  | { type: "toern"; move: "reden"; id: string }
  | { type: "toern"; move: "anliegen"; id: string; wahl: number }
  | { type: "toern"; move: "zusammen"; a: string; b: string }
  | { type: "toern"; move: "alle"; was: Gemeinsam }
  | { type: "toern"; move: "schlichten"; wahl: number }
  | { type: "toern"; move: "presse"; wahl: number }
  | { type: "toern"; move: "ende" };

const klemm = (v: number) => Math.max(0, Math.min(100, v));
export const toernRead = (state: Pick<GameState, "toern">): ToernState => state.toern ?? { zahl: 0 };
const toernOf = (state: GameState): ToernState => (state.toern ??= { zahl: 0 });
export const routeOf = (id: string) => ROUTEN.find((r) => r.id === id);
const nameVon = (state: GameState, id: string) => personOf(state, contactRead(state, id)).name;
const traitVon = (state: GameState, id: string) => personOf(state, contactRead(state, id)).trait;
export const toernPlaetze = (state: GameState) => (state.lifestyle?.yacht ? TOERN.gaeste[state.lifestyle.yacht.id] : 0);
export const toernKosten = (state: GameState, route: RouteDef) => (state.lifestyle?.yacht ? roundTo(TOERN.kosten[state.lifestyle.yacht.id] * route.faktor, 1000) : 0);

/** Warum es gerade nicht losgeht, oder null. */
export function toernSperre(state: GameState): string | null {
  if (!state.lifestyle?.yacht) return "Dafür brauchst du eine Yacht.";
  const t = toernRead(state);
  if (t.fahrt) return "Ihr seid schon auf See.";
  if (!(TOERN.saison as readonly number[]).includes(kalenderMonat(state.month))) return "Von November bis März liegt die Yacht im Winterlager.";
  if (t.zuletzt !== undefined && state.month - t.zuletzt < TOERN.pause) {
    const n = TOERN.pause - (state.month - t.zuletzt);
    return `Crew und Gäste brauchen eine Pause: wieder in ${n === 1 ? "einem Monat" : `${n} Monaten`}.`;
  }
  return null;
}

export function gastSperreToern(state: GameState, id: string): string | null {
  const c = contactRead(state, id);
  return !c.met ? "Kennst du noch nicht" : c.warmth < TOERN.warm ? "Kennt dich noch zu wenig" : null;
}

/** Wer sich an Bord nicht verträgt. */
export const vertraegtSichNicht = (state: GameState, a: string, b: string) => GEGENTEIL[traitVon(state, a)] === traitVon(state, b);

/** Eigene Firma, für die ein Gast ein Angebot machen würde. */
function begehrt(state: GameState): Startup | undefined {
  return state.startups
    .filter((s) => s.status === "active" && !s.corporate && !s.platform && !s.verkauf && !s.gang && s.stake > 0 && !s.flags.includes("round_open") && state.month - s.joined >= 6 && saleValue(s) >= 1_000_000)
    .filter((s) => !state.exits.some((e) => e.startupId === s.id && (e.status === "open" || e.status === "negotiating" || state.month - e.month < 6)))
    .sort((a, b) => saleValue(b) - saleValue(a))[0];
}

/** Was jemand beim ersten offenen Gespräch erzählt. */
export function anliegenText(state: GameState, g: ToernGast): string {
  const s = begehrt(state);
  switch (g.art) {
    case "firma":
      return "„Ein alter Freund verkauft seine Firma. Er will keinen Berater, keine Liste, kein Theater. Ich könnte ihn anrufen.“";
    case "kaeufer":
      return s ? `„${s.name} beobachte ich schon länger. Wenn wir unter uns sind: Zu welchem Preis würden Sie reden?“` : "„Sie haben noch nichts, was ich kaufen will. Aber ich kenne jemanden, der verkauft.“";
    case "sorge":
      return "„Meine beste Führungskraft hat gekündigt. Am Montag muss ich es dem Aufsichtsrat sagen, und ich habe keinen Plan.“";
    case "gibt":
      return "„Ich habe eine Beteiligung, die nicht mehr zu mir passt. Gute Zahlen. Mir fehlt nur jemand, der sie wirklich will.“";
    case "sucht":
      return "„Ich habe Geld, das seit einem Jahr herumliegt. Alles, was man mir zeigt, kennt schon der halbe Markt.“";
  }
}

export interface AnliegenWahl {
  label: string;
  text: string;
}

/** Wie du auf ein Anliegen eingehen kannst. Leer: Dafür brauchst du die richtige zweite Person. */
export function anliegenWahl(state: GameState, g: ToernGast): AnliegenWahl[] {
  const s = begehrt(state);
  if (g.art === "kaeufer" && s)
    return [
      { label: "Hoch einsteigen", text: `Verlang 30 % über dem Wert von ${mio(saleValue(s))}. Klappt nur bei sehr guter Laune, sonst ist das Thema tot` },
      { label: "Fair bleiben", text: "10 % über dem Wert. Darauf geht fast jeder ein" },
      { label: "Nicht verkaufen", text: "Du sagst Nein und erklärst, warum. Das macht Eindruck, bringt aber kein Geld" },
    ];
  if (g.art === "firma" || g.art === "kaeufer")
    return [
      { label: "Um den Vortritt bitten", text: "Nur du sprichst mit dem Verkäufer und du zahlst weniger. Braucht sehr gute Laune" },
      { label: "Den Anruf annehmen", text: "Sicher. Du bekommst das Angebot, andere aber auch" },
    ];
  if (g.art === "sorge")
    return [
      { label: "Am Montag mitgehen", text: "Kostet dich einen Arbeitstag. So etwas vergisst niemand" },
      { label: "Jetzt den Plan aufschreiben", text: "Eine Stunde mit Block und Stift. Hilft, aber den Montag übersteht die Person allein" },
    ];
  return [];
}

/** Der Preis, um den es bei einer Vermittlung zwischen zwei Gästen geht, und dein Anteil daran. */
export function vermittlung(state: GameState, t: Toern): { ev: number; honorar: number } {
  const r = mnaRandom(state, `toern-deal|${t.month}`);
  const boot = state.lifestyle?.yacht?.id === "super" ? 2.2 : 1;
  const ev = roundTo((6 + r() * 10) * boot * routeOf(t.route)!.faktor * 1_000_000, 100_000);
  return { ev, honorar: roundTo(ev * 0.012, 1000) };
}

const gast = (ctx: Ctx, t: Toern, id: string): ToernGast => t.gaeste.find((g) => g.id === id) ?? ctx.fail("Diese Person ist nicht an Bord.");

/** Ein Moment vergeht: Offener Streit drückt auf die Laune, am zweiten Tag kracht es, am dritten kommen Kameras. */
function weiter(ctx: Ctx, t: Toern): void {
  const { state } = ctx;
  t.moment += 1;
  if (t.streit) {
    for (const g of t.gaeste) g.laune = klemm(g.laune - (g.id === t.streit.a || g.id === t.streit.b ? 8 : 3));
    t.log.push(`${nameVon(state, t.streit.a)} und ${nameVon(state, t.streit.b)} gehen sich aus dem Weg. Alle merken es.`);
  }
  if (t.moment === 2 && !t.streit) {
    const paar = t.gaeste.flatMap((a, i) => t.gaeste.slice(i + 1).map((b) => [a.id, b.id] as const)).find(([a, b]) => vertraegtSichNicht(state, a, b));
    if (paar) {
      t.streit = { a: paar[0], b: paar[1] };
      t.log.push(`Beim Frühstück fliegt eine Serviette. ${nameVon(state, paar[0])} und ${nameVon(state, paar[1])} reden nicht mehr miteinander.`);
    }
  }
  if (t.moment === 4 && t.presse === undefined && mnaRandom(state, `toern-presse|${t.month}`)() < routeOf(t.route)!.presse + (t.gemeinsam.includes("landgang") ? 0.25 : 0)) {
    t.presse = "da";
    t.log.push("Ein Schlauchboot kommt näher. An Bord: zwei Fotografen mit langen Objektiven.");
  }
}

const frei = (ctx: Ctx, t: Toern) => {
  if (t.presse === "da") ctx.fail("Erst die Fotografen.");
  if (t.moment >= TOERN.momente) ctx.fail("Der letzte Abend ist vorbei. Zeit, in den Hafen zu fahren.");
};

export function playToern(ctx: Ctx, a: ToernAction): void {
  const { state } = ctx;
  if (a.move === "los") return ablegen(ctx, a);
  const t = state.toern?.fahrt;
  if (!t) ctx.fail("Ihr seid gerade nicht auf See.");
  const alle = (by: number) => t.gaeste.forEach((g) => (g.laune = klemm(g.laune + by)));
  switch (a.move) {
    case "reden": {
      frei(ctx, t);
      const g = gast(ctx, t, a.id);
      if (g.offen) ctx.fail("Ihr habt schon offen gesprochen.");
      if (g.laune >= OFFEN) {
        g.offen = true;
        g.laune = klemm(g.laune + 4);
        t.log.push(`${nameVon(state, g.id)} zieht dich zur Seite.`);
      } else {
        g.laune = klemm(g.laune + 12);
        t.log.push(`${nameVon(state, g.id)} redet über „${THEMEN[traitVon(state, g.id)]}“, aber noch nicht über das, was wirklich wichtig ist.`);
      }
      return weiter(ctx, t);
    }
    case "anliegen": {
      const g = gast(ctx, t, a.id);
      if (t.presse === "da") ctx.fail("Erst die Fotografen.");
      if (!g.offen || g.fertig) ctx.fail("Darüber gibt es gerade nichts zu besprechen.");
      if (!anliegenWahl(state, g)[a.wahl]) ctx.fail("Das geht hier nicht.");
      g.fertig = true;
      return loese(ctx, t, g, a.wahl);
    }
    case "zusammen": {
      frei(ctx, t);
      const [x, y] = [gast(ctx, t, a.a), gast(ctx, t, a.b)];
      if (x === y) ctx.fail("Dafür brauchst du zwei Leute.");
      const passt = [x.art, y.art].sort().join() === "gibt,sucht" && !x.fertig && !y.fertig;
      const [n1, n2] = [nameVon(state, x.id), nameVon(state, y.id)];
      if (passt && x.offen && y.offen) {
        const { ev, honorar } = vermittlung(state, t);
        x.fertig = y.fertig = true;
        for (const g of [x, y]) {
          g.laune = klemm(g.laune + 18);
          addBal(contactOf(state, g.id)!, 1);
        }
        state.cash += honorar;
        const net = networkOf(state);
        const tie = tieKey(x.id, y.id);
        if (!net.ties.includes(tie)) net.ties = [...net.ties, tie].slice(-30);
        t.log.push(`${n1} und ${n2} sitzen bis zwei Uhr nachts am Heck. Am Morgen ist man sich einig: ${mio(ev)}. Dein Honorar: ${eur(honorar)}.`);
      } else if (vertraegtSichNicht(state, x.id, y.id)) {
        x.laune = klemm(x.laune - 12);
        y.laune = klemm(y.laune - 12);
        t.log.push(`${n1} und ${n2} nebeneinander: keine gute Idee. Nach zehn Minuten steht jemand auf.`);
      } else {
        x.laune = klemm(x.laune + 7);
        y.laune = klemm(y.laune + 7);
        t.log.push(`${n1} und ${n2} verstehen sich. ${passt ? "Da wäre mehr drin, aber noch weißt du nicht, was beide wirklich wollen." : "Ein gutes Gespräch, mehr nicht."}`);
      }
      return weiter(ctx, t);
    }
    case "alle": {
      frei(ctx, t);
      const g = GEMEINSAM[a.was];
      if (t.gemeinsam.includes(a.was)) ctx.fail("Das hattet ihr an diesem Wochenende schon.");
      if (state.cash < g.kosten) ctx.fail(`Dafür brauchst du ${eur(g.kosten)}.`);
      state.cash -= g.kosten;
      t.gemeinsam.push(a.was);
      alle(g.laune);
      t.log.push(a.was === "tauchen" ? "Der Anker fällt, und alle springen vom Heck. Selbst die Leisen lachen." : a.was === "dinner" ? "Kerzen, Wolfsbarsch, ein sehr alter Rotwein. Niemand schaut aufs Telefon." : "Der Wirt räumt den besten Tisch frei. Die halbe Mole dreht sich um.");
      return weiter(ctx, t);
    }
    case "schlichten": {
      frei(ctx, t);
      const s = t.streit;
      if (!s) ctx.fail("Es gibt keinen Streit.");
      const [x, y] = [gast(ctx, t, s.a), gast(ctx, t, s.b)];
      const [n1, n2] = [nameVon(state, x.id), nameVon(state, y.id)];
      if (a.wahl === 0) {
        const klappt = mnaRandom(state, `toern-streit|${t.month}|${t.moment}`)() < 0.4 + (state.home?.form ?? 55) / 220;
        delete t.streit;
        if (klappt) {
          x.laune = klemm(x.laune + 14);
          y.laune = klemm(y.laune + 14);
          t.log.push(`Du setzt ${n1} und ${n2} an einen Tisch und bleibst dabei. Nach einer Stunde gibt es eine Entschuldigung und zwei Gläser Grappa.`);
        } else {
          x.laune = klemm(x.laune - 10);
          y.laune = klemm(y.laune - 10);
          t.log.push(`Das Gespräch macht es schlimmer, aber wenigstens ist jetzt alles gesagt. ${n1} und ${n2} lassen es ruhen.`);
        }
      } else if (a.wahl === 1 || a.wahl === 2) {
        const [recht, unrecht] = a.wahl === 1 ? [x, y] : [y, x];
        recht.laune = klemm(recht.laune + 12);
        unrecht.laune = klemm(unrecht.laune - 22);
        delete t.streit;
        t.log.push(`Du gibst ${nameVon(state, recht.id)} recht. Der Streit ist vorbei, und ${nameVon(state, unrecht.id)} geht früh in die Kabine.`);
      } else ctx.fail("Das geht hier nicht.");
      return weiter(ctx, t);
    }
    case "presse": {
      if (t.presse !== "da") ctx.fail("Hier sind keine Fotografen.");
      if (a.wahl === 0) {
        // Wer sich zeigt, wird bekannter; bei Leuten, die Stille wollten, kommt das schlecht an.
        const stolz = t.gaeste.filter((g) => ["gesellig", "golf", "sport"].includes(traitVon(state, g.id))).length;
        const gut = stolz * 2 >= t.gaeste.length;
        for (const g of t.gaeste) g.laune = klemm(g.laune + (["gesellig", "golf", "sport"].includes(traitVon(state, g.id)) ? 6 : -10));
        ctx.reputation(gut ? 1 : -1);
        t.log.push(gut ? "Ihr winkt. Am Montag seid ihr auf Seite drei, und das Bild ist gut." : "Ihr winkt. Am Montag fragt die Zeitung, was so ein Wochenende kostet.");
      } else if (a.wahl === 1) {
        alle(-5);
        t.log.push("Alle unter Deck, Vorhänge zu. Sicher, aber die Stimmung ist kurz weg.");
      } else if (a.wahl === 2) {
        if (state.cash < 12_000) ctx.fail("Dafür brauchst du 12.000 €.");
        state.cash -= 12_000;
        alle(3);
        t.log.push("Dein Kapitän fährt mit dem Beiboot hinüber. Zehn Minuten später drehen sie ab. Fragen stellt niemand.");
      } else ctx.fail("Das geht hier nicht.");
      t.presse = "weg";
      return;
    }
    case "ende": {
      if (t.presse === "da") ctx.fail("Erst die Fotografen.");
      return anlegen(ctx, t);
    }
  }
}

function ablegen(ctx: Ctx, a: Extract<ToernAction, { move: "los" }>): void {
  const { state } = ctx;
  const why = toernSperre(state);
  if (why) ctx.fail(why);
  const route = routeOf(a.route)!;
  const ids = [...new Set(a.gaeste)];
  const max = toernPlaetze(state);
  if (ids.length < 3 || ids.length > max) ctx.fail(max === 3 ? "Lade drei Gäste ein." : `Lade drei bis ${max} Gäste ein.`);
  for (const id of ids) {
    const w = gastSperreToern(state, id);
    if (w) ctx.fail(`${nameVon(state, id)}: ${w}.`);
  }
  const kosten = toernKosten(state, route);
  if (state.cash < kosten) ctx.fail(`Dafür brauchst du ${eur(kosten)}.`);
  ctx.spend("lifestyle", `Wochenende an Bord: ${route.name}`, TOERN.tage);
  state.cash -= kosten;
  reisekosten(state, kosten);
  const r = mnaRandom(state, `toern|${state.month}|${ids.join()}`);
  // Zwei Gäste passen zueinander, ohne es zu wissen; die übrigen bringen je ein eigenes Anliegen mit.
  const rest = (["firma", "kaeufer", "sorge"] as const).map((x) => ({ x, r: r() })).sort((p, q) => p.r - q.r).map((p) => p.x);
  const arten = (["gibt", "sucht", ...rest] as AnliegenArt[]).slice(0, ids.length).map((x) => ({ x, r: r() })).sort((p, q) => p.r - q.r).map((p) => p.x);
  const ts = toernOf(state);
  ts.zuletzt = state.month;
  ts.zahl += 1;
  delete ts.bericht;
  ts.fahrt = {
    month: state.month,
    route: route.id,
    gaeste: ids.map((id, i) => ({ id, laune: Math.round(klemm(30 + contactRead(state, id).warmth / 4 + route.laune + r() * 10)), art: arten[i]!, offen: false, fertig: false })),
    moment: 0,
    gemeinsam: [],
    log: [`Leinen los in ${route.weg.split(",")[0]}. Der Kapitän stellt die Crew vor, der erste Kaffee kommt an Deck.`],
  };
}

function loese(ctx: Ctx, t: Toern, g: ToernGast, wahl: number): void {
  const { state } = ctx;
  const c = contactOf(state, g.id)!;
  const name = nameVon(state, g.id);
  const r = mnaRandom(state, `toern-anliegen|${t.month}|${g.id}`);
  const s = begehrt(state);
  if (g.art === "kaeufer" && s) {
    if (wahl === 2) {
      g.laune = klemm(g.laune + 6);
      addBal(c, 1);
      t.log.push(`„${s.name} gebe ich nicht her.“ ${name} lächelt. „Das hätte ich auch gesagt.“`);
      return;
    }
    if (wahl === 0 && g.laune < LOCKER) {
      g.laune = klemm(g.laune - 15);
      t.log.push(`${name} stellt das Glas ab. „Bei diesem Preis reden wir nicht weiter.“ Für ${s.name} kommt kein Angebot.`);
      return;
    }
    const price = roundTo(saleValue(s) * (wahl === 0 ? 1.3 : 1.1) * (t.route === "mallorca" ? 1 : 1.03), 10_000);
    const offer = withReason(state, s, { id: ctx.id("x"), startupId: s.id, month: state.month, buyer: name, price, status: "open" });
    state.exits.push({ ...offer, buyer: name, price });
    ctx.mail({ kind: "exit", from: name, subject: `Angebot für ${s.name}: ${mio(price)}`, body: `Wie an Bord besprochen: Ich biete ${mio(price)} für ${s.name}. Mein Anwalt ist informiert. Die Gesellschafter entscheiden.`, startupId: s.id });
    g.laune = klemm(g.laune + 6);
    t.log.push(`Handschlag an der Reling: ${mio(price)} für ${s.name}. Das Angebot liegt in deiner Post.`);
    return;
  }
  if (g.art === "firma" || g.art === "kaeufer") {
    const vortritt = wahl === 0;
    if (vortritt && g.laune < LOCKER) {
      g.laune = klemm(g.laune - 8);
      t.log.push(`„So gut kennen wir uns noch nicht“, sagt ${name}. Der Freund bleibt ungenannt.`);
      return;
    }
    const firma = targetDeal(ctx, r, { ev: zielGroesse(ctx, r, routeOf(t.route)!.faktor), source: vortritt ? "referral" : "market", from: name });
    g.laune = klemm(g.laune + 6);
    t.log.push(vortritt ? `${name} ruft noch von Deck aus an. Nur du sprichst mit der Familie hinter ${firma.name}.` : `${name} schickt dir die Unterlagen zu ${firma.name}. Andere haben sie auch.`);
    return;
  }
  if (wahl === 0) {
    ctx.spend("lifestyle", `Mit ${name} zum Aufsichtsrat`, 1);
    c.warmth = klemm(c.warmth + 10);
    addBal(c, 2);
    g.laune = klemm(g.laune + 20);
    t.log.push(`„Sie kommen mit?“ ${name} braucht einen Moment. Ihr geht den Montag Satz für Satz durch.`);
  } else {
    addBal(c, 1);
    g.laune = klemm(g.laune + 9);
    t.log.push(`Drei Punkte, eine Seite. ${name} faltet das Blatt und steckt es ein.`);
  }
}

function anlegen(ctx: Ctx, t: Toern): void {
  const { state } = ctx;
  const gaeste = t.gaeste.map((g) => {
    const c = contactOf(state, g.id)!;
    const waerme = Math.round(Math.max(-10, Math.min(18, (g.laune - 45) / 2.6)));
    c.warmth = klemm(c.warmth + waerme);
    return { name: nameVon(state, g.id), laune: Math.round(g.laune), waerme };
  });
  const schnitt = gaeste.reduce((n, g) => n + g.laune, 0) / gaeste.length;
  const verpasst = t.gaeste.filter((g) => !g.fertig).length;
  const zeilen = [...t.log];
  if (verpasst > 0) zeilen.push(verpasst === 1 ? "Eine Person ging von Bord, ohne dass du erfahren hast, was sie wirklich wollte." : `${verpasst} Gäste gingen von Bord, ohne dass aus ihrem Anliegen etwas wurde.`);
  if (schnitt >= 78) {
    ctx.reputation(1);
    zeilen.push("In den nächsten Wochen fragt man dich, wann du wieder ablegst. Ruf +1.");
  }
  const ts = toernOf(state);
  ts.bericht = { month: state.month, route: t.route, kopf: schnitt >= 78 ? "Ein Wochenende, von dem alle erzählen" : schnitt >= 58 ? "Ein gutes Wochenende auf See" : schnitt >= 42 ? "Alle sind höflich von Bord gegangen" : "Niemand wollte noch einen Kaffee", zeilen, gaeste };
  delete ts.fahrt;
}

/** Monatsende: Wer noch auf See ist, legt an. */
export function toernMonat(ctx: Ctx): void {
  const t = ctx.state.toern?.fahrt;
  if (t) anlegen(ctx, t);
}
