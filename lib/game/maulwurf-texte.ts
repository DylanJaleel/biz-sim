import type { Stil } from "./team";

// Neun Fälle: jemand hat gepfuscht, jemand verkauft Wissen, oder jemand hat recht. Alle zwölf bis achtzehn Monate
// einer, also gut zehn Jahre ohne Wiederholung. {firma} und {rivale} werden eingesetzt.

export type LeckArt = "fehler" | "maulwurf" | "hinweis";
export interface LeckFall {
  id: string;
  art: LeckArt;
  /** Schlagzeile, mit der alles anfängt. */
  zeile: string;
  lage: string;
  /** Was die IT findet: zwei Leute kommen infrage. */
  protokoll: string;
  /** Der wahre Grund, sobald jemand mit den Leuten geredet hat. */
  grund: string;
  gesteht: string;
  /** Nach drei und nach zwölf Monaten, wenn die Person im Streit gegangen ist, sonst im Guten. */
  bitter: string;
  gut: string;
  /** Hinweisgeber: was in der Firma wirklich falsch läuft, und was die Reparatur kostet (Anteil am Monatsumsatz). */
  kern?: string;
  reparatur?: number;
}

export const LECKS: LeckFall[] = [
  {
    id: "marge",
    art: "maulwurf",
    zeile: "Insider: So viel verdient {firma} wirklich",
    lage: "Die Marge von {firma} steht auf den Punkt genau in der Zeitung. Diese Zahl gab es nur in eurer letzten Runde. {rivale} wirbt seit heute mit genau zwei Prozent weniger.",
    protokoll: "Die Präsentation wurde nach der Runde von zwei Geräten noch einmal geöffnet, beide Male kurz vor Mitternacht.",
    grund: "wollte die Leitung eines Bereichs und hat sie nicht bekommen",
    gesteht: "Seit vier Monaten schicke ich ihnen eure Zahlen. Sie haben mir das angeboten, was ich hier nie bekommen habe: Verantwortung.",
    bitter: "gibt ein langes Interview: „Was hinter den Türen von {firma} wirklich gesprochen wird“.",
    gut: "schreibt dir eine Karte: Der Neuanfang ist geglückt. Und ein früherer Kollege ruft wegen eines Auftrags bei {firma} an.",
  },
  {
    id: "gebot",
    art: "maulwurf",
    zeile: "{rivale} schnappt {firma} den Großkunden weg",
    lage: "{firma} hat den Zuschlag um 11.000 € verpasst. {rivale} lag genau darunter. So knapp trifft niemand zufällig, und das Angebot kannten vier Leute.",
    protokoll: "Zwei Leute haben das Angebot am Abend vor der Abgabe ausgedruckt.",
    grund: "hat private Schulden und seit Kurzem trotzdem einen neuen Wagen",
    gesteht: "60.000 Euro. Bar, in einem Umschlag, auf einem Rastplatz. Ich dachte, es bleibt bei einem Mal.",
    bitter: "sitzt jetzt im Vertrieb von {rivale} und ruft eure Kunden an.",
    gut: "hat die Schulden im Griff und meldet dir, wen {rivale} als Nächsten anspricht.",
  },
  {
    id: "kauf",
    art: "maulwurf",
    zeile: "Übernahmepläne: {firma} will zukaufen",
    lage: "Der geplante Zukauf von {firma} steht in der Zeitung, bevor du mit dem Inhaber gesprochen hast. Der verlangt jetzt mehr. {rivale} hat sich schon bei ihm gemeldet.",
    protokoll: "Zwei Leute haben den Entwurf an eine private Adresse weitergeleitet, angeblich fürs Wochenende.",
    grund: "hat einen Vertrag von {rivale} in der Tasche, Beginn in drei Monaten",
    gesteht: "Ich fange im Frühjahr bei ihnen an. Das war die Eintrittskarte. Ich wollte nicht, dass du es so erfährst.",
    bitter: "erzählt auf einer Bühne, wie ihr Firmen bewertet.",
    gut: "hat {rivale} abgesagt und arbeitet heute in einer Stiftung. Der Kontakt ist geblieben.",
  },
  {
    id: "mail",
    art: "fehler",
    zeile: "Panne bei {firma}: Gehaltsliste geht an alle",
    lage: "Alle {team} Leute von {firma} haben heute Morgen die Gehaltsliste im Postfach. Jemand hat sie verschickt, wieder gelöscht und niemandem etwas gesagt. Jetzt hat die Zeitung sie auch.",
    protokoll: "Zwei Leute hatten gestern Abend Zugriff auf den Verteiler.",
    grund: "arbeitet seit Wochen bis in die Nacht, weil zwei Stellen leer sind",
    gesteht: "Es war eins in der Nacht, und ich habe den falschen Verteiler erwischt. Ich habe gehofft, dass es niemand merkt. Das war das Schlimmste daran.",
    bitter: "klagt gegen die Kündigung und bekommt vor Gericht teilweise recht.",
    gut: "hat bei {firma} eine Regel eingeführt: Nichts geht mehr ohne ein zweites Paar Augen raus. Seitdem gab es keine Panne.",
  },
  {
    id: "rueckruf",
    art: "fehler",
    zeile: "{firma}: Warnung lag drei Wochen in der Schublade",
    lage: "Ein Kunde hatte {firma} vor einem Fehler gewarnt. Die Nachricht wurde als erledigt abgehakt, drei Wochen später ist der Schaden da. Wer sie abgehakt hat, will niemand wissen.",
    protokoll: "Zwei Leute haben den Vorgang an diesem Tag bearbeitet, einer hat ihn geschlossen.",
    grund: "hatte Angst um den Bonus, der an pünktlichen Zahlen hängt",
    gesteht: "Ich habe sie gelesen. Hätte ich sie gemeldet, wäre das Quartal geplatzt. Also habe ich auf Erledigt geklickt.",
    bitter: "gibt der Zeitung den ganzen Schriftwechsel.",
    gut: "leitet jetzt die Stelle, bei der jede Warnung landet, und schläft wieder.",
  },
  {
    id: "laptop",
    art: "fehler",
    zeile: "Laptop mit Verträgen von {firma} in der Bahn gefunden",
    lage: "Ein Finder hat den Laptop zur Zeitung gebracht statt zum Fundbüro. Darauf liegen Verträge von {firma}, ohne Passwort. Gemeldet hat den Verlust niemand.",
    protokoll: "Zwei Leute waren an dem Tag mit dem Zug unterwegs und melden sich seitdem von einem Ersatzgerät an.",
    grund: "hat vor einem Jahr schon einmal eine Abmahnung bekommen",
    gesteht: "Ich habe es am Bahnsteig gemerkt. Zwei Wochen lang habe ich gedacht, er taucht wieder auf. Ich hätte dich noch am selben Abend anrufen müssen.",
    bitter: "erzählt im Radio, wie wenig {firma} auf Sicherheit gibt.",
    gut: "hält heute die Schulung für neue Leute und beginnt sie immer mit der eigenen Geschichte.",
  },
  {
    id: "pruefung",
    art: "hinweis",
    zeile: "Vorwürfe gegen {firma}: Wurden Prüfungen gefälscht?",
    lage: "Jemand aus dem Haus hat der Zeitung Prüfprotokolle von {firma} gegeben. Auf dreien steht dieselbe Unterschrift, obwohl die Person an dem Tag im Urlaub war.",
    protokoll: "Zwei Leute haben in den letzten Wochen auffällig viele alte Protokolle geöffnet.",
    grund: "hat das Thema schon zweimal intern gemeldet, ohne Antwort",
    gesteht: "Ja, ich war das. Zweimal habe ich es gemeldet, zweimal ist nichts passiert. Irgendwann verletzt sich jemand.",
    kern: "Bei {firma} wurden Prüfungen abgehakt, die nie stattgefunden haben.",
    reparatur: 0.35,
    bitter: "bekommt einen Preis für Zivilcourage. In der Laudatio fällt der Name {firma} elfmal.",
    gut: "hat die Prüfungen neu aufgesetzt. Ein Großkunde hat deshalb den Vertrag mit {firma} verlängert.",
  },
  {
    id: "stunden",
    art: "hinweis",
    zeile: "Unbezahlte Überstunden bei {firma}?",
    lage: "Der Zeitung liegen Stundenzettel von {firma} vor. Auf dem Papier enden alle Schichten um 17 Uhr, das Tor wurde aber jeden Abend nach 20 Uhr abgeschlossen.",
    protokoll: "Zwei Leute haben die Schließzeiten vom Tor abgerufen.",
    grund: "hat ein Teammitglied nach dem dritten Zusammenbruch ins Krankenhaus gefahren",
    gesteht: "Die Leute arbeiten drei Stunden am Tag umsonst. Im Bericht an dich stand das nie. Jetzt weißt du es.",
    kern: "Bei {firma} werden Überstunden nicht aufgeschrieben und nicht bezahlt.",
    reparatur: 0.45,
    bitter: "sagt vor dem Arbeitsgericht aus. {firma} muss nachzahlen.",
    gut: "sitzt jetzt im Betriebsrat. {firma} findet zum ersten Mal wieder Leute.",
  },
  {
    id: "rechnung",
    art: "hinweis",
    zeile: "{firma} soll Umsätze zu früh gebucht haben",
    lage: "Rechnungen von {firma} tragen ein Datum, an dem noch gar nichts geliefert war. Jemand aus dem Haus hat der Zeitung acht davon geschickt.",
    protokoll: "Zwei Leute haben am Wochenende Rechnungen exportiert.",
    grund: "sollte selbst eine Rechnung zurückdatieren und hat sich geweigert",
    gesteht: "Ich unterschreibe so etwas nicht. Wenn das bei der Prüfung auffliegt, steht dein Name darunter, nicht meiner.",
    kern: "{firma} hat Umsatz gebucht, den es noch nicht gab.",
    reparatur: 0.3,
    bitter: "spricht mit der Finanzaufsicht. Die schaut sich {firma} jetzt genauer an.",
    gut: "leitet heute die Buchhaltung. Der nächste Abschluss von {firma} geht ohne eine einzige Rückfrage durch.",
  },
];

