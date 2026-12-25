import type { Figur } from "./fall-regeln";

// Das Mondprojekt: drei Vorhaben, an denen fast alle scheitern. Regeln: mond.ts.

export type MondId = "fusion" | "medikament" | "rakete";
export interface MondDef {
  id: MondId;
  name: string;
  firma: string;
  ziel: string;
  erfolg: string;
  scheitern: string;
  /** Eigenes Geld über alle vier Etappen. */
  kosten: number;
  etappen: [string, string, string, string];
  tests: [string, string, string, string];
}
export const MONDE: MondDef[] = [
  {
    id: "medikament",
    name: "Ein Mittel gegen Alzheimer",
    firma: "Mnemo Therapeutics",
    ziel: "Ein Wirkstoff, der das Vergessen aufhält. Hunderte haben es versucht.",
    erfolg: "Die Zulassung ist da. In den Krankenhäusern erkennen Menschen ihre Kinder wieder.",
    scheitern: "Der Wirkstoff hilft nicht besser als ein Zuckerstück.",
    kosten: 300e6,
    etappen: ["Der Wirkstoff im Labor", "Erste Menschen", "Zweihundert Kranke", "Dreitausend Kranke in 14 Ländern"],
    tests: ["Wirkt es bei Mäusen?", "Vertragen es Menschen?", "Hilft es den Kranken?", "Hält das vor der Zulassungsbehörde?"],
  },
  {
    id: "rakete",
    name: "Die Rakete, die immer wieder landet",
    firma: "Kepler Launch",
    ziel: "Eine europäische Rakete, die hundertmal fliegt. Ein Flug kostet dann so viel wie ein Privatjet.",
    erfolg: "Sie landet, wird betankt und startet am selben Tag noch einmal. Alle Satellitenbetreiber stehen Schlange.",
    scheitern: "Vier Sekunden nach dem Start ist es ein Feuerball.",
    kosten: 500e6,
    etappen: ["Das Triebwerk", "Der erste Hüpfer", "Der Flug ins All", "Landen und wieder starten"],
    tests: ["Läuft das Triebwerk fünf Minuten?", "Hebt sie ab und setzt weich auf?", "Erreicht sie die Umlaufbahn?", "Startet sie zweimal am selben Tag?"],
  },
  {
    id: "fusion",
    name: "Strom aus Kernfusion",
    firma: "Helion Rhein",
    ziel: "Energie wie in der Sonne, sauber und fast endlos. Seit siebzig Jahren heißt es: in dreißig Jahren.",
    erfolg: "Um 4:12 Uhr morgens liefert der Reaktor zum ersten Mal mehr Strom, als er braucht. Drei Regierungschefs rufen an.",
    scheitern: "Das Plasma reißt ab, wieder und wieder.",
    kosten: 800e6,
    etappen: ["Die Magnete", "Das erste Plasma", "Hundert Millionen Grad", "Mehr Strom, als hineingeht"],
    tests: ["Halten die Magnete?", "Bleibt das Plasma eine Sekunde stehen?", "Wird es heiß genug?", "Kommt mehr heraus als hinein?"],
  },
];

export interface ChefDef {
  id: string;
  name: string;
  figur: Figur;
  art: string;
  stark: string;
  /** Aufschlag auf die Chance je Etappe. */
  plus: [number, number, number, number];
  /** Wie viel teurer oder billiger alles wird. */
  geld: number;
}
export const CHEFS: ChefDef[] = [
  { id: "genie", name: "Prof. Ilse Marquardt", figur: "f6", art: "Zwei Erfindungen, um die sie jeder beneidet. Budgets liest sie nicht.", stark: "Stark am Anfang, dafür 15 % teurer", plus: [0.14, 0.12, 0.02, 0], geld: 1.15 },
  { id: "macher", name: "Jaron Whitfield", figur: "m3", art: "Hat schon einmal etwas Unmögliches fertig gebaut. Schläft im Büro.", stark: "Stark am Ende, wenn es ernst wird", plus: [0, 0.03, 0.1, 0.14], geld: 1 },
  { id: "rechner", name: "Dr. Amina Yusuf", figur: "f2", art: "Plant jeden Schraubenschlüssel. Überraschungen mag sie nicht.", stark: "Überall solide und 12 % günstiger", plus: [0.05, 0.05, 0.05, 0.05], geld: 0.88 },
];

