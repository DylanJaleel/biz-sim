import { abendSperre, bitteSperre, kreiseRead, verbindenSperre, vorstellbar } from "../../lib/game/kreise";
import { KREISE } from "../../lib/game/kreise-texte";
import { offeneFrage, studioBlocker, studioRead } from "../../lib/game/studio";
import { IPO_OPTIONS, ipoBlocker, nextStep } from "../../lib/game/boersengang";
import { netWorth } from "../../lib/game/engine";
import { valueParts } from "../../lib/game/family";
import { fusionBlocker } from "../../lib/game/fusion";
import { FRAGE } from "../../lib/game/hyper";
import { summeBuch } from "../../lib/game/kasse";
import { currentMandates, stelleSperre, STELLEN } from "../../lib/game/team";
import { auftragSperre } from "../../lib/game/suchauftrag";
import { teilView } from "../../lib/game/teilverkauf";
import { vorstandSperre } from "../../lib/game/vorstand";
import type { GameAction, GameState } from "../../lib/game/types";

// Die Systemprüfung: Regeln, die in jedem Monat jedes Spiels gelten müssen. Jeder Fund aus dem echten
// Spiel wird hier zu einer Regel, damit derselbe Fehler nirgends wiederkommt.

const LEER = /\bNaN\b|undefined|Infinity|\[object|\bnull\b|\{[a-z]+\}/;

export function widersprueche(s: GameState): string[] {
  const out: string[] = [];
  const f = (regel: string, was: string) => out.push(`${regel}: ${was}`);
  const aktiv = new Map(s.startups.filter((x) => x.status === "active").map((x) => [x.id, x]));
  const name = (id: string) => `${s.startups.find((x) => x.id === id)?.name ?? id} (${s.startups.find((x) => x.id === id)?.status ?? "fehlt"})`;

  for (const x of aktiv.values()) {
    const m = x.metrics;
    for (const [k, v] of Object.entries(m)) if (typeof v === "number" && !Number.isFinite(v)) f("Zahl", `${x.name}.${k}`);
    // Die Kasse geht auf, und der Verlauf zeigt denselben Stand wie die Firma.
    const [a, b] = [x.history.at(-2), x.history.at(-1)];
    if (b && b.month === s.month) {
      if (Math.abs(b.cash - m.cash) > 1) f("Kasse", `${x.name}: Verlauf ${Math.round(b.cash)}, Firma ${Math.round(m.cash)}`);
      if (a && a.month === s.month - 1 && Math.abs(b.cash - a.cash - summeBuch(b.buch)) > 25) f("Kassenbuch", `${x.name}: ${Math.round(b.cash - a.cash - summeBuch(b.buch))} ohne Grund`);
      if (Math.abs(b.revenue - m.revenue) > 1) f("Verlauf", `${x.name}: Umsatz weicht ab`);
    }
    const summe = x.stake + x.capTable.reduce((n, h) => n + h.pct, 0);
    if (!x.corporate && Math.abs(summe - 100) > 0.6) f("Anteile", `${x.name}: ${summe.toFixed(1)} %`);
    // Was in der Tabelle steht, ergibt den Wert.
    if (m.valuedOn === "ebitda" && !x.corporate) {
      const p = valueParts(m);
      const wert = (p.ev + p.excessCash - p.debt) * (1 + (m.mood ?? 0));
      if (wert > 0 && Math.abs(wert - p.equity) > Math.max(2, wert * 0.001) && p.equity > m.revenue * 12 * 0.2) f("Wertrechnung", `${x.name}: ${Math.round(wert)} statt ${Math.round(p.equity)}`);
      const teile = (x.lbo?.bank ?? 0) + (x.lbo?.vendors ?? []).reduce((n, v) => n + v.amount, 0) + (x.lbo?.earnouts ?? []).reduce((n, e) => n + e.amount, 0);
      if (p.debt > teile + 1) f("Schulden", `${x.name}: ${Math.round(p.debt - teile)} stehen in keiner Zeile`);
    }
    // Glaubwürdig: Marge, Umsatz je Kopf.
    if (!x.corporate && s.month - x.joined > 24) {
      const marge = m.revenue > 0 ? (m.revenue * m.grossMargin - m.opex) / m.revenue : 0;
      if (marge > 0.62) f("Marge", `${x.name}: ${Math.round(marge * 100)} %`);
      const kopf = (m.revenue * 12) / m.team;
      if (kopf > 700_000) f("Umsatz je Kopf", `${x.name}: ${Math.round(kopf / 1000)} Tsd. €, ${Math.round(m.team)} Leute`);
      if (m.team > 60 && m.opex / m.team < 2_500) f("Leute", `${x.name}: ${Math.round(m.team)} Leute bei ${Math.round(m.opex / 1000)} Tsd. € Kosten im Monat`);
    }
    if (x.notiert && !(x.notiert.kurs > 0 && Number.isFinite(x.notiert.aufschlag))) f("Kurs", `${x.name}: ${x.notiert.kurs}`);
    if (x.capTable.some((h) => h.pct < -0.01) || x.stake < -0.01) f("Anteile", `${x.name}: jemand hält weniger als nichts`);
    if (x.fusion && !x.fusionen?.length) f("Fusion", x.name);
  }

  // Jedes Konto erklärt jede Bewegung und schließt an den Vormonat an.
  for (const z of s.auszuege ?? []) {
    if (z.month !== s.month - 1) continue;
    const wer = z.id === "p" ? "Privat" : (s.holdings?.find((h) => h.id === z.id)?.name ?? z.id);
    if (Math.abs(z.geld[1] - z.geld[0] - summeBuch(z.buch)) > 25) f("Kontoauszug", `${wer}: ${z.geld[1] - z.geld[0] - summeBuch(z.buch)} ohne Grund`);
    const vor = s.auszuege!.find((x) => x.id === z.id && x.month === z.month - 1);
    if (vor && Math.abs(vor.geld[1] - z.geld[0]) > 25) f("Kontoauszug", `${wer}: Der Monat beginnt mit ${z.geld[0]}, der letzte endete mit ${vor.geld[1]}`);
  }

  // Wer weg ist, taucht nirgends mehr als lebendig auf.
  const weg = (wo: string, id: string | undefined) => id && !aktiv.has(id) && f("Verweis", `${wo}: ${name(id)}`);
  for (const i of s.items) if (i.status === "open") weg("offene Vorlage", i.startupId);
  for (const h of s.holdings ?? []) for (const id of h.companies) weg(`Holding ${h.name}`, id);
  for (const m of s.team ?? []) for (const x of currentMandates(m)) weg(`Mandat ${m.name}`, x.id);
  for (const e of s.exits) if (e.status === "open") weg("Kaufangebot", e.startupId);
  for (const r of s.rounds) if (r.status === "open") weg("Runde", r.startupId);
  for (const o of s.shareOffers) if (o.status === "open") weg("Anteilsangebot", o.startupId);
  for (const x of s.standorte?.liste ?? []) weg("Standort", x.startupId);
  for (const x of s.standorte?.vorschlaege ?? []) weg("Standortvorschlag", x.startupId);
  for (const v of s.runde?.offen?.vortraege ?? []) if (!v.antwort) weg("Quartalsrunde", v.startupId);
  for (const z of s.runde?.ziele ?? []) weg("Quartalsziel", z.startupId);
  for (const g of s.reports[0]?.gruende ?? []) if (g.id.startsWith("f:") && s.startups.find((x) => x.id === g.id.slice(2))?.status === "merged") f("Verweis", `Monatsabschluss: ${name(g.id.slice(2))}`);

  // Was es einmal gibt, gibt es einmal.
  for (const st of STELLEN) if ((s.team ?? []).filter((m) => (st === "holding" ? m.chair : m.bereich === st && !m.chair)).length > 1) f("Einmalig", `Stelle ${st}`);
  const namen = (s.team ?? []).map((m) => m.name);
  if (new Set(namen).size !== namen.length) f("Einmalig", "zwei Leute mit demselben Namen im Team");
  const wuensche = (s.runde?.offen?.vortraege ?? []).filter((v) => ["leitung", "abwerbung", "last"].includes(v.thema));
  if (wuensche.length > 1) f("Gleichzeitig", `${wuensche.length} Wünsche in einer Runde`);
  const titel = (s.runde?.offen?.vortraege ?? []).map((v) => v.titel);
  for (const t of new Set(titel)) if (titel.filter((x) => x === t).length > 2) f("Gleichzeitig", `${titel.filter((x) => x === t).length} × „${t}“ in der Runde`);

  // Post dieses Monats: keine leeren Stellen, nicht dreimal dasselbe.
  const post = s.mails.filter((m) => m.month === s.month);
  for (const m of post) if (LEER.test(`${m.subject} ${m.body}`)) f("Text", `${m.subject}: ${`${m.subject} ${m.body}`.match(LEER)![0]}`);
  const muster = post.map((m) => `${m.kind}|${m.subject.replace(/[„“"].*?[„“"]|[A-ZÄÖÜ][\wäöüß&.-]+|\d[\d.,]*/g, "·")}`);
  for (const t of new Set(muster)) if (!t.startsWith("founder") && t.length > 14 && muster.filter((x) => x === t).length > 4) f("Gleichzeitig", `${muster.filter((x) => x === t).length} × Post „${t}“`);
  const r = s.reports[0];
  if (r) {
    for (const n of r.notes) if (LEER.test(n)) f("Text", `Notiz: ${n.slice(0, 80)}`);
    if (r.gruende && r.start !== undefined && r.worth !== undefined && Math.abs(r.gruende.reduce((n, g) => n + g.betrag, 0) - (Math.round(r.worth) - r.start)) > 2) f("Monatsabschluss", "Gründe ergeben nicht die Veränderung");
  }
  if (!Number.isFinite(netWorth(s)) || !Number.isFinite(s.cash)) f("Zahl", "Vermögen");
  for (const h of s.holdings ?? []) if (!Number.isFinite(h.cash) || h.cash < -1) f("Holding", `${h.name}: ${Math.round(h.cash)}`);
  const klein = s.gigs.filter((g) => g.month === s.month && g.status === "offered" && !g.lux && !g.standort && g.fee < 5_000);
  if (netWorth(s) > 60_000_000 && klein.length > 0) f("Größenordnung", `Auftrag für ${klein[0]!.fee} € bei ${Math.round(netWorth(s) / 1e6)} Mio. €`);
  return out;
}

/** Züge, die die Bots von sich aus nicht machen: Firmen zusammenlegen, Stellen besetzen, Frühprogramm, Börsengang. */
export function wildeZuege(s: GameState, random: () => number): GameAction[] {
  const out: GameAction[] = [];
  const eins0 = <T,>(xs: readonly T[]): T => xs[Math.floor(random() * xs.length) % xs.length]!;
  const eigene = s.startups.filter((x) => x.status === "active" && !x.corporate);
  const ks = kreiseRead(s);
  if (ks.abend && ks.abend.zeit > 0) {
    const [a, b] = ks.abend.gaeste;
    out.push(random() < 0.4 && a && b && verbindenSperre(s, a, b, true) === null ? { type: "kreis", move: "vorstellen", a, b } : { type: "kreis", move: random() < 0.4 && bitteSperre(s, a!) === null ? "bitten" : "hoeren", person: a! });
  } else if (random() < 0.3) {
    const k = KREISE.find((x) => abendSperre(s, x.id) === null);
    if (k) out.push({ type: "kreis", move: "hin", kreis: k.id });
  }
  for (const [id, k] of Object.entries(ks.leute)) if (k.krise && random() < 0.6) out.push({ type: "kreis", move: "helfen", person: id, wie: (["geld", "tag", "nein"] as const)[Math.floor(random() * 3)]! });
  if (random() < 0.2) {
    const m = vorstellbar(s);
    const [a, b] = [m[Math.floor(random() * m.length)], m[Math.floor(random() * m.length)]];
    if (a && b && verbindenSperre(s, a.id, b.id) === null) out.push({ type: "kreis", move: "verbinden", a: a.id, b: b.id });
  }
  if (random() < 0.15) {
    const paare = eigene.flatMap((a) => eigene.filter((b) => b !== a && fusionBlocker(s, a, b) === null).map((b) => [a, b] as const));
    const p = paare[Math.floor(random() * paare.length)];
    if (p) out.push({ type: "fusion", startupId: p[0].id, mit: p[1].id, modus: random() < 0.5 ? "voll" : "dach", leitung: random() < 0.5 ? "a" : "b" });
  }
  if (random() < 0.2) {
    const st = STELLEN[Math.floor(random() * 4)]!;
    const m = (s.team ?? []).find((x) => stelleSperre(s, x, st) === null);
    if (m) out.push({ type: "stelle", memberId: m.id, stelle: st });
  }
  if (random() < 0.1 && s.team?.[0]) out.push({ type: "scout", move: "start", wer: s.team[0].id, budget: "mittel", zahlt: random() < 0.5 ? "p" : "fonds" });
  if (random() < 0.1 && studioBlocker(s) === null) {
    const st = studioRead(s);
    const [a, b] = st.leute ?? [];
    if (st.pool[0] && a && b) out.push({ type: "studio", move: "found", ideaId: st.pool[0].id, leute: [a.id, b.id], keep: 60, umfang: ([1, 3, 8] as const)[Math.floor(random() * 3)]!, zahlt: "p" });
  }
  for (const c of s.startups.filter((x) => x.status === "active" && x.studio?.frage)) {
    const f = offeneFrage(s, c);
    if (f && random() < 0.7) out.push({ type: "studio", move: "antwort", startupId: c.id, wahl: f.antworten[Math.floor(random() * f.antworten.length)]!.id });
  }
  for (const f of s.scout?.tag?.firmen ?? []) if (!f.wahl) out.push({ type: "scout", move: "wahl", id: f.id, wahl: (["halten", "nach", "viel", "raus"] as const)[Math.floor(random() * 4)]! });
  if (!s.suchauftrag && random() < 0.3 && auftragSperre(s) === null) out.push({ type: "suchauftrag", move: "start", wer: s.team![0]!.id, branche: null, groesse: eins0(["klein", "mittel", "gross"] as const), tempo: eins0(["schnell", "normal", "tief"] as const), zahlt: "p" });
  const g = eigene[Math.floor(random() * eigene.length)];
  if (g && random() < 0.05) out.push({ type: "verkauf", move: "start", startupId: g.id } as never);
  // Börse, Hype, Anteile in Teilen, Vorstand: alles, was eine Firma verändert und sie behält.
  const eins = eins0;
  for (const x of eigene) {
    if (x.gang && x.gang.ab <= s.month) {
      const step = nextStep(x.gang);
      if (step) out.push({ type: "boersengang", startupId: x.id, move: "wahl", wahl: eins(IPO_OPTIONS[step]).id });
    } else if (!x.gang && ipoBlocker(s, x) === null && random() < 0.3) out.push({ type: "boersengang", startupId: x.id, move: "start" });
    if (s.exits.some((e) => e.startupId === x.id && e.ipo && e.status === "open") && random() < 0.7) out.push({ type: "boersengang", startupId: x.id, move: "teil", wahl: eins(["anker", "geteilt"]) });
    if (x.notiert) {
      out.push({ type: "notiert", startupId: x.id, move: "ausblick", wahl: eins(["vorsichtig", "realistisch", "ehrgeizig"] as const) });
      if (random() < 0.2) out.push({ type: "notiert", startupId: x.id, move: "kapital" });
      if (x.notiert.aktivist) out.push({ type: "notiert", startupId: x.id, move: "aktivist", wahl: eins(["sitz", "rueckkauf", "abwehren"] as const) });
    }
    if (x.hyper?.frage && random() < 0.7) out.push({ type: "hype", startupId: x.id, wahl: eins(FRAGE[x.hyper.frage.art].options).id });
    if (teilView(s, x)?.sperre === null && random() < 0.4) out.push({ type: "teilverkauf", startupId: x.id, teil: eins([10, 25, 50]) });
    if (!x.vorstand && vorstandSperre(x) === null && random() < 0.4) out.push({ type: "vorstand", startupId: x.id, art: eins(["wachstum", "ertrag", "zukauf"] as const) });
    if (s.rounds.some((r) => r.startupId === x.id && r.status === "open" && r.bieter)) out.push({ type: "ventureRound", startupId: x.id, move: "bieter", investor: eins([0, 1, 2]) });
  }
  return out;
}
