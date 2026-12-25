import { mnaRandom } from "./lbo";
import { marktView } from "./markt";
import { eur, roundTo, type Ctx } from "./mna-core";
import { applyDelta, project } from "./sim";
import type { Delta, GameState, Startup, Vorstand } from "./types";
import { companyValue } from "./venture";

// Was der Vorstand für dich tut und was er von dir braucht:
//   Alltag     Vorlagen für den Beirat kommen nicht mehr zu dir, er entscheidet sie selbst. Wie gut, hängt an seinem Können.
//   Auftrag    Du vereinbarst ein Umsatzziel für zwölf Monate. Erreicht er es, zahlt die Firma den Bonus.
//   Vorhaben   Zweimal im Jahr legt er dir etwas Großes vor, mit Anlass aus den Zahlen. Nach sechs Monaten siehst du das Ergebnis.
//   Vertrauen  Wer ständig Nein sagt oder zu viel verlangt, verliert die Person.

export const ARBEIT = { start: 55, weg: 15, takt: 6, dauer: 6, warten: 2, kasse: 0.6, wert: 0.05, min: 300_000, halb: 0.45, halbKosten: 0.4, halbChance: 0.15, schoen: 0.15 } as const;

export type AuftragStufe = "ruhig" | "anspruchsvoll" | "hart";
export type VorhabenArt = "standort" | "produkt" | "preise" | "sparte" | "systeme";
export type VorhabenWahl = "ja" | "halb" | "nein";
export type VorstandZug =
  | { type: "vorstandZug"; startupId: string; move: "auftrag"; stufe: AuftragStufe }
  | { type: "vorstandZug"; startupId: string; move: "vorhaben"; wahl: VorhabenWahl }
  | { type: "vorstandZug"; startupId: string; move: "pruefen" };

export interface Vorhaben {
  art: VorhabenArt;
  month: number;
  kosten: number;
  grund: string;
  chance: number;
  /** Du hast nachrechnen lassen: Die Chance ist bekannt. */
  geprueft?: true;
}
export interface VorstandArbeit {
  vertrauen: number;
  /** 0..1, bleibt verborgen, bis das erste Jahr um ist. */
  koennen: number;
  auftrag?: { stufe: AuftragStufe; ziel: number; basis: number; bis: number; bonus: number };
  vorhaben?: Vorhaben;
  laeuft: { art: VorhabenArt; anteil: number; ok: boolean; due: number }[];
  zuletzt?: VorhabenArt;
  jahre: { month: number; ziel: number; ist: number; ok: boolean }[];
}

