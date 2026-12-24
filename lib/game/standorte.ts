import { figurFuer } from "./faelle";
import type { Fall, Wirkung } from "./fall-regeln";
import { eur, type Ctx } from "./mna-core";
import { mnaRandom } from "./lbo";
import { applyDelta } from "./sim";
import { aussicht, klemm, LAENDER, landOf, landWort, STANDORT, stadtOf, WEGE, type AnlassArt, type LandId, type Plan, type StandortBudget, type StandortLeitung, type StandortWeg } from "./standort-regeln";
import { STANDORT_FAELLE } from "./standort-faelle";
import { leadOf } from "./team";
import type { GameState, Gig, Startup } from "./types";

// Standorte: Große Firmen gehen in ein anderes Land. Du entscheidest über Stadt, Weg, Budget und
// Leitung. Ein Standort kostet erst Geld aus der Kasse der Firma, öffnet nach einigen Monaten und
// bringt dann Schritt für Schritt Umsatz, oder er scheitert. Seine Güte (0 bis 100) entscheidet.
// Vor Ort braucht man dich nur mit Anlass: Eröffnung, Krise, Führungswechsel. Der Besuch ist ein
// Auftrag ohne Honorar mit eigenem Fall und verändert die Güte.

export interface Vorschlag {
  id: string;
  startupId: string;
  month: number;
  bis: number;
  laender: LandId[];
}

export interface Standort {
  id: string;
  startupId: string;
  land: LandId;
  /** Id der Stadt aus CITIES. */
  stadt: string;
  weg: StandortWeg;
  budget: StandortBudget;
  leitung: StandortLeitung;
  chef: { name: string; female: boolean };
  start: number;
  status: "aufbau" | "offen" | "zu";
  /** Fortschritt des Aufbaus in Prozent. */
  fort: number;
  dauer: number;
  guete: number;
  /** Was jeden Monat noch aus der Kasse der Firma abfließt. */
  rate: number;
  bezahlt: number;
  /** Umsatz, den er im Monat bringen soll und schon bringt. */
  ziel: number;
  umsatz: number;
  offen?: number;
  /** Anlässe, die schon waren. */
  war: AnlassArt[];
  /** Der Termin, der gerade auf dich wartet. */
  anlass?: { art: AnlassArt; gigId: string; month: number };
  log: { month: number; text: string }[];
}

export interface StandortState {
  liste: Standort[];
  vorschlaege: Vorschlag[];
  /** Wann eine Firma zuletzt gefragt hat. */
  zuletzt: Record<string, number>;
}

export const standortRead = (state: Pick<GameState, "standorte">): StandortState => state.standorte ?? { liste: [], vorschlaege: [], zuletzt: {} };
export const standorteVon = (state: GameState, startupId: string) => standortRead(state).liste.filter((s) => s.startupId === startupId && s.status !== "zu");

/** Warum diese Firma gerade nicht ins Ausland geht, oder null. */
export function standortBlocker(state: GameState, s: Startup): string | null {
  if (s.status !== "active" || s.corporate) return "Nur bei eigenen Beteiligungen.";
  if (s.stake < STANDORT.anteil) return `Dafür brauchst du mindestens ${STANDORT.anteil} % der Anteile.`;
  if (s.metrics.revenue < STANDORT.umsatz) return `Erst ab ${eur(STANDORT.umsatz)} Umsatz im Monat. Vorher zerreißt es die Firma.`;
  if (standorteVon(state, s.id).length >= STANDORT.hoechstens) return `Mehr als ${STANDORT.hoechstens} Standorte im Ausland verkraftet die Führung nicht.`;
  if (standorteVon(state, s.id).some((x) => x.status === "aufbau")) return "Erst muss der laufende Aufbau fertig werden.";
  if (standortRead(state).vorschlaege.some((v) => v.startupId === s.id)) return "Der Vorschlag liegt schon auf deinem Tisch.";
  return null;
}

