import type { Delta, GameState, Startup, StudioPerson } from "./types";
import { eur } from "./mna-core";
import type { TeamWerte } from "./studio-team";

// Weichen beim Aufbau: Alle paar Monate legt dir das Gründerteam eine Frage vor. Sie
// kommt aus dem, was die Leute sind und wo die Firma steht. Jede Antwort wirkt sofort
// und manche Folge zeigt sich erst Monate später.

export interface Lage {
  state: GameState;
  s: Startup;
  team: StudioPerson[];
  werte: TeamWerte;
  /** Size of the start: 1, 3 or 8. */
  u: number;
  pilot?: Startup;
  /** True with this probability; always the same answer for the same question. */
  glueck: (p: number, zweck: string) => boolean;
}

export interface Wirkung {
  text: string;
  delta?: Delta;
  /** Shows itself later. */
  folge?: { in: number; text: string; delta: Delta };
  /** Somebody leaves the team. */
  geht?: string;
  /** Points of your own share that go to somebody of the team. */
  anteil?: { an: string; pct: number };
  /** What the pilot customer feels. */
  pilot?: Delta;
  schluss?: boolean;
}

export interface Antwort {
  id: string;
  label: string;
  /** What you know when you choose. */
  text: string;
  /** Money you put in for it. */
  kostet?: number;
  tage?: number;
  tun: () => Wirkung;
}

export interface Weiche {
  id: string;
  wenn: (l: Lage) => boolean;
  titel: string;
  text: (l: Lage) => string;
  /** The first answer is what the team does when you stay silent. */
  antworten: (l: Lage) => Antwort[];
}

const vorPrototyp = (l: Lage) => l.s.studio!.tranches[1]?.released === undefined;
const mit = (l: Lage, macke: StudioPerson["macke"]) => l.team.find((p) => p.macke === macke);
const beste = (l: Lage, w: "verkauf" | "produkt" | "fuehrung") => [...l.team].sort((a, b) => b[w] - a[w])[0]!;
const runde = (n: number, step = 5000) => Math.round(n / step) * step;

/** The one question that may come more than once. */
export const KNAPP = "knapp";
const lochImMonat = (s: Startup) => Math.max(0, s.metrics.opex - s.metrics.revenue * s.metrics.grossMargin);

