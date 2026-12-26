import { platformBuilt } from "./career";
import { ESTATE_CITIES, estateRead, estateTotals, isPremium, MAGNATE_TIERS, PREMIUM_KINDS } from "./estate";
import { mnaRead } from "./mna-core";
import { CITIES, gigStats } from "./travel";
import type { GameState } from "./types";

// Die Vitrine: Für jeden großen Schritt kommt ein Tombstone ins Regal, so wie
// Banken nach einem Abschluss einen Acrylblock verschenken. Einmal verdient,
// bleibt er stehen, auch wenn das Vermögen später wieder fällt.

export type TrophyShelf = "worth" | "estate" | "deals" | "career" | "mna" | "board";

export interface TrophyGoal {
  now: number;
  target: number;
  unit: "eur" | "count";
}

export interface TrophyDef {
  /** Also the name of its picture: every piece is modelled on its own (/public/boardroom/tomb). */
  id: string;
  shelf: TrophyShelf;
  title: string;
  /** How to earn it, shown while it is missing. */
  requirement: string;
  story: string;
  earned: (state: GameState, worth: number) => boolean;
  /** How far along: shown as a bar while the piece is missing. */
  goal?: (state: GameState, worth: number) => TrophyGoal;
  /** A detail engraved at the moment it is earned. */
  detail?: (state: GameState) => string | undefined;
}

export const SHELF_ORDER: TrophyShelf[] = ["worth", "estate", "deals", "career", "mna", "board"];
export const SHELF_LABEL: Record<TrophyShelf, string> = {
  worth: "Vermögen",
  estate: "Immobilien",
  deals: "Deals und Verkäufe",
  career: "Karriere",
  mna: "M&A und Private Equity",
  board: "Beirat und unterwegs",
};

const eurText = (n: number) => (n >= 1_000_000_000 ? `${(n / 1_000_000_000).toLocaleString("de-DE")} Mrd. €` : `${(n / 1_000_000).toLocaleString("de-DE")} Mio. €`);

const worthStep = (id: string, amount: number, title: string, story: string): TrophyDef => ({
  id,
  shelf: "worth",
  title,
  requirement: `Vermögen über ${eurText(amount)}`,
  story,
  earned: (_s, worth) => worth >= amount,
  goal: (_s, worth) => ({ now: worth, target: amount, unit: "eur" }),
});

const NAHE_STAEDTE = Object.values(CITIES).filter((c) => !c.fern && !c.eigen);
const FERNE_STAEDTE = Object.values(CITIES).filter((c) => c.fern);

/** A piece that comes with a number: earned as soon as `now` reaches `target`. */
const reach = (def: Omit<TrophyDef, "earned" | "goal">, target: number, unit: TrophyGoal["unit"], now: (s: GameState) => number): TrophyDef => ({
  ...def,
  earned: (s) => now(s) >= target,
  goal: (s) => ({ now: now(s), target, unit }),
});

const estateValue = (s: GameState) => estateTotals(s).investValue;
/** Rent of the investment property per year, as it is paid today. */
const estateRent = (s: GameState) => estateTotals(s).rentMonth * 12;
const invested = (s: GameState) => estateRead(s).owned.filter((p) => p.kind !== "penthouse");
/** Market value of the investment property without a cent of debt on it. */
const debtFree = (s: GameState) => (invested(s).some((p) => (p.loan?.balance ?? 0) > 0) ? 0 : estateValue(s));
const biggestExit = (s: GameState) => Math.max(0, ...accepted(s).map((x) => x.price));
/** Everything the player got out of sales and listings together. */
const exitMoney = (s: GameState) => accepted(s).reduce((sum, x) => sum + (x.payouts?.find((p) => p.id === "you")?.amount ?? 0), 0);

/** Months without any grey-zone move for the clean record (grauzone.ts). */
export const CLEAN_MONTHS = 120;

const accepted = (s: GameState) => s.exits.filter((x) => x.status === "accepted");
const record = (s: GameState) => mnaRead(s).record;
const mio = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

