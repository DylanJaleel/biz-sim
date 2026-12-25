import { controlPct } from "./captable";
import { GRUENDE, GRUND_NAME, STIMMEN, WER, type Grund } from "./kunden-texte";
import { mnaRandom } from "./lbo";
import { roundTo, type Ctx } from "./mna-core";
import { verlust } from "./krise";
import { modellVon } from "./modell";
import { bekannter } from "./ruhm";
import { applyDelta } from "./sim";
import type { GameState, Startup } from "./types";
import { companyValue } from "./venture";

// Kundenstimmen: Vier Gründe, warum Kunden kommen oder gehen. Jeder folgt aus dem, was in der Firma passiert:
// Marge, Produkt, Arbeit je Kopf und Stimmung, Bekanntheit im Markt. Du siehst sie, wenn etwas kippt.

export const KUNDEN = {
  /** Ab hier gehen Kunden, ab hier kommen welche von selbst. */
  tief: 35,
  hoch: 78,
  verlust: 0.006,
  zuwachs: 0.002,
  pause: 14,
  frist: 3,
  wert: 1_000_000,
  bonus: 9,
  /** So lange gehen Kunden; danach sind die Unzufriedenen weg. Erholt sich der Wert, zählt es beim nächsten Mal neu. */
  dauer: 6,
  erholt: 45,
} as const;

