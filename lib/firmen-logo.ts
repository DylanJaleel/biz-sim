// Jede Firma hat ein festes Logo: Zeichen nach Branche, Schrift und Satz nach Namen. Reine Daten,
// damit es überall gleich aussieht. Zeichen liegen in einem Feld von −20 bis 20.

export type LogoSchrift = "edel" | "schmal" | "breit" | "antiqua" | "wucht" | "weit";

const K = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

/** Suchwort in der Branche oder im Namen, dazu zwei Zeichen zur Wahl. */
const BRANCHE: [RegExp, string, string][] = [
  [/versicher|makler|schutz|sicherheit/i, "M0-18 16-12V2C16 11 9 16 0 19-9 16-16 11-16 2V-12zM0-11-9-7.500V2C-9 7-5 10 0 12z", "M-18 2A18 18 0 0 1 18 2C15-1 9-1 6 2 4-1-4-1-6 2-9-1-15-1-18 2zM-1.500 3h3v10a5 5 0 0 1-10 0h3a2 2 0 0 0 4 0z"],
  [/dach|bau|handwerk|immobil|facility|zimmer/i, "M0-16 19 0H12V15H4V4H-4V15H-12V0H-19z", "M-18 14V-4L-6-14V-4L6-14V-4L18-14V14z"],
  [/energie|solar|strom|wind|speicher/i, "M4-19-13 3H-2L-5 19 13-4H2z", `${K(0, 0, 7)}M-2-19h4v8h-4zM-2 11h4v8h-4zM-19-2h8v4h-8zM11-2h8v4h-8z`],
  [/software|it-|system|daten|halbleiter|telekom|digital/i, "M-17-17h14v14h-14zM3-17h14v14H3zM-17 3h14v14h-14zM10 3a7 7 0 1 1-.010 0z", "M-8-15-19 0-8 15H-1L-12 0-1-15zM8-15 19 0 8 15H1L12 0 1-15z"],
  [/logistik|liefer|fracht|spedi|palett/i, "M-19-12H4L15 0 4 12H-19L-8 0z", "M-19-9H3v5h-22zM-13-1H9v5h-22zM-7 7h22v5H-7zM9-14 19-1H9z"],
  [/lebensmittel|bäcker|brot|küche|essen|getränk/i, "M-2 19V4C-12 4-17-4-16-15-6-15 0-10 0-2 1-9 7-13 16-13 16-3 11 4 2 5V19z", "M0-17C10-17 17-10 17 0H-17C-17-10-10-17 0-17zM-17 4h34c0 7-5 12-12 12H-5C-12 16-17 11-17 4z"],
  [/gesund|zahn|pflege|pharma|medizin|labor|bio/i, "M-6-18H6V-6H18V6H6V18H-6V6H-18V-6H-6z", "M0 18C-12 9-18 2-18-6A9 9 0 0 1 0-10 9 9 0 0 1 18-6C18 2 12 9 0 18z"],
  [/mobil|auto|fahr|flotte|zuliefer|luftfahrt/i, `${K(0, 0, 18)}M-13 0a13 13 0 0 1 26 0h-9a4 4 0 0 0-8 0zM-12 5h8l2 8A13 13 0 0 1-12 5zM12 5H4L2 13A13 13 0 0 0 12 5z`, "M-19 12-5-14H4L-10 12zM-3 12 11-14h8L5 12z"],
  [/finanz|bank|kapital|bezahl/i, "M0-18 18-8V-5H-18V-8zM-14-2h6V11h-6zM-3-2H3V11H-3zM8-2h6V11H8zM-18 13H18v5H-18z", "M-16 16V4h7v12zM-4 16V-5h7v21zM8 16V-16h7v32z"],
  [/bildung|schule|lern|sprach|azubi/i, "M0-15 20-6 0 3-20-6zM-12 1 0 7 12 1V9C8 14-8 14-12 9z", "M-18-13C-11-15-4-13-1-10V15C-4 12-11 10-18 12zM18-13C11-15 4-13 1-10V15C4 12 11 10 18 12z"],
  [/touris|hotel|reise|freizeit/i, "M-19 14-6-12 1 2 6-6 19 14z", `${K(0, -7, 8)}M-19 6C-13 2-7 2-1 6S13 10 19 6v5C13 15 5 15-1 11S-13 7-19 11z`],
  [/handel|mode|luxus|marke|laden/i, "M0-19 5-6 19-5 8 4 12 18 0 10-12 18-8 4-19-5-5-6z", "M-15-7H15L18 18H-18zM-7-9a7 7 0 0 1 14 0H4a4 4 0 0 0-8 0z"],
];
const SONST: [string, string] = [`${K(0, 0, 18)}${K(0, 0, 9)}`, "M0-18 16-9V9L0 18-16 9V-9zM0-9-8-4.500V4.500L0 9 8 4.500V-4.500z"];

