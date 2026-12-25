import { controlPct } from "./captable";
import { fondsFuer, treueStimmen } from "./haeuser";
import { BANKEN } from "./haeuser-texte";
import { indexBonus } from "./indizes";
import { mnaRandom } from "./lbo";
import { sentimentOf } from "./market";
import { eur, mio, roundTo, type Ctx } from "./mna-core";
import { applyDelta, valuation } from "./sim";
import type { Ausblick, GameState, IpoPlan, Notierung, Startup } from "./types";

// Eine Firma ist an der Börse und bleibt trotzdem deine: Ein Teil der Aktien wird gehandelt, das
// neue Geld arbeitet in der Firma, und jeder Euro Kurs zählt voll zu deinem Vermögen. Dafür
// verlangt die Börse jedes Quartal, dass die Firma liefert, was sie angekündigt hat.

export const NOTIERT = {
  /** Neue Aktien und Aktien der bisherigen Eigentümer, in Prozent der ganzen Firma nach dem Börsengang. */
  umfang: { anker: { neu: 25, alt: 0 }, geteilt: { neu: 15, alt: 20 } },
  sperre: 6,
  /** Kosten der Notierung im Monat: Anteil am Umsatz, höchstens so viel. */
  kosten: { anteil: 0.004, max: 60_000 },
  /** So viel zahlt die Börse in ruhigen Zeiten über dem Wert nach Zahlen. */
  ruhe: 1.15,
  aufschlag: [0.55, 4] as [number, number],
  kapital: { neu: 10, abschlag: 0.05, pause: 12 },
  verkauf: { abschlag: 0.03 },
  geld: { monate: 24, wachstum: 0.004 },
} as const;

interface AusblickDef {
  label: string;
  text: string;
  /** Verlangter Umsatz gegenüber dem heutigen Tempo. */
  soll: number;
  sofort: number;
  gut: number;
  schlecht: number;
}
export const AUSBLICK: Record<Ausblick, AusblickDef> = {
  vorsichtig: { label: "Vorsichtig", text: "Leicht zu halten. Der Kurs gibt heute etwas nach, und wer liefert, bekommt kaum Applaus.", soll: 0.975, sofort: -0.03, gut: 0.03, schlecht: -0.07 },
  realistisch: { label: "Realistisch", text: "Etwa das heutige Tempo. Wer mehrmals liefert, von dem erwartet die Börse mehr.", soll: 0.995, sofort: 0, gut: 0.04, schlecht: -0.1 },
  ehrgeizig: { label: "Ehrgeizig", text: "Die Börse jubelt heute. Verfehlt ihr das Ziel, fällt der Kurs umso tiefer.", soll: 1.02, sofort: 0.04, gut: 0.08, schlecht: -0.16 },
};

export type AktivistWahl = "sitz" | "rueckkauf" | "abwehren";
export const AKTIVIST: { id: AktivistWahl; label: string; text: string }[] = [
  { id: "sitz", label: "Einen Sitz im Aufsichtsrat geben", text: "Der Fonds redet mit und drückt die Kosten. Der Kurs erholt sich, die Stimmung im Haus leidet." },
  { id: "rueckkauf", label: "Eigene Aktien zurückkaufen", text: "Die Firma kauft mit eigenem Geld Aktien vom Markt. Der Kurs steigt, und dein Anteil wächst mit." },
  { id: "abwehren", label: "Auf der Hauptversammlung abwehren", text: "Mit mehr als der Hälfte der Stimmen gewinnst du immer. Ohne Mehrheit kann der Fonds die Führung austauschen." },
];

const clamp = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v));
const pct1 = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

/** Umsatz, den die Börse in drei Monaten sehen will. Wer oft liefert, von dem wird mehr erwartet. */
export const sollUmsatz = (n: Notierung) => n.basis * Math.pow(1 + Math.max(0.001, n.tempo), 3) * (AUSBLICK[n.ausblick].soll + Math.min(0.025, n.geliefert * 0.005) + (n.bank === "jpmorgan" ? 0.004 : 0));