/** Board decisions of the player's own that were judged strong. */
const strongDecisions = (s: GameState) => s.items.filter((i) => i.decision && !i.decision.lapsed && !i.decision.delegated && i.decision.judgment === "strong").length;
/** Decisions "yes, but" where the chosen condition was the one that fitted the risk. */
const fittingConditions = (s: GameState) =>
  s.items.filter(
    (i) =>
      i.decision &&
      !i.decision.delegated &&
      i.decision.outcome === "conditions" &&
      i.decision.applied &&
      i.decision.applied !== "standard" &&
      i.decision.applied === i.decision.fit,
  ).length;

export const TROPHIES: TrophyDef[] = [
  worthStep(
    "worth-1m",
    1_000_000,
    "Die erste Million",
    "Konto, Depot und Beteiligungen sind zusammen zum ersten Mal mehr als eine Million wert.",
  ),
  worthStep(
    "worth-5m",
    5_000_000,
    "Fünf Millionen",
    "Ab hier zählst du zu den großen Business Angels. Gründer kennen deinen Namen, bevor du ihn sagst.",
  ),
  worthStep("worth-10m", 10_000_000, "Zehn Millionen", "Zweistellig. Banken laden dich jetzt zu ihren Abendessen ein."),
  worthStep("worth-25m", 25_000_000, "25 Millionen", "Ein Vermögen, das von selbst weiterarbeitet."),
  worthStep("worth-50m", 50_000_000, "50 Millionen", "Die oberste Liga. Was jetzt kommt, ist Vermächtnis."),
  worthStep(
    "worth-100m",
    100_000_000,
    "Hundert Millionen",
    "Im Private Banking gilt man ab 30 Millionen Dollar als „Ultra High Net Worth“. Du bist weit darüber, und die Banken schicken nicht mehr Berater, sondern Vorstände.",
  ),
  worthStep(
    "worth-250m",
    250_000_000,
    "Eine Viertelmilliarde",
    "Vermögen dieser Größe verwaltet man über Generationen. Das oberste Ziel heißt dann nicht mehr Rendite, sondern Erhalt.",
  ),
  worthStep("worth-500m", 500_000_000, "Eine halbe Milliarde", "Ab hier führen Wirtschaftsmagazine dich in ihren Listen, ob du willst oder nicht."),
  worthStep("worth-1b", 1_000_000_000, "Milliardär/in", "Neun Nullen. In Deutschland kommen darauf nur ein paar Hundert Menschen und Familien."),
  worthStep("worth-2500m", 2_500_000_000, "Zweieinhalb Milliarden", "Deine Entscheidungen bewegen jetzt ganze Branchen, und jede davon steht am nächsten Morgen in der Zeitung."),
  worthStep("worth-5b", 5_000_000_000, "Fünf Milliarden", "Regierungen laden dich ein, bevor sie Gesetze schreiben. Umso genauer schaut jeder hin."),
  worthStep("worth-10b", 10_000_000_000, "Zehn Milliarden", "Mehr gibt es in dieser Vitrine nicht zu gewinnen. Die Frage ist nur noch, was davon bleibt, wenn du gehst."),
  reach(
    { id: "estate-first", shelf: "estate", title: "Erstes Anlageobjekt", requirement: "Eine Immobilie als Anlage kaufen", story: "Steine statt Aktien: Der Mieter zahlt deine Raten, die Bank gibt den Hebel." },
    1,
    "count",
    (s) => estateRead(s).record.bought,
  ),
  reach(
    { id: "estate-20m", shelf: "estate", title: "Bestandshalter/in", requirement: "Anlageobjekte im Wert von 20 Mio. €", story: "Ab dieser Größe rufen Makler dich an, bevor ein Haus im Internet steht. Das nennt man Off-Market." },
    MAGNATE_TIERS[2].value,
    "eur",
    estateValue,
  ),
  reach(
    { id: "estate-premium", shelf: "estate", title: "Erstes Großobjekt", requirement: "Ein großes Objekt mit Ankermieter besitzen, etwa Bürohaus, Logistikzentrum oder Hotel", story: "Ein einziger Mietvertrag entscheidet jetzt über Millionen. Zieht der Ankermieter aus, steht das halbe Haus leer." },
    1,
    "count",
    (s) => invested(s).filter((p) => isPremium(p.kind)).length,
  ),
  reach(
    { id: "estate-rent-1m", shelf: "estate", title: "Eine Million Miete", requirement: "1 Mio. € gezahlte Miete im Jahr", story: "Eine Million im Jahr, ohne dass du aufstehst. Fast jedenfalls: Irgendwo tropft immer eine Leitung." },
    1_000_000,
    "eur",
    estateRent,
  ),
  reach(
    { id: "estate-75m", shelf: "estate", title: "Platin-Bestand", requirement: "Anlageobjekte im Wert von 75 Mio. €", story: "Das ist kein Nebenverdienst mehr, sondern eine Immobiliengesellschaft. Banken schicken eigene Teams." },
    MAGNATE_TIERS[3].value,
    "eur",
    estateValue,
  ),
  reach(
    { id: "estate-250m", shelf: "estate", title: "Diamant-Bestand", requirement: "Anlageobjekte im Wert von 250 Mio. €", story: "Ganze Straßenzüge gehören dir. Steigt der Zins um einen Punkt, spürst du das in Millionen." },
    MAGNATE_TIERS[4].value,
    "eur",
    estateValue,
  ),
  reach(
    { id: "estate-1b", shelf: "estate", title: "Immobilien-Imperium", requirement: "Anlageobjekte im Wert von 1 Mrd. €", story: "Eine Milliarde in Beton, Glas und Mietverträgen. Dieser Bestand überlebt dich." },
    MAGNATE_TIERS[5].value,
    "eur",
    estateValue,
  ),
  reach(
    { id: "estate-rent-10m", shelf: "estate", title: "Zehn Millionen Miete", requirement: "10 Mio. € gezahlte Miete im Jahr", story: "Davon könnte ein mittelgroßes Unternehmen seine ganze Belegschaft bezahlen." },
    10_000_000,
    "eur",
    estateRent,
  ),
  reach(
    { id: "estate-kinds", shelf: "estate", title: "Alle Klassen im Bestand", requirement: "Logistik, Büro, Hotel, Einkaufszentrum und Quartier gleichzeitig besitzen", story: "Fällt der Einzelhandel, trägt die Logistik. Genau dafür streut man über Nutzungsarten." },
    PREMIUM_KINDS.length,
    "count",
    (s) => PREMIUM_KINDS.filter((k) => invested(s).some((p) => p.kind === k)).length,
  ),
  reach(
    { id: "estate-cities", shelf: "estate", title: "In jeder Stadt ein Haus", requirement: `Anlageobjekte in ${ESTATE_CITIES.map((c) => c.name).join(", ")}`, story: "Jede Stadt hat ihren eigenen Zyklus. Wer überall besitzt, muss den nächsten Aufschwung nicht erraten." },
    ESTATE_CITIES.length,
    "count",
    (s) => ESTATE_CITIES.filter((c) => invested(s).some((p) => p.city === c.id)).length,
  ),
  reach(
    { id: "estate-free-50m", shelf: "estate", title: "Schuldenfrei", requirement: "Anlageobjekte im Wert von 50 Mio. € ohne einen Euro Kredit", story: "Kein Zins kann dir mehr etwas anhaben. Mit Hebel wäre es mehr Rendite, so ist es mehr Schlaf." },
    50_000_000,
    "eur",
    debtFree,
  ),
  {
    id: "first-deal",
    shelf: "deals",
    title: "Erste Beteiligung",
    requirement: "Bei einem Startup einsteigen",
    story: "Der erste Scheck, der erste Platz am Tisch. Jede Sammlung fängt mit einem Stück an.",
    earned: (s) => s.startups.some((x) => x.joined > 0 && !x.corporate),
  },
  {
    id: "first-exit",
    shelf: "deals",
    title: "Erster Verkauf",
    requirement: "Eine Firma aus dem Portfolio verkaufen",
    story: "Ein Käufer hat die ganze Firma übernommen, und das Geld ist durch den Wasserfall bis zu dir geflossen.",
    earned: (s) => accepted(s).some((x) => !x.ipo),
    detail: (s) => {
      const x = accepted(s).find((e) => !e.ipo);
      return x ? `${(x.price / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio €` : undefined;
    },
  },
  {
    id: "exit-10x",
    shelf: "deals",
    title: "Zehnfacher Verkauf",
    requirement: "Bei einem Verkauf das Zehnfache deines Einsatzes bekommen",
    story: "Das Zehnfache zurück. Solche Treffer bezahlen in einem Portfolio alle anderen Fehlgriffe.",
    earned: (s) =>
      accepted(s).some((x) => {
        const startup = s.startups.find((t) => t.id === x.startupId);
        const mine = x.payouts?.find((p) => p.id === "you")?.amount ?? 0;
        const cost = startup?.playerCost ?? startup?.playerPref ?? 0;
        return cost > 0 && mine >= cost * 10;
      }),
  },
  {
    id: "ipo",
    shelf: "deals",
    title: "Börsengang",
    requirement: "Eine Firma aus dem Portfolio an die Börse bringen",
    story: "Die Glocke hat geläutet. Ab heute hat die Firma jeden Tag einen Preis.",
    earned: (s) => accepted(s).some((x) => x.ipo),
  },
  {
    id: "buyout",
    shelf: "deals",
    title: "Erster Buyout",
    requirement: "Die Mehrheit an einem Familienbetrieb kaufen",
    story: "Ein Betrieb mit Geschichte gehört jetzt mehrheitlich dir. Die Dividende trägt die Raten.",
    earned: (s) => s.startups.some((x) => x.joined > 0 && x.flags.includes("mittelstand") && x.stake > 50),
  },
  {
    id: "exits-3",
    shelf: "deals",
    title: "Dreimal verkauft",
    requirement: "Drei Firmen aus dem Portfolio verkaufen oder an die Börse bringen",
    story: "Ein Verkauf kann Glück sein, drei sind ein Muster. Genau das fragen Geldgeber später als Erstes: den Track Record.",
    earned: (s) => accepted(s).length >= 3,
    goal: (s) => ({ now: accepted(s).length, target: 3, unit: "count" }),
  },
  {
    id: "exit-10m",
    shelf: "deals",
    title: "Verkauf über zehn Millionen",
    requirement: "Eine Firma für mindestens 10 Mio. € verkaufen",
    story: "Ab dieser Größe melden sich neben Konzernen auch Finanzinvestoren. Mehrere Bieter an einem Tisch treiben den Preis.",
    earned: (s) => accepted(s).some((x) => x.price >= 10_000_000),
    detail: (s) => {
      const x = accepted(s).find((e) => e.price >= 10_000_000);
      return x ? `${mio(x.price / 1_000_000)} Mio €` : undefined;
    },
  },
  reach(
    { id: "exit-100m", shelf: "deals", title: "Verkauf über hundert Millionen", requirement: "Eine Firma für mindestens 100 Mio. € verkaufen oder an die Börse bringen", story: "Neunstellig. Auf der Gegenseite sitzen jetzt eigene Abteilungen, die nichts anderes tun als Firmen kaufen." },
    100_000_000,
    "eur",
    biggestExit,
  ),
  reach(
    { id: "exit-500m", shelf: "deals", title: "Verkauf über eine halbe Milliarde", requirement: "Eine Firma für mindestens 500 Mio. € verkaufen oder an die Börse bringen", story: "Das Kartellamt liest mit, die Zeitung auch. Solche Verkäufe dauern Monate und machen Karrieren." },
    500_000_000,
    "eur",
    biggestExit,
  ),
  reach(
    { id: "exits-10", shelf: "deals", title: "Zehnmal verkauft", requirement: "Zehn Firmen aus dem Portfolio verkaufen oder an die Börse bringen", story: "Bei zehn Verkäufen fragt niemand mehr nach Glück, sondern nach deiner Methode." },
    10,
    "count",
    (s) => accepted(s).length,
  ),
  reach(
    { id: "exits-25", shelf: "deals", title: "Fünfundzwanzig Verkäufe", requirement: "25 Firmen aus dem Portfolio verkaufen oder an die Börse bringen", story: "Ein halbes Berufsleben voller Unterschriften. Manche Käufer rufen inzwischen zum dritten Mal an." },
    25,
    "count",
    (s) => accepted(s).length,
  ),
  reach(
    { id: "exit-money-100m", shelf: "deals", title: "Hundert Millionen Erlöse", requirement: "Aus allen Verkäufen zusammen 100 Mio. € für dich", story: "Bewertungen stehen auf Papier. Das hier ist überwiesen worden." },
    100_000_000,
    "eur",
    exitMoney,
  ),
  reach(
    { id: "ipo-3", shelf: "deals", title: "Drei Börsengänge", requirement: "Drei Firmen aus dem Portfolio an die Börse bringen", story: "Beim dritten Mal kennst du den Klang der Glocke. Die Analysten kennen dich auch." },
    3,
    "count",
    (s) => accepted(s).filter((x) => x.ipo).length,
  ),
  {
    id: "lead",
    shelf: "career",
    title: "Erste Runde angeführt",
    requirement: "Eine Finanzierungsrunde anführen",
    story: "Du hast die Bedingungen gesetzt, und die anderen sind gefolgt.",
    earned: (s) => s.ledRounds > 0,
  },
  {
    id: "syndicate",
    shelf: "career",
    title: "Syndikat angeführt",
    requirement: "Eine Runde mit dem Geld anderer Angels anführen",
    story: "Andere vertrauen dir ihr Geld an. Für ihren Gewinn bekommst du einen Anteil.",
    earned: (s) => s.startups.some((x) => x.capTable.some((h) => h.kind === "syndicate")),
  },
  {
    id: "corporate",
    shelf: "career",
    title: "Konzern-Aufsichtsrat",
    requirement: "Ein Mandat im Aufsichtsrat eines Konzerns annehmen",
    story: "Vier Sitzungen im Jahr, eine feste Vergütung und ein Namensschild aus Messing.",
    earned: (s) => s.corporateSeat === "joined",
  },
  {
    id: "family-office",
    shelf: "career",
    title: "Family Office gegründet",
    requirement: "Ein eigenes Family Office gründen",
    story: "Eigene Firma, eigenes Team. Ab jetzt arbeiten andere für dein Vermögen mit.",
    earned: (s) => s.familyOffice !== undefined,
  },
  {
    id: "fund",
    shelf: "career",
    title: "Eigener Fonds",
    requirement: "Einen eigenen Fonds auflegen",
    story: "Fremdes Geld, deine Entscheidungen. Der erste Fonds trägt deinen Namen.",
    earned: (s) => s.fund !== undefined,
  },
  {
    id: "fund-2",
    shelf: "career",
    title: "Fondsfamilie",
    requirement: "Einen zweiten Fonds mit Investoren schließen",
    story: "Pensionskassen und Family Offices haben dein Zeugnis gelesen: DPI und TVPI von Fonds I. Aus einem Fonds wird eine Familie.",
    earned: (s) => (s.funds?.later.length ?? 0) >= 1,
  },
  {
    id: "fund-3",
    shelf: "career",
    title: "Dritter Fonds",
    requirement: "Einen dritten Fonds schließen",
    story: "Wer dreimal Geld einsammelt, hat bewiesen, dass es kein Glück war.",
    earned: (s) => (s.funds?.later.length ?? 0) >= 2,
  },
  {
    id: "studio",
    shelf: "career",
    title: "Erste eigene Gründung",
    requirement: "Eine Firma im eigenen Venture Studio gründen",
    story: "Keine Gründerin hat angeklopft: Du hast die Idee gewählt, den CEO geholt und das erste Geld gegeben.",
    earned: (s) => (s.studio?.founded ?? 0) >= 1,
  },
  {
    id: "unicorn",
    shelf: "deals",
    title: "Unicorn",
    requirement: "Eine Beteiligung erreicht über Wachstumsrunden eine Bewertung von einer Milliarde Euro",
    story:
      "Ein seltener Glücksmoment: Aus einer Beiratsrunde ist eine der wertvollsten jungen Firmen des Landes geworden. Die Titelseite gehört dir, das Geld kommt mit dem Börsengang.",
    earned: (s) => s.startups.some((x) => x.venture?.unicorn !== undefined && (x.venture.unicornStake ?? 0) > 0),
    detail: (s) => s.startups.find((x) => x.venture?.unicorn !== undefined && (x.venture.unicornStake ?? 0) > 0)?.name,
  },
  {
    id: "platform-investor",
    shelf: "career",
    title: "Plattform-Investor",
    requirement: "Eine Plattform mit mindestens zwei Zukäufen aufbauen und mit Gewinn verkaufen",
    story: "Du hast gekauft, zusammengefügt und verkauft. Die Private-Equity-Branche nennt das Buy-and-Build und lebt davon.",
    earned: (s) => platformBuilt(s),
  },
  {
    id: "mna-first",
    shelf: "mna",
    title: "Erstes M&A-Mandat",
    requirement: "Ein M&A-Mandat erfolgreich abschließen",
    story: "Beraten statt besitzen: Für den Abschluss bekommst du ein Erfolgshonorar, die Success Fee, einen kleinen Anteil am Kaufpreis.",
    earned: (s) => record(s).mandatesDone >= 1,
  },
  {
    id: "mna-10",
    shelf: "mna",
    title: "Zehn Mandate",
    requirement: "Zehn M&A-Mandate erfolgreich abschließen",
    story: "Zehn Abschlüsse sind eine Referenzliste. In den Banken heißt sie „Credentials“, und ohne sie gewinnt man kein neues Mandat.",
    earned: (s) => record(s).mandatesDone >= 10,
    goal: (s) => ({ now: record(s).mandatesDone, target: 10, unit: "count" }),
  },
  reach(
    { id: "mna-30", shelf: "mna", title: "Dreißig Mandate", requirement: "Dreißig M&A-Mandate erfolgreich abschließen", story: "So viele Abschlüsse schaffen manche Beratungshäuser nicht in einem Jahrzehnt." },
    30,
    "count",
    (s) => record(s).mandatesDone,
  ),
  {
    id: "mna-auction",
    shelf: "mna",
    title: "Zuschlag im Bieterverfahren",
    requirement: "Ein Verkaufsmandat im Bieterverfahren mindestens zum Wunschpreis der Familie abschließen",
    story: "Mehrere Käufer, die sich überbieten: Das Auktionsverfahren kostet Zeit und Diskretion, bringt aber meist den höchsten Preis.",
    earned: (s) => (record(s).auctionWins ?? 0) >= 1,
  },
  {
    id: "mna-search",
    shelf: "mna",
    title: "Nachfolge mit Suchfonds",
    requirement: "Eine Firma über einen Suchenden des Nachfolge-Programms kaufen",
    story: "Ein Search Fund bezahlt einen jungen Manager, der einen Betrieb sucht und danach selbst führt. Tausende Inhaber im Mittelstand haben keinen Nachfolger.",
    earned: (s) => s.startups.some((x) => x.lbo?.searchId !== undefined),
  },
  {
    id: "mna-handover",
    shelf: "mna",
    title: "Übergabe gelungen",
    requirement: "Das erste Jahr nach einem Firmenkauf überstehen, ohne dass das EBITDA unter 90 % des Kaufwerts fällt",
    story: "Im ersten Jahr entscheidet sich, ob Kunden, Mitarbeiter und Lieferanten dem neuen Eigentümer vertrauen.",
    earned: (s) => record(s).successions >= 1,
  },
  {
    id: "mna-platform",
    shelf: "mna",
    title: "Erste Firmengruppe",
    requirement: "Für eine deiner Firmen nach Zukäufen suchen oder eine dazukaufen",
    story: "Kleine Wettbewerber kauft man billig, die große Gruppe wird teurer bewertet. Dieser Unterschied heißt Multiple Arbitrage.",
    earned: (s) => s.startups.some((x) => x.platform !== undefined),
  },
  {
    id: "mna-addons-5",
    shelf: "mna",
    title: "Fünf Zukäufe",
    requirement: "Fünf Zukäufe für Plattformen abschließen",
    story: "Viele Plattformen scheitern nicht beim Kaufen, sondern beim Zusammenwachsen: Systeme, Preise, Menschen.",
    earned: (s) => record(s).addons >= 5,
    goal: (s) => ({ now: record(s).addons, target: 5, unit: "count" }),
  },
  reach(
    { id: "mna-addons-15", shelf: "mna", title: "Fünfzehn Zukäufe", requirement: "Fünfzehn Zukäufe für Plattformen abschließen", story: "Aus Handwerksbetrieben ist eine Gruppe geworden, die Konkurrenten auf dem Zettel haben müssen." },
    15,
    "count",
    (s) => record(s).addons,
  ),
  {
    id: "mna-moic-3",
    shelf: "mna",
    title: "Dreifaches Kapital",
    requirement: "Eine Plattform verkaufen und dabei mindestens das Dreifache des eingesetzten Eigenkapitals zurückbekommen",
    story: "MOIC heißt Multiple on Invested Capital: wie oft das eingesetzte Geld zurückkommt. Beteiligungsgesellschaften peilen bei einem Buyout oft das Zwei- bis Dreifache an.",
    earned: (s) => record(s).platformExits.some((e) => !e.forced && e.moic >= 3),
  },
  {
    id: "mna-covenant",
    shelf: "mna",
    title: "Covenant überstanden",
    requirement: "Einen Covenant-Bruch überstehen, ohne dass die Bank die Firma zwangsverkauft",
    story: "Ein Covenant ist eine Kennzahlgrenze im Kreditvertrag, etwa Schulden im Verhältnis zum EBITDA. Wer sie reißt, muss verhandeln. Du hast es geschafft.",
    earned: (s) => (record(s).covenantRecovered ?? 0) >= 1,
  },
  {
    id: "board-conditions-10",
    shelf: "board",
    title: "Auflagen mit Gespür",
    requirement: "Zehnmal im Beirat „Ja, aber“ sagen und dabei die Auflage wählen, die das Risiko trifft",
    story: "Gute Beiräte sagen nicht nur Ja oder Nein. Sie knüpfen Geld an Bedingungen, die zum Risiko passen: Meilensteine, Budgetdeckel, Vetorechte.",
    earned: (s) => fittingConditions(s) >= 10,
    goal: (s) => ({ now: fittingConditions(s), target: 10, unit: "count" }),
  },
  {
    id: "board-strong-25",
    shelf: "board",
    title: "Ruhige Hand",
    requirement: "25 eigene Beiratsentscheidungen treffen, die als stark bewertet werden",
    story: "Ein guter Beirat sieht Risiken, bevor sie in den Zahlen stehen. Gründer rufen dich an, weil deine Entscheidungen halten.",
    earned: (s) => strongDecisions(s) >= 25,
    goal: (s) => ({ now: strongDecisions(s), target: 25, unit: "count" }),
  },
  reach(
    { id: "board-strong-100", shelf: "board", title: "Hundert starke Entscheidungen", requirement: "Hundert eigene Beiratsentscheidungen treffen, die als stark bewertet werden", story: "Erfahrung ist, was übrig bleibt, wenn man hundertmal richtig lag und die anderen Male nicht vergessen hat." },
    100,
    "count",
    strongDecisions,
  ),
  {
    id: "weisse-weste",
    shelf: "career",
    title: "Weiße Weste",
    requirement: `${CLEAN_MONTHS / 12} Jahre ohne eine einzige Handlung in der Grauzone`,
    story: "Kein Beraterhonorar, kein Tipp aus dem Aufsichtsrat, keine Briefkastenfirma. Wer so lange sauber bleibt, bekommt die Mandate, bei denen Vertrauen mehr zählt als der Preis.",
    earned: (s) => s.month - (s.gray?.last ?? 1) >= CLEAN_MONTHS,
  },
  {
    id: "trips-10",
    shelf: "board",
    title: "Zehn Aufträge",
    requirement: "Zehn bezahlte Aufträge außerhalb des Portfolios erledigen",
    story: "Vorträge, Interim-Rollen, Gutachten: Das Honorar ist das eine, die Empfehlung danach oft mehr wert.",
    earned: (s) => gigStats(s).done >= 10,
    goal: (s) => ({ now: gigStats(s).done, target: 10, unit: "count" }),
  },
  reach(
    { id: "trips-50", shelf: "board", title: "Fünfzig Aufträge", requirement: "Fünfzig bezahlte Aufträge außerhalb des Portfolios erledigen", story: "Dein Kalender ist dein teuerstes Gut, und trotzdem wollen alle einen Termin." },
    50,
    "count",
    (s) => gigStats(s).done,
  ),
  {
    id: "trips-all-cities",
    shelf: "board",
    title: "Einmal quer durchs Land",
    requirement: `Aufträge in allen ${NAHE_STAEDTE.length} Städten erledigen: ${NAHE_STAEDTE
      .map((c) => c.name)
      .join(", ")}`,
    story: "Wer überall schon am Tisch gesessen hat, kennt die Menschen hinter den Firmen. Im Mittelstand zählt der persönliche Besuch.",
    earned: (s) => NAHE_STAEDTE.every((c) => gigStats(s).cities.includes(c.id)),
  },
  {
    id: "own-jet",
    shelf: "board",
    title: "Eigener Jet",
    requirement: "Einen eigenen Jet kaufen",
    story: "Zeit ist das knappste Gut. Ein Jet kauft sie zurück, und der Unterhalt kostet im Monat so viel wie ein Neuwagen.",
    earned: (s) => s.garage.includes("jet") || s.garage.includes("g700"),
  },
  {
    id: "own-g700",
    shelf: "board",
    title: "Nonstop um die halbe Welt",
    requirement: "Einen Gulfstream G700 kaufen",
    story: "Abends in Köln einsteigen, im eigenen Bett aufwachen, zum Frühstück in Singapur landen. Mehr Zeit kann man nicht kaufen.",
    earned: (s) => s.garage.includes("g700"),
  },
  reach(
    { id: "world-4", shelf: "board", title: "Einmal um die Welt", requirement: `Aufträge in ${FERNE_STAEDTE.map((c) => c.name).join(", ")} erledigen`, story: "Vier Kontinente, vier Arten zu verhandeln. In Tokio wartet man, in New York nicht." },
    FERNE_STAEDTE.length,
    "count",
    (s) => FERNE_STAEDTE.filter((c) => gigStats(s).cities.includes(c.id)).length,
  ),
];

