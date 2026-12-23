import { CORPORATE_REPUTATION, FAMILY_OFFICE_REPUTATION, FUND_REPUTATION } from "./config";
import type { GameState } from "./types";

// Ruf hat zwei Seiten. Der höchste je erreichte Stand (rang) öffnet Türen, und die bleiben offen:
// Wer einmal eine Firma übernehmen durfte, verlernt das nicht, weil ein Artikel schlecht war.
// Der Ruf von heute (state.reputation) entscheidet, zu welchen Bedingungen: Tagessatz, Größe der
// Mandate, Einladungen, Vorträge und wie viel dein Wort in Sitzungen wiegt.

type MitRuf = Pick<GameState, "reputation" | "rang">;

/** Was der Ruf freigeschaltet hat. Alle Schranken fragen hier, nie den Ruf von heute. */
export const rang = (s: MitRuf) => Math.max(s.reputation, s.rang ?? 0);

/** Wie weit der Ruf von heute unter dem besten liegt. */
export const rufLuecke = (s: MitRuf) => rang(s) - s.reputation;

/** „75 Ruf (du: 62)“ oder „75 Ruf (erreicht)“, für Listen mit Voraussetzungen. */
export const rufZeile = (s: MitRuf, braucht: number) => `${braucht} Ruf (${rang(s) >= braucht ? "erreicht" : `du: ${s.reputation}`})`;

/** Ab hier erholt sich ein bekannter Name schneller, als ein neuer wächst. */
export const RUF_ERHOLUNG = 4;

/** Ältere Stände kannten nur den Ruf von heute: Der Rang folgt aus dem, was schon erreicht wurde. */
export function rangAusVerlauf(s: GameState, schranken: readonly number[]): number {
  return Math.max(s.reputation, ...s.reports.map((r) => r.reputation ?? 0), s.familyOffice !== undefined ? FAMILY_OFFICE_REPUTATION : 0, s.fund || s.funds ? FUND_REPUTATION : 0, s.corporateSeat === "joined" || s.corporates ? CORPORATE_REPUTATION : 0, ...schranken);
}