function quartal(s: Startup, n: Notierung, month: number, ausblick: Ausblick): Notierung {
  return { ...n, ausblick, basis: s.metrics.revenue, tempo: s.metrics.growth, zahlen: month + 3 };
}

/** Der erste Handelstag: neue Aktien, Geld für die Firma, bei „geteilt“ auch für dich. */
export function geheAnDieBoerse(ctx: Ctx, s: Startup, plan: IpoPlan, preis: number, notes: string[], verkaufe: (s: Startup, teil: number) => Startup): void {
  const { state } = ctx;
  const umfang = plan.wahl.umfang === "geteilt" ? NOTIERT.umfang.geteilt : NOTIERT.umfang.anker;
  const r = mnaRandom(state, `erster-handelstag|${s.id}|${state.month}`);
  const nachher = roundTo(preis / (1 - umfang.neu / 100), 100_000);
  const bank = BANKEN.find((b) => b.id === plan.wahl.bank);
  // Die Bank behält ihre Gebühr vom frischen Geld ein.
  const geld = roundTo((nachher - preis) * (1 - (bank?.gebuehr ?? 0)), 10_000);
  const bleibt = 1 - umfang.neu / 100;
  // Vorzugsrechte aus alten Runden enden mit dem Börsengang: Ab jetzt sind alle Aktien gleich.
  let next: Startup = {
    ...s,
    gang: undefined,
    stake: s.stake * bleibt,
    playerPref: 0,
    capTable: [...s.capTable.map((h) => ({ ...h, pct: h.pct * bleibt, pref: 0 })), { id: "boerse", name: "Aktionäre an der Börse", kind: "investor", pct: umfang.neu }],
    venture: s.venture ? { ...s.venture, paper: nachher, prep: undefined } : undefined,
  };
  const vorher = state.cash;
  if (umfang.alt > 0) {
    // Die bisherigen Eigentümer geben im gleichen Verhältnis ab.
    const teil = umfang.alt / 100 / bleibt;
    next = verkaufe(next, teil);
    // Dein Fonds und das Syndikat halten: Ihre Anleger wollen den vollen Weg mitgehen.
    next.capTable = next.capTable.map((h) => (h.id === "boerse" || h.kind === "fund" || h.kind === "syndicate" ? h : { ...h, pct: h.pct * (1 - teil) }));
    const rest = 100 - next.stake - next.capTable.reduce((sum, h) => sum + (h.id === "boerse" ? 0 : h.pct), 0);
    next.capTable = next.capTable.map((h) => (h.id === "boerse" ? { ...h, pct: rest } : h));
  }
  const sprung = plan.wahl.preis === "vorsichtig" ? 0.06 + r() * 0.12 : plan.wahl.preis === "hoch" ? -0.08 + r() * 0.12 : -0.03 + r() * 0.12;
  const kurs = roundTo(nachher * (1 + sprung), 10_000);
  next = applyDelta(next, { morale: 6, axes: { market: 5, finance: 4 } });
  next = {
    ...next,
    metrics: { ...next.metrics, cash: next.metrics.cash + geld, valuedOn: next.metrics.valuedOn },
    raum: (next.raum ?? 1) * 1.5,
    push: [...(next.push ?? []).filter((p) => p.id !== "boerse"), { id: "boerse", month: state.month, left: NOTIERT.geld.monate, growth: NOTIERT.geld.wachstum }],
  };
  const basis: Notierung = {
    seit: state.month,
    start: nachher,
    kurs,
    aufschlag: 1,
    verlauf: [nachher, kurs],
    ausblick: "realistisch",
    basis: next.metrics.revenue,
    tempo: next.metrics.growth,
    zahlen: state.month + 3,
    verfehlt: 0,
    geliefert: 0,
    ...(bank ? { bank: bank.id } : {}),
    fonds: fondsFuer(kurs),
  };
  next.notiert = { ...basis, aufschlag: clamp(kurs / Math.max(1, valuation(next.metrics)), NOTIERT.aufschlag) };
  ctx.replace(next);
  ctx.reputation(6);
  ctx.lesson("ipo");
  const fuerDich = next.teile?.at(-1)?.month === state.month ? next.teile.at(-1)!.erloes : Math.max(0, state.cash - vorher);
  notes.push(`${s.name} ist an der Börse, bewertet mit ${mio(kurs)}. ${mio(geld)} fließen in die Firma.`);
  state.news.unshift({ month: state.month, title: `${s.name} feiert den ersten Handelstag`, text: `${mio(kurs)} ist die Firma am Abend wert.`, startupIds: [s.id] });
  ctx.mail({
    kind: "exit",
    from: "Konsortium der Emissionsbanken",
    subject: `${s.name}: Der erste Kurs liegt ${sprung >= 0 ? "über" : "unter"} dem Ausgabepreis`,
    body: `Die Glocke hat geläutet. Ausgegeben haben wir die Aktien bei ${mio(nachher)} für die ganze Firma, am Abend standen sie bei ${mio(kurs)}. ${mio(geld)} liegen jetzt in der Kasse der Firma.${fuerDich > 0 ? ` Für deine verkauften Aktien bekommst du ${eur(fuerDich)}.` : ""} Dir gehören ${pct1(next.stake)}. Die Firma bleibt in deinem Portfolio. Alle drei Monate schaut die Börse auf die Zahlen, den Ausblick dafür gibst du auf der Seite der Firma unter „Gesellschafter“ vor.`,
    startupId: s.id,
  });
}

