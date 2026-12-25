import { mnaRandom } from "./lbo";
import { between, eur, roundTo, type Ctx } from "./mna-core";
import { abrechnen, anteilsWert, bezahleFrueh, einsatzVon, schicksal, type ScoutStake, type ScoutState, type TagWahl } from "./scout";
import type { GameState } from "./types";

// Der Vorstellungstag des Frühprogramms: Zweimal im Jahr zeigen sich die besten
// jungen Firmen. Du siehst Zeichen, keine Gewissheit, und entscheidest, wer mehr
// Geld bekommt. Wer hinfährt, spricht mit den Gründern und sieht klarer.

export const TAG = {
  /** Zweimal im Jahr: Monate, die durch sechs geteilt diesen Rest lassen. */
  monat: 4,
  /** So alt muss eine Firma mindestens sein, damit es etwas zu zeigen gibt. */
  reif: 4,
  firmen: 3,
  days: 1,
  /** Vielfaches des ersten Tickets. */
  mehr: { nach: 2, viel: 5 },
  /** So viel vom heutigen Preis zahlt ein Käufer sofort. */
  verkauf: 0.75,
  preis: { basis: 1.1, zeichen: 0.6 },
} as const;

type Art = "stark" | "klein" | "tot";
/** Wie oft ein Zeichen gut aussieht, je nachdem was wirklich aus der Firma wird. */
const TREFFSICHER: Record<"umsatz" | "team" | "kunden" | "gespraech", Record<Art, number>> = {
  umsatz: { stark: 0.8, klein: 0.5, tot: 0.35 },
  team: { stark: 0.75, klein: 0.55, tot: 0.35 },
  kunden: { stark: 0.75, klein: 0.5, tot: 0.35 },
  gespraech: { stark: 0.9, klein: 0.4, tot: 0.15 },
};

const GUT = {
  team: ["Das Gründerteam ist vollständig.", "Eine starke Entwicklerin ist dazugekommen.", "Zwei erfahrene Leute haben dafür gut bezahlte Stellen aufgegeben.", "Seit der Gründung ist niemand gegangen.", "Die drei haben schon einmal zusammen eine Firma aufgebaut."],
  kunden: ["Die ersten Kunden haben verlängert.", "Kunden empfehlen das Produkt weiter.", "Ein größerer Kunde hat nach dem Test unterschrieben.", "Es gibt eine Warteliste.", "Kunden nutzen das Produkt jeden Tag, nicht nur zum Testen."],
  gespraech: ["Auf harte Fragen kamen klare Zahlen.", "Der Gründer nennt das größte Problem, bevor du fragst.", "Die Gründerin weiß genau, wofür sie dein Geld braucht.", "Im Team widersprechen sie sich offen und finden trotzdem eine Linie.", "Ein Kunde war im Raum und hat von sich aus erzählt."],
};
const SCHLECHT = {
  team: ["Die Technikleitung ist seit Monaten offen.", "Jemand aus dem Gründerteam will aussteigen.", "Im Team gab es zuletzt zwei Kündigungen.", "Alle können verkaufen, niemand kann bauen.", "Zwei Leute aus dem Team haben noch einen anderen Job."],
  kunden: ["Viele Kunden testen, wenige zahlen.", "Der wichtigste Kunde hat gekündigt.", "Kunden bleiben im Schnitt nur drei Monate.", "Der Umsatz kommt fast ganz von einem Kunden.", "Neue Kunden kommen nur über hohe Rabatte."],
  gespraech: ["Auf die Frage nach den Kosten wich der Gründer aus.", "Die Zahlen im Gespräch passten nicht zu den Folien.", "Die Gründerin konnte nicht sagen, wer der nächste Kunde ist.", "Auf jede Schwäche folgte sofort eine Ausrede.", "Während des Gesprächs stritten zwei über die Strategie."],
};

export interface Zeichen {
  id: "umsatz" | "team" | "kunden" | "gespraech";
  label: string;
  text: string;
  gut: boolean;
}

/** The signs of a stake: always the same for the same company, right more often than wrong. */
export function zeichen(state: GameState, x: ScoutStake, besucht = false): Zeichen[] {
  const { art } = schicksal(state, x);
  const r = mnaRandom(state, `scoutzeichen|${x.id}`);
  const pick = (l: string[]) => l[Math.floor(r() * l.length) % l.length]!;
  const umsatzGut = r() < TREFFSICHER.umsatz[art];
  const wuchs = Math.round(umsatzGut ? between(r, 14, 32) : between(r, 1, 6));
  const out: Zeichen[] = [{ id: "umsatz", label: "Umsatz", text: `Plus ${wuchs} % im Monat, noch von kleiner Basis.`, gut: umsatzGut }];
  for (const [id, label] of [
    ["team", "Team"],
    ["kunden", "Kunden"],
    ["gespraech", "Dein Eindruck"],
  ] as const) {
    const gut = r() < TREFFSICHER[id][art];
    const text = pick(gut ? GUT[id] : SCHLECHT[id]);
    if (id !== "gespraech" || besucht) out.push({ id, label, text, gut });
  }
  return out;
}

