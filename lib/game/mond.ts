import { mnaRandom } from "./lbo";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { CHEFS, MONDE, MONDFRAGEN, type ChefDef, type MondDef, type MondId } from "./mond-texte";
import { bekannter } from "./ruhm";
import { abrechnenVon, zahleAus } from "./scout";
import { szeneKasse, szeneZahler } from "./szene";
import type { GameState } from "./types";

// Das Mondprojekt: vier Etappen, vier Tests, etwa acht Jahre. Meistens scheitert es. Vor jeder Etappe
// entscheidest du, wie gearbeitet wird, und auf halber Strecke kommt immer etwas dazwischen.

export const MOND = {
  ab: 500_000_000,
  teile: [0.15, 0.2, 0.3, 0.35],
  basis: [0.38, 0.36, 0.34, 0.3],
  dauer: 24,
  wege: {
    gruendlich: { label: "Gründlich", text: "Alles doppelt prüfen. Dauert zwei Jahre.", geld: 1.25, chance: 0.1, monate: 24, anteil: 1 },
    schnell: { label: "Schnell", text: "Lieber früh wissen, ob es klappt. Der Test kommt nach 16 Monaten.", geld: 1, chance: -0.04, monate: 16, anteil: 1 },
    partner: { label: "Mit Partner", text: "Ein Konzern zahlt 40 % mit und bringt Erfahrung. Dafür gehört ihm ein Viertel deines Anteils.", geld: 0.6, chance: 0.04, monate: 24, anteil: 0.75 },
  },
  nochmal: { geld: 0.5, monate: 12, chance: 0.06 },
  rest: 0.2,
  wert: [6, 9] as [number, number],
  dividende: 0.03,
  waechst: 0.008,
  waechstBis: 36,
  buchwert: 0.6,
} as const;
export type MondWeg = keyof typeof MOND.wege;

export interface MondLauf {
  id: MondId;
  chef: string;
  von: string;
  seit: number;
  etappe: number;
  /** Bis dahin wartet die Entscheidung über den Weg der nächsten Etappe, einen Rückschlag oder eine Frage. */
  offen?: { art: "weg" | "rueckschlag" } | { art: "frage"; id: string; bis: number };
  weg?: MondWeg;
  chance?: number;
  test?: number;
  frage?: number;
  gezahlt: number;
  anteil: number;
  versuch: number;
  war: string[];
}
export interface MondState {
  lauf?: MondLauf;
  erfolg?: { id: MondId; von: string; seit: number; wert: number; anteil: number; kosten: number };
  fertig: { id: MondId; month: number; gezahlt: number; erloes: number; etappe: number; gut: boolean }[];
  log: { month: number; text: string; gut: boolean }[];
}
export type MondAction =
  | { type: "mond"; move: "starten"; id: MondId; chef: string; payer: string }
  | { type: "mond"; move: "weg"; weg: MondWeg }
  | { type: "mond"; move: "antwort"; wahl: 0 | 1 | 2 }
  | { type: "mond"; move: "nochmal" }
  | { type: "mond"; move: "aufhoeren" }
  | { type: "mond"; move: "verkaufen"; teil: 25 | 50 | 100 };

export const mondDef = (id: MondId): MondDef => MONDE.find((m) => m.id === id)!;
const chefDef = (id: string): ChefDef => CHEFS.find((c) => c.id === id) ?? CHEFS[0]!;
const klemm = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rund = (v: number) => roundTo(v, 500_000);
export const mondRead = (state: Pick<GameState, "mond">): MondState => state.mond ?? { fertig: [], log: [] };
const kopie = (state: GameState): MondState => (state.mond = structuredClone(mondRead(state)));
const schreibe = (state: GameState, z: MondState, text: string, gut: boolean) => {
  z.log = [{ month: state.month, text, gut }, ...z.log].slice(0, 14);
};
/** Was eine Etappe auf diesem Weg kostet. */
export const etappenKosten = (l: Pick<MondLauf, "id" | "chef" | "etappe">, weg: MondWeg): number => rund(mondDef(l.id).kosten * MOND.teile[l.etappe]! * chefDef(l.chef).geld * MOND.wege[weg].geld);
export const etappenChance = (l: Pick<MondLauf, "chef" | "etappe">, weg: MondWeg): number => klemm(MOND.basis[l.etappe]! + chefDef(l.chef).plus[l.etappe]! + MOND.wege[weg].chance, 0.1, 0.92);
/** Chance einer Etappe, wenn der zweite Versuch mitzählt. */
const mitVersuch = (p: number) => 1 - (1 - p) * (1 - klemm(p + MOND.nochmal.chance, 0, 0.92));
const nochmalKosten = (l: MondLauf) => rund(mondDef(l.id).kosten * MOND.teile[l.etappe]! * chefDef(l.chef).geld * MOND.nochmal.geld);

