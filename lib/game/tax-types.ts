// Steuern und Holdings: die gespeicherten Daten. Alle Felder sind in älteren
// Spielständen nicht vorhanden; Steuer gibt es nur auf Vorgänge ab `since`.

/** "p" = du privat; sonst die Id einer Holding. */
export type TaxSubject = string;

export type TaxKind =
  /** Kursgewinne im Depot (Abgeltungsteuer, von der Bank einbehalten). */
  | "depot"
  /** Zinsen und Dividenden aus dem Depot (einbehalten). */
  | "yield"
  /** Gewinnausschüttungen deiner Firmen an dich (einbehalten). */
  | "dividend"
  /** Ausschüttung einer Holding an dich (einbehalten). */
  | "payout"
  /** Dein Gehalt aus einer Holding (Lohnsteuer, einbehalten). */
  | "salary"
  /** Verkauf einer wesentlichen Beteiligung ab 1 % (§ 17 EStG, Teileinkünfte, veranlagt). */
  | "stake"
  /** Verkauf einer kleinen Beteiligung unter 1 % (Abgeltungsteuer, veranlagt). */
  | "small"
  /** Carried Interest (§ 18 EStG, Teileinkünfte, veranlagt). */
  | "carry"
  /** Privater Verkauf einer Immobilie innerhalb von zehn Jahren (§ 23 EStG, veranlagt). */
  | "estate"
  /** Vermietung: Miete minus Zinsen, Instandhaltung und Abschreibung (veranlagt). */
  | "rent"
  /** Einbringungsgewinn: Verkauf in der Sperrfrist nach dem Umhängen (§ 22 UmwStG, veranlagt). */
  | "contrib"
  /** Holding: Veräußerungsgewinn, nach § 8b KStG zu 95 % steuerfrei. */
  | "h8b"
  /** Holding: Dividenden (ab 10 % zu 95 % steuerfrei, darunter voll). */
  | "hdiv"
  /** Holding: Wertpapiere (Aktienfonds zu 80 % steuerfrei, Zinsen voll). */
  | "hdepot"
  /** Lizenzgebühren für deinen Namen: in der Holding voll steuerpflichtig, privat mit deinem Satz. */
  | "marke"
  /** Einnahmen aus der Vermietung deiner Flugzeuge, versteuert wie Lizenzgebühren. */
  | "charter"
  /** Holding: laufende Kosten. */
  | "hcost"
  /** Holding: Vermietung (Körperschaft- und Gewerbesteuer). */
  | "hrent"
  /** Holding: Vermietung mit erweiterter Kürzung (nur Körperschaftsteuer, § 9 Nr. 1 S. 2 GewStG). */
  | "hrentk"
  /** Holding: Immobilienverkauf, voll steuerpflichtig, ohne Zehnjahresfrist. */
  | "hestate"
  /** Dienstwagen: privater Nutzungsvorteil nach der 1-%-Regel (veranlagt). */
  | "perk"
  /** Hinzurechnungsbesteuerung: passive Einkünfte einer Auslandsholding ohne Substanz (§§ 7 ff. AStG, veranlagt). */
  | "cfc"
  /** Infrastruktur-Beteiligung privat: gewerbliche Einkünfte nach Abschreibung, persönlicher Satz (veranlagt). */
  | "infra"
  /** Zinsen aus Privatdarlehen (Private Credit): Abgeltungsteuer, aber nicht einbehalten, sondern veranlagt. */
  | "loan"
  /** Holding: Infrastruktur-Beteiligung (Körperschaft- und Gewerbesteuer). */
  | "hinfra"
  /** Holding: Zinsen aus Private Credit (Körperschaft- und Gewerbesteuer). */
  | "hloan";

export interface TaxLine {
  subject: TaxSubject;
  kind: TaxKind;
  /** Gewinn, Ertrag oder Verlust vor Steuer. */
  gross: number;
  /** Davon steuerpflichtig. */
  base: number;
  /** Steuer darauf (negativ: ein Verlust mindert die Steuer). */
  tax: number;
}

export interface TaxYear {
  /** Kalenderjahr des Spiels (Jahr 1 beginnt im Oktober). */
  year: number;
  lines: TaxLine[];
  /** Monat der Abgabe der Erklärung. */
  filed?: number;
  by?: "self" | "advisor" | "estimate";
  /** Monat des Bescheids. */
  assessed?: number;
  /** Festgesetzte Steuer je Steuerpflichtigem. */
  result?: Record<TaxSubject, number>;
  /** Aufgelaufener Verspätungszuschlag. */
  late?: number;
  /** Was die Gestaltung der Steuerberatung gespart hat. */
  saved?: number;
}