const SCHRIFTEN: LogoSchrift[] = ["edel", "schmal", "breit", "antiqua", "wucht", "weit"];
/** Mittlere Zeichenbreite im Verhältnis zur Schriftgröße, damit jeder Name in sein Feld passt. */
export const ZEICHENBREITE: Record<LogoSchrift, number> = { edel: 0.6, schmal: 0.5, breit: 0.7, antiqua: 0.56, wucht: 0.68, weit: 0.8 };
const GROSS: Record<LogoSchrift, boolean> = { edel: false, schmal: true, breit: false, antiqua: true, wucht: false, weit: true };

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // Gut durchmischen, sonst teilen sich ähnliche Namen Schrift und Zeichen.
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface FirmenLogo {
  /** Fehlt bei reinen Schriftzügen. */
  zeichen?: string;
  /** Anfangsbuchstabe, ausgespart in einem vollen Kreis oder Quadrat. */
  initiale?: "kreis" | "quadrat";
  schrift: LogoSchrift;
  gross: string;
  /** Zweite, kleine Zeile, etwa „DACHDECKER“ unter „HAAS“. */
  klein?: string;
}

const FORM = /\s+(GmbH|AG|SE|KG|UG|& Co\.?|Gruppe|Holding)\b.*$/;

export function firmenLogo(name: string, sector: string): FirmenLogo {
  const h = hash(name);
  const kern = name.replace(FORM, "").trim();
  const treffer = BRANCHE.find(([wort]) => wort.test(kern)) ?? BRANCHE.find(([wort]) => wort.test(sector));
  const [a, b] = treffer ? [treffer[1], treffer[2]] : SONST;
  const schrift = SCHRIFTEN[h % SCHRIFTEN.length]!;
  const worte = kern.split(/\s+/);
  // Das Gewerbe steht klein darunter, der Eigenname groß: „Dachdecker Haas“ wird „HAAS / DACHDECKER“.
  const gewerbe = worte.length > 1 ? worte.reduce((x, w) => (w.length > x.length ? w : x), "") : undefined;
  const gross = gewerbe ? worte.filter((w) => w !== gewerbe).join(" ") || kern : kern;
  const art = (h >>> 8) % 5;
  const bild = art === 0 ? {} : art === 1 ? { initiale: (h >>> 12) % 2 ? ("kreis" as const) : ("quadrat" as const) } : { zeichen: art % 2 ? a : b };
  return { ...bild, schrift, gross: GROSS[schrift] ? gross.toLocaleUpperCase("de-DE") : gross, ...(gewerbe && gross !== kern ? { klein: gewerbe.toLocaleUpperCase("de-DE") } : {}) };
}

/** Hausfarben ohne Ampelfarben, damit ein Logo nie wie eine Warnung aussieht. */
export const HAUSFARBEN = ["#1c3557", "#20474f", "#4a2545", "#3b3f8f", "#24272c", "#6a4a34", "#2b5d86", "#5b3a72"] as const;
export const hausfarbe = (name: string): string => HAUSFARBEN[(hash(name) >>> 20) % HAUSFARBEN.length]!;

/** Was ein Kunde groß an sein Haus schreibt: nur der Eigenname, ohne „Family Office“, „Kanzlei“ oder „Konzern“. */
export function hausname(kunde: string): string {
  return kunde.replace(/^(Family Office|Kanzlei)\s+|\s+Konzern$/g, "").toLocaleUpperCase("de-DE");
}
