// Was ein Paket Anteile kostet. Reine Rechnung, damit Regler und Spielregeln dasselbe zeigen.

export const ANTEIL = { teil: 0.06, raten: 0.05, mehrheit: 0.1, ratenZahl: 3 } as const;

export interface PreisFrage {
  /** Wert der ganzen Firma. */
  wert: number;
  /** So viel hält die Person, in Prozent. */
  hat: number;
  /** So viel davon willst du. */
  pct: number;
  /** Aufschlag oder Nachlass aus ihrem Grund, 1 = fairer Wert. */
  faktor: number;
  /** Dein Anteil vor dem Kauf. */
  meiner: number;
  raten: boolean;
  /** Wachstum im Monat: Wer schnell wächst, verkauft nicht zum heutigen Wert. */
  wachstum?: number;
}

export interface AnteilPreis {
  preis: number;
  jetzt: number;
  posten: { text: string; pct: number }[];
}

export function anteilPreis(q: PreisFrage): AnteilPreis {
  const posten: AnteilPreis["posten"] = [];
  if (Math.abs(q.faktor - 1) > 0.001) posten.push({ text: q.faktor < 1 ? "Nachlass, weil die Person verkaufen will" : "Aufschlag, weil die Person nicht muss", pct: q.faktor - 1 });
  if (q.pct < q.hat - 0.05) posten.push({ text: "Nur ein Teil des Pakets", pct: ANTEIL.teil });
  if (q.meiner <= 50 && q.meiner + q.pct > 50) posten.push({ text: "Damit bekommst du die Mehrheit", pct: ANTEIL.mehrheit });
  if (q.raten) posten.push({ text: "Zahlung in drei Jahresraten", pct: ANTEIL.raten });
  const zukunft = Math.round(Math.min(0.6, Math.max(0, (q.wachstum ?? 0) - 0.01) * 9) * 100) / 100;
  if (zukunft >= 0.01) posten.push({ text: "Die Firma wächst schnell", pct: zukunft });
  const f = posten.reduce((n, p) => n * (1 + p.pct), 1);
  const preis = Math.max(1000, Math.round((((q.wert * q.pct) / 100) * f) / 1000) * 1000);
  return { preis, jetzt: q.raten ? Math.round(preis / ANTEIL.ratenZahl) : preis, posten };
}