const NAMEN: Record<LandId, [string, string]> = {
  at: ["Theresa Hofstätter", "Florian Pichler"],
  ch: ["Regula Brunner", "Beat Aeschlimann"],
  nl: ["Femke de Wit", "Joris van Dam"],
  fr: ["Camille Laurent", "Étienne Morel"],
  it: ["Giulia Ferrante", "Marco Bellini"],
  es: ["Lucía Navarro", "Álvaro Ibarra"],
  pl: ["Agnieszka Zielińska", "Piotr Wrona"],
  cz: ["Tereza Nováková", "Jakub Svoboda"],
  dk: ["Freja Lindholm", "Mikkel Bruun"],
  gb: ["Eleanor Whitby", "James Holloway"],
};
const INTERN: [string, string][] = [["Sabine Kellermann", "Martin Oswald"], ["Nadine Pohl", "Christoph Behrens"], ["Yasemin Aksoy", "Lars Wittkamp"]];

const speicher = (state: GameState): StandortState => (state.standorte ??= { liste: [], vorschlaege: [], zuletzt: {} });

/** Zwei Länder zur Wahl: eines, das leicht fällt, und eines, das mehr verspricht. */
export function waehleLaender(state: GameState, s: Startup): [LandId, LandId] {
  const r = mnaRandom(state, `standort|${s.id}|${state.month}`);
  const schon = new Set(standorteVon(state, s.id).map((x) => x.land));
  const frei = LAENDER.filter((l) => !schon.has(l.id));
  const leicht = frei.filter((l) => l.huerde <= 0.25);
  const gross = frei.filter((l) => l.markt >= 1);
  const a = (leicht.length > 0 ? leicht : frei)[Math.floor(r() * (leicht.length > 0 ? leicht : frei).length)]!;
  const rest = (gross.some((l) => l.id !== a.id) ? gross : frei).filter((l) => l.id !== a.id);
  return [a.id, rest[Math.floor(r() * rest.length)]!.id];
}

export function schlageVor(ctx: Ctx, s: Startup, frisch = false, laender = waehleLaender(ctx.state, s)): Vorschlag {
  const { state } = ctx;
  const st = speicher(state);
  const [a, b] = [landOf(laender[0]), landOf(laender[1])];
  const v: Vorschlag = { id: ctx.id("so"), startupId: s.id, month: state.month, bis: state.month + STANDORT.gilt - 1, laender: [a.id, b.id] };
  st.vorschlaege.push(v);
  st.zuletzt[s.id] = state.month;
  ctx.mail({
    kind: "founder",
    from: s.name,
    subject: frisch ? `Die Prüfung ist fertig: ${a.name} oder ${b.name}` : `Wir wollen ${landWort(a.id, "nach")} oder ${landWort(b.id, "nach")}`,
    body: `${s.name} macht ${eur(s.metrics.revenue)} Umsatz im Monat, und zu Hause wird es eng. Wir haben zwei Länder geprüft.\n\n${a.name}: ${a.dafuer}. Dagegen spricht: ${a.dagegen}.\n${b.name}: ${b.dafuer}. Dagegen spricht: ${b.dagegen}.\n\nStadt, Weg, Budget und Leitung entscheidest du. Der Vorschlag liegt auf deiner Karte und gilt drei Monate.`,
    startupId: s.id,
    standortId: v.id,
  });
  return v;
}

export type StandortAction =
  | { type: "standort"; move: "pruefen"; startupId: string }
  | { type: "standort"; move: "ablehnen"; id: string }
  | ({ type: "standort"; move: "gruenden"; id: string } & Plan)
  | { type: "standort"; move: "schicken"; id: string }
  | { type: "standort"; move: "schliessen"; id: string };

