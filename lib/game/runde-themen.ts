import { assistenzDef, auffaelligkeiten, BETEILIGUNG } from "./assistenz";
import { monthName } from "./config";
import { gastSperre, homeRead, dinnerAbende, abendeFrei, menuPreis } from "./home-life";
import { eur } from "./mna-core";
import { mnaRandom } from "./lbo";
import { contactRead, CONTACTS, personOf } from "./network";
import { pressRead } from "./press";
import { quartale, type Kennzahl, type RundeState, type Wahl } from "./runde";
import { runwayMonths } from "./sim";
import { landOf, landWort } from "./standort-regeln";
import { standortBlocker, waehleLaender } from "./standorte";
import { capacityOf, contractOf, currentMandates, fitNow, inStelle, loadOf, OP_TYPE_LABEL, opTypeOf, profileOf, STELLE_NAME, STELLE_WIRKT, STELLEN, stelleGehalt, stelleSperre, stelleVon, strengthOf, trustOf, type OpType } from "./team";
import type { Delta, GameState, Startup, TeamMember } from "./types";

const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Was in der Quartalsrunde zur Sprache kommt. Jedes Thema hat einen Anlass aus den
// Zahlen, Fragen, die ihn belegen, und Antworten mit einem Preis. Themen ohne Not
// kommen frühestens nach zwei Jahren wieder, Probleme erst, wenn sie noch da sind.

export interface Vorlage {
  id: string;
  /** Monate, bis dasselbe Thema bei derselben Firma wiederkommen darf. */
  pause: number;
  gewicht: number;
  titel: string;
  /** Ein Satz für den Fall, dass jemand es verschwiegen hat. */
  kurz: string;
  sagt: string;
  fragen: { frage: string; antwort: string }[];
  kennzahl?: Kennzahl;
  wahl: Wahl[];
  /** Zweiter Merker, damit derselbe Gast oder dieselbe Stelle nicht gleich wiederkommt. */
  auch?: string;
}

type Frisch = (state: GameState, key: string, pause: number) => boolean;

const pz = (v: number) => `${Math.round(v * 100)} %`;
const rundeGeld = (v: number) => {
  const schritt = v >= 1_000_000 ? 50_000 : v >= 100_000 ? 5_000 : 500;
  return Math.max(500, Math.round(v / schritt) * schritt);
};
/** „und“ zwischen den letzten beiden. */
const liste = (x: string[]) => (x.length < 2 ? (x[0] ?? "") : `${x.slice(0, -1).join(", ")} und ${x.at(-1)}`);

/** Die Achsen einer Firma, die jemand ohne Not verbessern kann. */
export const AUSBAU: { id: string; achse: "management" | "product" | "market" | "edge" | "finance"; titel: string; sagt: (s: Startup, v: number) => string; frage: [string, (s: Startup, v: number) => string]; was: string; danach: string }[] = [
  { id: "fuehrung", achse: "management", titel: "Eine zweite Führungsebene", sagt: (s) => `„Bei ${s.name} läuft jede Entscheidung über einen Tisch. Wenn dort jemand krank wird, steht der Laden.“`, frage: ["Woran merkst du das?", (s, v) => `„Die Führung kommt in meiner Bewertung auf ${v} von 100. Bei ${Math.round(s.metrics.team)} Leuten müsste es mehr sein.“`], was: "Zwei Leute aufbauen, die Verantwortung übernehmen", danach: "Die zweite Führungsebene steht. Entscheidungen fallen schneller." },
  { id: "produkt", achse: "product", titel: "Das Angebot ist in die Jahre gekommen", sagt: (s) => `„Die Kunden von ${s.name} fragen nach Dingen, die ${s.names.competitor} längst liefert.“`, frage: ["Wie weit sind wir zurück?", (_s, v) => `„Das Angebot liegt bei ${v} von 100. Das merkt man an Nachfragen, auf die wir keine Antwort haben.“`], was: "Das Angebot überarbeiten", danach: "Das überarbeitete Angebot ist bei den Kunden." },
  { id: "marke", achse: "market", titel: "Zu wenige kennen uns", sagt: (s) => `„${s.name} macht gute Arbeit, aber wer uns nicht kennt, ruft nicht an. ${s.names.competitor} steht auf jeder Messe.“`, frage: ["Was fehlt genau?", (_s, v) => `„Unser Zugang zum Markt steht bei ${v} von 100. Neue Anfragen kommen fast nur über Empfehlungen.“`], was: "Einen eigenen Messeauftritt und Vertrieb aufbauen", danach: "Die Messe hat Anfragen gebracht, der Vertrieb arbeitet sie ab." },
  { id: "vorsprung", achse: "edge", titel: "Was wir können, können andere auch", sagt: (s) => `„Wenn ${s.names.competitor} morgen die Preise senkt, haben wir bei ${s.name} kein Argument mehr.“`, frage: ["Was würde uns unterscheiden?", (_s, v) => `„Unser Vorsprung liegt bei ${v} von 100. Ein eigenes Verfahren oder ein Vertrag, den nur wir haben, würde das ändern.“`], was: "Ein eigenes Verfahren entwickeln", danach: "Das neue Verfahren läuft. Das hat so niemand sonst." },
  { id: "buecher", achse: "finance", titel: "Die Zahlen kommen zu spät", sagt: (s) => `„Bei ${s.name} sehe ich den Monat erst, wenn der nächste vorbei ist. So steuert man nicht.“`, frage: ["Was bringt uns das am Ende?", (_s, v) => `„Die Finanzen stehen bei ${v} von 100. Banken und Käufer zahlen mehr für Zahlen, die stimmen.“`], was: "Buchhaltung und Berichte neu aufsetzen", danach: "Der Monatsabschluss liegt jetzt nach fünf Tagen vor." },
];