export function mondSperre(state: GameState, worth: number): string | null {
  const z = mondRead(state);
  if (z.lauf) return "Ein Mondprojekt gleichzeitig ist genug.";
  return worth < MOND.ab ? `Ab ${mio(MOND.ab)} Vermögen. Bis dahin wäre ein Scheitern dein Ende.` : null;
}

function zahle(ctx: Ctx, l: MondLauf, betrag: number): boolean {
  if (betrag > 0 && szeneKasse(ctx.state, l.von) < betrag) {
    ctx.fail(`Dort fehlen ${eur(betrag - szeneKasse(ctx.state, l.von))}.`);
    return false;
  }
  zahleAus(ctx.state, l.von, -betrag);
  l.gezahlt += betrag;
  return true;
}

export function playMond(ctx: Ctx, a: MondAction): void {
  const { state } = ctx;
  if (a.move === "starten") {
    const why = mondSperre(state, ctx.worth());
    if (why) return ctx.fail(why);
    if (a.payer.startsWith("fonds")) return ctx.fail("Das Geld deiner Investoren ist dafür nicht da.");
    if (!szeneZahler(state).some((x) => x.id === a.payer)) return ctx.fail("Dieses Konto gibt es nicht.");
    ctx.spend("search", `Mondprojekt: ${mondDef(a.id).firma} gründen`, 2);
    const z = kopie(state);
    z.lauf = { id: a.id, chef: chefDef(a.chef).id, von: a.payer, seit: state.month, etappe: 0, offen: { art: "weg" }, gezahlt: 0, anteil: 90, versuch: 0, war: [] };
    schreibe(state, z, `${mondDef(a.id).firma} ist gegründet. ${chefDef(a.chef).name} übernimmt die Leitung und hält 10 %.`, true);
    bekannter(ctx, 5, `Mondprojekt ${mondDef(a.id).firma}`);
    ctx.lesson("mondprojekt");
    return;
  }
  const z = kopie(state);
  if (a.move === "verkaufen") return verkaufe(ctx, z, a.teil);
  const l = z.lauf;
  if (!l) return ctx.fail("Gerade läuft kein Mondprojekt.");
  const d = mondDef(l.id);
  if (a.move === "aufhoeren") {
    if (!l.offen || l.offen.art === "frage") return ctx.fail("Mitten in der Etappe geht das nicht.");
    return ende(ctx, z, l, "Du beendest das Projekt. Patente und Geräte bringen einen Teil zurück.");
  }
  if (a.move === "weg") {
    if (l.offen?.art !== "weg") return ctx.fail("Der Weg steht schon fest.");
    const w = MOND.wege[a.weg];
    if (!zahle(ctx, l, etappenKosten(l, a.weg))) return;
    l.weg = a.weg;
    l.chance = etappenChance(l, a.weg);
    l.anteil *= w.anteil;
    l.test = state.month + w.monate;
    l.frage = state.month + Math.round(w.monate / 2);
    l.offen = undefined;
    schreibe(state, z, `Etappe ${l.etappe + 1}, ${d.etappen[l.etappe]}: ${w.label.toLowerCase()}. Kosten ${mio(etappenKosten(l, a.weg))}.`, true);
    return;
  }
  if (a.move === "nochmal") {
    if (l.offen?.art !== "rueckschlag") return ctx.fail("Es gibt keinen Rückschlag.");
    if (!zahle(ctx, l, nochmalKosten(l))) return;
    l.versuch += 1;
    l.chance = klemm((l.chance ?? 0.5) + MOND.nochmal.chance, 0.1, 0.92);
    l.test = state.month + MOND.nochmal.monate;
    l.offen = undefined;
    schreibe(state, z, `Noch ein Versuch in Etappe ${l.etappe + 1}.`, true);
    return;
  }
  if (l.offen?.art !== "frage") return ctx.fail("Gerade fragt niemand.");
  antworte(ctx, z, l, a.wahl, false);
}

