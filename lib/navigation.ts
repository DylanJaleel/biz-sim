import { BUYOUT_REPUTATION, LIFESTYLE_REPUTATION, FAMILY_OFFICE_REPUTATION, FUND_REPUTATION } from "./game/config";
import { SCOUT_REPUTATION, STUDIO_EXITS, STUDIO_REPUTATION } from "./game/venture-config";
import { MANDATE_REPUTATION, PLATFORM_REPUTATION } from "./game/mna-config";

// Die Navigation des Spiels an einer Stelle. Kopfleiste und Menü lesen nur diese Datei.
//
// Neue Seite eintragen: eine Zeile in NAV_ITEMS (unten). Pflicht sind href, label,
// group und description. Optional:
//   badge     Zahl am Eintrag (z. B. ungelesene Post); null oder 0 blendet sie aus.
//   visible   false blendet den Eintrag ganz aus (z. B. solange eine Funktion fehlt).
//   locked    Text wie "ab Ruf 75": der Eintrag wird gedimmt und zeigt den Hinweis,
//             bleibt aber anklickbar (die Seite erklärt selbst, was fehlt).
//   match     weitere Pfade, die als dieser Bereich gelten (Unterseiten).
//   sub       Unterseiten als kleine Knöpfe unter dem Eintrag (sie bekommen keine eigene Zeile).
//   primary   Platz in der Kopfleiste (1 = ganz links); ohne Angabe nur im Menü.
//   icon      Name aus ICONS in components/shell/MainMenu.tsx.
// Eine neue Gruppe kommt zusätzlich in NAV_GROUPS (Reihenfolge = Reihenfolge im Menü).
// Nur Seiten eintragen, die es wirklich gibt.

/** Was Kopfleiste und Menü vom Spielstand wissen müssen. Reine Zahlen, damit es zum Client geschickt werden kann. */
export interface NavState {
  /** Der höchste erreichte Ruf: Freigeschaltetes bleibt offen. */
  reputation: number;
  /** Ungelesene Post. */
  unread: number;
  /** Offene Vorlagen im Portfolio (Beirat wartet auf eine Sitzung). */
  openItems: number;
  /** Offene Bitten, Einladungen und abkühlende Kontakte im Netzwerk. */
  networkTasks: number;
  familyOffice: boolean;
  /** Funds raised so far (Fund I to III). */
  funds?: number;
  /** Successful sales so far. */
  exits?: number;
  /** Fällige oder überfällige Steuerbeträge und offene Erklärungen. */
  taxTasks?: number;
  /** Offene Grauzonen-Angebote und ein Verfahren ohne Anwalt. */
  grayTasks?: number;
  /** Zahlentag, Pulk, Auftritt und Geschichten, die auf eine Entscheidung warten. */
  pressTasks?: number;
  /** Du bist auf einer großen Reise oder dazu eingeladen. */
  reiseTasks?: number;
  /** Offene Runden großer Startups mit einem Platz für dich. */
  szeneTasks?: number;
  /** Junge Talente, die auf dich warten. */
  talentTasks?: number;
  /** Das Mondprojekt wartet auf eine Entscheidung. */
  mondTasks?: number;
  bauTasks?: number;
  hotelTasks?: number;
  /** Auf der Baustelle deines eigenen Hauses wartet jemand auf dich. */
  villaTasks?: number;
  /** Skandal oder Anfrage rund um deinen Namen. */
  markeTasks?: number;
  /** Fragen von Fonds und aus gekauften Sparten. */
  peTasks?: number;
  /** Jemand wartet auf der Seite Bekanntheit auf eine Antwort. */
  ruhmTasks?: number;
  /** Die Quartalsrunde wartet auf dich. */
  runde?: boolean;
}

export type NavGroupId = "work" | "firms" | "holding" | "assets" | "people" | "life" | "help";

export interface NavGroup {
  id: NavGroupId;
  label: string;
}

export interface NavSub {
  href: string;
  label: string;
  /** Weitere Suchwörter. */
  keywords: string;
  visible?: (s: NavState) => boolean;
}

export interface NavItem {
  href: string;
  label: string;
  group: NavGroupId;
  /** Eine Zeile, was man dort tut. */
  description: string;
  icon?: string;
  match?: string[];
  primary?: number;
  /** Unterseiten, die zu diesem Bereich gehören: kleine Knöpfe unter dem Eintrag. */
  sub?: NavSub[];
  badge?: (s: NavState) => number | null;
  badgeTone?: "alert" | "accent";
  visible?: (s: NavState) => boolean;
  locked?: (s: NavState) => string | null;
}