/** Einmal im Monat: Kurs, Quartalszahlen, Aktivisten. */
export function notiertMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  const stimmung = sentimentOf(state.market.regime);
  for (const id of state.startups.filter((s) => s.notiert && s.status === "active").map((s) => s.id)) {
    let s = state.startups.find((x) => x.id === id)!;
    let n = s.notiert!;
    if (n.seit === state.month) continue;
    const r = mnaRandom(state, `kurs|${s.id}|${state.month}`);
    const kosten = Math.round(Math.min(NOTIERT.kosten.max, s.metrics.revenue * NOTIERT.kosten.anteil));
    s = { ...s, metrics: { ...s.metrics, cash: s.metrics.cash - kosten } };
    // Der Vertrauensaufschlag läuft langsam auf das Übliche zurück, der Markt zieht mit.
    let aufschlag = n.aufschlag + (NOTIERT.ruhe + indexBonus(n) + stimmung * 0.15 - n.aufschlag) * 0.02;
    if (state.month >= n.zahlen) {
      const soll = sollUmsatz(n);
      const def = AUSBLICK[n.ausblick];
      const ist = s.metrics.revenue;
      const gut = ist >= soll;
      // Goldmans Käufer verzeihen wenig, Berenbergs Käufer bleiben eher.
      const effekt = gut ? def.gut : def.schlecht * (n.bank === "goldman" ? 1.35 : n.bank === "berenberg" ? 0.75 : 1);
      aufschlag *= 1 + effekt;
      const verfehlt = gut ? 0 : n.verfehlt + 1;
      n = { ...quartal(s, n, state.month, n.ausblick), verfehlt, geliefert: gut ? n.geliefert + 1 : 0, gewaehlt: undefined, letzte: { month: state.month, soll: Math.round(soll), ist: Math.round(ist), gut, effekt } };
      if (!gut) s = applyDelta(s, { trust: -3 });
      if (gut && n.geliefert === 4) ctx.reputation(2);
      const text = `${s.name}: Quartalszahlen ${gut ? "besser als" : "schlechter als"} angekündigt. Umsatz ${eur(ist)} im Monat, erwartet waren ${eur(soll)}. Der Kurs ${gut ? "steigt" : "fällt"}.`;
      notes.push(text);
      ctx.mail({
        kind: "news",
        from: `${s.name}, Investor Relations`,
        subject: `${s.name}: Zahlen ${gut ? "über" : "unter"} den Erwartungen`,
        body: `${text} ${gut ? (n.geliefert > 1 ? `Das ist das ${n.geliefert}. gute Quartal in Folge.` : "") : verfehlt >= 2 ? "Zum zweiten Mal hintereinander. Die großen Aktionäre werden unruhig." : "Einmal verzeiht die Börse das."} Den Ausblick für das nächste Quartal kannst du jetzt ändern.`,
        startupId: s.id,
      });
      if (verfehlt >= 2 && !n.aktivist) {
        n = { ...n, aktivist: { bis: state.month + 1 }, verfehlt: 0 };
        ctx.mail({
          kind: "exit",
          from: "Falkenstein Aktionärsfonds",
          subject: `${s.name}: Wir haben Aktien gekauft und Fragen`,
          body: `Zwei schwache Quartale sind genug. Wir halten jetzt 6 % und verlangen Änderungen. Wie du antwortest, entscheidest du auf der Seite der Firma unter „Gesellschafter“. Ohne Antwort stellen wir die Führung auf der Hauptversammlung zur Abstimmung.`,
          startupId: s.id,
          action: "aktivist",
        });
        ctx.lesson("aktivist");
      }
    }
    aufschlag = clamp(aufschlag, NOTIERT.aufschlag);
    const fair = valuation(s.metrics) * aufschlag;
    const kurs = Math.max(1_000_000, roundTo((n.kurs + (fair - n.kurs) * 0.45) * (1 + (r() - 0.5) * (n.bank === "deutsche" ? 0.045 : 0.07) + stimmung * 0.01), 10_000));
    n = { ...n, aufschlag, kurs, verlauf: [...n.verlauf.slice(-23), kurs] };
    ctx.replace({ ...s, notiert: n });
    if (n.aktivist && state.month > n.aktivist.bis) antworte(ctx, state.startups.find((x) => x.id === id)!, "abwehren", notes);
  }
}

