import { valueEbitda } from "./ebitda";
import { mnaRandom } from "./lbo";
import { eur, type Ctx } from "./mna-core";
import type { Delta, GameState, Startup } from "./types";
import { KLAUSELN, NACHFRAGEN, type Absatz, type KlauselId } from "./urkunde-regeln";

// Der Kaufvertrag beim Notar. Vereinbart sind vier Punkte, in der Urkunde
// stehen sie in Juristendeutsch. Manchmal weicht einer ab: Wer ihn findet,
// lässt ihn ändern. Wer unterschreibt, ohne ihn zu finden, trägt die Folge.

export { NOTAR_AB, zumNotar } from "./urkunde-regeln";

/** So oft weicht ein Absatz ab. */
const FALLE = 0.65;
const JAHRE = { 2: "zwei", 3: "drei", 4: "vier" } as const;

function falleIn(state: GameState, s: Startup): KlauselId | null {
  const r = mnaRandom(state, `urkunde|${s.id}`);
  return r() < FALLE ? KLAUSELN[Math.floor(r() * KLAUSELN.length)]! : null;
}

/** Die vier Absätze dieses Vertrags. Zahlen wechseln von Firma zu Firma, damit Auswendiglernen nicht hilft. */
export function urkundeFuer(state: GameState, s: Startup): Absatz[] {
  const falle = falleIn(state, s);
  const r = mnaRandom(state, `urkunde|zahlen|${s.id}`);
  const jahre = ([2, 3, 4] as const)[Math.floor(r() * 3)]!;
  const mieteJahre = [8, 10, 12][Math.floor(r() * 3)]!;
  const personal = [18, 24, 30][Math.floor(r() * 3)]!;
  const wort = JAHRE[jahre];
  const bau = (id: KlauselId, titel: string, vereinbart: string, richtig: string, falsch: string, antwort: string): Absatz =>
    falle === id
      ? { id, titel, vereinbart, text: falsch, antwort, stimmt: false }
      : { id, titel, vereinbart, text: richtig, antwort: "„Das steht so, wie Sie es vereinbart haben. Ich lese gern weiter.“", stimmt: true };
  return [
    bau(
      "wettbewerb",
      "§ 4 Wettbewerb",
      `${jahre} Jahre kein Wettbewerb`,
      `Der Verkäufer unterlässt es für die Dauer von ${wort} Jahren ab Vollzug, unmittelbar oder mittelbar im Geschäftszweig der Gesellschaft tätig zu werden.`,
      `Der Verkäufer unterlässt es für die Dauer von ${wort} Quartalen ab Vollzug, unmittelbar oder mittelbar im Geschäftszweig der Gesellschaft tätig zu werden.`,
      `„Tatsächlich: Hier steht Quartale, vereinbart waren Jahre. Ich ändere das, bevor jemand unterschreibt.“`,
    ),
    bau(
      "gewinn",
      "§ 5 Gewinn",
      "Der Gewinn dieses Jahres gehört dir",
      "Der noch nicht ausgeschüttete Gewinn des laufenden Geschäftsjahres steht in voller Höhe dem Käufer zu.",
      "Der noch nicht ausgeschüttete Gewinn des laufenden Geschäftsjahres steht bis zum Bilanzstichtag dem bisherigen Gesellschafter zu.",
      "„Sie haben recht, der bisherige Gesellschafter ist der Verkäufer. Vereinbart war es andersherum. Das streiche ich.“",
    ),
    bau(
      "miete",
      "§ 7 Betriebsgelände",
      `Miete ${mieteJahre} Jahre fest`,
      `Der Verkäufer vermietet das Betriebsgelände auf ${mieteJahre} Jahre an die Gesellschaft. Der Mietzins bleibt über die gesamte Laufzeit unverändert.`,
      `Der Verkäufer vermietet das Betriebsgelände auf ${mieteJahre} Jahre an die Gesellschaft. Der Mietzins bleibt im ersten Jahr unverändert und wird danach vom Vermieter festgesetzt.`,
      `„Fest ist die Miete so nur im ersten Jahr. Vereinbart waren ${mieteJahre}. Das nehme ich heraus.“`,
    ),
    bau(
      "personal",
      "§ 9 Mitarbeiter",
      `${personal} Monate keine Abwerbung`,
      `Dem Verkäufer ist es für ${personal} Monate untersagt, Mitarbeiter der Gesellschaft abzuwerben oder zu beschäftigen.`,
      `Dem Verkäufer ist es für ${personal} Monate untersagt, Mitarbeiter der Gesellschaft abzuwerben. Leitende Angestellte sind hiervon ausgenommen.`,
      "„Der letzte Satz nimmt gerade die wichtigen Leute aus. Davon stand nichts im Handschlag. Ich streiche ihn.“",
    ),
  ];
}