function antworte(ctx: Ctx, z: MondState, l: MondLauf, wahl: 0 | 1 | 2, allein: boolean): void {
  const { state } = ctx;
  if (l.offen?.art !== "frage") return;
  const id = l.offen.id;
  const f = MONDFRAGEN.find((x) => x.id === id)!;
  const w = f.wahl[wahl];
  const kosten = frageKosten(l, w.kosten);
  if (!allein) {
    if (kosten > 0 && !zahle(ctx, l, kosten)) return;
    // Fördergeld fließt in das Projekt zurück.
    if (kosten < 0) {
      zahleAus(state, l.von, -kosten);
      l.gezahlt += kosten;
    }
  }
  l.chance = klemm((l.chance ?? 0.5) + w.chance, 0.1, 0.94);
  l.test = Math.max(state.month + 1, (l.test ?? state.month) + w.monate);
  l.anteil = Math.max(10, l.anteil - (w.anteil ?? 0));
  l.offen = undefined;
  schreibe(state, z, `${allein ? "Ohne deine Antwort entscheidet das Team" : "Du entscheidest"}: ${w.label}. ${w.text}`, w.chance >= 0);
}
const frageKosten = (l: MondLauf, teil: number) => rund(mondDef(l.id).kosten * MOND.teile[l.etappe]! * teil);

function ende(ctx: Ctx, z: MondState, l: MondLauf, text: string): void {
  const { state } = ctx;
  const erloes = Math.round(l.gezahlt * MOND.rest);
  abrechnenVon(state, l.von, erloes, l.gezahlt);
  z.fertig = [{ id: l.id, month: state.month, gezahlt: l.gezahlt, erloes, etappe: l.etappe, gut: false }, ...z.fertig].slice(0, 6);
  z.lauf = undefined;
  schreibe(state, z, `${text} Zurück kommen ${mio(erloes)} von ${mio(l.gezahlt)}.`, false);
}