function antworte(ctx: Ctx, s: Startup, wahl: AktivistWahl, notes?: string[]): void {
  const { state } = ctx;
  const n = { ...s.notiert!, aktivist: undefined };
  const hebe = (f: number) => ({ ...n, aufschlag: clamp(n.aufschlag * f, NOTIERT.aufschlag), kurs: roundTo(n.kurs * f, 10_000) });
  let text = "";
  if (wahl === "sitz") {
    const next = applyDelta(s, { opex: -roundTo(s.metrics.opex * 0.05, 1000), morale: -8 });
    const board = next.board.map((b) => (b.seat === "indep" ? { ...b, name: "Dr. Konrad Falk", short: "Konrad", title: "Falkenstein Aktionärsfonds", zusage: "Sitz nach der Einigung mit dem Aktionärsfonds", personality: "numbers" as const, interests: ["cash", "control"] as typeof b.interests } : b));
    ctx.replace({ ...next, board, notiert: hebe(1.06) });
    text = "Dr. Konrad Falk sitzt jetzt mit am Tisch. Die Kosten sinken um 5 %, der Kurs steigt, die Stimmung im Haus leidet.";
  } else if (wahl === "rueckkauf") {
    const geld = rueckkaufGeld(s);
    const pct = (geld / n.kurs) * 100;
    const f = 100 / (100 - pct);
    ctx.replace({
      ...s,
      stake: s.stake * f,
      capTable: s.capTable.map((h) => (h.id === "boerse" ? { ...h, pct: (h.pct - pct) * f } : { ...h, pct: h.pct * f })),
      metrics: { ...s.metrics, cash: s.metrics.cash - geld },
      notiert: hebe(1.05),
    });
    text = `Die Firma kauft für ${eur(geld)} eigene Aktien. Dein Anteil steigt auf ${pct1(s.stake * f)}.`;
  } else {
    const r = mnaRandom(state, `hauptversammlung|${s.id}|${state.month}`);
    const treue = treueStimmen(s);
    const mehrheit = controlPct(s) + treue > 50;
    const gewonnen = mehrheit || r() < 0.35 + (controlPct(s) + treue) / 100;
    ctx.replace(gewonnen ? { ...s, notiert: hebe(0.96) } : { ...applyDelta(s, { trust: -20, morale: -8, axes: { management: -8, finance: 4 } }), notiert: hebe(1.02) });
    text = gewonnen
      ? `${mehrheit ? (controlPct(s) > 50 ? "Du hast die Mehrheit, der Antrag scheitert." : "Die großen Fonds stimmen mit dir, der Antrag scheitert.") : "Knapp, aber die anderen Aktionäre stehen zu dir."} Der Fonds verkauft enttäuscht, der Kurs gibt nach.`
      : "Der Antrag geht durch: Die Führung wird ausgetauscht. Die Neuen kennen die Firma nicht, und das Vertrauen zu dir ist dahin.";
  }
  notes?.push(`${s.name}: ${text}`);
  ctx.mail({ kind: "exit", from: `${s.name}, Investor Relations`, subject: `${s.name}: Antwort an Falkenstein`, body: text, startupId: s.id });
}