/** Gründe der anderen: Auch wer nichts getan hat, hat manchmal einen. */
export const TARNGRUND = [
  "hat sich letzte Woche mit einem Headhunter getroffen, aber abgelehnt",
  "war nach der letzten Gehaltsrunde hörbar enttäuscht",
  "kennt jemanden bei der Zeitung noch aus der Schule",
  "hat mit {rivale} telefoniert, angeblich wegen eines Messestands",
  "ist im Streit mit der Geschäftsführung von {firma}",
];

export interface Wesen {
  name: string;
  /** Der Hinweis, wie viel Druck jemand verträgt. */
  hinweis: string;
  /** In diesem Bereich redet die Person. Darunter streitet sie ab, darüber kommt der Anwalt. */
  fenster: readonly [number, number];
}
export const WESEN: Record<Stil, Wesen> = {
  zahlen: { name: "Genau", hinweis: "Rechnet jedes Wort nach. Beweise zählen, Lautstärke nicht.", fenster: [38, 64] },
  wachser: { name: "Stolz", hinweis: "Redet gern und viel. Stille hält diese Person schlecht aus.", fenster: [44, 72] },
  sanierer: { name: "Hart", hinweis: "Hat schon Schlimmeres erlebt. Mit Freundlichkeit kommst du hier nicht weit.", fenster: [60, 88] },
  mensch: { name: "Empfindlich", hinweis: "Braucht das Gefühl, dass du zuhörst. Wird es zu laut, spricht nur noch der Anwalt.", fenster: [18, 46] },
};