export function trophyOf(id: string): TrophyDef | undefined {
  return TROPHIES.find((t) => t.id === id);
}

/** The missing pieces the player is closest to, nearest first, one per shelf; `fresh` also names goals nobody has started on yet. */
export function nextGoals(state: GameState, worth: number, count = 3, fresh = false): { def: TrophyDef; goal: TrophyGoal }[] {
  const have = new Set(state.trophies.map((t) => t.id));
  const open = TROPHIES.filter((t) => !have.has(t.id) && t.goal).map((def) => ({ def, goal: def.goal!(state, worth) }));
  const near = open.filter((g) => (fresh || g.goal.now > 0) && g.goal.now < g.goal.target).sort((a, b) => b.goal.now / b.goal.target - a.goal.now / a.goal.target);
  return near.filter((g, i) => near.findIndex((x) => x.def.shelf === g.def.shelf) === i).slice(0, count);
}

/** Adds every newly earned trophy; returns their ids so the game can announce them. */
export function awardTrophies(state: GameState, worth: number): string[] {
  const have = new Set(state.trophies.map((t) => t.id));
  const fresh = TROPHIES.filter((t) => !have.has(t.id) && t.earned(state, worth)).map((t) => t.id);
  for (const id of fresh) {
    const detail = trophyOf(id)?.detail?.(state);
    state.trophies.push({ id, month: state.month, seen: false, ...(detail ? { detail } : {}) });
  }
  return fresh;
}