/** Ein Zwanzigstel der Firma, höchstens das halbe Konto, höchstens die Aktien im Handel. */
function rueckkaufGeld(s: Startup): number {
  const frei = s.capTable.find((h) => h.id === "boerse")?.pct ?? 0;
  return roundTo(Math.max(0, Math.min(s.notiert!.kurs * 0.05, s.metrics.cash * 0.5, (s.notiert!.kurs * frei) / 200)), 10_000);
}

export function kapitalSperre(state: GameState, s: Startup): string | null {
  const n = s.notiert;
  if (!n) return "Die Firma ist nicht an der Börse.";
  if (state.month - n.seit < NOTIERT.sperre) return `Neue Aktien gibt es frühestens ${NOTIERT.sperre} Monate nach dem Börsengang.`;
  if (n.kapital !== undefined && state.month - n.kapital < NOTIERT.kapital.pause) return "Mehr als eine Kapitalerhöhung im Jahr nimmt dir die Börse übel.";
  if (n.aktivist) return "Erst den Streit mit dem Aktionärsfonds klären.";
  return null;
}

export type NotiertMove = { type: "notiert"; startupId: string; move: "ausblick"; wahl: Ausblick } | { type: "notiert"; startupId: string; move: "kapital" } | { type: "notiert"; startupId: string; move: "aktivist"; wahl: AktivistWahl };

export function playNotiert(ctx: Ctx, s: Startup, a: NotiertMove): void {
  const { state } = ctx;
  const n = s.notiert;
  if (!n) return ctx.fail("Die Firma ist nicht an der Börse.");
  if (a.move === "ausblick") {
    if (n.gewaehlt !== undefined) return ctx.fail("Für dieses Quartal steht der Ausblick schon. Nach den nächsten Zahlen kannst du ihn ändern.");
    if (n.zahlen - state.month < 2) return ctx.fail("So kurz vor den Zahlen ändert niemand mehr seinen Ausblick.");
    const f = 1 + AUSBLICK[a.wahl].sofort - AUSBLICK[n.ausblick].sofort;
    ctx.replace({ ...s, notiert: { ...n, ausblick: a.wahl, gewaehlt: state.month, aufschlag: clamp(n.aufschlag * f, NOTIERT.aufschlag), kurs: roundTo(n.kurs * f, 10_000) } });
    return;
  }
  if (a.move === "kapital") {
    const why = kapitalSperre(state, s);
    if (why) return ctx.fail(why);
    ctx.spend("platform", `Kapitalerhöhung ${s.name}`, 1);
    const neu = NOTIERT.kapital.neu / 100;
    const geld = roundTo((n.kurs * (1 - NOTIERT.kapital.abschlag) * neu) / (1 - neu), 10_000);
    ctx.replace({
      ...s,
      stake: s.stake * (1 - neu),
      capTable: s.capTable.map((h) => ({ ...h, pct: h.pct * (1 - neu) + (h.id === "boerse" ? neu * 100 : 0) })),
      metrics: { ...s.metrics, cash: s.metrics.cash + geld },
      notiert: { ...n, kapital: state.month, kurs: roundTo(n.kurs * (1 - NOTIERT.kapital.abschlag * neu) + geld, 10_000) },
    });
    ctx.mail({ kind: "exit", from: "Konsortium der Emissionsbanken", subject: `${s.name}: Kapitalerhöhung über ${mio(geld)}`, body: `Die neuen Aktien sind verkauft, ${eur(geld)} liegen in der Kasse der Firma. Dein Anteil sinkt auf ${pct1(s.stake * (1 - neu))}. Das Geld reicht für ein neues Land oder einen größeren Zukauf.`, startupId: s.id });
    return;
  }
  if (!n.aktivist) return ctx.fail("Gerade fordert niemand etwas.");
  if (a.wahl === "rueckkauf" && rueckkaufGeld(s) < 100_000) return ctx.fail("Dafür liegt zu wenig Geld in der Kasse der Firma.");
  ctx.spend("platform", `Antwort an den Aktionärsfonds: ${s.name}`, 1);
  antworte(ctx, s, a.wahl);
}