/** Was eine übersehene Klausel anrichtet: wann, in welcher Höhe, und wie du davon erfährst. */
function folge(s: Startup, id: KlauselId): { nach: number; delta: Delta; betreff: string; text: string } {
  const ebitda = Math.max(0, valueEbitda(s.metrics));
  switch (id) {
    case "wettbewerb":
      return { nach: 13, delta: { revenuePct: -0.07, growth: -0.004, trust: -3 }, betreff: "Der Altinhaber ist wieder da", text: "Der frühere Inhaber hat zwei Straßen weiter eine neue Firma eröffnet und ruft seine alten Kunden an. Rund 7 % des Umsatzes sind weg. Das Wettbewerbsverbot galt laut Urkunde nur für Quartale, nicht für Jahre." };
    case "gewinn": {
      const betrag = Math.round((ebitda * 0.35) / 1000) * 1000;
      return { nach: 4, delta: { cash: -betrag }, betreff: `${eur(betrag)} gehen an den Verkäufer`, text: `Der Verkäufer verlangt den Gewinn des laufenden Jahres, und laut § 5 der Urkunde steht er ihm zu. ${eur(betrag)} verlassen die Kasse der Firma.` };
    }
    case "miete": {
      const mehr = Math.round((ebitda * 0.05) / 12 / 100) * 100;
      return { nach: 12, delta: { opex: mehr }, betreff: "Die Miete steigt", text: `Das erste Jahr ist um, und der Vermieter, also der Verkäufer, setzt die Miete neu fest: ${eur(mehr)} mehr im Monat. Fest war sie laut Urkunde nur zwölf Monate.` };
    }
    case "personal":
      return { nach: 7, delta: { morale: -8, trust: -3, axes: { management: -9 } }, betreff: "Zwei Führungskräfte gehen", text: "Die Produktionsleitung und der Vertriebschef wechseln zum früheren Inhaber. § 9 der Urkunde nimmt leitende Angestellte vom Abwerbeverbot aus. Die Führung ist deutlich schwächer." };
  }
}

/** Nach der Unterschrift: Hat niemand nach dem falschen Absatz gefragt, gilt er. Ohne Termin beim Notar passiert nichts. */
export function beurkunde(ctx: Ctx, s: Startup, gefragt: readonly KlauselId[]): void {
  const falle = falleIn(ctx.state, s);
  if (!falle || gefragt.slice(0, NACHFRAGEN).includes(falle)) return;
  const f = folge(s, falle);
  ctx.state.effects.push({
    delay: f.nach,
    due: ctx.state.month + f.nach,
    startupId: s.id,
    itemId: `urkunde-${s.id}`,
    text: f.text,
    delta: f.delta,
    mail: { from: "Deine Anwälte", subject: `${s.name}: ${f.betreff}`, body: `${f.text}\n\nVereinbart war etwas anderes, unterschrieben hast du aber die Urkunde. Beim nächsten Vertrag: jeden Absatz mit dem Handschlag vergleichen und beim Notar nachfragen.` },
  });
}
