// Rufe im Pulk, Zitate am nächsten Morgen und Schlagzeilen. Zahlen kommen aus
// dem Spielstand (press.ts), hier stehen nur die Sätze.

export type ShoutTopic = "preis" | "jobs" | "geld" | "zahlen" | "grau" | "privat" | "plan" | "rivale";
export type ShoutAnswer = "fakt" | "knapp" | "konter";

export const SHOUT_LABEL: Record<ShoutTopic, string> = {
  preis: "Kaufpreis",
  jobs: "Arbeitsplätze",
  geld: "Investoren",
  zahlen: "Zahlen",
  grau: "Vorwürfe",
  privat: "Privates",
  plan: "Pläne",
  rivale: "Konkurrenz",
};

export interface ShoutFacts {
  company: string;
  deal: string;
  price: string;
  team: string;
  growth: string;
  worth: string;
  cred: string;
  rival: string;
}

type Line = (f: ShoutFacts) => string;

export const SHOUTS: Record<ShoutTopic, Line[]> = {
  preis: [
    (f) => `Zahlen Sie für ${f.deal} wirklich ${f.price}?`,
    () => "Wer hat Ihnen diesen Preis ausgerechnet?",
    (f) => `Sind bei ${f.deal} noch andere im Rennen?`,
    () => "Wie viel davon ist Ihr eigenes Geld?",
    (f) => `Unterschreiben Sie ${f.deal} noch diesen Monat?`,
    () => "Gehen Sie beim Preis noch einmal hoch?",
    (f) => `Hat der Inhaber von ${f.deal} schon Ja gesagt?`,
  ],
  jobs: [
    (f) => `Wie viele der ${f.team} Leute müssen gehen?`,
    (f) => `Wissen es die Leute bei ${f.company} schon?`,
    () => "Können Sie Kündigungen ausschließen? Ja oder nein!",
    (f) => `Wann reden Sie mit der Belegschaft von ${f.company}?`,
    () => "Bleibt der Standort?",
    (f) => `Was sagen Sie einer Familie, die von ${f.company} lebt?`,
    () => "Gibt es einen Sozialplan?",
  ],
  geld: [
    () => "Springen Ihnen Investoren ab?",
    () => "Wissen Ihre Geldgeber, was hier läuft?",
    () => "Wer hat heute Morgen zuerst angerufen, die Bank oder der Anwalt?",
    () => "Brauchen Sie frisches Geld?",
    () => "Haften Sie privat?",
    () => "Hat jemand sein Geld zurückverlangt?",
    () => "Was schreiben Sie Ihren Investoren heute Abend?",
  ],
  zahlen: [
    (f) => `${f.growth} bei ${f.company}: Ist das die ganze Wahrheit?`,
    () => "Halten Sie an Ihrer Prognose fest?",
    (f) => `Was ist ${f.company} heute noch wert?`,
    () => "Wer hat die Zahlen geprüft?",
    () => "Kommt noch eine Warnung?",
    (f) => `Verdient ${f.company} überhaupt Geld?`,
    () => "Welche Zahl fehlt in Ihrem Bericht?",
  ],
  grau: [
    () => "Haben Sie jemanden bezahlt?",
    () => "Ermittelt die Staatsanwaltschaft?",
    () => "Kennen Sie den Namen auf der Überweisung?",
    () => "Wer in Ihrem Haus wusste davon?",
    () => "Würden Sie das unter Eid wiederholen?",
    () => "Warum haben Sie einen neuen Anwalt?",
    () => "Gibt es Unterlagen, die wir noch nicht kennen?",
  ],
  privat: [
    () => "Wem gehört das Auto da vorn?",
    () => "Wann haben Sie zuletzt Ihre Familie gesehen?",
    () => "Schlafen Sie noch?",
    (f) => `Stimmt es, dass Sie ${f.worth} schwer sind?`,
    () => "Haben Sie Angst?",
    () => "Fliegen Sie heute noch weg?",
    () => "Was hat Ihre Mutter dazu gesagt?",
  ],
  plan: [
    () => "Was kommt als Nächstes?",
    () => "Treten Sie zurück?",
    (f) => `Verkaufen Sie ${f.company}?`,
    () => "Machen Sie das in fünf Jahren noch?",
    () => "Haben Sie einen Plan B?",
    () => "Wer übernimmt, wenn Sie morgen ausfallen?",
    () => "Gehen Sie in die Politik?",
  ],
  rivale: [
    (f) => `${f.rival} nennt Sie einen Anfänger. Ihre Antwort?`,
    (f) => `Hat ${f.rival} Ihnen das eingebrockt?`,
    (f) => `Reden Sie noch mit ${f.rival}?`,
    (f) => `Was macht ${f.rival} besser als Sie?`,
    (f) => `Schließen Sie sich mit ${f.rival} zusammen?`,
    (f) => `${f.rival} sagt, der Markt habe genug von Ihnen. Hat er?`,
  ],
};