export interface NotiertView {
  kurs: number;
  start: number;
  seit: number;
  verlauf: number[];
  /** Mehrwert gegenüber dem Wert nach Zahlen. */
  nachZahlen: number;
  frei: number;
  zahlen: number;
  soll: number;
  heute: number;
  ausblick: Ausblick;
  fest: string | null;
  wahl: { id: Ausblick; label: string; text: string; soll: number; sofort: number }[];
  letzte?: NonNullable<Notierung["letzte"]>;
  kapital: { sperre: string | null; geld: number; anteil: number };
  aktivist?: { bis: number; options: { id: AktivistWahl; label: string; text: string; zusatz?: string; sperre?: string }[] };
}

export function notiertView(state: GameState, s: Startup): NotiertView | null {
  const n = s.notiert;
  if (!n || s.status !== "active") return null;
  const neu = NOTIERT.kapital.neu / 100;
  const geld = rueckkaufGeld(s);
  return {
    kurs: n.kurs,
    start: n.start,
    seit: n.seit,
    verlauf: n.verlauf,
    nachZahlen: valuation(s.metrics),
    frei: s.capTable.find((h) => h.id === "boerse")?.pct ?? 0,
    zahlen: n.zahlen,
    soll: sollUmsatz(n),
    heute: s.metrics.revenue,
    ausblick: n.ausblick,
    fest: n.gewaehlt !== undefined ? "Für dieses Quartal hast du dich festgelegt." : n.zahlen - state.month < 2 ? "Die Zahlen kommen in wenigen Wochen, jetzt steht der Ausblick fest." : null,
    wahl: (Object.keys(AUSBLICK) as Ausblick[]).map((id) => ({ id, label: AUSBLICK[id].label, text: AUSBLICK[id].text, soll: sollUmsatz({ ...n, ausblick: id }), sofort: AUSBLICK[id].sofort - AUSBLICK[n.ausblick].sofort })),
    ...(n.letzte ? { letzte: n.letzte } : {}),
    kapital: { sperre: kapitalSperre(state, s), geld: roundTo((n.kurs * (1 - NOTIERT.kapital.abschlag) * neu) / (1 - neu), 10_000), anteil: s.stake * (1 - neu) },
    ...(n.aktivist
      ? {
          aktivist: {
            bis: n.aktivist.bis,
            options: AKTIVIST.map((o) => ({
              ...o,
              ...(o.id === "rueckkauf" ? { zusatz: `Kostet die Firma ${eur(geld)}`, ...(geld < 100_000 ? { sperre: "Zu wenig Geld in der Kasse" } : {}) } : {}),
              ...(o.id === "abwehren" ? { zusatz: controlPct(s) > 50 ? "Du hast die Mehrheit" : `Du hast ${pct1(controlPct(s))} der Stimmen${treueStimmen(s) > 0 ? `, dazu ${pct1(treueStimmen(s))} von Fonds, die dir vertrauen` : ", und den großen Fonds fehlt das Vertrauen in die Führung"}` } : {}),
            })),
          },
        }
      : {}),
  };
}