function verkaufe(ctx: Ctx, z: MondState, teil: 25 | 50 | 100): void {
  const { state } = ctx;
  const e = z.erfolg;
  if (!e) return ctx.fail("Es gibt nichts zu verkaufen.");
  ctx.spend("search", `Anteile an ${mondDef(e.id).firma} verkaufen`, 1);
  const quote = teil / 100;
  const erloes = Math.round((e.wert * e.anteil * quote) / 100);
  const kosten = Math.round(e.kosten * quote);
  abrechnenVon(state, e.von, erloes, kosten);
  schreibe(state, z, `Du verkaufst ${teil === 100 ? "alles" : `${teil} % deiner Anteile`} an ${mondDef(e.id).firma} für ${mrd(erloes)}.`, true);
  if (teil === 100) z.erfolg = undefined;
  else {
    e.anteil *= 1 - quote;
    e.kosten -= kosten;
  }
}
const mrd = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mrd. €` : mio(v));

export function mondMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  if (!state.mond) return;
  const z = kopie(state);
  const e = z.erfolg;
  if (e) {
    if (state.month - e.seit <= MOND.waechstBis) e.wert = Math.round(e.wert * (1 + MOND.waechst));
    // Lizenzen und Verträge: einmal im Quartal kommt Geld.
    if ((state.month - e.seit) % 3 === 0 && state.month > e.seit) {
      const d = Math.round((e.wert * e.anteil * MOND.dividende) / 400);
      abrechnenVon(state, e.von, d, 0);
      notes.push(`${mondDef(e.id).firma} schüttet aus: ${mio(d)} für dich.`);
    }
  }
  const l = z.lauf;
  if (!l) return;
  const d = mondDef(l.id);
  if (l.offen?.art === "frage" && state.month > l.offen.bis) antworte(ctx, z, l, 2, true);
  if (!l.offen && l.frage !== undefined && state.month >= l.frage && state.month < (l.test ?? 0)) {
    const r = mnaRandom(state, `mond-frage|${l.id}|${l.seit}|${l.etappe}`);
    const frei = MONDFRAGEN.filter((f) => !l.war.includes(f.id));
    const f = frei[Math.floor(r() * frei.length)]!;
    l.war.push(f.id);
    l.frage = undefined;
    l.offen = { art: "frage", id: f.id, bis: state.month + 2 };
    notes.push(`${d.firma} braucht eine Entscheidung.`);
    ctx.mail({ kind: "news", from: `${chefDef(l.chef).name}, ${d.firma}`, subject: `${d.firma}: Wir brauchen eine Entscheidung`, body: `${f.text} Sag mir in den nächsten zwei Monaten, was wir tun.`, action: "mond" });
    return;
  }
  if (l.offen || l.test === undefined || state.month < l.test) return;
  const geschafft = mnaRandom(state, `mond-test|${l.id}|${l.seit}|${l.etappe}|${l.versuch}`)() < (l.chance ?? 0.5);
  const titel = d.tests[l.etappe]!;
  l.test = undefined;
  l.weg = undefined;
  if (geschafft) {
    if (l.etappe === 3) return gelungen(ctx, z, l, notes);
    l.etappe += 1;
    l.versuch = 0;
    l.offen = { art: "weg" };
    bekannter(ctx, 4, `${d.firma} besteht Test ${l.etappe}`);
    const text = `${titel} Ja! Test ${l.etappe} von 4 ist bestanden. Als Nächstes: ${d.etappen[l.etappe]}.`;
    schreibe(state, z, text, true);
    notes.push(`${d.firma}: Test ${l.etappe} von 4 bestanden.`);
    state.news.unshift({ month: state.month, title: `${d.firma} besteht den ${["ersten", "zweiten", "dritten"][l.etappe - 1]} Test`, text: d.ziel, startupIds: [] });
    ctx.mail({ kind: "news", from: `${chefDef(l.chef).name}, ${d.firma}`, subject: `${titel} Ja!`, body: `${text} Entscheide, wie wir weitermachen.`, action: "mond" });
    return;
  }
  if (l.versuch >= 1) {
    ende(ctx, z, l, `${titel} Nein, auch beim zweiten Mal. ${d.scheitern}`);
    notes.push(`${d.firma} ist gescheitert.`);
    state.news.unshift({ month: state.month, title: `${d.firma} gibt auf`, text: `${d.scheitern} Der Traum ist vorbei, die Forschung bleibt.`, startupIds: [] });
    ctx.mail({ kind: "news", from: `${chefDef(l.chef).name}, ${d.firma}`, subject: "Es ist vorbei", body: `${d.scheitern} Wir haben alles versucht. Was von Wert ist, haben wir verkauft, der Rest geht an die Universitäten.` });
    return;
  }
  l.offen = { art: "rueckschlag" };
  schreibe(state, z, `${titel} Nein. ${d.scheitern}`, false);
  notes.push(`${d.firma}: Der Test ist gescheitert.`);
  ctx.mail({ kind: "news", from: `${chefDef(l.chef).name}, ${d.firma}`, subject: `${titel} Nein.`, body: `${d.scheitern} Wir wissen jetzt, woran es lag. Einen Versuch haben wir noch, für ${mio(nochmalKosten(l))}. Oder wir hören auf.`, action: "mond" });
}

function gelungen(ctx: Ctx, z: MondState, l: MondLauf, notes: string[]): void {
  const { state } = ctx;
  const d = mondDef(l.id);
  const r = mnaRandom(state, `mond-wert|${l.id}|${l.seit}`)();
  const wert = roundTo(d.kosten * (MOND.wert[0] + r * (MOND.wert[1] - MOND.wert[0])), 1e8);
  // Ein früherer Erfolg wird zuvor zum heutigen Wert abgegeben, damit nichts verschwindet.
  if (z.erfolg) abrechnenVon(state, z.erfolg.von, Math.round((z.erfolg.wert * z.erfolg.anteil) / 100), z.erfolg.kosten);
  z.erfolg = { id: l.id, von: l.von, seit: state.month, wert, anteil: l.anteil, kosten: l.gezahlt };
  z.fertig = [{ id: l.id, month: state.month, gezahlt: l.gezahlt, erloes: Math.round((wert * l.anteil) / 100), etappe: 4, gut: true }, ...z.fertig].slice(0, 6);
  z.lauf = undefined;
  bekannter(ctx, 30, d.name);
  ctx.reputation(10);
  schreibe(state, z, `${d.erfolg} ${d.firma} ist ${mrd(wert)} wert, dir gehören ${Math.round(l.anteil)} %.`, true);
  notes.push(`${d.firma} hat es geschafft und ist ${mrd(wert)} wert.`);
  state.news.unshift({ month: state.month, title: `Es ist gelungen: ${d.name}`, text: d.erfolg, startupIds: [] });
  ctx.mail({ kind: "news", from: `${chefDef(l.chef).name}, ${d.firma}`, subject: "Es ist gelungen", body: `${d.erfolg} Danke, dass du geblieben bist, als alle anderen gegangen sind.`, action: "mond" });
}

export const mondWert = (state: Pick<GameState, "mond">): number => {
  const z = state.mond;
  if (!z) return 0;
  return (z.lauf ? z.lauf.gezahlt * MOND.buchwert : 0) + (z.erfolg ? (z.erfolg.wert * z.erfolg.anteil) / 100 : 0);
};
export const mondAufgaben = (state: GameState): number => (state.mond?.lauf?.offen ? 1 : 0);

export function mondView(state: GameState, worth: number) {
  const z = mondRead(state);
  const l = z.lauf;
  const zahler = szeneZahler(state).filter((x) => !x.id.startsWith("fonds"));
  const o = l?.offen;
  const f = o?.art === "frage" ? MONDFRAGEN.find((x) => x.id === o.id) : undefined;
  return {
    sperre: mondSperre(state, worth),
    ab: MOND.ab,
    zahler,
    projekte: MONDE.map((m) => ({ ...m, wert: [m.kosten * MOND.wert[0], m.kosten * MOND.wert[1]] as [number, number], erste: CHEFS.map((c) => ({ chef: c.id, betrag: etappenKosten({ id: m.id, chef: c.id, etappe: 0 }, "schnell") })) })),
    chefs: CHEFS.map((c) => ({ ...c, chance: [0, 1, 2, 3].reduce((n, i) => n * mitVersuch(etappenChance({ chef: c.id, etappe: i }, "gruendlich")), 1) })),
    lauf: l
      ? {
          def: mondDef(l.id),
          chef: chefDef(l.chef),
          etappe: l.etappe,
          gezahlt: l.gezahlt,
          anteil: l.anteil,
          kasse: szeneKasse(state, l.von),
          konto: zahler.find((x) => x.id === l.von)?.name ?? "Privat",
          test: l.test,
          chance: l.chance,
          zweiter: l.versuch > 0,
          wege: o?.art === "weg" ? (Object.keys(MOND.wege) as MondWeg[]).map((w) => ({ id: w, label: MOND.wege[w].label, text: MOND.wege[w].text, kosten: etappenKosten(l, w), chance: etappenChance(l, w) })) : null,
          rueckschlag: o?.art === "rueckschlag" ? { kosten: nochmalKosten(l), zurueck: Math.round(l.gezahlt * MOND.rest), chance: klemm((l.chance ?? 0.5) + MOND.nochmal.chance, 0.1, 0.92) } : null,
          frage: f && o?.art === "frage" ? { text: f.text, bis: o.bis, wahl: f.wahl.map((w) => ({ ...w, betrag: frageKosten(l, w.kosten) })) } : null,
        }
      : null,
    erfolg: z.erfolg ? { ...z.erfolg, def: mondDef(z.erfolg.id), mein: Math.round((z.erfolg.wert * z.erfolg.anteil) / 100) } : null,
    fertig: z.fertig.map((x) => ({ ...x, name: mondDef(x.id).firma })),
    log: z.log,
  };
}
export type MondView = ReturnType<typeof mondView>;