export function playStandort(ctx: Ctx, a: StandortAction): void {
  const { state } = ctx;
  const st = speicher(state);
  const firma = (id: string) => state.startups.find((s) => s.id === id && s.status === "active") ?? ctx.fail("Diese Firma gehört dir nicht mehr.");
  if (a.move === "pruefen") {
    const s = firma(a.startupId);
    const why = standortBlocker(state, s);
    if (why) return ctx.fail(why);
    ctx.spend("ventureRound", `Auslandsprüfung ${s.name}`, 1);
    schlageVor(ctx, s, true);
    return;
  }
  if (a.move === "ablehnen" || a.move === "gruenden") {
    const v = st.vorschlaege.find((x) => x.id === a.id) ?? ctx.fail("Dieser Vorschlag gilt nicht mehr.");
    if (a.move === "gruenden") {
      const s = firma(v.startupId);
      if (!v.laender.includes(a.land) || !stadtOf(a.land, a.stadt)) return ctx.fail("Diese Stadt hat niemand geprüft.");
      const p = aussicht(s, a);
      if (p.blocker) return ctx.fail(p.blocker);
      ctx.spend("ventureRound", `Neuer Standort ${s.name}`, 1);
      const r = mnaRandom(state, `standort|chef|${v.id}`);
      const female = r() < 0.5;
      const paar = a.leitung === "lokal" ? NAMEN[a.land] : INTERN[Math.floor(r() * INTERN.length)]!;
      const land = landOf(a.land);
      const stadt = stadtOf(a.land, a.stadt)!;
      ctx.replace(applyDelta(s, { cash: -p.sofort, axes: { market: 2, management: -2 } }));
      st.liste.push({
        id: ctx.id("st"),
        startupId: s.id,
        land: a.land,
        stadt: a.stadt,
        weg: a.weg,
        budget: a.budget,
        leitung: a.leitung,
        chef: { name: paar[female ? 0 : 1], female },
        start: state.month,
        status: "aufbau",
        fort: 0,
        dauer: p.dauer,
        // Kein Plan trifft genau: Die Wirklichkeit liegt etwas darüber oder darunter.
        guete: klemm(p.guete + Math.round(r() * 16 - 8), 5, 95),
        rate: p.rate,
        bezahlt: p.sofort,
        ziel: p.ziel,
        umsatz: 0,
        war: [],
        log: [{ month: state.month, text: `${WEGE[a.weg].name} in ${stadt.name}, ${land.name}. Budget ${eur(p.kosten)}.` }],
      });
    }
    st.vorschlaege = st.vorschlaege.filter((x) => x !== v);
    return;
  }
  const x = st.liste.find((y) => y.id === a.id && y.status !== "zu") ?? ctx.fail("Diesen Standort gibt es nicht mehr.");
  if (a.move === "schicken") {
    if (!x.anlass) return ctx.fail("Dort steht gerade nichts an.");
    const lead = leadOf(state, x.startupId)?.member ?? state.team[0];
    if (!lead) return ctx.fail("Dafür brauchst du jemanden im Team.");
    // Dein Team löst es ordentlich, aber ohne dich bleibt es eine Pflichtübung.
    x.guete = klemm(x.guete + (x.anlass.art === "krise" ? 2 : 1), 0, 100);
    x.log.push({ month: state.month, text: `${lead.name} war für dich dort.` });
    beende(state, x);
    return;
  }
  schliesse(ctx, x, `Du hast ${stadtOf(x.land, x.stadt)!.name} geschlossen.`);
}

function beende(state: GameState, x: Standort): void {
  const gig = state.gigs.find((g) => g.id === x.anlass?.gigId);
  if (gig?.status === "offered") gig.status = "expired";
  x.anlass = undefined;
}

function schliesse(ctx: Ctx, x: Standort, text: string): void {
  const { state } = ctx;
  const s = state.startups.find((y) => y.id === x.startupId);
  if (s?.status === "active") {
    // Abfindungen und Restmiete; vom Umsatz bleibt ein Drittel als Export aus der Zentrale.
    const kosten = Math.round(x.rate * 3 + x.umsatz * 1.5);
    ctx.replace(applyDelta(s, { cash: -kosten, revenuePct: -(x.umsatz * 0.67) / Math.max(1, s.metrics.revenue), morale: -4, trust: -2, axes: { management: 1 }, raum: 0.65 }));
    text = `${text} Abfindungen und Restmiete: ${eur(kosten)}.`;
  }
  beende(state, x);
  x.status = "zu";
  x.log.push({ month: state.month, text });
}

const ANLASS: Record<AnlassArt, { titel: string; text: string }> = {
  eroeffnung: { titel: "Eröffnung", text: "Der neue Standort geht auf. Die Leute vor Ort wollen sehen, wem die Firma gehört." },
  krise: { titel: "Krise am Standort", text: "Es läuft nicht, und am Telefon klingt jede Erklärung anders. Jemand muss sich das ansehen." },
  wechsel: { titel: "Führungswechsel", text: "Die Leitung vor Ort steht zur Entscheidung. Danach richtet sich alles andere." },
};