const klemm = (n: number, von: number, bis: number) => Math.min(bis, Math.max(von, n));
const proz = (n: number) => `${(n * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export function arbeitVon(state: GameState, s: Startup): VorstandArbeit {
  return s.vorstand?.arbeit ?? { vertrauen: ARBEIT.start, koennen: 0.35 + mnaRandom(state, `koennen|${s.id}|${s.vorstand?.name}`)() * 0.55, laeuft: [], jahre: [] };
}

/** Wer die Firma im Alltag führt, trifft auch dort die Entscheidungen: 0..1 wie die Beiratsquote. */
export const vorstandGuete = (state: GameState, s: Startup) => 0.45 + arbeitVon(state, s).koennen * 0.6;

// ---------------------------------------------------------------------------
// Auftrag
// ---------------------------------------------------------------------------

export const AUFTRAG: Record<AuftragStufe, { label: string; plus: number; bonus: number; schub: number; vertrauen: number; text: string }> = {
  ruhig: { label: "Ruhig", plus: -0.05, bonus: 2, schub: 0, vertrauen: 4, text: "Knapp unter der Prognose. Meist zu schaffen, das Team bekommt Luft." },
  anspruchsvoll: { label: "Anspruchsvoll", plus: 0.02, bonus: 5, schub: 0.0015, vertrauen: 0, text: "Etwas mehr, als die Prognose hergibt. Alle müssen sich strecken." },
  hart: { label: "Hart", plus: 0.08, bonus: 9, schub: 0.003, vertrauen: -5, text: "Weit über der Prognose. Bringt am meisten Tempo, drückt jeden Monat die Stimmung und geht oft schief." },
};

/** Umsatz in zwölf Monaten, wenn alles so weiterläuft: dieselbe Rechnung wie beim CFO, samt Stimmung und Platz im Markt. */
export function prognose(s: Startup): number {
  return (project(s, 12).months.at(-1)?.revenue ?? s.metrics.revenue) / Math.max(1, s.metrics.revenue) - 1;
}

const zielText = (z: number) => (z > 0 ? `${proz(z)} mehr Umsatz` : z === 0 ? "Umsatz halten" : `höchstens ${proz(-z)} weniger Umsatz`);
const istText = (z: number) => (z >= 0 ? `${proz(z)} mehr Umsatz` : `${proz(-z)} weniger Umsatz`);

export function auftragZiel(s: Startup, stufe: AuftragStufe): number {
  return Math.round((prognose(s) * (1 + AUFTRAG[stufe].plus) + AUFTRAG[stufe].plus) * 100) / 100;
}

// ---------------------------------------------------------------------------
// Vorhaben
// ---------------------------------------------------------------------------

interface Def {
  titel: string;
  text: string;
  halb: string;
  basis: number;
  /** Anteil an den vollen Kosten; negativ bringt es Geld. */
  kosten: number;
  /** Anlass aus den Zahlen und wie dringend er ist. */
  anlass: (s: Startup) => { grund: string; not: number } | null;
  gut: (s: Startup) => Delta;
  schlecht: (s: Startup) => Delta;
  gelungen: string;
  gescheitert: string;
}

export const VORHABEN: Record<VorhabenArt, Def> = {
  standort: {
    titel: "Ein zweites großes Werk",
    text: "Neuer Standort mit eigener Führung, damit die Firma weiter wachsen kann.",
    halb: "Erst mieten und mit einem kleinen Team anfangen",
    basis: 0.4,
    kosten: 1,
    anlass: (s) => {
      const markt = marktView(s);
      if (markt && markt.voll > 0.5) return { grund: `Der heutige Markt ist zu ${Math.round(markt.voll * 100)} % ausgeschöpft.`, not: markt.voll };
      return s.metrics.growth < 0.012 ? { grund: `Der Umsatz wächst nur noch ${proz(s.metrics.growth)} im Monat.`, not: 0.6 } : null;
    },
    gut: (s) => ({ revenuePct: 0.1, raum: 1.5, opex: s.metrics.opex * 0.05 }),
    schlecht: (s) => ({ revenuePct: 0.01, raum: 1.1, opex: s.metrics.opex * 0.04, morale: -5 }),
    gelungen: "Das neue Werk läuft, die ersten Großkunden sind schon da.",
    gescheitert: "Das neue Werk ist halb leer, und die Kosten laufen weiter.",
  },
  produkt: {
    titel: "Eine neue Produktlinie",
    text: "Zwei Jahre Entwicklung in ein paar Monaten, mit zugekaufter Technik.",
    halb: "Nur ein Vorserienmodell mit drei Kunden testen",
    basis: 0.35,
    kosten: 0.7,
    anlass: (s) =>
      s.metrics.topCustomer > 0.18
        ? { grund: `Ein Kunde macht ${Math.round(s.metrics.topCustomer * 100)} % vom Umsatz. Mit etwas Neuem kommen andere dazu.`, not: 0.5 + s.metrics.topCustomer }
        : s.metrics.axes.product < 72
          ? { grund: `Beim Produkt liegt die Firma bei ${Math.round(s.metrics.axes.product)} von 100, die Konkurrenz zieht vorbei.`, not: 1 - s.metrics.axes.product / 100 + 0.2 }
          : null,
    gut: () => ({ revenuePct: 0.05, raum: 1.6, topCustomer: -0.04, axes: { product: 8, edge: 5 } }),
    schlecht: () => ({ morale: -5, axes: { product: -3 } }),
    gelungen: "Die neue Linie verkauft sich, auch an Kunden, die vorher nie gekauft haben.",
    gescheitert: "Die neue Linie kam zu spät und hat Fehler. Der Vertrieb verkauft lieber das Alte.",
  },
  preise: {
    titel: "Die Preise erhöhen",
    text: "Alle Verträge neu verhandeln, im Schnitt vier Prozent mehr.",
    halb: "Nur bei neuen Kunden",
    basis: 0.45,
    kosten: 0,
    anlass: (s) => (s.metrics.grossMargin < 0.62 ? { grund: `Von jedem Euro Umsatz bleiben nur ${Math.round(s.metrics.grossMargin * 100)} Cent, bevor Gehälter und Miete bezahlt sind.`, not: 0.95 - s.metrics.grossMargin } : null),
    gut: () => ({ grossMargin: 0.025 }),
    schlecht: () => ({ revenuePct: -0.05, trust: -6 }),
    gelungen: "Fast alle Kunden zahlen den neuen Preis.",
    gescheitert: "Zwei große Kunden sind zur Konkurrenz gegangen.",
  },
  sparte: {
    titel: "Eine schwache Sparte verkaufen",
    text: "Weg mit dem, was Zeit kostet und kaum etwas verdient.",
    halb: "Nur die Hälfte abgeben, den Rest sanieren",
    basis: 0.45,
    kosten: -0.8,
    anlass: (s) => {
      const m = s.metrics;
      const marge = m.revenue > 0 ? (m.revenue * m.grossMargin - m.opex) / m.revenue : 0;
      return marge < 0.14 ? { grund: `Die Marge liegt bei ${proz(marge)}, eine Sparte zieht den Schnitt nach unten.`, not: 0.7 - marge } : null;
    },
    gut: (s) => ({ revenuePct: -0.06, opex: -s.metrics.opex * 0.09 }),
    schlecht: (s) => ({ revenuePct: -0.09, opex: -s.metrics.opex * 0.05, morale: -4 }),
    gelungen: "Die Sparte ist weg, und der Rest verdient sichtbar mehr.",
    gescheitert: "Mit der Sparte sind auch gute Kunden gegangen.",
  },
  systeme: {
    titel: "Alle Systeme auf einen Stand bringen",
    text: "Eine Software für Einkauf, Lager und Buchhaltung statt sieben.",
    halb: "Erst nur Einkauf und Lager",
    basis: 0.4,
    kosten: 0.5,
    anlass: (s) => {
      const a = Math.min(s.metrics.axes.finance, s.metrics.axes.management);
      return a < 78 ? { grund: `Zahlen und Führung stehen bei ${Math.round(a)} von 100. Berichte dauern Wochen.`, not: 1 - a / 100 + 0.1 } : { grund: `${Math.round(s.metrics.team).toLocaleString("de-DE")} Leute arbeiten mit Systemen aus der Anfangszeit.`, not: 0.1 };
    },
    gut: (s) => ({ opex: -s.metrics.opex * 0.05, axes: { finance: 8, management: 5 } }),
    schlecht: (s) => ({ opex: s.metrics.opex * 0.015, morale: -7 }),
    gelungen: "Die Umstellung ist geschafft, jede Woche spart das ein paar Arbeitstage.",
    gescheitert: "Die neue Software steht, aber niemand will damit arbeiten.",
  },
};

/** Das dringendste Vorhaben, das nicht schon beim letzten Mal dran war. */
export function vorhabenFuer(state: GameState, s: Startup, a: VorstandArbeit): Vorhaben | undefined {
  const rahmen = Math.min(s.metrics.cash * ARBEIT.kasse, companyValue(s) * ARBEIT.wert);
  const liste = (Object.keys(VORHABEN) as VorhabenArt[]).flatMap((art) => {
    const def = VORHABEN[art];
    const anlass = art === a.zuletzt || a.laeuft.some((x) => x.art === art) || (def.kosten > 0 && rahmen < ARBEIT.min) ? null : def.anlass(s);
    return anlass ? [{ art, def, ...anlass }] : [];
  });
  const wahl = liste.sort((x, y) => y.not - x.not)[0];
  if (!wahl) return undefined;
  const betrag = wahl.def.kosten < 0 ? companyValue(s) * 0.05 * wahl.def.kosten : rahmen * wahl.def.kosten;
  const r = mnaRandom(state, `vorhaben|${s.id}|${state.month}`);
  return { art: wahl.art, month: state.month, kosten: roundTo(betrag, 10_000), grund: wahl.grund, chance: klemm(wahl.def.basis + a.koennen * 0.4 + (r() - 0.5) * 0.24, 0.25, 0.9) };
}

export const vorhabenKosten = (v: Vorhaben, wahl: VorhabenWahl) => (wahl === "nein" ? 0 : wahl === "halb" ? roundTo(v.kosten * ARBEIT.halbKosten, 10_000) : v.kosten);
export const vorhabenChance = (v: Vorhaben, wahl: VorhabenWahl) => klemm(v.chance + (wahl === "halb" ? ARBEIT.halbChance : 0), 0, 0.95);

function entscheide(state: GameState, s: Startup, a: VorstandArbeit, wahl: VorhabenWahl): { s: Startup; a: VorstandArbeit } {
  const v = a.vorhaben!;
  const next: VorstandArbeit = { ...a, zuletzt: v.art, laeuft: [...a.laeuft] };
  delete next.vorhaben;
  if (wahl === "nein") return { s, a: { ...next, vertrauen: klemm(a.vertrauen - 9, 0, 100) } };
  const ok = mnaRandom(state, `ausgang|${s.id}|${v.month}|${wahl}`)() < vorhabenChance(v, wahl);
  next.laeuft.push({ art: v.art, anteil: wahl === "halb" ? ARBEIT.halb : 1, ok, due: state.month + ARBEIT.dauer });
  next.vertrauen = klemm(a.vertrauen + (wahl === "ja" ? 6 : 1), 0, 100);
  return { s: applyDelta(s, { cash: -vorhabenKosten(v, wahl) }), a: next };
}

export function playVorstandZug(ctx: Ctx, s: Startup, z: VorstandZug): void {
  const { state } = ctx;
  if (!s.vorstand) return ctx.fail("Hier gibt es keinen Vorstand.");
  const a = arbeitVon(state, s);
  if (z.move === "auftrag") {
    if (a.auftrag) return ctx.fail("Für dieses Jahr habt ihr schon ein Ziel vereinbart.");
    const def = AUFTRAG[z.stufe];
    ctx.spend("platform", `Jahresgespräch mit ${s.vorstand.name}`, 1);
    const auftrag = { stufe: z.stufe, ziel: auftragZiel(s, z.stufe), basis: Math.round(s.metrics.revenue), bis: state.month + 12, bonus: roundTo(s.vorstand.gehalt * def.bonus, 1_000) };
    const push = [...(s.push ?? []).filter((p) => p.id !== "auftrag"), ...(def.schub > 0 ? [{ id: "auftrag" as const, month: state.month, left: 12, growth: def.schub }] : [])];
    return ctx.replace({ ...s, push, vorstand: { ...s.vorstand, arbeit: { ...a, auftrag, vertrauen: klemm(a.vertrauen + def.vertrauen, 0, 100) } } });
  }
  if (!a.vorhaben) return ctx.fail("Gerade liegt kein Vorhaben auf dem Tisch.");
  if (z.move === "pruefen") {
    if (a.vorhaben.geprueft) return ctx.fail("Das hast du schon nachrechnen lassen.");
    ctx.spend("platform", `Vorhaben prüfen: ${s.name}`, 1);
    return ctx.replace({ ...s, vorstand: { ...s.vorstand, arbeit: { ...a, vorhaben: { ...a.vorhaben, geprueft: true } } } });
  }
  if (vorhabenKosten(a.vorhaben, z.wahl) > s.metrics.cash) return ctx.fail("So viel liegt nicht in der Kasse der Firma.");
  const r = entscheide(state, s, a, z.wahl);
  ctx.replace({ ...r.s, vorstand: { ...s.vorstand, arbeit: r.a } });
}

/** Einmal im Monat, nach der Alltagsarbeit in vorstand.ts. `v.taten` wird ergänzt. */
export function arbeitMonat(ctx: Ctx, vorher: Startup, v: Vorstand, notes: string[]): Startup {
  const { state } = ctx;
  let s = vorher;
  let a: VorstandArbeit = { ...arbeitVon(state, { ...s, vorstand: v }) };
  const post = (subject: string, body: string) => ctx.mail({ kind: "founder", from: `${v.name}, Vorstand`, subject: `${s.name}: ${subject}`, body, startupId: s.id });
  // Alltag: Was früher als Vorlage kam, wird einmal im Quartal still besser oder schlechter.
  if ((state.month - v.seit) % 3 === 0) {
    const schub = a.koennen * 4 - 1.2;
    const achsen = s.metrics.axes;
    const schwach = (["product", "market", "management", "finance"] as const).reduce((x, y) => (achsen[y] < achsen[x] ? y : x));
    s = applyDelta(s, { axes: { [schwach]: schub } });
  }
  if (a.auftrag?.stufe === "hart") s = applyDelta(s, { morale: -0.8 });
  for (const x of a.laeuft.filter((y) => y.due <= state.month)) {
    const def = VORHABEN[x.art];
    s = applyDelta(s, x.ok ? { ...def.gut(s), ...(x.anteil < 1 && def.gut(s).raum ? { raum: 1 + (def.gut(s).raum! - 1) * x.anteil } : {}) } : def.schlecht(s), x.anteil);
    const text = x.ok ? def.gelungen : def.gescheitert;
    a.vertrauen = klemm(a.vertrauen + (x.ok ? 4 : -3), 0, 100);
    v.taten.push(`${def.titel}: ${text}`);
    notes.push(`${s.name}: ${text}`);
    post(`${def.titel}, das Ergebnis`, `${text} Der Umsatz liegt jetzt bei ${eur(s.metrics.revenue)} im Monat, in der Kasse sind ${eur(s.metrics.cash)}.`);
  }
  a.laeuft = a.laeuft.filter((y) => y.due > state.month);
  if (a.auftrag && a.auftrag.bis <= state.month) {
    const z = a.auftrag;
    const ist = s.metrics.revenue / Math.max(1, z.basis) - 1;
    const ok = ist >= z.ziel - 0.002;
    if (ok) s = applyDelta(s, { cash: -Math.min(z.bonus, Math.max(0, s.metrics.cash)) });
    a = { ...a, vertrauen: klemm(a.vertrauen + (ok ? 10 : ist >= z.ziel - Math.max(0.02, Math.abs(z.ziel) * 0.3) ? -2 : -10), 0, 100), jahre: [{ month: state.month, ziel: z.ziel, ist, ok }, ...a.jahre].slice(0, 5) };
    delete a.auftrag;
    post(ok ? "Ziel erreicht" : "Ziel verfehlt", `Vereinbart war: ${zielText(z.ziel)}. Geworden sind es ${istText(ist)}. ${ok ? `Der Bonus von ${eur(z.bonus)} ist verdient, die Firma zahlt ihn aus.` : "Einen Bonus gibt es nicht."} Lass uns das neue Jahr besprechen.`);
  }
  if (a.vorhaben && state.month - a.vorhaben.month >= ARBEIT.warten) {
    // Ohne Antwort handelt, wer sich deines Vertrauens sicher ist, klein und auf eigene Faust.
    const selbst = a.vertrauen >= 50 && vorhabenKosten(a.vorhaben, "halb") <= s.metrics.cash;
    const titel = VORHABEN[a.vorhaben.art].titel;
    v.taten.push(selbst ? `${titel}: ohne deine Antwort klein angefangen.` : `${titel}: ohne deine Antwort liegen geblieben.`);
    const r = entscheide(state, s, a, selbst ? "halb" : "nein");
    s = r.s;
    a = r.a;
  } else if (!a.vorhaben && state.month - v.seit >= 2 && (a.zuletzt === undefined || (state.month - v.seit) % ARBEIT.takt === 2)) {
    const neu = vorhabenFuer(state, s, a);
    if (neu) {
      a.vorhaben = neu;
      const def = VORHABEN[neu.art];
      post(def.titel, `${neu.grund} ${def.text} ${neu.kosten > 0 ? `Das kostet ${eur(neu.kosten)} aus der Kasse der Firma.` : neu.kosten < 0 ? `Das bringt ${eur(-neu.kosten)} in die Kasse.` : "Das kostet nichts, außer vielleicht Kunden."} So etwas entscheide ich nicht ohne dich.`);
    }
  }
  if (a.vertrauen < ARBEIT.weg) {
    notes.push(`${v.name} verlässt den Vorstand von ${s.name}.`);
    post("Ich gehe", "Wir sind uns zu oft nicht einig gewesen. Ein anderes Haus hat gefragt, und ich habe zugesagt. Ab morgen kommen die Vorlagen wieder zu dir, bis du jemanden findest.");
    const ohne: Startup = { ...applyDelta(s, { opex: -v.gehalt, trust: -5, morale: -4 }), push: (s.push ?? []).filter((p) => p.id !== "vorstand" && p.id !== "auftrag") };
    delete ohne.vorstand;
    return ohne;
  }
  return { ...s, vorstand: { ...v, arbeit: a } };
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

export interface ArbeitView {
  vertrauen: number;
  stimmung: string;
  urteil: string;
  auftrag?: { label: string; ziel: string; ist: string; anteil: number; rest: number; bonus: string };
  prognose: string;
  ziele: { stufe: AuftragStufe; label: string; ziel: string; bonus: string; text: string }[];
  vorhaben?: { titel: string; text: string; grund: string; sicher: string; geprueft: boolean; frist: number; wahl: { id: VorhabenWahl; label: string; preis: string; folge: string; sperre: string | null }[] };
  laeuft: { titel: string; monate: number }[];
  jahre: { month: number; text: string; ok: boolean }[];
}

export function arbeitView(state: GameState, s: Startup): ArbeitView {
  const a = arbeitVon(state, s);
  const v = a.vorhaben;
  const def = v && VORHABEN[v.art];
  const preis = (k: number) => (k > 0 ? `${eur(k)} aus der Kasse` : k < 0 ? `bringt ${eur(-k)}` : "kostet nichts");
  const chance = (w: VorhabenWahl) => (v?.geprueft ? `, Chance ${Math.round(vorhabenChance(v, w) * 100)} %` : "");
  const ist = a.auftrag ? s.metrics.revenue / Math.max(1, a.auftrag.basis) - 1 : 0;
  return {
    vertrauen: Math.round(a.vertrauen),
    stimmung: a.vertrauen >= 70 ? "steht hinter dir" : a.vertrauen >= 45 ? "arbeitet gern mit dir" : a.vertrauen >= 28 ? "ist unzufrieden" : "denkt ans Gehen",
    urteil: a.jahre.length === 0 ? "Wie gut die Person wirklich ist, weißt du nach dem ersten gemeinsamen Jahr." : a.koennen > 0.7 ? "Eine der Besten, die du finden kannst." : a.koennen > 0.5 ? "Solide Arbeit, ohne zu glänzen." : "Bleibt hinter dem zurück, was die Firma bräuchte.",
    ...(a.auftrag ? { auftrag: { label: AUFTRAG[a.auftrag.stufe].label, ziel: zielText(a.auftrag.ziel), ist: istText(ist), anteil: a.auftrag.ziel > 0 ? klemm(ist / a.auftrag.ziel, 0, 1) : ist >= a.auftrag.ziel ? 1 : 0, rest: a.auftrag.bis - state.month, bonus: eur(a.auftrag.bonus) } } : {}),
    prognose: istText(prognose(s)),
    ziele: (Object.keys(AUFTRAG) as AuftragStufe[]).map((stufe) => ({ stufe, label: AUFTRAG[stufe].label, ziel: zielText(auftragZiel(s, stufe)), bonus: eur(roundTo((s.vorstand?.gehalt ?? 0) * AUFTRAG[stufe].bonus, 1_000)), text: AUFTRAG[stufe].text })),
    ...(v && def
      ? {
          vorhaben: {
            titel: def.titel,
            text: def.text,
            grund: v.grund,
            sicher: v.geprueft ? `Dein Team hat nachgerechnet: ${Math.round(v.chance * 100)} % Chance.` : v.chance + ARBEIT.schoen > 0.75 ? "„Das klappt, da bin ich sicher.“" : "„Ich halte das für machbar.“",
            geprueft: Boolean(v.geprueft),
            frist: Math.max(0, v.month + ARBEIT.warten - state.month),
            wahl: [
              { id: "ja" as const, label: "Freigeben", preis: preis(v.kosten), folge: `Volle Wirkung nach ${ARBEIT.dauer} Monaten${chance("ja")}`, sperre: v.kosten > s.metrics.cash ? "So viel liegt nicht in der Kasse." : null },
              { id: "halb" as const, label: def.halb, preis: preis(vorhabenKosten(v, "halb")), folge: `Knapp halbe Wirkung, dafür sicherer${chance("halb")}`, sperre: vorhabenKosten(v, "halb") > s.metrics.cash ? "So viel liegt nicht in der Kasse." : null },
              { id: "nein" as const, label: "Ablehnen", preis: "kostet nichts", folge: "Alles bleibt, wie es ist, aber es nagt am Vertrauen", sperre: null },
            ],
          },
        }
      : {}),
    laeuft: a.laeuft.map((x) => ({ titel: VORHABEN[x.art].titel, monate: x.due - state.month })),
    jahre: a.jahre.map((j) => ({ month: j.month, ok: j.ok, text: `${istText(j.ist)}, vereinbart: ${zielText(j.ziel)}` })),
  };
}