export interface KundenStand {
  werte: Record<Grund, number>;
  /** Womit die Kunden vergleichen: der Preis und die Arbeit je Kopf, an die sie sich gewöhnt haben. */
  marge: number;
  last: number;
  bonus?: { k: Grund; plus: number; bis: number };
  offen?: { k: Grund; bis: number };
  naechste: number;
  /** Bis dahin verliert die Firma Kunden. */
  verlustBis?: number;
  /** Was zuletzt beschlossen wurde. */
  zuletzt?: { month: number; k: Grund; text: string; von: number };
}
export type KundenAction = { type: "kunden"; startupId: string; wahl: 0 | 1 | 2 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const last = (s: Startup) => (s.metrics.revenue * s.metrics.grossMargin) / Math.max(1, s.metrics.team);
const start = (s: Startup): KundenStand => ({ werte: ziel(s, { marge: s.metrics.grossMargin, last: last(s) }), marge: s.metrics.grossMargin, last: last(s), naechste: 0 });
export const kundenVon = (s: Startup): KundenStand => s.kunden ?? start(s);

/** Wohin sich die Meinung bewegt, wenn alles bleibt, wie es heute ist. */
function ziel(s: Startup, k: Pick<KundenStand, "marge" | "last" | "bonus">, month = 0): Record<Grund, number> {
  const m = s.metrics;
  const plus = (g: Grund) => (k.bonus?.k === g && month <= k.bonus.bis ? k.bonus.plus : 0);
  const mehrArbeit = k.last > 0 ? last(s) / k.last - 1 : 0;
  return {
    preis: clamp(62 - (m.grossMargin - k.marge) * 420 + (m.axes.product - 50) * 0.15 + plus("preis"), 5, 98),
    qualitaet: clamp(18 + m.axes.product * 0.78 + plus("qualitaet"), 5, 98),
    service: clamp(24 + m.morale * 0.6 - Math.max(0, mehrArbeit) * 70 + plus("service"), 5, 98),
    bekannt: clamp(18 + m.axes.market * 0.78 + plus("bekannt"), 5, 98),
  };
}

/** Der Satz hinter einer Zahl, mit dem, was in der Firma wirklich passiert ist. */
function warum(s: Startup, k: KundenStand, g: Grund, month: number): string {
  const m = s.metrics;
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  if (k.bonus?.k === g && month <= k.bonus.bis) return `${k.zuletzt?.text ?? "Deine Entscheidung"} wirkt noch.`;
  if (g === "preis") {
    const d = m.grossMargin - k.marge;
    return d > 0.015 ? `Die Marge ist von ${pct(k.marge)} auf ${pct(m.grossMargin)} gestiegen. Kunden merken das am Preis.` : d < -0.015 ? `Die Marge ist auf ${pct(m.grossMargin)} gesunken. Kunden bekommen mehr fürs Geld.` : `Die Marge liegt stabil bei ${pct(m.grossMargin)}.`;
  }
  if (g === "service") {
    const d = k.last > 0 ? last(s) / k.last - 1 : 0;
    if (d > 0.12) return `Jeder im Team stemmt ${pct(d)} mehr als vor einem Jahr.`;
    return m.morale < 45 ? `Die Stimmung im Team liegt nur bei ${Math.round(m.morale)}. Das spüren Kunden.` : `Das Team ist gut besetzt, die Stimmung liegt bei ${Math.round(m.morale)}.`;
  }
  const v = Math.round(g === "qualitaet" ? m.axes.product : m.axes.market);
  if (g === "qualitaet") return v < 45 ? `Das Angebot ist schwach, ${v} von 100 Punkten.` : `Das Angebot steht bei ${v} von 100 Punkten.`;
  return v < 45 ? `Im Markt kennen euch wenige, ${v} von 100 Punkten.` : `Im Markt steht ihr bei ${v} von 100 Punkten.`;
}

// ---------------------------------------------------------------------------
// Drei Antworten je Grund: Jede ändert die Firma selbst, die Meinung folgt daraus.
// ---------------------------------------------------------------------------

interface Antwort {
  label: string;
  text: string;
  /** Anteil eines Monatsumsatzes, einmalig aus der Kasse der Firma. */
  kosten: number;
  tage?: number;
  tu: (s: Startup, k: KundenStand, month: number) => Startup;
}
const mit = (s: Startup, k: Partial<KundenStand>): Startup => ({ ...s, kunden: { ...kundenVon(s), ...k } });
const hilft = (k: Grund, plus: number, month: number) => ({ bonus: { k, plus, bis: month + KUNDEN.bonus } });
const ANTWORT: Record<Grund, [Antwort, Antwort, Antwort]> = {
  preis: [
    { label: "Preise senken", text: "3 Punkte weniger Marge, dauerhaft. Die Kunden merken es sofort.", kosten: 0, tu: (s) => applyDelta(s, { grossMargin: -0.03 }) },
    { label: "Den Preis erklären", text: "Zeigen, was drinsteckt. Die Kunden gewöhnen sich schneller an den Preis, die Marge bleibt.", kosten: 0.3, tu: (s, k, m) => mit(s, { marge: k.marge + (s.metrics.grossMargin - k.marge) * 0.6, ...hilft("preis", 6, m) }) },
    { label: "Eine kleine Variante anbieten", text: "Weniger drin, weniger Preis. 1 Punkt Marge weniger, dafür 2 % mehr Umsatz.", kosten: 0.12, tu: (s, k, m) => mit(applyDelta(s, { grossMargin: -0.01, revenuePct: 0.02 }), hilft("preis", 10, m)) },
  ],
  qualitaet: [
    { label: "Das Angebot überarbeiten", text: "Teuer, aber es löst das Problem: 12 Punkte mehr beim Angebot.", kosten: 0.7, tu: (s) => applyDelta(s, { axes: { product: 12 } }) },
    { label: "Alles vor der Auslieferung prüfen", text: "4 % mehr laufende Kosten, 6 Punkte mehr beim Angebot.", kosten: 0, tu: (s) => applyDelta(s, { opex: roundTo(s.metrics.opex * 0.04, 100), axes: { product: 6 } }) },
    { label: "Großzügig umtauschen", text: "Beruhigt für neun Monate, am Angebot ändert sich nichts.", kosten: 0.2, tu: (s, _k, m) => mit(s, hilft("qualitaet", 16, m)) },
  ],
  service: [
    { label: "Leute einstellen", text: "8 % mehr Leute, dauerhaft mehr Kosten. Alle können wieder durchatmen.", kosten: 0, tu: (s) => applyDelta(s, { team: Math.max(1, Math.round(s.metrics.team * 0.08)), morale: 6 }) },
    { label: "Bessere Software", text: "Einmal teuer, danach schafft jeder mehr, ohne dass es Kunden merken.", kosten: 0.5, tu: (s, k, m) => mit(applyDelta(s, { morale: 2 }), { last: Math.max(k.last, last(s)), ...hilft("service", 8, m) }) },
    { label: "Die wichtigsten Kunden zuerst", text: "Kostet nichts. Die Großen sind froh, ihr hängt danach stärker an ihnen.", kosten: 0, tu: (s, _k, m) => mit(applyDelta(s, { topCustomer: 0.04 }), hilft("service", 12, m)) },
  ],
  bekannt: [
    { label: "Große Kampagne", text: "Überall zu sehen: 12 Punkte mehr Bekanntheit im Markt.", kosten: 0.8, tu: (s) => applyDelta(s, { axes: { market: 12 } }) },
    { label: "Zufriedene Kunden erzählen lassen", text: "Günstig und glaubwürdig, 5 Punkte mehr im Markt.", kosten: 0.12, tu: (s) => applyDelta(s, { axes: { market: 5 } }) },
    { label: "Du trittst selbst für sie auf", text: "Dein Name zieht: Je bekannter du bist, desto mehr bringt es, 3 bis 12 Punkte.", kosten: 0, tage: 1, tu: (s) => s },
  ],
};

export function playKunden(ctx: Ctx, s: Startup | undefined, wahl: 0 | 1 | 2): void {
  const { state } = ctx;
  const o = s?.kunden?.offen;
  if (!s || s.status !== "active" || !o) return ctx.fail("Hier ist gerade nichts zu entscheiden.");
  const a = ANTWORT[o.k][wahl];
  const kosten = roundTo(s.metrics.revenue * a.kosten, 100);
  if (kosten > s.metrics.cash) return ctx.fail(`In der Kasse von ${s.name} liegt dafür zu wenig.`);
  if (a.tage) ctx.spend("platform", `Auftritt für ${s.name}`, a.tage);
  const k = kundenVon(s);
  let n = a.tu(kosten > 0 ? applyDelta(s, { cash: -kosten }) : s, k, state.month);
  if (o.k === "bekannt" && wahl === 2) {
    n = applyDelta(n, { axes: { market: 3 + (state.ruhm?.stufe ?? 0) * 2.25 } });
    bekannter(ctx, 1, `Auftritt für ${s.name}`);
  }
  ctx.replace(mit(n, { offen: undefined, zuletzt: { month: state.month, k: o.k, text: a.label, von: Math.round(k.werte[o.k]) } }));
  ctx.lesson("kundenstimmen");
}

// ---------------------------------------------------------------------------
// Jeden Monat
// ---------------------------------------------------------------------------

export function kundenMonat(ctx: Ctx, notes: string[]): void {
  const { state } = ctx;
  let gemeldet = state.startups.some((s) => s.status === "active" && s.kunden?.offen);
  for (const s0 of state.startups.filter((s) => s.status === "active" && !s.corporate && s.metrics.revenue > 0)) {
    const alt = kundenVon(s0);
    const zu = ziel(s0, alt, state.month);
    const werte = Object.fromEntries(GRUENDE.map((g) => [g, alt.werte[g] + (zu[g] - alt.werte[g]) * 0.3])) as Record<Grund, number>;
    // Kunden gewöhnen sich langsam an neue Preise, und das Team an mehr Arbeit.
    const k: KundenStand = { ...alt, werte, marge: alt.marge + (s0.metrics.grossMargin - alt.marge) * 0.05, last: alt.last + (last(s0) - alt.last) * 0.08 };
    if (k.bonus && state.month > k.bonus.bis) k.bonus = undefined;
    if (k.offen && state.month > k.offen.bis) {
      notes.push(`${s0.name}: Zum Thema ${GRUND_NAME[k.offen.k]} kam keine Antwort. Die Kunden entscheiden mit den Füßen.`);
      k.offen = undefined;
    }
    const tiefster = Math.min(...GRUENDE.map((g) => werte[g]));
    if (tiefster < KUNDEN.tief) k.verlustBis ??= state.month + KUNDEN.dauer - 1;
    else if (tiefster >= KUNDEN.erholt) k.verlustBis = undefined;
    const wirkung = kundenWirkung(k, state.month);
    const s = wirkung === 0 ? s0 : applyDelta(s0, wirkung < 0 ? verlust(s0, wirkung) : { revenuePct: wirkung });
    // Drei Monate nach deiner Entscheidung zeigt sich, was sie gebracht hat.
    if (k.zuletzt && state.month === k.zuletzt.month + 3) {
      const jetzt = Math.round(werte[k.zuletzt.k]);
      notes.push(`${s.name}: „${k.zuletzt.text}“ ${jetzt > k.zuletzt.von + 2 ? "hat gewirkt" : "hat noch nicht geholfen"}. ${GRUND_NAME[k.zuletzt.k]} steht bei den Kunden jetzt bei ${jetzt} statt ${k.zuletzt.von} Punkten.`);
    }
    if (!gemeldet && !k.offen && state.month >= k.naechste && controlPct(s) > 50 && companyValue(s) >= KUNDEN.wert) {
      const g = [...GRUENDE].sort((a, b) => werte[a] - werte[b])[0]!;
      if (werte[g] < KUNDEN.tief) {
        gemeldet = true;
        k.offen = { k: g, bis: state.month + KUNDEN.frist };
        k.naechste = state.month + KUNDEN.pause;
        const z = stimme(state, s, g, werte[g], 0);
        notes.push(`${s.name}: Kunden gehen wegen ${GRUND_NAME[g]}.`);
        ctx.mail({ kind: "news", from: `${s.name}, Kundendienst`, subject: `${s.name}: Kunden gehen wegen ${GRUND_NAME[g]}`, body: `„${z.text}“ Das schreibt uns: ${z.wer}. Solche Sätze lesen wir gerade oft. ${warum(s, k, g, state.month)} Solange das so bleibt, verlieren wir jeden Monat 0,6 % Umsatz, etwa ein halbes Jahr lang.`, startupId: s.id, action: "kunden" });
      }
    }
    ctx.replace({ ...s, kunden: k });
  }
}
/** Umsatz im Monat, der wegen der Meinung der Kunden kommt oder geht. */
export function kundenWirkung(k: KundenStand, month: number): number {
  const w = GRUENDE.map((g) => k.werte[g]);
  return (w.some((x) => x < KUNDEN.tief) && month <= (k.verlustBis ?? month) ? -KUNDEN.verlust : 0) + (w.filter((x) => x >= KUNDEN.hoch).length >= 2 ? KUNDEN.zuwachs : 0);
}

// ---------------------------------------------------------------------------
// Ansicht
// ---------------------------------------------------------------------------

const stufe = (v: number): "gut" | "mittel" | "schlecht" => (v >= 62 ? "gut" : v >= 42 ? "mittel" : "schlecht");
function stimme(state: GameState, s: Startup, g: Grund, v: number, i: number): { text: string; wer: string } {
  const art = ["marke", "finanz", "markt"].includes(modellVon(s).id) ? "privat" : "firmen";
  // Alle drei Monate melden sich andere.
  const r = mnaRandom(state, `kunden|${s.id}|${g}|${Math.floor(state.month / 3)}|${i}`);
  const l = STIMMEN[art][g][stufe(v)];
  const ab = Math.floor(mnaRandom(state, `kundenwer|${s.id}|${Math.floor(state.month / 3)}`)() * 10);
  return { text: l[Math.floor(r() * l.length)]!, wer: WER[art][(ab + GRUENDE.indexOf(g) * 3) % 10]! };
}

export interface KundenView {
  startupId: string;
  zeilen: { k: Grund; name: string; wert: number; stufe: "gut" | "mittel" | "schlecht"; stimme: string; wer: string; warum: string }[];
  fazit: string;
  offen?: { name: string; bis: number; wege: { label: string; text: string; kosten: number; tage: number; sperre?: string }[] };
}
export function kundenView(state: GameState, s: Startup): KundenView | null {
  if (s.corporate || s.metrics.revenue <= 0) return null;
  const k = kundenVon(s);
  const zeilen = GRUENDE.map((g) => {
    const v = k.werte[g];
    const z = stimme(state, s, g, v, 0);
    return { k: g, name: GRUND_NAME[g], wert: Math.round(v), stufe: stufe(v), stimme: z.text, wer: z.wer, warum: warum(s, k, g, state.month) };
  });
  const w = kundenWirkung(k, state.month);
  const unzufrieden = GRUENDE.some((g) => k.werte[g] < KUNDEN.tief);
  const o = k.offen;
  return {
    startupId: s.id,
    zeilen,
    fazit: w < 0 ? "Kunden gehen: rund 0,6 % Umsatz im Monat" : w > 0 ? "Kunden empfehlen euch weiter: 0,2 % mehr Umsatz im Monat" : unzufrieden ? "Wer unzufrieden war, ist schon weg. Neue kommen so nicht." : "Kunden bleiben, aber es kommen keine von selbst dazu",
    ...(o
      ? {
          offen: {
            name: GRUND_NAME[o.k],
            bis: o.bis,
            wege: ANTWORT[o.k].map((a) => {
              const kosten = roundTo(s.metrics.revenue * a.kosten, 100);
              return { label: a.label, text: a.text, kosten, tage: a.tage ?? 0, ...(kosten > s.metrics.cash ? { sperre: "Dafür liegt zu wenig in der Kasse der Firma." } : {}) };
            }),
          },
        }
      : {}),
  };
}
/** Ein Satz für die Quartalsrunde: was Kunden am besten und am schlechtesten finden. */
export function kundenSatz(state: GameState, s: Startup): string {
  const k = kundenVon(s);
  const l = [...GRUENDE].sort((a, b) => k.werte[b] - k.werte[a]);
  const [oben, unten] = [l[0]!, l[3]!];
  return `„Am besten kommt ${GRUND_NAME[oben]} an, ${Math.round(k.werte[oben])} von 100. Am schwächsten ist ${GRUND_NAME[unten]} mit ${Math.round(k.werte[unten])}. ${warum(s, k, unten, state.month)}“`;
}