export interface MondFrage {
  id: string;
  text: string;
  wahl: [MondAntwort, MondAntwort, MondAntwort];
}
export interface MondAntwort {
  label: string;
  text: string;
  /** Änderung der Chance beim nächsten Test. */
  chance: number;
  /** Teil der Etappenkosten, der dazukommt. */
  kosten: number;
  /** Monate, um die sich der Test verschiebt. */
  monate: number;
  /** Prozentpunkte deines Anteils, die du abgibst. */
  anteil?: number;
}
const a = (label: string, text: string, chance: number, kosten: number, monate: number, anteil?: number): MondAntwort => ({ label, text, chance, kosten, monate, ...(anteil ? { anteil } : {}) });
export const MONDFRAGEN: MondFrage[] = [
  { id: "abwerben", text: "Ein Konzern aus Kalifornien bietet unseren drei besten Leuten das Dreifache. Sie wollen bis Freitag Bescheid.", wahl: [a("Mitziehen", "Alle drei bleiben.", 0.02, 0.12, 0), a("Anteile geben", "Sie besitzen ein Stück der Firma und arbeiten, als wäre es ihre.", 0.05, 0, 0, 3), a("Ziehen lassen", "Ersatz ist da, aber er muss alles neu lernen.", -0.05, 0, 2)] },
  { id: "fehler", text: "Eine junge Ingenieurin hat einen Fehler in den Berechnungen gefunden. Er ist zwei Jahre alt. Alle anderen sagen, es sei nicht schlimm.", wahl: [a("Alles neu rechnen", "Kostet ein halbes Jahr und viele Nerven.", 0.08, 0.1, 6), a("Nur diese Stelle prüfen", "Drei Wochen, dann weiter.", 0.03, 0.04, 1), a("Den anderen glauben", "Die haben schließlich Professorentitel.", -0.07, 0, 0)] },
  { id: "staat", text: "Das Ministerium bietet Fördergeld. Dafür will es einen Sitz am Tisch und jedes Quartal 200 Seiten Bericht.", wahl: [a("Annehmen", "Ein Fünftel der Etappe zahlt der Staat, die Papiere bremsen.", -0.02, -0.2, 3), a("Nur das halbe Geld, halbe Berichte", "Ein Kompromiss nach langem Telefonieren.", 0, -0.1, 1), a("Ablehnen", "Freie Hand für alle.", 0.02, 0, 0)] },
  { id: "rivale", text: "Ein Konkurrent aus China meldet einen Durchbruch. Unsere Leute sind blass.", wahl: [a("Tempo verdoppeln", "Schichten rund um die Uhr. Es passieren mehr Fehler.", -0.05, 0.1, -6), a("Beim Plan bleiben", "Sie haben ein Foto gezeigt, keine Zahlen.", 0.02, 0, 0), a("Zusammenarbeiten", "Beide legen die Daten offen. Dein Anteil wird kleiner.", 0.08, 0, 0, 6)] },
  { id: "unfall", text: "Im Testgelände gab es eine Explosion. Niemand ist verletzt, aber halb Europa hat die Rauchwolke gesehen.", wahl: [a("Alles stoppen und untersuchen", "Erst verstehen, dann weiter.", 0.07, 0.08, 5), a("Neue Sicherheitsregeln, weiter", "Zwei Wochen Pause.", 0.02, 0.04, 1), a("Sofort weitermachen", "„Explosionen sind Daten“, sagt das Team.", -0.04, 0, 0)] },
  { id: "abkuerzung", text: "Eine Nachwuchsgruppe will einen ganz anderen Weg gehen. Verrückt, aber elegant.", wahl: [a("Beide Wege parallel", "Teuer, dafür hast du zwei Versuche.", 0.1, 0.2, 0), a("Umschwenken", "Alles auf den neuen Weg. Mutig.", 0.03, 0, 4), a("Beim alten bleiben", "Eleganz gewinnt keine Tests.", 0, 0, 0)] },
  { id: "presse", text: "Eine Journalistin schreibt, das Projekt sei Größenwahn. Zwei Zulieferer wollen jetzt Vorkasse.", wahl: [a("Türen öffnen", "Sie darf eine Woche lang alles sehen. Das Team ist stolz.", 0.03, 0.02, 1), a("Vorkasse zahlen", "Dann ist Ruhe.", 0, 0.08, 0), a("Zulieferer wechseln", "Billiger, aber die Neuen kennen das Projekt nicht.", -0.04, -0.04, 1)] },
  { id: "teil", text: "Ein Bauteil gibt es nur aus einer Quelle, und die liefert erst in acht Monaten.", wahl: [a("Warten", "Das richtige Teil, zu spät.", 0.03, 0, 6), a("Selbst bauen", "Teuer, aber danach könnt ihr es für immer.", 0.05, 0.12, 2), a("Etwas Ähnliches nehmen", "Es passt. Fast.", -0.06, 0, 0)] },
];
