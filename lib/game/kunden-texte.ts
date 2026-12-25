// Was Kunden sagen. Vier Gründe, je drei Stimmungen, einmal von Firmenkunden und einmal von Leuten privat. Regeln: kunden.ts.

export type Grund = "preis" | "qualitaet" | "service" | "bekannt";
export const GRUENDE: Grund[] = ["preis", "qualitaet", "service", "bekannt"];
export const GRUND_NAME: Record<Grund, string> = { preis: "Preis", qualitaet: "Qualität", service: "Service", bekannt: "Bekanntheit" };

type Drei = { gut: string[]; mittel: string[]; schlecht: string[] };
export const STIMMEN: Record<"firmen" | "privat", Record<Grund, Drei>> = {
  firmen: {
    preis: {
      gut: ["Für das Geld bekomme ich das nirgends.", "Unser Einkauf hat verglichen. Wir bleiben.", "Faire Rechnung, keine Überraschungen.", "Billiger geht immer. So gut für den Preis nicht."],
      mittel: ["Nicht billig, aber in Ordnung.", "Nächstes Jahr hole ich ein zweites Angebot ein.", "Der Preis passt gerade noch in unser Budget.", "Ich zahle es, aber ich schaue hin."],
      schlecht: ["Schon wieder teurer geworden. Wofür eigentlich?", "Die Konkurrenz liegt deutlich darunter.", "Mein Chef fragt jeden Monat, warum wir so viel zahlen.", "Beim nächsten Vertrag verhandeln wir hart oder gehen."],
    },
    qualitaet: {
      gut: ["Seit drei Jahren keine einzige Reklamation.", "Das hält, was sie versprechen.", "Unsere Techniker wollen nichts anderes mehr.", "Saubere Arbeit, jedes Mal."],
      mittel: ["Macht, was es soll. Mehr nicht.", "Meistens gut, manchmal muss man nachbessern.", "Solide, aber andere sind weiter.", "Ich habe schon Schlechteres gesehen und Besseres."],
      schlecht: ["Das dritte Mal reklamiert in diesem Jahr.", "Früher war das besser.", "Wir prüfen inzwischen jede Lieferung selbst nach.", "Beim Wettbewerber funktioniert das einfach."],
    },
    service: {
      gut: ["Ich rufe an, und jemand kennt meinen Namen.", "Freitag um fünf gemeldet, Montag war es erledigt.", "Die denken mit, bevor ich frage.", "Ein Ansprechpartner, seit Jahren derselbe."],
      mittel: ["Antwort kommt, dauert nur manchmal.", "Nett sind sie. Schnell nicht immer.", "Man muss einmal nachhaken, dann läuft es.", "Der eine ist super, der andere weiß von nichts."],
      schlecht: ["Zwei Wochen auf einen Rückruf gewartet.", "Die Leute dort wirken völlig überlastet.", "Jedes Mal erkläre ich mein Problem von vorn.", "Es geht niemand mehr ans Telefon."],
    },
    bekannt: {
      gut: ["Jeder in der Branche kennt sie.", "Wurde mir gleich dreimal empfohlen.", "Auf der Messe war ihr Stand der vollste.", "Bei dem Namen musste ich intern nichts erklären."],
      mittel: ["Den Namen hatte ich schon mal gehört.", "Ein Bekannter hat sie erwähnt.", "In unserer Region kennt man sie.", "Man findet sie, wenn man sucht."],
      schlecht: ["Nie gehört. Reiner Zufall, dass ich sie gefunden habe.", "Mein Chef fragte: Wer soll das sein?", "Im Internet findet man fast nichts über sie.", "Gute Leute, aber das weiß ja keiner."],
    },
  },
  privat: {
    preis: {
      gut: ["Dafür würde ich auch mehr zahlen.", "Endlich mal ein fairer Preis.", "Hab es gleich zweimal bestellt.", "Günstiger als gedacht und trotzdem gut."],
      mittel: ["Nicht billig. Aber okay.", "Ich warte immer auf die Rabattaktion.", "Für jeden Tag zu teuer, für ab und zu passt es.", "Geht so, vom Preis her."],
      schlecht: ["Bin raus, wird jedes Mal teurer.", "Für das Geld? Nein, danke.", "Das Gleiche gibt es woanders für die Hälfte.", "Früher hab ich das gern gekauft. Jetzt überlege ich dreimal."],
    },
    qualitaet: {
      gut: ["Beste Entscheidung dieses Jahr.", "Hält und hält und hält.", "Meine ganze Familie benutzt es jetzt.", "Man merkt, dass sich da jemand Mühe gibt."],
      mittel: ["Ganz okay. Umgehauen hat es mich nicht.", "Tut, was es soll.", "Drei von fünf Sternen.", "Gut, aber ein paar Macken hat es."],
      schlecht: ["Nach zwei Monaten kaputt.", "Seit dem letzten Update geht nichts mehr richtig.", "Sieht toll aus, taugt nichts.", "Ein Stern, und der ist geschenkt."],
    },
    service: {
      gut: ["Umtausch ohne eine einzige Rückfrage. Wow.", "Haben sich sogar entschuldigt, dabei war es mein Fehler.", "Antwort nach vier Minuten, von einem echten Menschen.", "Super freundlich am Telefon."],
      mittel: ["Antwort kam nach drei Tagen. Na ja.", "Der Chat ist ein Roboter, dahinter sind sie nett.", "Hat geklappt, nach dem zweiten Anlauf.", "Weder gut noch schlecht."],
      schlecht: ["Seit zwei Wochen keine Antwort.", "Vier Mails, vier verschiedene Auskünfte.", "Warteschleife, 45 Minuten, aufgelegt.", "Die wollen einen gar nicht erreichen."],
    },
    bekannt: {
      gut: ["Sieht man jetzt überall.", "Drei Freundinnen haben mir davon erzählt.", "Klar kenne ich die!", "Meine Tochter wollte genau diese Marke."],
      mittel: ["Kommt mir irgendwie bekannt vor.", "Hab mal Werbung davon gesehen.", "In meiner Stadt kennt man sie.", "Ich glaube, meine Kollegin hat das."],
      schlecht: ["Noch nie gehört, ist das seriös?", "Zufällig drüber gestolpert.", "Kennt bei uns kein Mensch.", "Warum macht ihr keine Werbung? Das ist richtig gut!"],
    },
  },
};
export const WER: Record<"firmen" | "privat", string[]> = {
  firmen: ["Einkaufsleiter aus Kassel", "Inhaberin eines Hotels in Lübeck", "Werkstattchef aus Ulm", "Bauleiterin aus Leipzig", "Geschäftsführer aus Bremen", "Praxisinhaberin aus Mainz", "Logistikchef aus Duisburg", "Architektin aus Graz", "Betriebsleiter aus Zwickau", "Filialleiterin aus Aachen"],
  privat: ["Nadine, 34, aus Hannover", "Karl-Heinz, 67, aus Trier", "Mina, 22, aus Köln", "Tobias, 41, aus Rostock", "Familie Özdemir aus Mannheim", "Julia, 29, aus Dresden", "Bernd, 58, aus Fulda", "Lea, 19, aus Freiburg", "Marek, 37, aus Görlitz", "Sabine, 52, aus Kiel"],
};