export function firmenThemen(state: GameState, s: Startup, m: TeamMember): Vorlage[] {
  const out: Vorlage[] = [];
  const x = s.metrics;
  const q = quartale(s, 5);
  const [jetzt, vor, jahr] = [q.at(-1), q.at(-2), q.at(-5)];
  const r = mnaRandom(state, `runde|${s.id}|${m.id}|${state.month}`);
  const eine = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]!;
  const p = profileOf(m);
  // Wer zur Firma passt, holt aus demselben Geld mehr heraus. Wer überlastet ist, weniger.
  const kraft = { good: 1.15, mid: 1, weak: 0.7 }[fitNow(state, m, s)];
  const tempo = p.stil === "wachser" ? 1.25 : 1;
  const teurer = p.stil === "wachser" ? 1.2 : 1;
  const hart = p.stil === "sanierer" ? 1.25 : 1;
  const weich = p.stil === "mensch" ? 3 : p.stil === "sanierer" ? -2 : 0;
  const ordnung = p.stil === "zahlen" ? { finance: 2 } : undefined;
  const kosten = (anteil: number) => rundeGeld(x.revenue * anteil * teurer);
  const aus = (n: number): string => `${eur(n)} aus der Kasse von ${s.name}`;
  const kunde = gross(s.names.customer);
  const vorname = m.name.replace(/^Dr\. /, "").split(" ")[0]!;

  if (x.topCustomer >= 0.32) {
    const ohne = { ...x, revenue: x.revenue * (1 - x.topCustomer * 0.85) };
    const luft = runwayMonths(ohne);
    const k = kosten(0.5);
    out.push({
      id: "klumpen",
      pause: 9,
      gewicht: 40 + (x.topCustomer - 0.3) * 160,
      titel: `${pz(x.topCustomer)} vom Umsatz an einem Kunden`,
      kurz: `${pz(x.topCustomer)} des Umsatzes hängen an einem einzigen Kunden.`,
      sagt: eine([`„Bei ${s.name} kommen ${pz(x.topCustomer)} vom Umsatz von einem einzigen Kunden. Wer das ist? ${kunde}. Solange dort alle zufrieden sind, ist das schön. Nur solange.“`, `„Bei ${s.name} leben wir zu ${pz(x.topCustomer)} von einem Kunden: ${kunde}. Dort weiß man das und verhandelt auch so.“`]),
      fragen: [
        { frage: "Was passiert, wenn dieser Kunde geht?", antwort: `„Dann fehlen ${eur(rundeGeld(x.revenue * x.topCustomer))} im Monat. ${Number.isFinite(luft) ? `Die Kasse reicht danach noch ${Math.max(0, Math.floor(luft))} Monate.` : "Wir würden es überleben, aber kaum noch etwas verdienen."}“` },
        { frage: "Warum haben wir keine anderen?", antwort: x.axes.market < 55 ? `„Der Vertrieb musste nie suchen. Außerhalb von ${s.names.city} kennt uns kaum jemand.“` : `„Anfragen gibt es. Wir sagen ab, weil der große Kunde den Betrieb füllt.“` },
      ],
      kennzahl: "kunde",
      wahl: [
        { id: "vertrieb", text: `Neue Kunden suchen, ${eur(k)} freigeben`, preis: aus(k), jetzt: { cash: -k, ...(ordnung ? { axes: ordnung } : {}) }, spaeter: { monate: 2, delta: { topCustomer: -0.08 * kraft, revenuePct: 0.03 * kraft, axes: { market: 2 } }, text: `Der neue Vertrieb hat Kunden gewonnen. Der größte wiegt nicht mehr ganz so schwer.` }, sofort: `${eur(k)} gehen in den Vertrieb.`, dann: "In zwei Monaten sollten die ersten neuen Verträge unterschrieben sein.", merkt: `${vorname} merkt sich, dass du Probleme bezahlst, bevor sie groß werden.`, vertrauen: 5 },
        { id: "vertrag", text: "Den großen Kunden drei Jahre binden, mit Rabatt", preis: "Kostet dauerhaft Marge, 1,2 Punkte vom Umsatz", jetzt: { grossMargin: -0.012, revenuePct: 0.02, trust: 2 }, extra: { art: "bindung", monate: 36 }, sofort: `Der große Kunde unterschreibt für drei Jahre und kann so lange nicht kündigen.`, dann: "Die Abhängigkeit bleibt, nur die Angst davor ist weg.", merkt: `${vorname} hätte lieber neue Kunden gesucht, trägt es aber mit.`, vertrauen: 1 },
        { id: "nebenbei", text: "Kein Geld, trotzdem breiter werden", preis: "Kostet nichts, dauert länger", jetzt: { morale: -2 }, spaeter: { monate: 3, delta: { topCustomer: -0.025 * kraft }, text: "Der Vertrieb hat nebenbei zwei kleine Kunden gewonnen." }, sofort: "Der Vertrieb sucht neben dem Tagesgeschäft.", dann: `Kündigt ${kunde} vorher, trifft es ${s.name} voll.`, merkt: `${vorname} merkt sich, dass Hilfe ausblieb, und wird vorsichtiger beim Berichten.`, vertrauen: -5 },
      ],
    });
  }

  const luft = runwayMonths(x);
  if (luft < 9 && x.valuedOn !== "ebitda") {
    const spar = rundeGeld(x.opex * 0.12 * hart);
    const vorkasse = rundeGeld(x.revenue * 0.8);
    const kredit = rundeGeld(Math.max(x.revenue * 1.5, x.opex));
    out.push({
      id: "kasse",
      pause: 6,
      gewicht: 100 - luft * 5,
      titel: `Das Geld reicht noch ${Math.max(0, Math.floor(luft))} Monate`,
      kurz: `Das Geld reicht nur noch ${Math.max(0, Math.floor(luft))} Monate.`,
      sagt: eine([`„${s.name} verbrennt mehr, als hereinkommt. Wenn sich nichts ändert, ist die Kasse im ${monthName(state.month + Math.floor(luft))} leer.“`, `„Ich rede zuerst über Geld. ${s.name} hat noch ${eur(rundeGeld(Math.max(0, x.cash)))}, und das reicht bis ${monthName(state.month + Math.floor(luft))}.“`]),
      fragen: [
        { frage: "Wer würde uns notfalls Geld geben?", antwort: x.growth > 0.04 ? `„Investoren schon. Wir wachsen ${pz(x.growth)} im Monat. Aber mit leerer Kasse diktieren sie den Preis.“` : `„Zu diesen Zahlen niemand gern. Das Wachstum liegt bei ${pz(x.growth)} im Monat.“` },
        { frage: "Wo geht das Geld hin?", antwort: `„Die laufenden Kosten liegen bei ${eur(rundeGeld(x.opex))} im Monat, der Rohertrag bei ${eur(rundeGeld(x.revenue * x.grossMargin))}. Die Lücke zahlen wir aus der Kasse.“` },
      ],
      kennzahl: "kasse",
      wahl: [
        { id: "sparen", text: `Kosten um ${eur(spar)} im Monat senken`, preis: "Stimmung und Tempo leiden", jetzt: { opex: -spar, morale: -7 + weich, growth: -0.006, team: 0 }, sofort: "Einstellungen stoppen, zwei Verträge enden.", dann: "Die Firma lebt länger und wächst langsamer.", merkt: `${vorname} setzt es um und erwartet, dass du dazu stehst.`, vertrauen: 2 },
        { id: "vorkasse", text: "Kunden im Voraus zahlen lassen", preis: "1,5 Punkte Marge für den Nachlass", jetzt: { cash: vorkasse, grossMargin: -0.015, trust: -2 }, sofort: `${eur(vorkasse)} kommen sofort in die Kasse.`, dann: "Den Nachlass zahlt ihr jeden Monat.", merkt: `${vorname} hält das für Zeit, nicht für eine Lösung.`, vertrauen: 1 },
        { id: "kredit", text: `Kredit über ${eur(kredit)} aufnehmen`, preis: "Zinsen und Tilgung jeden Monat", jetzt: { cash: kredit, debt: kredit, ...(ordnung ? { axes: ordnung } : {}) }, sofort: `${eur(kredit)} liegen auf dem Firmenkonto.`, dann: "Jeden Monat gehen Zinsen und Tilgung ab.", merkt: `${vorname} arbeitet weiter mit vollem Tempo und trägt die Raten im Kopf.`, vertrauen: 2 },
      ],
    });
  }

  const quartalsPlus = jetzt && vor ? jetzt.umsatz / Math.max(1, vor.umsatz) - 1 : 0;
  if (jetzt && vor && quartalsPlus < -0.02) {
    const k = kosten(0.4);
    out.push({
      id: "rueckgang",
      pause: 6,
      gewicht: 45 + Math.min(40, -quartalsPlus * 300),
      titel: `Der Umsatz ist um ${pz(-quartalsPlus)} gefallen`,
      kurz: `Der Umsatz ist im Quartal um ${pz(-quartalsPlus)} gefallen.`,
      sagt: eine([`„Kein gutes Quartal bei ${s.name}: ${pz(-quartalsPlus)} weniger Umsatz. Ich will nicht warten, bis es sich von allein dreht.“`, `„${s.name} verliert Umsatz, ${pz(-quartalsPlus)} in drei Monaten. ${s.names.competitor} nimmt uns die Aufträge ab.“`]),
      fragen: [
        { frage: "Woran liegt es?", antwort: schwaeche(s) },
        { frage: "Bleibt trotzdem Gewinn?", antwort: jetzt.ergebnis === undefined ? "„Das zeichne ich seit Kurzem auf. Im nächsten Quartal kann ich es dir genau sagen.“" : jetzt.ergebnis > 0 ? `„Ja, ${eur(rundeGeld(jetzt.ergebnis))} im Quartal. Noch.“` : `„Nein. Wir haben ${eur(rundeGeld(-jetzt.ergebnis))} im Quartal verloren.“` },
      ],
      kennzahl: "umsatz",
      wahl: [
        { id: "vertrieb", text: `Vertrieb verstärken, ${eur(k)}`, preis: aus(k), jetzt: { cash: -k }, spaeter: { monate: 1, delta: { growth: 0.012 * kraft * tempo, axes: { market: 3 } }, text: "Der verstärkte Vertrieb bringt wieder Aufträge." }, sofort: `${eur(k)} für zwei gute Verkäufer.`, dann: "Ab dem nächsten Monat zieht das Geschäft an, wenn sie liefern.", merkt: `${vorname} schätzt, dass du nicht nur Zahlen verlangst.`, vertrauen: 4 },
        { id: "preise", text: "Preise senken", preis: "2,5 Punkte Marge", jetzt: { revenuePct: 0.05 * kraft, grossMargin: -0.025 }, sofort: "Die Preisliste ändert sich morgen.", dann: `${s.names.competitor} wird nachziehen.`, merkt: `${vorname} macht es ungern. Preise steigen schwerer, als sie fallen.`, vertrauen: -1 },
        { id: "straffen", text: "Schwache Produkte streichen", preis: "Kostet erst einmal Umsatz", jetzt: { revenuePct: -0.05, grossMargin: 0.03 * kraft, opex: -rundeGeld(x.opex * 0.04 * hart), morale: -2 + weich }, sofort: "Was nichts einbringt, fliegt raus.", dann: "Weniger Umsatz, aber von jedem Euro bleibt mehr.", merkt: `${vorname} mag klare Schnitte.`, vertrauen: 2 },
      ],
    });
  }

  if (standortBlocker(state, s) === null && (state.standorte?.zuletzt[s.id] ?? -99) + 6 <= state.month) {
    const laender = waehleLaender(state, s);
    const [a, b] = laender.map((l) => landOf(l)) as [ReturnType<typeof landOf>, ReturnType<typeof landOf>];
    const stadt = a.staedte[a.markt >= 1 ? 1 : 0]!;
    const n = 14 + Math.floor(r() * 30);
    const davon = Math.round(n * (0.3 + r() * 0.15));
    const k = kosten(0.15);
    out.push({
      id: "ausland",
      pause: 12,
      gewicht: 48,
      titel: `${stadt.name} ruft an`,
      kurz: `Aus ${a.name} kommen Anfragen, die niemand beantwortet.`,
      sagt: `„${s.name} macht ${eur(rundeGeld(x.revenue))} im Monat, und zu Hause wird es eng. Ich will ${landWort(a.id, "nach")}, am liebsten nach ${stadt.name}.“`,
      fragen: [
        { frage: `Warum ausgerechnet ${stadt.name}?`, antwort: `„${n} Anfragen kamen im Quartal aus dem Ausland, ${davon} davon aus der Gegend um ${stadt.name}. ${stadt.text}. Für das Land spricht: ${klein(a.dafuer)}.“` },
        { frage: "Was spricht dagegen?", antwort: `„${a.dagegen}. Als zweite Möglichkeit habe ich mir ${b.name} angesehen: ${klein(b.dafuer)}.“` },
      ],
      kennzahl: "umsatz",
      wahl: [
        { id: "pruefen", text: `${a.name} und ${b.name} prüfen lassen`, preis: "Kostet noch nichts, der Aufbau später schon", extra: { art: "ausland", laender }, sofort: "Beide Länder liegen als Vorschlag auf deiner Europakarte.", dann: "Stadt, Weg, Budget und Leitung entscheidest du dort in den nächsten drei Monaten.", merkt: `${vorname} fängt an, Leute anzurufen.`, vertrauen: 5 },
        { id: "vertreter", text: `Erst mit einem Vertreter testen, ${eur(k)}`, preis: aus(k), jetzt: { cash: -k }, spaeter: { monate: 2, delta: { revenuePct: 0.025 * kraft, topCustomer: -0.01 }, text: `Der Vertreter in ${stadt.name} hat die ersten Aufträge gebracht.` }, sofort: `Ein freier Vertreter fährt für ${s.name} durch die Gegend um ${stadt.name}.`, dann: "In zwei Monaten weißt du, ob dort wirklich jemand kauft.", merkt: `${vorname} hätte gern mehr, versteht aber die Vorsicht.`, vertrauen: 2 },
        { id: "nein", text: "Nicht jetzt", preis: `Die Kunden dort gehen zu ${s.names.competitor}`, jetzt: { axes: { market: -1 } }, sofort: "Die Anfragen werden höflich abgesagt.", dann: `${s.names.competitor} wird sie annehmen.`, merkt: `${vorname} merkt sich das Nein und fragt frühestens in einem Jahr wieder.`, vertrauen: p.stil === "wachser" ? -6 : -3 },
      ],
    });
  }

  const basis = jahr?.ergebnis !== undefined ? jahr : vor;
  if (jetzt?.ergebnis !== undefined && basis?.ergebnis !== undefined && basis.ergebnis > 0 && jetzt.ergebnis < basis.ergebnis * 0.88) {
    const fall = 1 - jetzt.ergebnis / basis.ergebnis;
    const eigene = state.startups.filter((y) => y.status === "active" && y.metrics.valuedOn === "ebitda" && !y.corporate && y.stake > 50);
    const buendeln = s.metrics.valuedOn === "ebitda" && eigene.length >= 2;
    const spar = rundeGeld(x.opex * 0.05 * hart);
    const andere = eigene.filter((y) => y !== s).map((y) => y.name);
    out.push({
      id: "marge",
      pause: 9,
      gewicht: 45 + Math.min(30, fall * 60),
      titel: "Es bleibt weniger hängen",
      kurz: `Das Ergebnis ist um ${pz(Math.min(fall, 2))} gefallen.`,
      sagt: `„${s.name} hat ${eur(rundeGeld(Math.abs(jetzt.ergebnis)))} ${jetzt.ergebnis < 0 ? "verloren" : "verdient"}. ${basis === jahr ? "Vor einem Jahr" : "Im Quartal davor"} waren es ${eur(rundeGeld(basis.ergebnis))}. Der Umsatz erklärt das nicht allein.“`,
      fragen: [
        { frage: "Wo bleibt das Geld?", antwort: `„Vom Umsatz bleiben ${pz(x.grossMargin)} als Rohertrag. Die laufenden Kosten fressen davon ${eur(rundeGeld(x.opex))} im Monat.“` },
        { frage: "Was macht die Konkurrenz?", antwort: `„${s.names.competitor} hat dieselben Einkaufspreise. Die verhandeln nur härter.“` },
      ],
      kennzahl: "ergebnis",
      wahl: [
        { id: "preise", text: "Preise erhöhen", preis: "Einige Kunden werden gehen", jetzt: { grossMargin: 0.02 * kraft, revenuePct: -0.03 }, sofort: "Die Briefe an die Kunden gehen diese Woche raus.", dann: "Wer bleibt, zahlt mehr.", merkt: `${vorname} trägt den Ärger mit den Kunden.`, vertrauen: 2 },
        buendeln
          ? { id: "einkauf", text: `Einkauf mit ${liste(andere.slice(0, 2))} zusammenlegen`, preis: "Bindet die Führung für ein Quartal", jetzt: { axes: { management: -3 } }, spaeter: { monate: 2, delta: { grossMargin: 0.02 * kraft }, text: `Der gemeinsame Einkauf mit ${andere[0]} drückt die Preise.` }, sofort: "Die Einkäufer deiner Firmen sitzen zum ersten Mal an einem Tisch.", dann: "In zwei Monaten gelten die neuen Verträge.", merkt: `${vorname} sieht, dass deine Firmen mehr sind als eine Liste.`, vertrauen: 4 }
          : { id: "einkauf", text: "Lieferanten neu verhandeln", preis: "Bindet die Führung für ein Quartal", jetzt: { axes: { management: -2 } }, spaeter: { monate: 2, delta: { grossMargin: 0.012 * kraft }, text: "Zwei Lieferanten haben ihre Preise gesenkt." }, sofort: "Alle großen Verträge kommen auf den Tisch.", dann: "In zwei Monaten gelten die neuen Preise.", merkt: `${vorname} freut sich auf die Gespräche.`, vertrauen: 2 },
        { id: "sparen", text: `Laufende Kosten um ${eur(spar)} senken`, preis: "Die Stimmung leidet", jetzt: { opex: -spar, morale: -6 + weich }, sofort: "Drei Stellen werden nicht nachbesetzt.", dann: "Das wirkt sofort und jeden Monat.", merkt: `${vorname} setzt es um, ohne Freude.`, vertrauen: 1 },
      ],
    });
  }

  if (x.morale < 45) {
    const lohn = rundeGeld(x.opex * 0.03);
    out.push({
      id: "stimmung",
      pause: 6,
      gewicht: 40 + (45 - x.morale),
      titel: "Gute Leute sehen sich um",
      kurz: `Die Stimmung liegt bei ${Math.round(x.morale)} von 100.`,
      sagt: eine([`„In der Kantine von ${s.name} wird es still, wenn ich hereinkomme. Drei Leute haben nach Zeugnissen gefragt.“`, `„Bei ${s.name} macht jeder Dienst nach Vorschrift. Das steht in keiner Bilanz, aber bald.“`]),
      fragen: [
        { frage: "Was ist der Grund?", antwort: luft < 12 ? "„Sie wissen, dass das Geld knapp ist. Niemand hat es ihnen offen gesagt.“" : x.growth < 0 ? "„Sie sehen, dass die Aufträge weniger werden, und reden sich den Rest selbst zusammen.“" : "„Seit einem Jahr hat niemand Danke gesagt. Das klingt klein und ist es nicht.“" },
        { frage: "Was kostet uns das?", antwort: `„Schlechte Stimmung bremst das Wachstum jeden Monat. Und wer geht, geht zu ${s.names.competitor}.“` },
      ],
      kennzahl: "stimmung",
      wahl: [
        { id: "lohn", text: `Löhne anheben, ${eur(lohn)} im Monat`, preis: "Kostet jeden Monat", jetzt: { opex: lohn, morale: 14 + weich }, sofort: "Der Betriebsrat bedankt sich schriftlich.", dann: "Die höheren Löhne bleiben.", merkt: `${vorname} kann den Leuten wieder in die Augen sehen.`, vertrauen: 4 },
        { id: "reden", text: "Selbst mit der Belegschaft sprechen", preis: "Einen Tag von dir", tag: 1, jetzt: { morale: 9 + weich, trust: 4 }, sofort: `Du stehst vor den Leuten von ${s.name} und beantwortest jede Frage.`, dann: "Was du dort gesagt hast, gilt.", merkt: `${vorname} rechnet dir hoch an, dass du gekommen bist.`, vertrauen: 6 },
        { id: "nichts", text: "Das legt sich", preis: "Kostet nichts, bis jemand geht", jetzt: { morale: -3 }, spaeter: { monate: 2, delta: { team: -Math.max(1, Math.round(x.team * 0.03)), axes: { management: -2 } }, text: "Ein paar erfahrene Leute haben gekündigt." }, sofort: "Es bleibt, wie es ist.", dann: "Wer Angebote hat, nimmt sie an.", merkt: `${vorname} hat dich gewarnt und wird sich daran erinnern.`, vertrauen: -5 },
      ],
    });
  }

  if (jetzt && vor && quartalsPlus > 0.1) {
    const mehr = rundeGeld(x.opex * 0.08 * teurer);
    const k = kosten(0.6);
    out.push({
      id: "tempo",
      pause: 9,
      gewicht: 34 + Math.min(12, quartalsPlus * 40),
      titel: `${pz(quartalsPlus)} mehr Umsatz in drei Monaten`,
      kurz: "Die Firma wächst schneller als ihre Organisation.",
      sagt: eine([`„${s.name} wächst schneller, als wir einstellen. Im Moment tragen das die Leute, die schon da sind.“`, `„Bestes Quartal bisher bei ${s.name}. Jetzt entscheidet sich, ob das ein Ausreißer war.“`]),
      fragen: [
        { frage: "Hält das Tempo?", antwort: x.axes.product >= 60 ? `„Ja, wenn wir liefern können. Das Angebot ist gut, ${s.names.competitor} kommt nicht hinterher.“` : "„Ehrlich gesagt nein. Das Angebot muss besser werden, sonst verlieren wir die neuen Kunden wieder.“" },
        { frage: "Verdienen wir daran?", antwort: jetzt.ergebnis === undefined ? "„Das kann ich dir im nächsten Quartal genau sagen. Ich zeichne es seit Kurzem auf.“" : jetzt.ergebnis > 0 ? `„Ja, ${eur(rundeGeld(jetzt.ergebnis))} im Quartal.“` : `„Noch nicht. Wir haben ${eur(rundeGeld(-jetzt.ergebnis))} verloren, und die Kasse hält noch ${Number.isFinite(luft) ? `${Math.floor(luft)} Monate` : "lange"}.“` },
      ],
      kennzahl: "umsatz",
      wahl: [
        { id: "leute", text: "Jetzt einstellen", preis: `${eur(mehr)} mehr Kosten im Monat`, jetzt: { opex: mehr, morale: 3 }, spaeter: { monate: 1, delta: { growth: 0.01 * kraft * tempo }, text: "Die Neuen sind eingearbeitet." }, sofort: "Die Stellen sind heute ausgeschrieben.", dann: "Bleibt das Wachstum aus, bleiben die Kosten.", merkt: `${vorname} mag, dass du mitgehst.`, vertrauen: 4 },
        { id: "werbung", text: `Nachlegen, ${eur(k)} in Werbung`, preis: aus(k), jetzt: { cash: -k }, spaeter: { monate: 1, delta: { growth: 0.016 * kraft * tempo, topCustomer: -0.02, morale: -2 }, text: "Die Kampagne bringt mehr Anfragen, als der Betrieb gewohnt ist." }, sofort: "Die Kampagne startet nächste Woche.", dann: "Mehr Kunden, mehr Arbeit, dieselben Leute.", merkt: `${vorname} nimmt den Schwung mit.`, vertrauen: 3 },
        { id: "festigen", text: "Erst Ordnung, dann mehr", preis: "Das Wachstum wird langsamer", jetzt: { growth: -0.006, morale: 5 + weich, axes: { management: 4, finance: 4 } }, sofort: "Ein Quartal lang wird aufgeräumt.", dann: "Langsamer, aber es fällt nichts mehr herunter.", merkt: p.stil === "wachser" ? `${vorname} hält das für verschenkte Zeit.` : `${vorname} hätte es genauso gemacht.`, vertrauen: p.stil === "wachser" ? -4 : 3 },
      ],
    });
  }

  // Ohne Not: die schwächste Stelle, mit ihrem echten Wert.
  for (const a of AUSBAU) {
    const v = Math.round(x.axes[a.achse]);
    if (v >= 72) continue;
    const ganz = kosten(0.6);
    const halb = kosten(0.2);
    const gut = Math.round(9 * kraft);
    out.push({
      id: a.id,
      pause: 24,
      gewicht: 12 + (72 - v) / 4,
      titel: a.titel,
      kurz: a.titel,
      sagt: a.sagt(s, v),
      fragen: [
        { frage: a.frage[0], antwort: a.frage[1](s, v) },
        { frage: "Was ändert sich dann?", antwort: `„Stärkere Firmen wachsen schneller und sind mehr wert. Mit dem vollen Budget komme ich auf ${Math.min(100, v + gut)}, mit dem kleinen auf ${Math.min(100, v + Math.round(gut * 0.4))}.“` },
      ],
      kennzahl: "umsatz",
      wahl: [
        { id: "ganz", text: `${a.was}, ${eur(ganz)}`, preis: aus(ganz), jetzt: { cash: -ganz }, spaeter: { monate: 2, delta: { axes: { [a.achse]: gut } } as Delta, text: a.danach }, sofort: `${eur(ganz)} sind freigegeben.`, dann: "In zwei Monaten ist es fertig.", merkt: `${vorname} hat bekommen, worum es ging, und muss jetzt liefern.`, vertrauen: 4 },
        { id: "halb", text: `Klein anfangen, ${eur(halb)}`, preis: aus(halb), jetzt: { cash: -halb }, spaeter: { monate: 2, delta: { axes: { [a.achse]: Math.round(gut * 0.4) } } as Delta, text: `${a.danach} Vorerst im Kleinen.` }, sofort: "Eine Person fängt an, neben ihrer Arbeit.", dann: "Ein Teil ist besser als nichts, das Thema bleibt.", merkt: `${vorname} macht das Beste daraus.`, vertrauen: 1 },
        { id: "nein", text: "Das Geld bleibt in der Kasse", preis: "Die Schwäche bleibt", sofort: "Es ändert sich nichts.", dann: `${s.names.competitor} wird es bemerken.`, merkt: `${vorname} fragt frühestens in zwei Jahren wieder danach.`, vertrauen: -3 },
      ],
    });
  }

  if (out.length === 0 || x.morale < 80) {
    const bonus = kosten(0.15);
    out.push({
      id: "ruhig",
      pause: 3,
      gewicht: 5,
      titel: "Alles im Plan",
      kurz: "Alles im Plan.",
      sagt: eine([`„Bei ${s.name} brennt nichts. Das ist kein Zufall, die Leute haben gut gearbeitet.“`, `„${s.name} macht, was es soll. Ich habe heute nur eine kleine Frage.“`]),
      fragen: [{ frage: "Was könnte schiefgehen?", antwort: `„Am ehesten der größte Kunde. Er macht ${pz(x.topCustomer)} vom Umsatz.“` }],
      kennzahl: "umsatz",
      wahl: [
        { id: "bonus", text: `Der Belegschaft einen Bonus zahlen, ${eur(bonus)}`, preis: aus(bonus), jetzt: { cash: -bonus, morale: 8 }, sofort: "Der Bonus steht auf der nächsten Abrechnung.", dann: "Die Stimmung trägt ein paar Monate.", merkt: `${vorname} überbringt gern gute Nachrichten.`, vertrauen: 3 },
        { id: "weiter", text: "Weiter so", preis: "Kostet nichts", sofort: "Ihr geht zum nächsten Punkt über.", dann: "Das Ziel sagt, was du erwartest.", merkt: `${vorname} arbeitet ruhig weiter.`, vertrauen: 1 },
        { id: "druck", text: "Da geht mehr", preis: "Die Stimmung sinkt", jetzt: { growth: 0.004 * tempo, morale: -5 + weich }, sofort: "Die Messlatte liegt höher.", dann: "Ein paar Monate zieht jeder an.", merkt: `${vorname} nimmt den Druck auf und gibt ihn weiter.`, vertrauen: -2 },
      ],
    });
  }
  return out;
}