export const WEICHEN: Weiche[] = [
  {
    id: KNAPP,
    wenn: (l) => lochImMonat(l.s) > 0,
    titel: "Das Geld geht aus",
    text: (l) => `In der Kasse sind noch ${eur(l.s.metrics.cash)}, und jeden Monat fehlen ${eur(lochImMonat(l.s))}. Der nächste Schritt ist noch nicht erreicht.`,
    antworten: (l) => {
      const bruecke = Math.max(20_000, runde(lochImMonat(l.s) * 5));
      return [
        { id: "sparen", label: "Kosten senken", text: "Das Geld reicht länger, aber alles geht langsamer.", tun: () => ({ text: "Das Team spart, wo es kann.", delta: { opex: -Math.round(l.s.metrics.opex * 0.3), growth: -0.008, morale: -7, team: -1 } }) },
        { id: "bruecke", label: "Fünf Monate überbrücken", text: "Zusätzlich zum geplanten Geld.", kostet: bruecke, tun: () => ({ text: `Mit ${eur(bruecke)} reicht das Geld wieder ein paar Monate.`, delta: { cash: bruecke, morale: 4, trust: 4 } }) },
        { id: "schluss", label: "Schließen", text: `Der Rest in der Kasse (${eur(l.s.metrics.cash)}) geht nach Anteilen zurück.`, tun: () => ({ text: "Ihr schließt die Firma geordnet.", schluss: true }) },
      ];
    },
  },
  {
    id: "version",
    wenn: vorPrototyp,
    titel: "Wann zeigen wir die erste Version?",
    text: (l) => `${beste(l, "produkt").short} sagt: „Die Grundfunktion läuft. Schön ist sie nicht.“`,
    antworten: (l) => [
      {
        id: "bauen",
        label: "Drei Monate weiterbauen",
        text: "Das Produkt wird besser, Kunden kommen später.",
        tun: () => ({ text: "Das Team baut in Ruhe weiter.", delta: { axes: { product: 9 }, growth: -0.01 } }),
      },
      {
        id: "zeigen",
        label: "Sofort zeigen",
        text: "Früher Umsatz. Der erste Eindruck kann schiefgehen.",
        tun: () =>
          l.glueck(0.35 + l.werte.produkt / 250, "zeigen")
            ? { text: "Die erste Version ist draußen, und Kunden kaufen trotz der Kanten.", delta: { revenuePct: 0.35, growth: 0.01, axes: { market: 4 } } }
            : { text: "Die erste Version ist draußen.", delta: { revenuePct: 0.2 }, folge: { in: 3, text: "Zwei frühe Kunden springen ab: Die erste Version hatte zu viele Fehler.", delta: { revenuePct: -0.22, morale: -5 } } },
      },
    ],
  },
  {
    id: "sonderwunsch",
    wenn: (l) => !vorPrototyp(l),
    titel: "Ein großer Kunde will eine Sonderfassung",
    text: (l) => `${beste(l, "verkauf").short} hat ihn fast. Er unterschreibt, wenn ihr das Produkt für ihn umbaut.`,
    antworten: (l) => [
      {
        id: "ja",
        label: "Umbauen",
        text: "Viel Umsatz auf einmal, danach hängt ihr an ihm.",
        tun: () => ({
          text: "Der Kunde unterschreibt.",
          delta: { revenuePct: 0.4, axes: { product: -5 }, topCustomer: 0.2 },
          ...(l.glueck(0.4, "sonder") ? { folge: { in: 6, text: "Der große Kunde will den Preis drücken. Ihr könnt kaum nein sagen.", delta: { revenuePct: -0.15, morale: -4 } } } : {}),
        }),
      },
      { id: "nein", label: "Beim Produkt bleiben", text: "Kein schneller Umsatz, dafür ein Produkt für alle.", tun: () => ({ text: "Der Kunde geht. Das Team arbeitet am Produkt für alle weiter.", delta: { growth: 0.012, axes: { edge: 5 } } }) },
      {
        id: "aufpreis",
        label: "Nur gegen Aufpreis",
        text: `Gelingt eher mit starkem Verkauf (euer Team: ${l.werte.verkauf} von 100).`,
        tun: () =>
          l.glueck(l.werte.verkauf / 130, "aufpreis")
            ? { text: "Der Kunde zahlt den Umbau selbst.", delta: { revenuePct: 0.3, cash: runde(60_000 * l.u), axes: { market: 4 } } }
            : { text: "Zu teuer, der Kunde sagt ab.", delta: { morale: -4 } },
      },
    ],
  },
  {
    id: "streit",
    wenn: (l) => l.werte.reibung.length > 0 && l.team.length > 1,
    titel: "Im Gründerteam kracht es",
    text: (l) => `${l.werte.reibung[0]} Die beiden reden seit einer Woche nur noch über andere.`,
    antworten: (l) => {
      const [a, b] = l.team.filter((p) => l.werte.reibung[0]!.includes(p.short));
      const trennen = (bleibt: StudioPerson, geht: StudioPerson): Antwort => ({
        id: `mit-${bleibt.id}`,
        label: `Mit ${bleibt.short} weitermachen`,
        text: `${geht.short} geht. Verkauf, Produkt und Führung verändern sich, die Anteile fallen ins Unternehmen zurück.`,
        tun: () => ({ text: `${geht.short} verlässt ${l.s.name}.`, geht: geht.id, delta: { morale: -6, axes: { management: -4 } } }),
      });
      return [
        {
          id: "warten",
          label: "Sie sollen es selbst klären",
          text: "Kostet dich nichts. Oft wird es schlimmer.",
          tun: () =>
            l.glueck(mit(l, "loyal") ? 0.6 : 0.3, "warten")
              ? { text: "Sie haben sich ausgesprochen.", delta: { morale: 5 } }
              : { text: "Der Streit schwelt weiter.", delta: { morale: -5 }, folge: { in: 3, text: "Der Streit im Gründerteam hat einen Kunden und zwei gute Leute gekostet.", delta: { revenuePct: -0.12, morale: -8, growth: -0.01 } } },
        },
        {
          id: "schlichten",
          label: "Selbst schlichten",
          text: "Ein Tag mit beiden, klare Aufgaben für jeden.",
          tage: 1,
          tun: () => (l.glueck(0.75, "schlichten") ? { text: "Seit dem Gespräch hat jeder sein eigenes Feld.", delta: { morale: 10, axes: { management: 5 } } } : { text: "Der Tag hat geholfen, aber nur ein wenig.", delta: { morale: 3 } }),
        },
        ...(a && b ? [trennen(a, b), trennen(b, a)] : []),
      ];
    },
  },
  {
    id: "rastlos",
    wenn: (l) => Boolean(mit(l, "rastlos")) && l.team.length > 1 && l.state.month - l.s.studio!.founded >= 10,
    titel: "Jemand aus dem Team will weiter",
    text: (l) => `${mit(l, "rastlos")!.short}: „Der Aufbau ist geschafft. Ich habe ein anderes Angebot.“`,
    antworten: (l) => {
      const p = mit(l, "rastlos")!;
      return [
        { id: "gehen", label: "Gehen lassen", text: "Ihr trennt euch im Guten.", tun: () => ({ text: `${p.short} geht. Die Übergabe war sauber.`, geht: p.id, delta: { morale: -3, growth: -0.008 } }) },
        { id: "anteile", label: "3 Prozentpunkte abgeben", text: "Von deinem Anteil. Dafür ist die Frage geklärt.", tun: () => ({ text: `${p.short} bleibt und legt nach.`, anteil: { an: p.id, pct: 3 }, delta: { growth: 0.01, morale: 4 } }) },
        {
          id: "aufgabe",
          label: "Neues Land aufbauen lassen",
          text: "Kostet Geld und hält nur, wenn es dort gut läuft.",
          kostet: runde(80_000 * l.u),
          tun: () => {
            const klappt = l.glueck(0.35 + p.verkauf / 250, "land");
            return {
              text: `${p.short} baut das nächste Land auf.`,
              delta: { morale: 3, raum: 1.3 },
              folge: klappt ? { in: 5, text: `Das neue Land trägt sich. ${p.short} bleibt.`, delta: { revenuePct: 0.3, growth: 0.01 } } : { in: 5, text: "Das neue Land kostet mehr, als es bringt. Ihr zieht euch zurück.", delta: { morale: -5, growth: -0.005 } },
            };
          },
        },
      ];
    },
  },
  {
    id: "versprochen",
    wenn: (l) => Boolean(mit(l, "laut")) && !vorPrototyp(l),
    titel: "Verkauft, was es noch nicht gibt",
    text: (l) => `${mit(l, "laut")!.short} hat einem Kunden eine Funktion zugesagt, die niemand gebaut hat. Er wartet seit zwei Wochen.`,
    antworten: (l) => [
      {
        id: "hinhalten",
        label: "Den Kunden hinhalten",
        text: "Kostet heute nichts. Es kann auffliegen.",
        tun: () =>
          l.glueck(0.45, "hinhalten")
            ? { text: "Der Kunde wartet.", folge: { in: 2, text: "Der Kunde hat nichts gemerkt, die Funktion ist inzwischen da.", delta: { axes: { product: 2 } } } }
            : { text: "Der Kunde wartet.", folge: { in: 2, text: "Der hingehaltene Kunde kündigt und erzählt es herum.", delta: { revenuePct: -0.2, axes: { market: -6 } } } },
      },
      { id: "bauen", label: "Schnell bauen", text: "Das Team arbeitet am Limit, das Produkt wächst.", kostet: runde(50_000 * l.u), tun: () => ({ text: "Die Funktion ist da, und andere Kunden wollen sie auch.", delta: { axes: { product: 6 }, revenuePct: 0.08, morale: -5 } }) },
      { id: "ehrlich", label: "Ehrlich absagen", text: "Der Umsatz sinkt, das Vertrauen nicht.", tun: () => ({ text: "Der Kunde kürzt den Vertrag, bleibt aber.", delta: { revenuePct: -0.08, trust: 6, axes: { market: 3 } } }) },
    ],
  },
  {
    id: "pilot",
    wenn: (l) => Boolean(l.pilot) && l.s.metrics.axes.product < 72,
    titel: "Der erste Kunde ist nicht zufrieden",
    text: (l) => `${l.pilot!.name} nutzt das Produkt, aber die Leute dort umgehen es. Es passt noch nicht zu ihrem Alltag.`,
    antworten: (l) => [
      { id: "liste", label: "Wünsche sammeln", text: "Dauert, stört aber niemanden.", tun: () => ({ text: "Das Team arbeitet die Liste nach und nach ab.", delta: { axes: { product: 3 } } }) },
      {
        id: "leihen",
        label: "Zwei Leute ausleihen",
        text: `Sie fehlen dann bei ${l.pilot!.name}.`,
        tun: () => ({ text: `Zwei Leute von ${l.pilot!.name} arbeiten mit am Produkt.`, delta: { axes: { product: 10, edge: 3 } }, pilot: { morale: -4, growth: -0.002 } }),
      },
      { id: "rabatt", label: "Preis senken", text: "Ruhe beim Kunden, weniger Umsatz.", tun: () => ({ text: `${l.pilot!.name} zahlt weniger und bleibt.`, delta: { revenuePct: -0.12, trust: 3 }, pilot: { trust: 3 } }) },
    ],
  },
  {
    id: "nachbau",
    wenn: (l) => !vorPrototyp(l),
    titel: "Jemand baut euer Produkt nach",
    text: () => "Ein größerer Anbieter hat fast dieselbe Lösung angekündigt, zum halben Preis.",
    antworten: (l) => [
      { id: "nische", label: "Nur noch für eine Branche bauen", text: "Kleinerer Markt, dafür seid ihr dort die Besten.", tun: () => ({ text: "Ihr werdet die Lösung für eure Branche.", delta: { axes: { edge: 11 }, growth: -0.006, raum: 0.85 } }) },
      {
        id: "tempo",
        label: "Mit Geld schneller sein",
        text: "Mehr Leute, mehr Kunden, bevor der andere da ist.",
        kostet: runde(120_000 * l.u),
        tun: () =>
          l.glueck(0.4 + l.werte.fuehrung / 300, "tempo")
            ? { text: "Ihr stellt ein und verkauft.", delta: { growth: 0.02, team: 2 }, folge: { in: 5, text: "Der große Anbieter hat aufgegeben. Die Kunden waren schon bei euch.", delta: { revenuePct: 0.2, axes: { edge: 6 } } } }
            : { text: "Ihr stellt ein und verkauft.", delta: { growth: 0.012, team: 2 }, folge: { in: 5, text: "Der große Anbieter ist trotzdem da und drückt die Preise.", delta: { revenuePct: -0.1 } } },
      },
      { id: "nichts", label: "Nicht reagieren", text: "Ankündigen ist leicht. Vielleicht kommt nichts.", tun: () => (l.glueck(0.45, "nichts") ? { text: "Ihr macht weiter wie bisher.", folge: { in: 4, text: "Die Kopie kam nie auf den Markt.", delta: { morale: 5 } } } : { text: "Ihr macht weiter wie bisher.", folge: { in: 4, text: "Die Kopie ist da, und neue Kunden vergleichen nur noch den Preis.", delta: { growth: -0.018, revenuePct: -0.08 } } }) },
    ],
  },
  {
    id: "preis",
    wenn: (l) => !vorPrototyp(l) && l.s.metrics.axes.product >= 55,
    titel: "Zu billig?",
    text: (l) => `${beste(l, "verkauf").short}: „Niemand feilscht. Wir sind zu günstig.“`,
    antworten: (l) => [
      { id: "lassen", label: "Preis behalten", text: "Wachstum geht vor.", tun: () => ({ text: "Der Preis bleibt.", delta: { growth: 0.006 } }) },
      {
        id: "rauf",
        label: "30 % teurer",
        text: "Sofort mehr Umsatz, wenn das Produkt gut genug ist.",
        tun: () => (l.glueck(l.s.metrics.axes.product / 110, "preis") ? { text: "Fast alle Kunden bleiben.", delta: { revenuePct: 0.24, growth: -0.004 } } : { text: "Ein Teil der Kunden geht.", delta: { revenuePct: -0.06, growth: -0.008, morale: -3 } }),
      },
      { id: "neu", label: "Nur neue Kunden zahlen mehr", text: "Weniger Risiko, wirkt langsamer.", tun: () => ({ text: "Neue Kunden zahlen den neuen Preis.", delta: { growth: 0.003 }, folge: { in: 4, text: "Der höhere Preis für neue Kunden schlägt durch.", delta: { revenuePct: 0.12 } } }) },
    ],
  },
  {
    id: "schwenk",
    wenn: (l) => l.state.month - l.s.studio!.founded >= 7 && l.s.metrics.revenue < 14_000 * l.u,
    titel: "Es zündet nicht",
    text: (l) => `Nach ${l.state.month - l.s.studio!.founded} Monaten macht ${l.s.name} ${eur(l.s.metrics.revenue)} Umsatz im Monat. ${beste(l, "fuehrung").short} will ehrlich mit dir reden.`,
    antworten: (l) => [
      { id: "weiter", label: "Weitermachen", text: "Vielleicht braucht es nur mehr Zeit.", tun: () => ({ text: "Ihr macht weiter.", delta: { morale: 2 } }) },
      {
        id: "schwenk",
        label: "Andere Kunden suchen",
        text: "Ein Teil des Umsatzes geht verloren, der neue Markt ist größer.",
        tun: () => ({ text: "Dasselbe Produkt, neue Kunden.", delta: { revenuePct: -0.25, growth: 0.03, raum: 1.5, axes: { market: 8 } }, ...(l.glueck(0.5, "schwenk") ? { folge: { in: 4, text: "Der Schwenk sitzt: Die neuen Kunden zahlen mehr.", delta: { revenuePct: 0.45, growth: 0.01 } } } : {}) }),
      },
      { id: "schluss", label: "Schließen", text: `Der Rest in der Kasse (${eur(l.s.metrics.cash)}) geht nach Anteilen zurück.`, tun: () => ({ text: "Ihr schließt die Firma geordnet.", schluss: true }) },
    ],
  },
  {
    id: "fremd",
    wenn: (l) => !vorPrototyp(l) && l.s.metrics.revenue >= 25_000 * l.u,
    titel: "Ein fremder Investor klopft an",
    text: (l) => `Er bietet ${eur(runde(700_000 * l.u, 50_000))} für 12 % von ${l.s.name}. Alle geben im gleichen Verhältnis ab.`,
    antworten: (l) => [
      { id: "nein", label: "Allein weiterbauen", text: "Du behältst deinen Anteil.", tun: () => ({ text: "Ihr bleibt unter euch.", delta: { morale: 2 } }) },
      {
        id: "ja",
        label: "Geld annehmen",
        text: "Dein Anteil sinkt, die Firma wächst schneller.",
        tun: () => ({
          text: "Das Geld ist da, der Investor bekommt 12 %.",
          delta: { cash: runde(700_000 * l.u, 50_000), growth: 0.012, dilution: 0.12, dilutionTo: { id: `studio-inv-${l.s.id}`, name: "Früher Investor", kind: "investor" } },
        }),
      },
    ],
  },
];