export type Zug = "ruhig" | "schweigen" | "klartext" | "chef" | "grund" | "protokoll" | "falle";
/** Wie stark ein Zug drückt, je nach Wesen. Die drei letzten sind Beweise. */
export const ZUG: Record<Zug, { label: string; text: string; druck: Record<Stil, number>; beweis?: true }> = {
  ruhig: { label: "Ruhig fragen", text: "Wie geht es dir, und was ist in den letzten Wochen passiert?", druck: { zahlen: 2, wachser: 2, sanierer: -4, mensch: -8 } },
  schweigen: { label: "Schweigen", text: "Du sagst nichts und wartest.", druck: { zahlen: 6, wachser: 20, sanierer: 4, mensch: 10 } },
  klartext: { label: "Klartext reden", text: "Du sagst, was auf dem Spiel steht: Job, Name, Gericht.", druck: { zahlen: 14, wachser: 16, sanierer: 24, mensch: 30 } },
  chef: { label: "Den Vorgesetzten reden lassen", text: "Die Person, die sonst neben ihr sitzt, spricht für dich.", druck: { zahlen: 8, wachser: -6, sanierer: 12, mensch: -10 } },
  grund: { label: "Den Grund ansprechen", text: "Du zeigst, dass du weißt, was dahintersteckt.", druck: { zahlen: 8, wachser: 12, sanierer: 8, mensch: -4 }, beweis: true },
  protokoll: { label: "Das Protokoll hinlegen", text: "Uhrzeit, Gerät, Name. Schwarz auf weiß.", druck: { zahlen: 20, wachser: 14, sanierer: 18, mensch: 14 }, beweis: true },
  falle: { label: "Die Falle auflösen", text: "Nur eine Person kannte diese Zahl. Heute stand sie in der Zeitung.", druck: { zahlen: 28, wachser: 24, sanierer: 28, mensch: 18 }, beweis: true },
};

/** Was du siehst. Hier steckt der Hinweis, wann du fragen musst. */
export const HALTUNG = {
  kalt: ["Die Antwort kommt sofort und klingt einstudiert.", "Arme verschränkt, Blick fest. Von hier kommt noch nichts.", "Ein kurzes Lächeln. „Das kann jeder gewesen sein.“"],
  offen: ["Der Blick geht zur Tür und wieder zurück. Dann wird es lange still.", "Die Hände hören auf, sich zu bewegen. Jetzt fehlt nicht mehr viel.", "„Ich …“ Dann bricht der Satz ab."],
  zu: ["Das Handy liegt plötzlich auf dem Tisch. Läuft da eine Aufnahme?", "„Ich glaube, ich sollte jetzt jemanden anrufen.“", "Der Stuhl rückt ein Stück zurück. Die Tür ist näher als du."],
  unschuldig: ["Ein offener Blick. Da ist eher Enttäuschung als Angst.", "„Fragst du mich das gerade wirklich?“", "Kein Zögern, kein Ausweichen. Nur Kopfschütteln."],
} as const;

export const ROLLEN = ["Finanzleitung", "Vertriebsleitung"] as const;
/** Leute aus der Firma, falls dein eigenes Team klein ist. */
export const FIRMENLEUTE: { name: string; female: boolean }[] = [
  { name: "Katja Rehm", female: true },
  { name: "Tobias Kranz", female: false },
  { name: "Miriam Seidel", female: true },
  { name: "Oliver Wendt", female: false },
  { name: "Sophie Lindner", female: true },
  { name: "Martin Holler", female: false },
];