function rufe(ctx: Ctx, x: Standort, s: Startup, art: AnlassArt): void {
  const { state } = ctx;
  const stadt = stadtOf(x.land, x.stadt)!;
  const gig: Gig = { id: ctx.id("g"), month: state.month, kind: "standort", client: s.name, title: ANLASS[art].titel, text: ANLASS[art].text, days: 1, fee: 0, status: "offered", city: x.stadt, standort: x.id };
  state.gigs.push(gig);
  x.war.push(art);
  x.anlass = { art, gigId: gig.id, month: state.month };
  ctx.mail({ kind: "founder", from: `${x.chef.name}, ${s.name}`, subject: `${ANLASS[art].titel} in ${stadt.name}: Kommst du?`, body: `${gig.text}\n\nDer Termin gilt nur in diesem Monat. Du findest ihn in der Terminmappe und auf der Karte. Fährst du nicht, kannst du dort jemanden aus deinem Team schicken.`, startupId: s.id, standortId: x.id });
}

/** Zu Monatsbeginn, nachdem die neuen Aufträge stehen. */
export function standortMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const month = state.month;
  const kandidaten = state.startups.filter((s) => standortBlocker(state, s) === null && (standortRead(state).zuletzt[s.id] ?? -99) + STANDORT.pause <= month && aussicht(s, { land: "at", stadt: "graz", weg: "partner", budget: 0, leitung: "lokal" }).blocker === null);
  for (const s of kandidaten) if (mnaRandom(state, `standort|frage|${s.id}|${month}`)() < STANDORT.chance) schlageVor(ctx, s);
  const st = state.standorte;
  if (!st) return;
  st.vorschlaege = st.vorschlaege.filter((v) => v.bis >= month && state.startups.some((s) => s.id === v.startupId && s.status === "active"));
  for (const x of st.liste) {
    if (x.status === "zu") continue;
    const s = state.startups.find((y) => y.id === x.startupId);
    const stadt = stadtOf(x.land, x.stadt)!;
    if (!s || s.status !== "active") {
      x.status = "zu";
      x.anlass = undefined;
      x.log.push({ month, text: "Gehört nicht mehr zu dir." });
      continue;
    }
    // Wer eingeladen war und niemanden geschickt hat, hat etwas gesagt.
    if (x.anlass && x.anlass.month < month) {
      const minus = x.anlass.art === "krise" ? 10 : 5;
      x.guete = klemm(x.guete - minus, 0, 100);
      x.log.push({ month, text: `${ANLASS[x.anlass.art].titel}: Niemand kam. Das hat man sich gemerkt.` });
      notes.push(`${s.name}, ${stadt.name}: Beim Termin „${ANLASS[x.anlass.art].titel}“ war niemand von dir da.`);
      x.anlass = undefined;
    }
    const r = mnaRandom(state, `standort|${x.id}|${month}`);
    if (x.status === "aufbau") {
      ctx.replace(applyDelta(s, { cash: -x.rate }));
      x.bezahlt += x.rate;
      const vorher = x.fort;
      x.fort = Math.min(100, x.fort + (100 / x.dauer) * (0.72 + x.guete / 180));
      if (x.fort >= 100) {
        x.status = "offen";
        x.offen = month;
        x.umsatz = 0;
        // Ein neues Land macht den Markt einer jungen Firma auf Dauer größer.
        ctx.replace(applyDelta(state.startups.find((y) => y.id === x.startupId)!, { raum: 1 + x.guete / 80 }));
        x.log.push({ month, text: "Eröffnet." });
        notes.push(`${s.name} eröffnet in ${stadt.name}.`);
        rufe(ctx, x, s, "eroeffnung");
      } else if (vorher < 45 && x.fort >= 45 && r() < (95 - x.guete) / 100) {
        x.log.push({ month, text: "Der Aufbau stockt." });
        rufe(ctx, x, s, "krise");
      }
      continue;
    }
    const alter = month - x.offen!;
    if (x.guete < STANDORT.wackelt && alter >= 4) {
      if (x.war.includes("krise") && alter >= 7) {
        schliesse(ctx, x, `${stadt.name} hat sich nie getragen. Die Geschäftsführung hat geschlossen.`);
        ctx.reputation(-1);
        ctx.mail({ kind: "founder", from: s.name, subject: `Wir schließen ${stadt.name}`, body: `${x.log.at(-1)!.text}\n\nEin Teil der Kunden bleibt und wird aus der Zentrale beliefert. Der Rest ist verloren.`, startupId: s.id });
        notes.push(`${s.name} schließt den Standort ${stadt.name}.`);
        continue;
      }
      if (!x.war.includes("krise")) rufe(ctx, x, s, "krise");
    } else if (alter >= 9 && !x.war.includes("wechsel") && !x.anlass && r() < 0.18) {
      rufe(ctx, x, s, "wechsel");
    }
    // Der Umsatz wächst auf das Ziel zu. Wie viel davon ankommt, entscheidet die Güte.
    const soll = x.ziel * klemm(x.guete / 62, 0.15, 1.25);
    const schritt = klemm(soll - x.umsatz, -x.ziel / STANDORT.anlauf, x.ziel / STANDORT.anlauf);
    if (Math.abs(schritt) > 500) {
      const jetzt = state.startups.find((y) => y.id === x.startupId)!;
      const m = jetzt.metrics;
      // Vom neuen Rohertrag bleiben gut 55 % hängen, der Rest sind Leute und Miete vor Ort.
      ctx.replace(applyDelta(jetzt, { revenuePct: schritt / Math.max(1, m.revenue), opex: Math.round(schritt * m.grossMargin * 0.45), topCustomer: schritt > 0 ? -0.004 : 0 }));
      x.umsatz += schritt;
    }
  }
}

