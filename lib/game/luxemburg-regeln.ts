// Die Luxemburger Holding: Was der Browser wissen darf. Ohne weitere Abhängigkeiten.

export type LuxLeitung = "treuhand" | "vorort" | "senior";
export type LuxAnlass = "versammlung" | "pruefung";

/** Der Sitz in Luxemburg an der Holding. `substance` entscheidet über die Steuer (tax.ts). */
export interface LuxSitz {
  substance: boolean;
  leitung?: LuxLeitung;
  /** Wer dort die Geschäfte führt. */
  chef?: { name: string; female: boolean };
  /** Wie gut sich belegen lässt, dass dort wirklich entschieden wird, 0 bis 100. */
  nachweis?: number;
  /** Steuer, die der Sitz seit der letzten Prüfung gespart hat. */
  gespart?: number;
  /** Seit wann es das Büro gibt, wann zuletzt geprüft und wann eine Versammlung war. */
  seit?: number;
  geprueft?: number;
  versammlung?: number;
  anlass?: { art: LuxAnlass; gigId: string; month: number };
  /** Schon gespielte Fälle, der letzte am Ende. */
  war?: string[];
  log?: { month: number; text: string }[];
}

export const LUX_REGELN = {
  /** Ab hier erkennt das Finanzamt den Sitz an. */
  haelt: 50,
  /** Alle zwei Jahre eine Versammlung, zu der du selbst fährst; die erste nach acht Monaten. */
  takt: 24,
  erste: 8,
  /** Frühestens so lange nach dem Aufbau und nach der letzten Prüfung, und nur, wenn es etwas zu holen gibt. */
  pruefAb: 18,
  pruefPause: 36,
  pruefChance: 0.08,
  pruefMin: 10_000,
  /** Zinsen auf die Nachzahlung. */
  zins: 0.12,
  ruf: 2,
} as const;

export const LUX_LEITUNG: Record<LuxLeitung, { name: string; monat: number; ziel: number; ohneDich: number; dafuer: string; dagegen: string }> = {
  treuhand: { name: "Treuhandbüro", monat: 5_000, ziel: 28, ohneDich: -8, dafuer: "Ein Drittel des Preises, morgen fertig", dagegen: "Unterschreibt für vierzig Firmen, das kennt jeder Prüfer" },
  vorort: { name: "Eigenes Büro", monat: 15_000, ziel: 56, ohneDich: -10, dafuer: "Eigene Räume, eigener Kopf, eigene Akten", dagegen: "Braucht dich alle zwei Jahre am Tisch" },
  senior: { name: "Frühere Bankdirektion", monat: 32_000, ziel: 74, ohneDich: 0, dafuer: "Hält Versammlungen auch ohne dich ab", dagegen: "Das Doppelte im Monat, und widerspricht dir" },
};

export const nachweisWort = (n: number) => (n >= 72 ? "wasserdicht" : n >= LUX_REGELN.haelt ? "trägt" : n >= 34 ? "wackelt" : "fällt durch");