/** "exit": Rate der Wegzugsteuer (§ 6 AStG), "audit": Nachzahlung nach einer Betriebsprüfung. */
export type TaxDebtKind = "prepay" | "assessment" | "late" | "exit" | "audit";

export interface TaxDebt {
  id: string;
  subject: TaxSubject;
  kind: TaxDebtKind;
  year: number;
  /** Festgesetzter Betrag. */
  amount: number;
  /** Davon noch offen. */
  open: number;
  /** Aufgelaufene Säumniszuschläge. */
  surcharge: number;
  /** Monat der Fälligkeit (der 10. dieses Monats bzw. ein Monat nach dem Bescheid). */
  due: number;
  paid?: number;
  /** Mahnung verschickt. */
  warned?: boolean;
}

export interface TaxState {
  /** Monat, ab dem besteuert wird (keine rückwirkende Belastung). */
  since: number;
  years: TaxYear[];
  debts: TaxDebt[];
  /** Vorauszahlung je Quartal und Steuerpflichtigem, aus dem letzten Bescheid. */
  prepay?: Record<TaxSubject, number>;
  /** Verlustverrechnungstopf für Aktien (Verluste mindern spätere Kursgewinne). */
  lossPot?: number;
  /** Monat, seit dem die Steuerberatung die Erklärungen macht. */
  advisor?: number;
  /** Wegzug ins Ausland (einmalig): Land, Monat und festgesetzte Wegzugsteuer. */
  abroad?: { country: AbroadCountry; month: number; tax: number };
  /** Monate der Betriebsprüfungen. */
  audits?: number[];
}

/** Schweiz (Zug) oder Dubai. */
export type AbroadCountry = "ch" | "ae";

/** Was eine Holding für deinen Konsum bezahlt hat (Dienstwagen, Jet, Penthouse …). */
export type ConsumptionKind = "car" | "jet" | "yacht" | "villa" | "penthouse" | "luxury" | "event";

export interface Perk {
  /** Bezug: Fahrzeug- oder Objekt-Id (oder eine eigene Id des Luxusguts). */
  id: string;
  kind: ConsumptionKind;
  label: string;
  price: number;
  month: number;
  /** Betrieblich genutzter Anteil (0..1); der Rest ist Privatnutzung. */
  business: number;
  /** Aufgelaufene verdeckte Gewinnausschüttung, die noch keine Prüfung gesehen hat. */
  vga: number;
  /** Seit wann diese offene vGA läuft (für die Zinsen). */
  vgaSince?: number;
}

/** A holding company (GmbH) of the player. */
export interface HoldingCo {
  id: string;
  name: string;
  since: number;
  /** Geld auf dem Konto der Holding. */
  cash: number;
  /** Stammkapital. */
  capital: number;
  /** Steuerliches Einlagekonto: was du eingelegt hast, kommt steuerfrei zurück. */
  einlage: number;
  /** Gewinnrücklage nach Steuer: Ausschüttungen daraus kosten Abgeltungsteuer. */
  profit: number;
  /** Firmen, deren Anteile die Holding hält. */
  companies: string[];
  /** Eingebrachte Privatanteile: Monat, Wert und Buchwert beim Umhängen (Sperrfrist). */
  contributed?: Record<string, { month: number; value: number; basis: number }>;
  /** Wertpapierdepot der Holding: Stück und Einstand je Anlage. */
  depot?: { units: Partial<Record<import("./types").AssetId, number>>; invested: Partial<Record<import("./types").AssetId, number>> };
  /** Neue Käufe laufen über diese Holding und ihr Geld. */
  buyer?: boolean;
  /** Die Zwischenholding für die gekauften Familienbetriebe (ältere Spielstände). */
  zwischen?: boolean;
  /** Familienholding (vermögensverwaltend): oben in der Struktur, andere Holdings hängen darunter. */
  family?: boolean;
  /** Gehört einer anderen deiner Holdings (der Familienholding) statt dir direkt. */
  parent?: string;
  /** Sitz in Luxemburg; `substance`: eigenes Büro und Geschäftsführer vor Ort. */
  lux?: import("./luxemburg-regeln").LuxSitz;
  /** Konsum, den die Holding bezahlt hat. */
  perks?: Perk[];
  /** Darlehen von anderen deiner Holdings: Schuld je Holding-ID. */
  owes?: Record<string, number>;
}
