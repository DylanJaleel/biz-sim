import { gendered, personOf } from "./network";
import { FAELLE } from "./faelle-texte";
import { bilanz, FallFehler, gibtZuSehen, spiele, zuZweit, type Fall, type Figur, type Wirkung } from "./fall-regeln";
import { applyDelta } from "./sim";
import { luxFall } from "./luxemburg";
import { standortFall } from "./standorte";
import type { Ctx } from "./mna-core";
import type { TravelOption, TripResult } from "./travel";
import type { GameState, Gig, IncomeLines, Nachspiel, Startup } from "./types";

// Termine vor Ort: Jeder Auftrag ist ein eigener Fall mit einer Person, die etwas von dir will.
// Ein Fall besteht aus Knoten: reden, sich umsehen, eine Zahl nennen, ein Papier prüfen.
// Der Browser spielt ihn mit denselben Regeln durch (fall-regeln.ts) und schickt nur die Züge.

/** Vom Honorar eines Folgeauftrags bleibt dir dieser Teil, den Rest kostet dein Team. */
const TEAM_ANTEIL = 0.6;

/** Der Fall zu einem Auftrag: der passende, der am längsten nicht dran war. Namen aus dem Netzwerk werden eingesetzt. */
export function fallFuer(state: GameState, gig: Gig): Fall | null {
  if (gig.standort) return standortFall(state, gig);
  if (gig.lux) return luxFall(state, gig);
  const alle = FAELLE.filter((f) => (f.stadt ? f.stadt === gig.city : f.kind === gig.kind));
  const pool = alle.some((f) => f.stadt) ? alle.filter((f) => f.stadt) : alle;
  if (!pool.length) return null;
  const log = state.faelle?.log ?? [];
  const fest = gig.trip?.fall && pool.find((f) => f.id === gig.trip!.fall);
  const zuletzt = (id: string) => log.reduce((m, l) => (l.id === id ? Math.max(m, l.month) : m), -1);
  const fall = fest || [...pool].sort((a, b) => zuletzt(a.id) - zuletzt(b.id))[state.seed % 2 && pool.every((f) => zuletzt(f.id) < 0) ? pool.length - 1 : 0]!;
  const c = gig.contactId ? state.contacts.find((x) => x.id === gig.contactId) : undefined;
  if (!c) return JSON.parse(gendered(JSON.stringify(fall).replaceAll("{person}", fall.person.name), fall.person.figur.startsWith("f"))) as Fall;
  const p = personOf(state, c);
  const fuer = JSON.parse(gendered(JSON.stringify(fall).replaceAll("{person}", p.name), p.female)) as Fall;
  return { ...fuer, person: { name: p.name, rolle: `${p.role}, ${gig.client}`, figur: figurFuer(p.name, p.female) } };
}

/** Jeder Name behält sein Gesicht. Stehen mehrere im Raum, bekommt niemand ein schon vergebenes. */
export function figurFuer(name: string, female: boolean, vergeben: readonly Figur[] = []): Figur {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const wahl = (n: number) => `${female ? "f" : "m"}${1 + ((h + n) % 6)}` as Figur;
  for (let n = 0; n < 6; n++) if (!vergeben.includes(wahl(n))) return wahl(n);
  return wahl(0);
}

/** Rechnet einen gespielten Termin ab. Er muss zu Ende gespielt sein. */
export function besuche(fall: Fall, zuege: readonly number[], gig: Gig, option: Pick<TravelOption, "days" | "impress" | "prep">, frei = Infinity, zweit = false): TripResult & { wirkungen: Wirkung[] } {
  const s = spiele(zweit ? zuZweit(fall) : fall, zuege, option.prep);
  if (s.knoten) throw new FallFehler("Der Termin ist noch nicht zu Ende.");
  const b = bilanz(s.wirkungen);
  // Wer groß vorfährt, darf etwas mehr verlangen.
  const auftritt = option.impress >= 2 ? 0.05 : 0;
  const gut = b.honorar * 10 + b.ruf + b.waerme / 10 + s.wirkungen.reduce((a, w) => a + (w.guete ?? 0), 0) / 4;
  // Wo es nichts zu entdecken gibt, macht ihr zu zweit Eindruck, wenn es gut läuft.
  const eindruck = zweit && gut > 0 && !gibtZuSehen(fall) ? 1 : 0;
  return {
    fee: Math.round((gig.fee * (1 + b.honorar + auftritt)) / 50) * 50,
    reputation: b.ruf + eindruck,
    // Ein Tag länger geht nur, solange der Monat ihn hergibt.
    days: Math.max(1, gig.days + option.days + Math.min(b.tage, Math.max(0, frei - gig.days - option.days))),
    warmth: b.waerme,
    success: gut > 0,
    head: gut >= 3 ? "Das bleibt in Erinnerung" : gut > 0 ? "Ein guter Tag" : gut === 0 ? "Erledigt" : "Das lief nicht gut",
    text: s.verlauf.at(-1)?.text ?? "",
    wirkungen: s.wirkungen,
  };
}