export const NAV_GROUPS: NavGroup[] = [
  { id: "work", label: "Arbeitsplatz" },
  { id: "firms", label: "Meine Firmen" },
  { id: "holding", label: "Holding und Steuern" },
  { id: "assets", label: "Vermögen anlegen" },
  { id: "people", label: "Netzwerk und Öffentlichkeit" },
  { id: "life", label: "Privat" },
  { id: "help", label: "Hilfe und Konto" },
];

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Büro", group: "work", icon: "desk", primary: 1, match: ["/auftrag", "/moment"], description: "Aufgaben, Aufträge und der Stand des Monats" },
  { href: "/schreibtisch", label: "Zuhause", group: "work", icon: "house", description: "Dein Zuhause: umsehen, Zeitung, Handy, Terminmappe" },
  {
    href: "/post",
    label: "Post",
    group: "work",
    icon: "mail",
    primary: 3,
    description: "Entscheidungen und Nachrichten nach Thema",
    badge: (s) => s.unread,
    badgeTone: "alert",
  },
  { href: "/ki", label: "Deine KI", group: "work", icon: "spark", description: "Einmal im Monat eine Frage: Aktie, Firma, Risiko oder Zahlennacht" },
  { href: "/kalender", label: "Kalender", group: "work", icon: "calendar", description: "Reisen planen, Termine und Fristen" },
  {
    href: "/portfolio",
    label: "Portfolio",
    group: "firms",
    icon: "chart",
    primary: 2,
    match: ["/firma", "/sitzung", "/gv", "/verkauf"],
    description: "Beteiligungen, Sitzungen und Verkäufe",
    badge: (s) => s.openItems,
    badgeTone: "accent",
  },
  {
    href: "/startups",
    label: "Große Startups",
    group: "firms",
    icon: "growth",
    description: "Ab der Series C einsteigen, verkaufen, Gefallene übernehmen",
    badge: (s) => s.szeneTasks || null,
    badgeTone: "accent",
  },
  {
    href: "/nachfolge",
    label: "Nachfolge & Übernahmen",
    group: "firms",
    icon: "handshake",
    match: ["/mandat", "/uebernahme", "/plattform", "/konsortium"],
    description: `Firmen kaufen, Plattformen (ab Ruf ${PLATFORM_REPUTATION}), Mandate`,
    locked: (s) => (s.reputation < Math.min(MANDATE_REPUTATION, BUYOUT_REPUTATION) ? `ab Ruf ${Math.min(MANDATE_REPUTATION, BUYOUT_REPUTATION)}` : null),
  },
  {
    href: "/private-equity",
    label: "Private Equity",
    group: "firms",
    icon: "handshake",
    description: "Firmen von Fonds kaufen, Sparten herauslösen, ganze Konzerne übernehmen",
    badge: (s) => s.peTasks || null,
    badgeTone: "accent",
  },
  { href: "/karte", label: "Europakarte", group: "firms", icon: "map", description: "Firmen, Häuser und Standorte im Ausland" },
  {
    href: "/studio",
    label: "Venture Studio",
    group: "firms",
    icon: "spark",
    description: "Eigene Firmen gründen, früh investieren",
    locked: (s) => ((s.familyOffice && s.reputation >= SCOUT_REPUTATION) || (s.reputation >= STUDIO_REPUTATION && (s.exits ?? 0) >= STUDIO_EXITS) ? null : `ab Ruf ${STUDIO_REPUTATION} und ${STUDIO_EXITS} Verkäufen`),
  },
  {
    href: "/holding",
    label: "Holding",
    group: "holding",
    icon: "building",
    description: "Family Office, Gesellschaften, Team und Geldwege",
    locked: (s) => (!s.familyOffice && s.reputation < FAMILY_OFFICE_REPUTATION ? `ab Ruf ${FAMILY_OFFICE_REPUTATION}` : null),
    sub: [
      { href: "/holding/struktur", label: "Struktur", keywords: "Gesellschaftsstruktur Register-Graph Holdings gründen Geld überweisen Luxemburg" },
      { href: "/holding/team", label: "Operating Partner", keywords: "Team einstellen Firmen zuweisen Vergütung Carry", visible: (s) => s.familyOffice },
    ],
  },
  {
    href: "/gehaelter",
    label: "Team & Gehälter",
    group: "holding",
    icon: "people",
    match: ["/quartalsrunde"],
    description: "Alle, die du bezahlst, deine Assistenz und die Quartalsrunde",
    badge: (s) => (s.runde ? 1 : null),
    badgeTone: "accent",
  },
  {
    href: "/fonds",
    label: "Fonds",
    group: "holding",
    icon: "layers",
    description: "Eigene Fonds und ihre Investoren",
    locked: (s) => (!s.funds && s.reputation < FUND_REPUTATION ? `ab Ruf ${FUND_REPUTATION}` : null),
  },
  {
    href: "/steuern",
    label: "Steuern",
    group: "holding",
    icon: "receipt",
    description: "Fristen, Bescheide und Steuerberatung",
    badge: (s) => s.taxTasks ?? null,
    badgeTone: "alert",
  },
  { href: "/boerse", label: "Börse", group: "assets", icon: "candles", description: "Aktien, Fonds und große Pakete" },
  { href: "/nachtboerse", label: "Nachtbörse", group: "assets", icon: "candles", description: "Abends live handeln, wenn US-Firmen Zahlen vorlegen" },
  { href: "/immobilien", label: "Immobilien", group: "assets", icon: "house", description: "Wohnungen, Häuser und große Objekte" },
  {
    href: "/bauen",
    label: "Bauprojekte",
    group: "assets",
    icon: "building",
    description: "Grundstück kaufen, entwerfen, bauen, eröffnen",
    badge: (s) => s.bauTasks || null,
    badgeTone: "accent",
  },
  {
    href: "/hotels",
    label: "Hotels",
    group: "assets",
    icon: "building",
    description: "Eigene Häuser führen, ausbauen, Gruppe gründen",
    badge: (s) => s.hotelTasks || null,
    badgeTone: "accent",
  },
  { href: "/anlagen", label: "Anlagen", group: "assets", icon: "chart", description: "Wind, Solar, Rechenzentren, Private Credit" },
  {
    href: "/mondprojekt",
    label: "Mondprojekt",
    group: "assets",
    icon: "spark",
    description: "Fusion, Medikament oder Rakete: acht Jahre, vier Tests",
    badge: (s) => s.mondTasks || null,
    badgeTone: "accent",
  },
  {
    href: "/netzwerk",
    label: "Netzwerk",
    group: "people",
    icon: "people",
    primary: 4,
    description: "Kontakte, Gefallen und Einladungen",
    badge: (s) => s.networkTasks,
    badgeTone: "accent",
  },
  {
    href: "/presse",
    label: "Presse & Zahlentag",
    group: "people",
    icon: "news",
    match: ["/zahlentag", "/pulk", "/auftritt"],
    description: "Titelseite, Geschichten und dein Pult",
    badge: (s) => s.pressTasks ?? null,
    badgeTone: "accent",
  },
  {
    href: "/reisen",
    label: "Große Reisen",
    group: "people",
    icon: "globe",
    description: "New York, Dubai, Tokio, Singapur: Kapital, Käufer und Partner holen",
    badge: (s) => s.reiseTasks ?? null,
    badgeTone: "accent",
  },
  {
    href: "/bekanntheit",
    label: "Bekanntheit",
    group: "people",
    icon: "star",
    description: "Wer dich kennt, Einfluss nutzen oder unsichtbar bleiben",
    badge: (s) => s.ruhmTasks ?? null,
    badgeTone: "accent",
  },
  {
    href: "/marke",
    label: "Deine Marke",
    group: "people",
    icon: "flag",
    description: "Dein Name auf Firmen, Häusern und Jet",
    badge: (s) => s.markeTasks || null,
    badgeTone: "alert",
  },
  {
    href: "/rangliste",
    label: "Rangliste",
    group: "people",
    icon: "podium",
    description: "Investoren, junge Talente im Blick und die ganz Großen",
    badge: (s) => s.talentTasks || null,
    badgeTone: "accent",
    locked: (s) => (s.reputation < MANDATE_REPUTATION ? `ab Ruf ${MANDATE_REPUTATION}` : null),
  },
  {
    href: "/akte",
    label: "Akte",
    group: "people",
    icon: "folder",
    description: "Grauzone, Spuren und Verfahren",
    badge: (s) => s.grayTasks ?? null,
    badgeTone: "alert",
  },
  { href: "/finanzen", label: "Privatfinanzen", group: "life", icon: "coins", description: "Was dein Leben kostet, dein Gehalt und wie lange das Geld reicht" },
  { href: "/wohnen", label: "Wohnen", group: "life", icon: "house", description: "Häuser kaufen, selbst bauen und einrichten", badge: (s) => s.villaTasks || null },
  { href: "/fuhrpark", label: "Fuhrpark", group: "life", icon: "car", description: "Fahrzeuge kaufen und fahren" },
  {
    href: "/lebensstil",
    label: "Lebensstil",
    group: "life",
    icon: "sail",
    match: ["/toern"],
    description: "Yacht, Weingut und Rennstall",
    locked: (s) => (s.reputation < LIFESTYLE_REPUTATION ? `ab Ruf ${LIFESTYLE_REPUTATION}` : null),
  },
  {
    href: "/stiftung",
    label: "Stiftung & Dynastie",
    group: "life",
    icon: "heart",
    description: "Lebenswerk, Stiftung und Familie",
    locked: (s) => (!s.familyOffice ? "ab Family Office" : null),
  },
  { href: "/vitrine", label: "Vitrine", group: "life", icon: "trophy", description: "Auszeichnungen und Trophäen" },
  { href: "/notizbuch", label: "Notizbuch", group: "help", icon: "book", description: "Lernkarten zu Fachbegriffen und deine Notizen." },
  { href: "/einfuehrung", label: "Einführung", group: "help", icon: "help", description: "Die kurze Tour: wo du was findest und wann was freigeschaltet wird." },
  { href: "/neu", label: "Neuigkeiten", group: "help", icon: "spark", description: "Das ist neu: alle Updates mit Weg dorthin und Freischaltung." },
  { href: "/konto", label: "Konto", group: "help", icon: "user", description: "Spielstände, Anmeldung und Einstellungen." },
];