const klein = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** Der Grund für einen Rückgang, abgelesen an der schwächsten Stelle. */
function schwaeche(s: Startup): string {
  const x = s.metrics;
  const drei = s.history.slice(-4);
  const bruch = drei.findIndex((p, i) => i > 0 && p.revenue < drei[i - 1]!.revenue * 0.85);
  if (bruch > 0) return `„Im ${monthName(drei[bruch]!.month - 1)} ist auf einen Schlag viel weggebrochen. Das war ein großer Auftrag, nicht der ganze Markt.“`;
  const achsen = Object.entries(x.axes).filter(([k]) => k !== "finance") as [keyof typeof x.axes, number][];
  const [k, v] = achsen.sort((a, b) => a[1] - b[1])[0]!;
  const wo = { management: "Es fehlt an Führung", product: "Das Angebot überzeugt nicht mehr", market: "Wir erreichen zu wenige Kunden", edge: `${s.names.competitor} kann dasselbe wie wir`, finance: "" }[k];
  return `„${wo}, das ist unsere schwächste Stelle: ${Math.round(v)} von 100.${x.morale < 45 ? " Und die Stimmung ist im Keller." : ""}“`;
}

// ---------------------------------------------------------------------------
// Wer für dich arbeitet, über sich selbst
// ---------------------------------------------------------------------------