/** What you say with a fact, and what a hostile house leaves of it. */
export const FACT_QUOTE: Record<ShoutTopic, { say: Line; cut: Line }> = {
  preis: { say: (f) => `Wir reden über ${f.price}. Für ${f.deal} ist das ein fairer Preis.`, cut: (f) => `„${f.price}“: So viel ist ihm ${f.deal} wert` },
  jobs: { say: (f) => `In meinen Firmen arbeiten ${f.team} Leute. Jeder erfährt es zuerst von mir, nicht aus der Zeitung.`, cut: () => "„Jeder erfährt es“: Droht der Kahlschlag?" },
  geld: { say: () => "Jeder Investor hat heute Morgen dieselbe Seite bekommen wie Sie. Niemand hat Geld abgezogen.", cut: () => "„Niemand hat Geld abgezogen“ – noch nicht" },
  zahlen: { say: (f) => `${f.company} steht bei ${f.growth} im Quartal. Das ist die Zahl, und sie ist geprüft.`, cut: (f) => `${f.growth} bei ${f.company}: Mehr sagt er nicht` },
  grau: { say: () => "Es gibt offene Fragen. Meine Unterlagen liegen bei meinem Anwalt, und dort kann sie jede Behörde sehen.", cut: () => "„Es gibt offene Fragen“: Jetzt redet er" },
  privat: { say: () => "Das Auto ist bezahlt, und ich schlafe sechs Stunden. Nächste Frage.", cut: () => "„Ich schlafe sechs Stunden“" },
  plan: { say: (f) => `Ich bleibe, und ${f.company} bleibt. Den Rest entscheide ich nach dem Quartal.`, cut: () => "„Den Rest entscheide ich“: Was plant er?" },
  rivale: { say: (f) => `${f.rival} macht gute Arbeit. Wir haben das letzte Mal trotzdem gewonnen.`, cut: (f) => `„Trotzdem gewonnen“: Zoff mit ${f.rival}` },
};

export const COUNTER_QUOTE: Record<ShoutTopic, { say: string; cut: string }> = {
  preis: { say: "Wenn Sie den Preis kennen, schreiben Sie ihn. Wenn nicht, fragen Sie den, der Ihnen den falschen gesagt hat.", cut: "„Schreiben Sie ihn“: Gereizt vor den Kameras" },
  jobs: { say: "Sie haben über diese Firma noch nie geschrieben, als sie eingestellt hat.", cut: "Auf Kündigungen angesprochen, schimpft er auf die Presse" },
  geld: { say: "Meine Investoren haben meine Nummer. Offenbar rufen sie lieber mich an als Sie.", cut: "„Lieber mich als Sie“: Nerven liegen blank" },
  zahlen: { say: "Die Zahlen stehen seit gestern im Netz. Seite vier. Sie müssten sie nur lesen.", cut: "„Sie müssten nur lesen“: Investor belehrt Reporter" },
  grau: { say: "Nennen Sie mir eine Quelle mit Namen, dann nenne ich Ihnen einen Gerichtstermin.", cut: "Er droht mit Gericht" },
  privat: { say: "Das geht Sie nichts an. Und Sie wissen das.", cut: "„Geht Sie nichts an“" },
  plan: { say: "Fragen Sie mich das, wenn Sie meinen letzten Plan verstanden haben.", cut: "„Meinen Plan verstehen Sie nicht“" },
  rivale: { say: "Wer viel über mich redet, hat gerade keinen eigenen Deal.", cut: "Tritt gegen die Konkurrenz" },
};

export const SHORT_QUOTE = {
  say: ["Dazu heute nichts.", "Das klären wir intern, dann bei Ihnen.", "Sie bekommen eine Antwort, wenn sie stimmt."],
  cut: ["Kein Kommentar", "„Heute nichts“: Er weicht aus", "Schweigen auf Nachfrage"],
} as const;

/** What the papers make of a question nobody answered. */
export const SPECULATION: Record<ShoutTopic, Line> = {
  preis: (f) => `${f.deal}: Bieter lässt Preis offen, Berater erwarten mehr`,
  jobs: (f) => `${f.company}: Keine Antwort zu Kündigungen`,
  geld: () => "Werden die Geldgeber nervös?",
  zahlen: (f) => `${f.company}: Was steht nicht im Bericht?`,
  grau: () => "Auf die Frage nach Zahlungen dreht er sich weg",
  privat: () => "Reporter fragt nach dem Auto, er schweigt",
  plan: () => "Hört er auf?",
  rivale: (f) => `${f.rival}: „Er hat uns nichts entgegenzusetzen“`,
};