function under(path: string, prefix: string): boolean {
  return prefix === "/" ? path === "/" : path === prefix || path.startsWith(`${prefix}/`);
}

/** Der Eintrag, zu dem ein Pfad gehört (längster passender Pfad gewinnt), oder undefined. */
export function activeNavItem(path: string): NavItem | undefined {
  let best: NavItem | undefined;
  let bestLen = -1;
  for (const item of NAV_ITEMS) {
    for (const p of [item.href, ...(item.match ?? [])]) {
      if (under(path, p) && p.length > bestLen) {
        best = item;
        bestLen = p.length;
      }
    }
  }
  return best;
}

/** Einträge der Kopfleiste in ihrer Reihenfolge. */
export function primaryItems(): NavItem[] {
  return NAV_ITEMS.filter((i) => i.primary !== undefined).sort((a, b) => a.primary! - b.primary!);
}

export interface MenuEntry {
  item: NavItem;
  sub: NavSub[];
  badge: number | null;
  locked: string | null;
}

export interface MenuSection {
  group: NavGroup;
  entries: MenuEntry[];
}

/** Zwei Schreibweisen für die Suche: „Börse“ findet man mit „börse“, „boerse“ und „borse“. */
function forms(text: string): string[] {
  const low = text.toLowerCase();
  const expanded = low.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  const plain = low
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return [expanded, plain];
}

function matches(text: string, query: string): boolean {
  const hay = forms(text);
  return forms(query).some((q) => hay.some((h) => h.includes(q)));
}

/** Menü für einen Spielstand, optional gefiltert (Suche in Name, Beschreibung und Gruppe). Leere Gruppen entfallen. */
export function menuSections(state: NavState, query = ""): MenuSection[] {
  const q = query.trim();
  const sections: MenuSection[] = [];
  for (const group of NAV_GROUPS) {
    const entries: MenuEntry[] = [];
    for (const item of NAV_ITEMS) {
      if (item.group !== group.id || (item.visible && !item.visible(state))) continue;
      const sub = (item.sub ?? []).filter((x) => !x.visible || x.visible(state));
      const words = [item.label, item.description, group.label, ...sub.flatMap((x) => [x.label, x.keywords])].join(" ");
      if (q && !matches(words, q)) continue;
      const badge = item.badge?.(state) ?? null;
      entries.push({ item, sub, badge: badge && badge > 0 ? badge : null, locked: item.locked?.(state) ?? null });
    }
    if (entries.length > 0) sections.push({ group, entries });
  }
  return sections;
}