export function personThema(state: GameState, m: TeamMember, frisch: Frisch): Vorlage | null {
  const p = profileOf(m);
  const vorname = m.name.replace(/^Dr\. /, "").split(" ")[0]!;
  const r = mnaRandom(state, `person|${m.id}|${state.month}`);
  const last = loadOf(state, m);
  if (last > capacityOf(m) && frisch(state, `last|${m.id}`, 6)) {
    const firmen = currentMandates(m).flatMap((x) => state.startups.filter((s) => s.id === x.id && s.status === "active"));
    const weg = [...firmen].sort((a, b) => strengthOf(m, a.platform ? "plattform" : a.metrics.valuedOn === "ebitda" || a.corporate ? "mittelstand" : "startup") - strengthOf(m, b.platform ? "plattform" : b.metrics.valuedOn === "ebitda" || b.corporate ? "mittelstand" : "startup"))[0]!;
    const bonus = Math.round(m.salary * 1.5);
    return {
      id: "last",
      pause: 6,
      gewicht: 90,
      titel: "Zu viele Firmen für eine Person",
      kurz: "überlastet",
      sagt: `„Ich trage ${last} Firmen, wenn man die großen doppelt zählt. Gut kann ich ${capacityOf(m)}. Den Rest mache ich schlecht, und das sieht man bald in den Zahlen.“`,
      fragen: [{ frage: "Wo merkt man es zuerst?", antwort: `„Bei ${weg.name}. Dort bin ich am wenigsten zu Hause, und dort war ich am seltensten.“` }],
      wahl: [
        { id: "abgeben", text: `${weg.name} abgeben`, preis: `${weg.name} hat dann niemanden, bis du jemanden bestimmst`, extra: { art: "abgeben", startupId: weg.id }, sofort: `${vorname} gibt ${weg.name} ab.`, dann: "Such unter Operating Partner jemanden, der dort besser passt.", merkt: `${vorname} ist erleichtert.`, vertrauen: 6 },
        { id: "hilfe", text: "Entlastung bis zur nächsten Runde versprechen", preis: "Hältst du es nicht, kostet es viel Vertrauen", extra: { art: "entlasten" }, sofort: `${vorname} hält noch ein Quartal durch.`, dann: "In der nächsten Runde wird geprüft, ob es weniger Firmen sind.", merkt: `${vorname} schreibt sich das Datum auf.`, vertrauen: 3 },
        { id: "durch", text: `Durchhalten, dafür ${eur(bonus)} Prämie`, preis: `${eur(bonus)} von deinem Konto`, geld: -bonus, sofort: "Die Prämie ist überwiesen.", dann: "Die Arbeit wird davon nicht besser.", merkt: `${vorname} nimmt das Geld und sucht sich vielleicht schon etwas anderes.`, vertrauen: -4 },
      ],
    };
  }
  const beste = Math.max(strengthOf(m, "startup"), strengthOf(m, "mittelstand"), strengthOf(m, "plattform"));
  const seit = state.month - m.hired;
  // Jede Führungsstelle gibt es einmal, und höchstens einmal im Jahr fragt jemand nach derselben.
  const frei = seit >= 24 && trustOf(m) >= 75 && frisch(state, `leitung|${m.id}`, 24) ? STELLEN.filter((x) => !inStelle(state.team, x) && stelleSperre(state, m, x) === null && !(m.chair && x !== "holding") && !(m.bereich && x !== "holding") && (x === "holding" || strengthOf(m, x) >= 60) && frisch(state, `stelle|${x}`, 12)) : [];
  const stelle = frei.includes("holding") ? "holding" : frei.sort((a, b) => strengthOf(m, b as OpType) - strengthOf(m, a as OpType))[0];
  if (stelle) {
    const andere = state.team.filter((x) => x !== m && stelleSperre(state, x, stelle) === null && !stelleVon(x)).sort((a, b) => trustOf(b) - trustOf(a) || strengthOf(b, stelle === "holding" ? "mittelstand" : stelle) - strengthOf(a, stelle === "holding" ? "mittelstand" : stelle))[0];
    const name = STELLE_NAME[stelle];
    const gehalt = stelleGehalt(m, stelle);
    const firmen = state.startups.filter((x) => x.status === "active" && (stelle === "holding" || opTypeOf(x) === stelle)).length;
    return {
      id: "leitung",
      pause: 24,
      gewicht: 80,
      auch: `stelle|${stelle}`,
      titel: `${vorname} will ${stelle === "holding" ? "die Holding" : `den Bereich ${OP_TYPE_LABEL[stelle]}`} leiten`,
      kurz: "Ehrgeiz",
      sagt:
        stelle === "holding"
          ? `„Ich bin seit ${Math.floor(seit / 12)} Jahren hier und kenne jede Firma. Gib mir die Leitung. Du kommst dann zur Runde, wenn du willst, nicht weil du musst.“`
          : `„Du hast inzwischen ${firmen} Firmen in diesem Bereich, und jeder von uns arbeitet für sich. Lass mich sie zusammen führen. Dann hörst du hier nur noch, was du wirklich entscheiden musst.“`,
      fragen: [
        { frage: "Was hätte ich davon?", antwort: `„${STELLE_WIRKT[stelle]}“` },
        { frage: "Wer käme noch infrage?", antwort: andere ? `„${andere.name}, wenn du ehrlich bist. Aber es kann nur eine Person machen.“` : "„Im Moment niemand. Die anderen sind zu kurz dabei, oder ihr kennt euch noch nicht gut genug.“" },
      ],
      wahl: [
        { id: "ja", text: `${vorname}: ${name}`, preis: `Das Gehalt steigt auf ${eur(gehalt)} im Monat`, extra: { art: "leitung", faktor: 1, stelle, wer: m.id }, sofort: `${m.name} übernimmt ab heute: ${name}.`, dann: stelle === "holding" ? "Du kannst die Runde künftig leiten lassen. Was dich selbst betrifft, wartet auf dich." : "Kleine Ausgaben in diesem Bereich entscheidet ab der nächsten Runde die Bereichsleitung. Du liest es in den Notizen.", merkt: `${vorname} wird das nicht vergessen.`, vertrauen: 4 },
        ...(andere ? [{ id: "andere", text: `Lieber ${andere.name}`, preis: `Das Gehalt von ${andere.name} steigt auf ${eur(stelleGehalt(andere, stelle))}, und ${vorname} ist enttäuscht`, extra: { art: "leitung", faktor: 1, stelle, wer: andere.id } as const, sofort: `${andere.name} übernimmt ab heute: ${name}.`, dann: `${vorname} arbeitet weiter, hört aber genauer hin, wenn andere Häuser anrufen.`, merkt: `${vorname} hat gefragt, und jemand anderes hat es bekommen.`, vertrauen: -10 }] : []),
        { id: "spaeter", text: "Noch nicht, aber mehr Gehalt", preis: `Das Gehalt steigt auf ${eur(Math.round((m.salary * 1.1) / 100) * 100)} im Monat`, extra: { art: "gehalt", faktor: 1.1 }, sofort: "Das neue Gehalt gilt ab diesem Monat.", dann: "Die Stelle bleibt mindestens ein Jahr frei.", merkt: `${vorname} versteht es als „später“.`, vertrauen: -2 },
        { id: "nein", text: "Die Stelle brauchen wir nicht", preis: "Kostet Vertrauen", sofort: "Es bleibt, wie es ist.", dann: "Andere Häuser haben auch Chefsessel.", merkt: `${vorname} hört ein Nein.`, vertrauen: -10 },
      ],
    };
  }
  // Wer gut ist, fällt auf.
  if (seit >= 9 && beste >= 80 && r() < 0.28 && frisch(state, `abwerbung|${m.id}`, 18) && frisch(state, "stelle|abwerbung", 6)) {
    const haus = ["Rheinhold Kapital", "Alpen M&A", "Hanseatic Capital Advisors", "Isartal Corporate Finance"].filter((h) => h !== p.haus)[Math.floor(r() * 3)]!;
    const angebot = Math.round((m.salary * 1.25) / 100) * 100;
    const c = contractOf(m);
    return {
      id: "abwerbung",
      pause: 18,
      auch: "stelle|abwerbung",
      gewicht: 85,
      titel: `${haus} will ${vorname}`,
      kurz: "Angebot von außen",
      sagt: `„Bevor du es von jemand anderem hörst: ${haus} bietet mir ${eur(angebot)} im Monat. Ich habe noch nicht geantwortet.“`,
      fragen: [{ frage: "Willst du gehen?", antwort: trustOf(m) >= 60 ? "„Nein. Aber ich möchte wissen, was ich dir wert bin.“" : "„Ich weiß es nicht. Vor einem Jahr hätte ich Nein gesagt.“" }],
      wahl: [
        { id: "gehalt", text: `Auf ${eur(angebot)} erhöhen`, preis: `${eur(angebot - m.salary)} mehr im Monat, dauerhaft`, extra: { art: "gehalt", faktor: 1.25 }, sofort: `${haus} bekommt eine Absage.`, dann: "Die anderen im Team hören davon.", merkt: `${vorname} bleibt.`, vertrauen: 5 },
        { id: "anteil", text: "Mehr Beteiligung statt Gehalt", preis: `Bei jedem Verkauf ${((c.carry + 0.015) * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 })} % deines Gewinns statt ${(c.carry * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 })} %`, extra: { art: "anteil", running: 0.0025, carry: 0.015 }, sofort: "Der Vertrag wird noch diese Woche geändert.", dann: `Ihr verdient ab jetzt am selben Erfolg.`, merkt: `${vorname} denkt in Jahren, nicht in Monaten.`, vertrauen: 10 },
        { id: "gehen", text: "Alles Gute", preis: "Die Firmen stehen ohne Betreuung da", extra: { art: "gehen" }, sofort: `${m.name} räumt den Schreibtisch.`, dann: "Such jemanden für die frei gewordenen Firmen.", merkt: `${haus} hat jetzt jemanden, der deine Firmen kennt.`, vertrauen: 0 },
      ],
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Presse: höchstens ein Vorschlag, und jeder baut auf etwas auf
// ---------------------------------------------------------------------------

const KOLUMNE = [
  { titel: "Ein Gastbeitrag", sagt: (a: string) => `„Nach ${a} haben mich zwei Redaktionen gefragt, ob du selbst schreibst. Fangen wir mit einem Gastbeitrag im Mittelstand Report an.“`, ruf: 2, tag: 1, text: "Dein Beitrag ist erschienen. Zwei Unternehmer haben ihn sich ausgedruckt." },
  { titel: "Eine feste Kolumne", sagt: () => "„Dein Gastbeitrag wurde gelesen. Das Wirtschaftsblatt bietet dir jetzt eine Kolumne an, alle drei Monate.“", ruf: 3, tag: 1, text: "Die erste Kolumne steht im Blatt, mit deinem Bild." },
  { titel: "Ein Buch", sagt: () => "„Aus den Kolumnen lässt sich ein Buch machen. Ein Verlag hat gefragt, und er zahlt sogar dafür.“", ruf: 4, tag: 2, text: "Das Buch liegt in den Bahnhöfen. Der Vorschuss ist überwiesen.", geld: 45_000 },
  { titel: "Die große Rede", sagt: () => "„Dein Buch hat es auf die Liste für den Preis des deutschen Mittelstands geschafft. Sie wollen, dass du die Rede hältst.“", ruf: 5, tag: 1, text: "Der Saal ist aufgestanden. Der Preis steht jetzt in deinem Büro." },
];
const WERBUNG = [
  { titel: "Eine Uhrenmarke fragt an", sagt: "„Eine Uhrenmarke aus Glashütte will dich als Gesicht. Sie haben dich in der Zeitung gesehen und finden dich glaubwürdig. Noch.“", geld: 90_000 },
  { titel: "Die Uhrenmarke will verlängern", sagt: "„Die Uhren haben sich gut verkauft. Sie verdoppeln, wenn du auch zur Messe nach Genf kommst.“", geld: 180_000 },
  { titel: "Eine Uhr mit deinem Namen", sagt: "„Sie wollen eine Uhr nach dir benennen, 200 Stück. Das ist viel Geld und sehr viel Bühne.“", geld: 400_000 },
];

export function presseThema(state: GameState, r: RundeState, frisch: Frisch): Vorlage | null {
  const p = pressRead(state);
  const artikel = p.past.find((x) => state.month - x.month <= 12 && x.text !== "Nie erschienen.");
  const laute = Object.values(p.people).filter((x) => x && x.att <= -15).length;
  if (laute >= 2 && artikel && frisch(state, "frieden|presse", 15)) {
    return {
      id: "frieden",
      pause: 15,
      gewicht: 1,
      titel: "Zwei Redaktionen sind schlecht auf dich zu sprechen",
      kurz: "",
      sagt: `„Seit ‚${artikel.title}‘ gehen ${laute} Journalisten davon aus, dass du etwas verbirgst. Ich würde sie einladen, in eine Firma ihrer Wahl.“`,
      fragen: [{ frage: "Was wollen sie sehen?", antwort: "„Dass du Fragen aushältst. Es geht ihnen weniger um die Firma als um dein Gesicht dabei.“" }],
      wahl: [
        { id: "ja", text: "Einladen und selbst dabei sein", preis: "Einen Tag von dir", tag: 1, presse: 12, sofort: "Sie waren da, sie haben gefragt, du hast geantwortet.", dann: "Die nächsten Geschichten beginnen freundlicher.", merkt: "Die Redaktionen merken sich, dass du gekommen bist.", vertrauen: 0 },
        { id: "anzeigen", text: "Lieber Anzeigen schalten, 30.000 €", preis: "30.000 € von deinem Konto", geld: -30_000, presse: 4, sofort: "Die Anzeigen laufen vier Wochen.", dann: "Die Verlage freuen sich, die Journalisten weniger.", merkt: "Jeder weiß, warum die Anzeigen da stehen.", vertrauen: 0 },
        { id: "nein", text: "Sollen sie schreiben", preis: "Der Ton bleibt scharf", presse: -4, sofort: "Du sagst nichts.", dann: "Wer nichts sagt, wird beschrieben.", merkt: "Die nächste Anfrage kommt schon mit fertigem Text.", vertrauen: 0 },
      ],
    };
  }
  const k = KOLUMNE[r.linien.kolumne];
  if (k && (artikel || r.linien.kolumne > 0) && state.reputation >= 40 + r.linien.kolumne * 12 && frisch(state, "kolumne|presse", 12)) {
    return {
      id: "kolumne",
      pause: 12,
      gewicht: 1,
      titel: k.titel,
      kurz: "",
      sagt: k.sagt(artikel ? `‚${artikel.title}‘` : "dem letzten Artikel"),
      fragen: [{ frage: "Warum gerade ich?", antwort: r.linien.kolumne === 0 ? `„Weil über dich geschrieben wurde. Wer selbst schreibt, bestimmt das Thema.“` : "„Weil das letzte Stück gelesen wurde. Ohne den Schritt davor gäbe es dieses Angebot nicht.“" }],
      wahl: [
        { id: "ja", text: "Zusagen", preis: k.tag === 1 ? "Einen Tag von dir" : `${k.tag} Tage von dir`, tag: k.tag, extra: { art: "linie", linie: "kolumne", stand: r.linien.kolumne + 1 }, post: { monate: 1, von: state.press?.chief?.name ?? "Pressestelle", betreff: k.titel, text: k.text, ruf: k.ruf, ...(k.geld ? { geld: k.geld } : {}) }, sofort: "Der Text entsteht noch in diesem Monat.", dann: "Nächsten Monat erscheint er. Darauf baut das nächste Angebot auf.", merkt: "Die Redaktionen kennen jetzt deine Stimme.", vertrauen: 0 },
        { id: "nein", text: "Ich schreibe nicht", preis: "Das Angebot kommt frühestens in einem Jahr wieder", sofort: "Die Redaktion fragt jemand anderen.", dann: "Über dich schreiben weiter die anderen.", merkt: "Es bleibt bei Artikeln über dich, nicht von dir.", vertrauen: 0 },
      ],
    };
  }
  const w = WERBUNG[r.linien.werbung];
  if (w && state.reputation >= 60 + r.linien.werbung * 10 && frisch(state, "werbung|presse", 18)) {
    return {
      id: "werbung",
      pause: 18,
      gewicht: 1,
      titel: w.titel,
      kurz: "",
      sagt: w.sagt,
      fragen: [{ frage: "Was kostet mich das wirklich?", antwort: "„Ein Stück Glaubwürdigkeit. Wer Uhren verkauft, dem glaubt man die Sorge um Arbeitsplätze etwas weniger.“" }],
      wahl: [
        { id: "ja", text: `Annehmen, ${eur(w.geld)}`, preis: "Einen Tag, etwas Ruf und die Gunst der Redaktionen", tag: 1, geld: w.geld, ruf: -2, presse: -5, extra: { art: "linie", linie: "werbung", stand: r.linien.werbung + 1 }, sofort: `${eur(w.geld)} sind auf deinem Konto.`, dann: "Läuft es gut, kommen sie in anderthalb Jahren mit mehr wieder.", merkt: "Die Redaktionen schmunzeln.", vertrauen: 0 },
        { id: "spende", text: "Annehmen und das Honorar spenden", preis: "Einen Tag, das Geld siehst du nicht", tag: 1, ruf: 2, extra: { art: "linie", linie: "werbung", stand: r.linien.werbung + 1 }, sofort: `${eur(w.geld)} gehen an eine Ausbildungswerkstatt.`, dann: "Darüber wird freundlich geschrieben.", merkt: "Die Marke ist auch zufrieden.", vertrauen: 0 },
        { id: "nein", text: "Ich bin keine Werbefigur", preis: "Kostet nichts", presse: 2, sofort: "Die Marke fragt jemand anderen.", dann: "Das Angebot kommt frühestens in anderthalb Jahren wieder.", merkt: "Die Redaktionen haben davon gehört und nicken.", vertrauen: 0 },
      ],
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Assistenz: ein Vorschlag, der dir Zeit, Geld oder Leute bringt
// ---------------------------------------------------------------------------

export function assistenzThema(state: GameState, frisch: Frisch): Vorlage | null {
  const a = state.assistenz!;
  const d = assistenzDef(a.id)!;
  const seit = state.month - a.seit;
  const kopf = { gewicht: 1, kurz: "" };

  const stufe = a.stufe === 0 && seit >= 9 && a.vertrauen >= 65 ? 1 : a.stufe === 1 && seit >= 24 && a.vertrauen >= 80 ? 2 : null;
  if (stufe && frisch(state, "stufe|assistenz", 9)) {
    const neu = Math.round((d.gehalt * (stufe === 1 ? 1.25 : 1.6)) / 100) * 100;
    return {
      ...kopf,
      id: "stufe",
      pause: 9,
      titel: stufe === 1 ? "Mehr Verantwortung" : "Ihr Büro leiten",
      sagt: stufe === 1 ? "„Die Hälfte dessen, was ich Ihnen vorlege, winken Sie durch. Geben Sie mir Vollmacht dafür, dann sehen Sie es nicht mehr.“" : "„Ich führe Ihr Büro längst, nur steht es nirgends. Ich möchte es auf dem Papier, und ich möchte beteiligt sein.“",
      fragen: [{ frage: "Was ändert sich für mich?", antwort: stufe === 1 ? "„Ein Arbeitstag mehr im Monat. Und Sie erfahren von Kleinigkeiten erst, wenn sie erledigt sind.“" : `„Ich bleibe. Und wenn Ihr Vermögen wächst, bekomme ich einmal im Jahr ${(BETEILIGUNG * 100).toLocaleString("de-DE")} Prozent davon.“` }],
      wahl: [
        { id: "ja", text: stufe === 1 ? "Vollmacht geben" : "Büroleitung mit Beteiligung", preis: `Das Gehalt steigt auf ${eur(neu)} im Monat${stufe === 2 ? ", dazu der Anteil am Zuwachs" : ""}`, extra: { art: "stufe", stufe, gehalt: neu }, sofort: stufe === 1 ? "Die Vollmacht liegt beim Notar." : "Der Vertrag ist unterschrieben.", dann: stufe === 1 ? "Ab dem nächsten Monat hast du einen Arbeitstag mehr." : "Am Jahresende wird abgerechnet.", merkt: `${d.name} weiß jetzt, woran ${d.female ? "sie" : "er"} ist.`, vertrauen: 10 },
        { id: "nein", text: "Es bleibt, wie es ist", preis: "Kostet Vertrauen", sofort: "Der Punkt ist vom Tisch.", dann: "Die Frage kommt wieder.", merkt: `${d.name} legt dir weiter alles vor.`, vertrauen: -8 },
      ],
    };
  }

  const reisen = state.gigs.filter((g) => g.trip && g.status !== "offered" && g.status !== "expired" && g.month >= state.month - 3 && g.month < state.month);
  const reisetage = reisen.reduce((n, g) => n + (g.trip!.travelDays ?? 0), 0);
  if (reisetage >= 2 && reisen.length >= 3 && (a.buendelt ?? 0) < state.month && frisch(state, "reisen|assistenz", 6)) {
    return {
      ...kopf,
      id: "reisen",
      pause: 6,
      titel: `${reisetage} Tage auf der Straße`,
      sagt: `„Sie waren im letzten Quartal ${reisen.length}-mal unterwegs. ${reisetage} Tage davon saßen Sie nur in Fahrzeugen. Das geht besser.“`,
      fragen: [{ frage: "Wie genau?", antwort: "„Ich lege alle Termine eines Monats auf eine Reise. Die erste Fahrt kostet weiter ihren Tag, jede weitere einen Tag weniger.“" }],
      wahl: [
        { id: "ja", text: "Reisen in Blöcke legen", preis: "Bindet dich: Vorbereitung kostet heute einen Tag", tag: 1, extra: { art: "reisen" }, sofort: "Drei Monate lang plant sie jede Reise mit.", dann: "Ab der zweiten Reise im Monat sparst du je einen Reisetag. Du siehst es bei der Anreise.", merkt: `${d.name} hat freie Hand im Kalender.`, vertrauen: 4 },
        { id: "nein", text: "Ich reise, wie ich will", preis: "Kostet nichts", sofort: "Der Kalender bleibt, wie er ist.", dann: "Nur was ohnehin nah beieinander liegt, kommt auf eine Reise.", merkt: `${d.name} nimmt es zur Kenntnis.`, vertrauen: -2 },
      ],
    };
  }

  const h = homeRead(state);
  const gast = CONTACTS.map((c) => contactRead(state, c.id))
    .filter((c) => gastSperre(state, c.id) === null && c.warmth < 70 && (h.hosted[c.id] === undefined || state.month - h.hosted[c.id]! >= 6) && frisch(state, `essen-${c.id}|assistenz`, 12))
    .sort((x, y) => y.warmth - x.warmth)[0];
  if (gast && !h.dinner && abendeFrei(state) >= dinnerAbende(h) && frisch(state, "essen|assistenz", 4)) {
    const p = personOf(state, gast);
    const seitGast = h.hosted[gast.id];
    const fein = menuPreis(h, "fein");
    return {
      ...kopf,
      id: "essen",
      auch: `essen-${gast.id}|assistenz`,
      pause: 4,
      titel: `${p.name} wartet auf eine Einladung`,
      sagt: seitGast === undefined ? `„${p.name} kennt Sie, war aber noch nie bei Ihnen zu Hause. Die Beziehung steht bei ${Math.round(gast.warmth)} von 100. Ein Abend würde helfen.“` : `„Der letzte Abend mit ${p.name} ist ${state.month - seitGast} Monate her. Ich habe vorsichtig gefragt: Es würde passen.“`,
      fragen: [{ frage: `Was bringt mir ${p.name}?`, antwort: `„${p.role}. Wer Ihnen vertraut, öffnet Türen und tut Ihnen auch einmal einen Gefallen.“` }],
      wahl: [
        { id: "fein", text: "Einladen, mit großem Menü", preis: `${dinnerAbende(h) === 1 ? "Einen freien Abend" : "Zwei freie Abende"}${fein > 0 ? ` und ${eur(fein)}` : ""}`, extra: { art: "essen", gast: gast.id, menu: "fein" }, sofort: `${p.name} kommt noch in diesem Monat. Der Abend steht in deiner Terminmappe.`, dann: "Zuhause ist der Tisch gedeckt. Worüber ihr sprecht, entscheidest du dort.", merkt: `${d.name} kümmert sich um den Rest.`, vertrauen: 4 },
        { id: "einfach", text: "Einladen, ganz einfach", preis: dinnerAbende(h) === 1 ? "Einen freien Abend" : "Zwei freie Abende", extra: { art: "essen", gast: gast.id, menu: "einfach" }, sofort: `${p.name} kommt noch in diesem Monat. Der Abend steht in deiner Terminmappe.`, dann: "Es gibt Pasta und viel Zeit zum Reden.", merkt: `${d.name} kümmert sich um den Rest.`, vertrauen: 3 },
        { id: "nein", text: "Diesen Monat nicht", preis: "Die Beziehung kühlt weiter ab", sofort: "Sie sagt freundlich ab.", dann: "Eine neue Gelegenheit gibt es frühestens in einem Jahr.", merkt: `${d.name} streicht den Namen von der Liste.`, vertrauen: -2 },
      ],
    };
  }

  const teuer = auffaelligkeiten(state).find((x) => x.zeile && x.betrag);
  if (teuer && frisch(state, `kosten-${teuer.id}|assistenz`, 12) && frisch(state, "kosten|assistenz", 4)) {
    return {
      ...kopf,
      id: "kosten",
      auch: `kosten-${teuer.id}|assistenz`,
      pause: 4,
      titel: "Jemand kostet mehr, als er bringt",
      sagt: `„In der Gehaltsliste passt etwas nicht. ${teuer.text}“`,
      fragen: [{ frage: "Was sparen wir im Jahr?", antwort: `„${eur(teuer.betrag! * 12)}. Dafür bekommen Sie eine gute Ausbildungsstelle oder zwei Reisen nach New York.“` }],
      wahl: [
        { id: "ja", text: "Die Stelle streichen", preis: "Was die Person kann, fehlt dir dann", extra: { art: "kuendigen", zeile: teuer.zeile! }, sofort: `${eur(teuer.betrag!)} weniger im Monat.`, dann: "Neu einstellen kannst du jederzeit wieder.", merkt: `${d.name} überbringt die Nachricht.`, vertrauen: 2 },
        { id: "nein", text: "Die Stelle bleibt", preis: `Weiter ${eur(teuer.betrag!)} im Monat`, sofort: "Es bleibt dabei.", dann: "Danach gefragt wirst du frühestens in einem Jahr wieder.", merkt: `${d.name} hat es angesprochen, das genügt.`, vertrauen: 0 },
      ],
    };
  }

  if (h.form < 38 && state.home && frisch(state, "ruhe|assistenz", 6)) {
    return {
      ...kopf,
      id: "ruhe",
      pause: 6,
      titel: "Sie sehen müde aus",
      sagt: `„Ihre Form liegt bei ${Math.round(h.form)} von 100. Unter 25 verlieren Sie nächsten Monat einen ganzen Arbeitstag. Ich habe einen freien Tag gefunden.“`,
      fragen: [{ frage: "Was fällt dafür aus?", antwort: "„Nichts Wichtiges. Die Leute rufen eben morgen wieder an.“" }],
      wahl: [
        { id: "ja", text: "Den Tag freinehmen", preis: "Einen Arbeitstag", tag: 1, extra: { art: "ruhe" }, sofort: "Das Telefon bleibt aus.", dann: "Deine Form steigt um 20.", merkt: `${d.name} hält die Anrufe fern.`, vertrauen: 3 },
        { id: "nein", text: "Ausruhen kann ich später", preis: "Die Form sinkt weiter", sofort: "Der Tag bleibt voll.", dann: "Im schlimmsten Fall fehlt dir nächsten Monat ein Tag.", merkt: `${d.name} sagt nichts dazu.`, vertrauen: -1 },
      ],
    };
  }
  return null;
}