const guteZeichen = (state: GameState, x: ScoutStake) => zeichen(state, x).filter((z) => z.gut).length;

/** Invites the companies that look best on paper; whoever has presented once does not come again. */
export function ladeEin(ctx: Ctx, sc: ScoutState, wer: string, month: number): void {
  const { state } = ctx;
  const dran = sc.stakes
    .filter((x) => x.status === "laeuft" && x.preis === undefined && month - x.month >= TAG.reif)
    .map((x) => ({ x, n: guteZeichen(state, x) }))
    .sort((a, b) => b.n - a.n || a.x.month - b.x.month)
    .slice(0, TAG.firmen);
  if (dran.length === 0) return;
  for (const { x, n } of dran) x.preis = Math.round((TAG.preis.basis + TAG.preis.zeichen * n) * 100) / 100;
  sc.tag = { month: month + 1, bis: month + 2, firmen: dran.map(({ x }) => ({ id: x.id })) };
  const namen = dran.map(({ x }) => x.name);
  ctx.mail({
    kind: "deal",
    action: "vorstellung",
    from: `${wer}, Frühprogramm`,
    subject: `Vorstellungstag: ${namen.join(", ")}`,
    body: `${namen.length === 1 ? "Eine Firma" : `${namen.length} Firmen`} aus dem Frühprogramm ${namen.length === 1 ? "zeigt" : "zeigen"} dir, wie weit sie ${namen.length === 1 ? "ist" : "sind"}. Du entscheidest, wer mehr Geld bekommt, wen wir halten und wen wir verkaufen. Kommst du selbst, kannst du mit den Gründern sprechen. Ohne Antwort halte ich alle Anteile.`,
  });
}

export const tagBetrag = (x: ScoutStake, wahl: "nach" | "viel") => roundTo(x.ticket * TAG.mehr[wahl], 5000);
export const verkaufsErloes = (x: ScoutStake) => roundTo(anteilsWert(x) * TAG.verkauf, 1000);

export function playTag(ctx: Ctx, a: { move: "besuch" } | { move: "wahl"; id: string; wahl: TagWahl }): void {
  const { state } = ctx;
  const sc = state.scout;
  const tag = sc?.tag;
  if (!sc || !tag || state.month > tag.bis) return ctx.fail("Gerade ist kein Vorstellungstag.");
  if (a.move === "besuch") {
    if (tag.besucht) return ctx.fail("Du warst schon dort.");
    ctx.spend("ventureRound", "Vorstellungstag des Frühprogramms", TAG.days);
    tag.besucht = true;
    return;
  }
  const eintrag = tag.firmen.find((f) => f.id === a.id);
  const x = sc.stakes.find((y) => y.id === a.id);
  if (!eintrag || !x) return ctx.fail("Diese Firma stellt sich nicht vor.");
  if (eintrag.wahl) return ctx.fail("Darüber hast du schon entschieden.");
  if (x.status !== "laeuft") return ctx.fail("Diese Firma läuft nicht mehr im Programm.");
  if (a.wahl === "nach" || a.wahl === "viel") {
    const betrag = tagBetrag(x, a.wahl);
    if (!bezahleFrueh(state, x.von, betrag)) return ctx.fail(`Dafür fehlt dort das Geld: Es kostet ${eur(betrag)}.`);
    // New shares at today's price.
    const wert = ((100 * x.ticket) / x.pct) * (x.preis ?? 1);
    x.pct = Math.round((x.pct + (100 * betrag) / (wert + betrag)) * 10) / 10;
    x.nach = betrag;
    sc.summe.einsatz += betrag;
  } else if (a.wahl === "raus") {
    const erloes = verkaufsErloes(x);
    x.status = "verkauft";
    x.ende = state.month;
    x.erloes = erloes;
    x.spaeter = Math.max(state.month + 2, schicksal(state, x).due);
    sc.summe.erloes += erloes;
    abrechnen(state, x, erloes);
  }
  eintrag.wahl = a.wahl;
}

/** Months after a sale on the pitch day: was it right? */
export function nachspiel(state: GameState, x: ScoutStake): string {
  const { art, faktor } = schicksal(state, x);
  const heute = roundTo(einsatzVon(x) * faktor, 1000);
  const bekam = eur(x.erloes ?? 0);
  if (art === "tot") return `${x.name} hat aufgegeben. Am Vorstellungstag hast du deinen Anteil noch für ${bekam} verkauft.`;
  if (heute > (x.erloes ?? 0) * 1.2) return `${x.name} hat es geschafft. Dein Anteil, für den du am Vorstellungstag ${bekam} bekommen hast, wäre heute ${eur(heute)} wert.`;
  return `${x.name} wurde klein übernommen. Dein Anteil hätte ${eur(heute)} gebracht, am Vorstellungstag hast du dafür ${bekam} bekommen.`;
}

