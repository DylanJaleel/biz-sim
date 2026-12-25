import { eur, type Ctx } from "./mna-core";
import { saleTax, settleSale } from "./tax";
import { monthLabel } from "./config";
import { NOTIERT } from "./notiert";
import type { GameState, Notierung, Startup } from "./types";
import { companyValue } from "./venture";

// Einen Teil der eigenen Anteile abgeben und dabeibleiben (Secondary): Nach einer großen Runde
// suchen Fonds noch Anteile. So wird aus Papier Geld, ohne dass die ganze Firma verkauft wird.

export const TEIL = {
  /** Ab der Serie B gibt es Käufer. */
  abStufe: 2,
  /** So lange nach einer Runde gilt ihr Preis noch. */
  fenster: 6,
  abschlag: 0.1,
  wahl: [10, 25, 50] as const,
};

/** Verkauft `teil` (0..1) deiner Anteile zu dieser Bewertung der ganzen Firma. Das Geld geht an dich oder die Holding, der die Firma gehört. */
export function verkaufeTeil(ctx: Ctx, s: Startup, teil: number, bewertung: number, an: string, notes?: string[]): Startup {
  const { state } = ctx;
  const pct = s.stake * teil;
  const erloes = Math.round((pct / 100) * bewertung);
  if (pct <= 0 || erloes <= 0) return s;
  state.cash += settleSale(state, s, erloes, erloes, teil);
  const id = s.notiert || an === "Börse" ? "boerse" : `growth-${an.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  const da = s.capTable.some((h) => h.id === id);
  ctx.lesson("secondary");
  notes?.push(`${s.name}: Du verkaufst ${pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % der Firma an ${an} für ${eur(erloes)}.`);
  return {
    ...s,
    stake: s.stake - pct,
    playerCost: (s.playerCost ?? 0) * (1 - teil),
    playerPref: (s.playerPref ?? 0) * (1 - teil),
    capTable: da ? s.capTable.map((h) => (h.id === id ? { ...h, pct: h.pct + pct } : h)) : [...s.capTable, { id, name: an, kind: "investor", pct }],
    teile: [...(s.teile ?? []), { month: state.month, pct, erloes, basis: Math.round((s.playerCost ?? 0) * teil), an }],
  };
}

export interface TeilView {
  /** Warum gerade nicht, oder null. */
  sperre: string | null;
  /** Bewertung der ganzen Firma, die der Käufer zahlt. */
  bewertung: number;
  kaeufer: string;
  bis?: number;
  wahl: { teil: number; pct: number; erloes: number; steuer: number; bleibt: number }[];
  bisher: number;
  konto: string;
}

const letzteRunde = (s: Startup) => s.venture?.log.filter((l) => l.amount > 0 && !l.bridge && !l.down && l.stage >= TEIL.abStufe).at(-1);

export function teilView(state: GameState, s: Startup): TeilView | null {
  if (s.status !== "active" || s.stake <= 0) return null;
  if (s.notiert) return anDerBoerse(state, s, s.notiert);
  if (!s.venture) return null;
  const runde = letzteRunde(s);
  const bewertung = Math.round(companyValue(s) * (1 - TEIL.abschlag));
  const schon = runde !== undefined && s.teile?.some((t) => t.month >= runde.month);
  const sperre = !runde
    ? "Käufer für einzelne Anteile gibt es ab der Serie B."
    : state.month - runde.month >= TEIL.fenster
      ? "Nach der nächsten Runde gibt es wieder Käufer. Der letzte Preis ist älter als ein halbes Jahr."
      : schon
        ? "Seit der letzten Runde hast du schon verkauft. Wer jetzt noch einmal abgibt, macht die anderen nervös."
        : state.rounds.some((r) => r.startupId === s.id && r.status === "open")
          ? "Erst die offene Runde entscheiden."
          : null;
  return {
    sperre,
    bewertung,
    kaeufer: runde?.lead || "Ein Growth-Fonds",
    ...(runde && !sperre ? { bis: runde.month + TEIL.fenster - 1 } : {}),
    ...auswahl(state, s, bewertung),
  };
}

/** Aktien der eigenen notierten Firma: nach der Sperrfrist einmal im Quartal, zum Kurs mit kleinem Abschlag. */
function anDerBoerse(state: GameState, s: Startup, n: Notierung): TeilView {
  const bewertung = Math.round(n.kurs * (1 - NOTIERT.verkauf.abschlag));
  const zuletzt = s.teile?.filter((t) => t.month > n.seit).at(-1)?.month;
  const sperre =
    state.month - n.seit < NOTIERT.sperre
      ? `Bis ${monthLabel(n.seit + NOTIERT.sperre)} gilt die Sperrfrist: Wer eine Firma an die Börse bringt, darf nicht gleich verkaufen.`
      : zuletzt !== undefined && state.month - zuletzt < 3
        ? "Einmal im Quartal ist genug. Wenn der größte Eigentümer ständig verkauft, fällt der Kurs."
        : null;
  return { sperre, bewertung, kaeufer: "Die Börse", ...auswahl(state, s, bewertung) };
}

function auswahl(state: GameState, s: Startup, bewertung: number): Pick<TeilView, "wahl" | "bisher" | "konto"> {
  return {
    wahl: TEIL.wahl.map((w) => {
      const pct = (s.stake * w) / 100;
      const erloes = Math.round((pct / 100) * bewertung);
      const st = saleTax(state, s, erloes, w / 100);
      return { teil: w, pct, erloes, steuer: Math.max(0, st.tax) + st.lockTax, bleibt: s.stake - pct };
    }),
    bisher: (s.teile ?? []).reduce((n, t) => n + t.erloes, 0),
    konto: saleTax(state, s, 0).holding ?? "dein Privatkonto",
  };
}

export function playTeilverkauf(ctx: Ctx, s: Startup, teil: number): void {
  const v = teilView(ctx.state, s);
  if (!v) return ctx.fail("Von dieser Firma kannst du keine einzelnen Anteile verkaufen.");
  if (v.sperre) return ctx.fail(v.sperre);
  if (!(TEIL.wahl as readonly number[]).includes(teil)) return ctx.fail("Diese Menge gibt es nicht.");
  ctx.spend("ventureRound", `Anteile verkaufen: ${s.name}`, 1);
  const next = verkaufeTeil(ctx, s, teil / 100, v.bewertung, v.kaeufer);
  ctx.replace(next);
  const t = next.teile!.at(-1)!;
  ctx.mail({
    kind: "shares",
    from: v.kaeufer,
    subject: `${s.name}: ${eur(t.erloes)} überwiesen`,
    body: `Wir haben dir ${t.pct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % der Firma abgekauft. Das Geld liegt auf: ${v.konto}. Dir bleiben ${next.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.`,
    startupId: s.id,
  });
}