/** Die Firma, an der dir am meisten gehört: Um sie geht es unterwegs und in den Folgen. */
export function deineFirma(state: GameState): Startup | undefined {
  return state.startups.filter((s) => s.status === "active" && !s.corporate && s.stake > 0).sort((a, b) => b.stake - a.stake || a.id.localeCompare(b.id))[0];
}

/** Was unterwegs entschieden wurde, wirkt sofort. */
export function wirkeUnterwegs(ctx: Ctx, gig: Gig, fall: Fall & { kontaktId?: string }, zuege: readonly number[]): void {
  const s = spiele(fall, zuege, false);
  if (s.knoten) throw new FallFehler("Das Gespräch unterwegs ist noch nicht zu Ende.");
  const { state } = ctx;
  const b = bilanz(s.wirkungen);
  if (b.ruf) ctx.reputation(b.ruf);
  const c = fall.kontaktId && state.contacts.find((x) => x.id === fall.kontaktId);
  if (c) c.warmth = Math.min(100, Math.max(0, c.warmth + b.waerme));
  for (const w of s.wirkungen) {
    const firma = w.jetzt && deineFirma(state);
    if (firma) ctx.replace(applyDelta(firma, w.jetzt!));
  }
  merkeFall(state, gig, fall, s.wirkungen);
}

/** Trägt die späteren Folgen ein. Eine Folge für eine Firma trifft die, an der dir am meisten gehört. */
export function merkeFall(state: GameState, gig: Gig, fall: Fall, wirkungen: readonly Wirkung[]): void {
  const f = (state.faelle ??= { log: [], nach: [] });
  f.log = [...f.log, { id: fall.id, month: state.month }].slice(-60);
  const firma = gig.standort ? state.startups.find((x) => x.name === gig.client && x.status === "active") : deineFirma(state);
  for (const { spaeter: s } of wirkungen) {
    if (!s) continue;
    const n: Nachspiel = { month: state.month + s.monate, von: s.von, betreff: s.betreff, text: s.text, geld: s.geld ? Math.round((gig.fee * s.geld) / 50) * 50 : undefined, ruf: s.ruf };
    if (s.firma) {
      if (firma) {
        n.startupId = firma.id;
        n.delta = s.firma;
      } else {
        n.ruf = (n.ruf ?? 0) + 1;
      }
      n.text = n.text.replaceAll("{firma}", firma?.name ?? "dein nächstes Unternehmen");
    }
    if (s.auftrag) {
      n.geld = Math.round((gig.fee * s.auftrag.faktor * TEAM_ANTEIL) / 50) * 50;
      n.auftrag = s.auftrag.titel;
    }
    f.nach.push(n);
  }
}

/** Zu Monatsbeginn: Was aus früheren Terminen geworden ist, kommt als Post zurück. `month` ist der neue Monat. */
export function nachspielMonat(ctx: Ctx, month: number, income: IncomeLines, notes: string[]): void {
  const { state } = ctx;
  const f = state.faelle;
  if (!f?.nach.length) return;
  const faellig = f.nach.filter((n) => n.month <= month);
  f.nach = f.nach.filter((n) => n.month > month);
  for (const n of faellig) {
    const folgen: string[] = [];
    if (n.startupId && n.delta) {
      const s = state.startups.find((x) => x.id === n.startupId);
      if (!s || s.status !== "active") continue;
      ctx.replace(applyDelta(s, n.delta));
      folgen.push(`Wirkt direkt auf ${s.name}.`);
    }
    if (n.auftrag) folgen.push(`Neuer Auftrag: „${n.auftrag}“. Dein Team übernimmt ihn, dein Anteil ist überwiesen.`);
    if (n.geld) {
      state.cash += n.geld;
      income.consulting += n.geld;
      folgen.push(`${n.geld > 0 ? "Gutschrift" : "Belastung"}: ${Math.abs(n.geld).toLocaleString("de-DE")} €.`);
    }
    if (n.ruf) {
      ctx.reputation(n.ruf);
      folgen.push(n.ruf > 0 ? "Dein Ruf steigt." : "Dein Ruf leidet.");
    }
    ctx.mail({ kind: "network", from: n.von, subject: n.betreff, body: `${n.text}\n\n${folgen.join(" ")}`.trim(), ...(n.startupId ? { startupId: n.startupId } : {}) });
    notes.push(`${n.von}: ${n.betreff}.`);
  }
}