/** Der Fall zum Anlass, mit den Namen dieses Standorts. */
export function standortFall(state: GameState, gig: Gig): Fall | null {
  const x = standortRead(state).liste.find((y) => y.id === gig.standort);
  const art = x?.anlass?.gigId === gig.id ? x.anlass.art : gig.trip?.fall ? STANDORT_FAELLE.find((f) => f.id === gig.trip!.fall)?.anlass : undefined;
  if (!x || !art) return null;
  const pool = STANDORT_FAELLE.filter((f) => f.anlass === art && (!f.weg || f.weg === x.weg));
  let h = 0;
  for (const c of x.id + art) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const fall = pool.find((f) => f.id === gig.trip?.fall) ?? pool[h % pool.length]!;
  const s = state.startups.find((y) => y.id === x.startupId);
  const f = x.chef.female;
  const text = JSON.stringify({ id: fall.id, titel: fall.titel, lage: fall.lage, vorab: fall.vorab, start: fall.start, knoten: fall.knoten })
    .replaceAll("{chef}", x.chef.name)
    .replaceAll("{firma}", s?.name ?? gig.client)
    .replaceAll("{stadt}", stadtOf(x.land, x.stadt)!.name)
    .replaceAll("{land}", landOf(x.land).name)
    .replaceAll("{er}", f ? "sie" : "er")
    .replaceAll("{Er}", f ? "Sie" : "Er")
    .replaceAll("{ihm}", f ? "ihr" : "ihm")
    .replaceAll("{ihn}", f ? "sie" : "ihn")
    .replaceAll("{sein}", f ? "ihr" : "sein")
    .replaceAll("{Sein}", f ? "Ihr" : "Sein");
  const eigen = JSON.parse(text) as Omit<Fall, "person" | "kind">;
  return { ...eigen, kind: "standort", person: { name: x.chef.name, rolle: `Leitung ${stadtOf(x.land, x.stadt)!.name}`, figur: figurFuer(x.chef.name, f) } };
}

/** Rechnet einen Besuch ab: Güte des Standorts, Wirkung auf die Firma. */
export function standortBesuch(ctx: Ctx, gig: Gig, wirkungen: readonly Wirkung[]): void {
  const { state } = ctx;
  const x = standortRead(state).liste.find((y) => y.id === gig.standort);
  if (!x) return;
  const plus = Math.round(wirkungen.reduce((a, w) => a + (w.guete ?? 0), 0));
  x.guete = klemm(x.guete + plus, 0, 100);
  for (const w of wirkungen) {
    const s = w.jetzt && state.startups.find((y) => y.id === x.startupId && y.status === "active");
    if (s) ctx.replace(applyDelta(s, w.jetzt!));
  }
  x.log.push({ month: state.month, text: plus >= 8 ? "Dein Besuch hat etwas gedreht." : plus > 0 ? "Dein Besuch hat geholfen." : plus === 0 ? "Du warst da. Geändert hat sich wenig." : "Dein Besuch hat es schwerer gemacht." });
  x.anlass = undefined;
}
