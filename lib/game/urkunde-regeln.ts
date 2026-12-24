// Was auch der Browser über die Urkunde beim Notar wissen muss. Die Regeln stehen in urkunde.ts.

export type KlauselId = "wettbewerb" | "gewinn" | "miete" | "personal";

export interface Absatz {
  id: KlauselId;
  titel: string;
  /** Aus dem Handschlag am Verhandlungstisch, in klaren Worten. */
  vereinbart: string;
  /** So steht es in der Urkunde. */
  text: string;
  /** Was der Notar sagt, wenn du hier nachfragst. */
  antwort: string;
  stimmt: boolean;
}

/** Ab diesem Preis fährst du selbst zum Notar. Kleinere Verträge und Zukäufe kommen per Post. */
export const NOTAR_AB = 3_000_000;
/** So oft kannst du nachfragen, bevor alle auf die Uhr schauen. */
export const NACHFRAGEN = 2;
export const KLAUSELN: KlauselId[] = ["wettbewerb", "gewinn", "miete", "personal"];

export const zumNotar = (preis: number) => preis >= NOTAR_AB;
