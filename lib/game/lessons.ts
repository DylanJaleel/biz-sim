// Lernkarten: kurze, richtige Erklärungen der Begriffe, die im Spiel vorkommen.
// Sie werden durch Entscheidungen oder per Weiterbildung im Kalender freigeschaltet.

export interface Lesson {
  id: string;
  title: string;
  /** Two or three sentences, plain language. */
  summary: string;
  /** Optional rule of thumb or formula. */
  rule?: string;
  example: string;
  /** Where the concept shows up in the game. */
  inGame: string;
}

export const LESSONS: Lesson[] = [
  {
    id: "runway",
    title: "Runway und Burn",
    summary: "Burn ist das Geld, das eine Firma pro Monat mehr ausgibt, als sie einnimmt. Runway (Reichweite) sagt, wie viele Monate das vorhandene Geld noch reicht.",
    rule: "Reichweite = Kasse ÷ monatlicher Verbrauch",
    example: "240.000 € Kasse und 30.000 € Verbrauch im Monat: Das Geld reicht 8 Monate.",
    inGame: "Fällt die Reichweite unter drei Monate, kommen Krisen-Vorlagen. Ist die Kasse leer, droht eine Notfinanzierung oder die Insolvenz.",
  },
  {
    id: "unit_economics",
    title: "Unit Economics",
    summary:
      "Was bringt ein einzelner Kunde über seine Lebensdauer, und was kostet es, ihn zu gewinnen? Nur wenn der Wert eines Kunden die Kosten seiner Gewinnung deutlich übersteigt, lohnt sich Wachstum.",
    rule: "Kundenwert (LTV) = Rohertrag pro Monat × Kundenlaufzeit; gesund ist LTV ≥ 3 × Gewinnungskosten (CAC)",
    example: "Ein Abo bringt 18 € Rohertrag im Monat und läuft 14 Monate: 252 € Kundenwert. Kostet ein Kunde 300 € Werbung, verliert die Firma mit jedem Neukunden Geld.",
    inGame: "Werbekampagnen und Gratis-Angebote lohnen sich nur mit guter Produktqualität und Marktstärke.",
  },
  {
    id: "verwaesserung",
    title: "Verwässerung",
    summary:
      "Bei einer Finanzierungsrunde gibt die Firma neue Anteile aus. Alle bisherigen Gesellschafter halten danach einen kleineren Prozentsatz, an einer hoffentlich wertvolleren Firma.",
    rule: "Neuer Anteil = alter Anteil × Bewertung vor dem Geld ÷ Bewertung nach dem Geld",
    example: "Du hältst 12 %. 600.000 € kommen bei 2,4 Mio. € Bewertung vor dem Geld: danach 12 % × 2,4 ÷ 3,0 = 9,6 %.",
    inGame: "Runden, Mitarbeiterbeteiligung und Notfinanzierungen verwässern deinen Anteil. Entscheidend ist, ob der Wert deines Anteils steigt.",
  },
  {
    id: "bewertung",
    title: "Wie eine Firma bewertet wird",
    summary: "Junge Firmen werden selten nach Gewinn bewertet, sondern nach Umsatz und Wachstum. Schnell wachsende Firmen bekommen ein höheres Vielfaches ihres Jahresumsatzes.",
    rule: "Bewertung ≈ Jahresumsatz × Multiple; das Multiple steigt mit dem Wachstum",
    example: "150.000 € Jahresumsatz und 6 % Wachstum im Monat: Multiple etwa 6, Bewertung um 0,9 Mio. €.",
    inGame: "Im Spiel steigt das Multiple mit der monatlichen Wachstumsrate. Wachstum ist deshalb oft mehr wert als kurzfristiger Gewinn.",
  },
  {
    id: "due_diligence",
    title: "Due Diligence: Warnsignale finden",
    summary:
      "Bevor du investierst, prüfst du: Zahlen, Kunden, Verträge, Team. Gesucht wird nicht das Positive, das zeigt dir der Gründer ohnehin, sondern das, was er nicht erzählt.",
    example: "Typische Warnsignale: ein Kunde mit mehr als 30 % Umsatz, steigende offene Rechnungen, Gründer, die sich nie widersprechen.",
    inGame: "Die Prüfung eines Deals kostet drei Tage und zeigt die Stärken und Schwächen der Firma.",
  },
  {
    id: "governance",
    title: "Beirat und Gesellschafter: Wer entscheidet was",
    summary:
      "Der Beirat berät und kontrolliert die Geschäftsführung, abgestimmt wird nach Köpfen. Über Kapital, Anteile und die Satzung entscheiden die Gesellschafter, abgestimmt wird nach Anteilen.",
    example: "Als Angel mit 12 % hast du im Beirat eine von sechs Stimmen. Um etwas durchzusetzen, brauchst du Verbündete.",
    inGame: "In der Sitzung zählen Argumente und Vorgespräche. Ein Beirat, der die Gründerin oft überstimmt, verliert ihr Vertrauen.",
  },
  {
    id: "fixkosten",
    title: "Fixkosten und Operating Leverage",
    summary:
      "Fixkosten wie Gehälter und Miete fallen an, egal wie viel verkauft wird. Hohe Fixkosten machen eine Firma in guten Zeiten sehr profitabel und in schlechten sehr verletzlich.",
    example: "Zwei neue Mitarbeiter kosten ab Tag eins 11.000 € im Monat. Ihr Umsatz kommt vielleicht in drei Monaten.",
    inGame: "Einstellungen, Büros und Sparprogramme ändern die Fixkosten und damit die Reichweite sofort.",
  },
  {
    id: "preiselastizitaet",
    title: "Preise und Nachfrage",
    summary:
      "Wie stark Kunden auf Preisänderungen reagieren, heißt Preiselastizität. Weil die Kosten pro Kunde gleich bleiben, wirkt eine Preiserhöhung fast vollständig auf den Rohertrag.",
    example: "Bei 35 % Marge und 20 % höherem Preis steigt der Rohertrag pro Kunde um mehr als die Hälfte. Selbst wenn 10 % der Kunden gehen, bleibt mehr übrig.",
    inGame: "Preiserhöhungen verbessern die Marge, können aber Wachstum und Kunden kosten. Ein Vorsprung im Produkt macht Kunden weniger preisempfindlich.",
  },
  {
    id: "klumpenrisiko",
    title: "Klumpenrisiko",
    summary:
      "Hängt ein großer Teil des Umsatzes an einem Kunden oder Partner, hängt die Firma an dessen Entscheidungen. Käufer und Investoren ziehen dafür einen Abschlag von der Bewertung ab.",
    rule: "Faustregel: Kein Kunde sollte mehr als 20–30 % des Umsatzes bringen.",
    example: "Ein Kunde mit 58 % Umsatz kündigt: Die Firma verliert über die Hälfte ihrer Einnahmen auf einmal.",
    inGame: "Exklusivverträge und große Partner steigern den Umsatz, erhöhen aber den Anteil des größten Kunden.",
  },
  {
    id: "working_capital",
    title: "Working Capital: Gewinn ist nicht Geld",
    summary:
      "Eine Firma kann profitabel sein und trotzdem zahlungsunfähig werden, wenn Kunden spät zahlen und Lieferanten früh Geld wollen. Das gebundene Geld heißt Working Capital.",
    example: "Ein Kunde mit 10.000 € Umsatz im Monat zahlt nach 90 statt 14 Tagen: Rund 25.000 € fehlen dauerhaft in der Kasse.",
    inGame: "Längere Zahlungsziele bringen mehr Umsatz, kosten aber sofort Kasse.",
  },
  {
    id: "leverage",
    title: "Eigenkapital oder Kredit",
    summary:
      "Eigenkapital kostet Anteile, muss aber nicht zurückgezahlt werden. Ein Kredit kostet keine Anteile, muss aber in jedem Monat bedient werden. Mehr Kredit heißt mehr Hebel: Gute Zeiten werden besser, schlechte gefährlicher.",
    rule: "Je unsicherer die Einnahmen, desto mehr Eigenkapital braucht eine Firma.",
    example: "200.000 € Kredit zu 9 % kosten anfangs rund 9.500 € im Monat für Zinsen und Tilgung, auch wenn der Umsatz ausbleibt.",
    inGame: "Der CFO-Forecast zeigt beides nebeneinander: Eigenkapital verwässert, Kredit belastet die Reichweite.",
  },
  {
    id: "erwartungswert",
    title: "Risiko und Erwartungswert",
    summary:
      "Riskante Entscheidungen vergleicht man über den Erwartungswert: Wahrscheinlichkeit mal Ergebnis. Eine gute Entscheidung kann schlecht ausgehen, eine schlechte gut. Bewertet wird die Entscheidung mit dem Wissen von damals.",
    rule: "Erwartungswert = Σ Wahrscheinlichkeit × Ergebnis",
    example: "60 % Chance auf einen Schaden von 60.000 € sind im Schnitt 36.000 €. Ein Audit für 25.000 € ist dann die günstigere Wahl.",
    inGame: "Nach jeder Sitzung siehst du Urteil und Ergebnis getrennt. Deine Reputation wächst vor allem mit gutem Urteil.",
  },
  {
    id: "opportunitaetskosten",
    title: "Opportunitätskosten und Fokus",
    summary:
      "Jede Entscheidung für etwas ist eine Entscheidung gegen etwas anderes. Die Kosten einer Sache sind auch das, was man mit derselben Zeit und demselben Geld sonst hätte erreichen können.",
    example: "Vier Monate Förderantrag heißt vier Monate weniger Vertrieb durch die Gründerin.",
    inGame: "Auch deine Zeit hat Opportunitätskosten: 20 Arbeitstage im Monat reichen nie für alles.",
  },
  {
    id: "esop",
    title: "Mitarbeiterbeteiligung",
    summary:
      "Mit Optionen werden Mitarbeiter zu Mitbesitzern. Das schont die Kasse und bindet Talente, verwässert aber alle Gesellschafter. Optionen werden meist über vier Jahre verdient.",
    example: "Ein Pool von 8 % kostet dich bei 12 % Anteil knapp einen Prozentpunkt.",
    inGame: "Optionspools heben Stimmung und Management, kosten aber Anteil.",
  },
  {
    id: "pmf",
    title: "Product-Market-Fit und Pivot",
    summary:
      "Product-Market-Fit heißt: Kunden wollen das Produkt so sehr, dass es sich fast von selbst verkauft. Fehlt er, hilft kein Marketing. Dann kann ein Schwenk auf andere Kunden oder ein anderes Produkt nötig sein.",
    example: "Wächst eine Firma trotz Werbung kaum, während eine kleine Kundengruppe begeistert ist, liegt der Fit vielleicht genau dort.",
    inGame: "Ein Schwenk kostet erst Umsatz und Stimmung, kann aber die Wachstumsrate dauerhaft heben.",
  },
  {
    id: "burggraben",
    title: "Burggraben: Was dich schützt",
    summary:
      "Ein Burggraben ist das, was Konkurrenten schwer kopieren können: ein besseres Produkt, Kundenbeziehungen, Daten, eine Marke. Ohne ihn bleibt im Preiskampf nur, wer am meisten Geld hat.",
    example: "Eine Firma mit treuen Kunden verliert kaum jemanden, wenn ein Konkurrent die Preise senkt.",
    inGame: "Der Vorsprung im Benchmark entscheidet, wie stark Preissenkungen der Konkurrenz wirken.",
  },
  {
    id: "schluesselpersonen",
    title: "Schlüsselpersonen-Risiko",
    summary:
      "Hängt wichtiges Wissen an einer einzigen Person, ist das ein Risiko für die ganze Firma. Gute Firmen verteilen Wissen bewusst, auch wenn das kurzfristig langsamer macht.",
    example: "Kündigt der einzige Entwickler, der den Code versteht, stehen neue Funktionen monatelang still.",
    inGame: "Kündigungen von Schlüsselpersonen senken die Produktstärke deutlich.",
  },
  {
    id: "pre_post_money",
    title: "Pre-Money und Post-Money",
    summary:
      "Die Bewertung vor dem Geld (Pre-Money) ist der Preis der Firma, bevor Investoren einzahlen. Dazu kommt das neue Geld, das ergibt die Bewertung nach dem Geld (Post-Money). Der Anteil der Investoren ist ihr Geld geteilt durch Post-Money.",
    rule: "Post-Money = Pre-Money + neues Geld; Anteil neuer Investoren = neues Geld ÷ Post-Money",
    example: "2 Mio. € Pre-Money und 500.000 € frisches Geld: 2,5 Mio. € Post-Money. Die neuen Investoren halten 20 %.",
    inGame: "Jede Finanzierungsrunde zeigt Pre-Money, Post-Money und was mit deinem Anteil passiert.",
  },
  {
    id: "pro_rata",
    title: "Pro-rata-Recht",
    summary:
      "Wer schon beteiligt ist, darf in einer neuen Runde meist so viel nachlegen, dass sein Anteil gleich bleibt. Das kostet Geld, schützt aber vor Verwässerung. Wer nicht mitzieht, behält seine Anteile, aber einen kleineren Prozentsatz.",
    rule: "Nachschuss für gleichen Anteil = dein Anteil × Rundengröße",
    example: "Du hältst 10 %, die Runde ist 400.000 € groß: Mit 40.000 € bleibst du bei 10 %.",
    inGame: "In jeder Runde kannst du nicht mitziehen, pro rata nachlegen oder die Runde anführen.",
  },
  {
    id: "down_round",
    title: "Down Round",
    summary:
      "Eine Runde zu einem niedrigeren Preis als zuvor heißt Down Round. Frühe Gesellschafter verlieren dabei besonders viel. Trotzdem kann sie richtig sein: Ein kleineres Stück einer lebenden Firma ist mehr wert als ein großes Stück einer insolventen.",
    example: "Die Firma war 2 Mio. € wert und bekommt Geld nur zu 1,4 Mio. €. Alte Angels werden deutlich stärker verwässert als geplant.",
    inGame: "Brückenrunden mit niedrigem Preis stoßen in der Gesellschafterversammlung auf Widerstand der frühen Investoren.",
  },
  {
    id: "stimmrechte",
    title: "Stimmrechte und Mehrheit",
    summary:
      "Im Beirat zählt jede Stimme gleich. In der Gesellschafterversammlung zählt das Kapital: Wer mehr Anteile hat, hat mehr Stimmen. Über 50 % entscheidest du die meisten Fragen allein, für Satzungsänderungen braucht es oft 75 %.",
    rule: "Einfache Mehrheit: mehr als die Hälfte der abgegebenen Stimmen; qualifizierte Mehrheit: meist 75 %",
    example: "Gründerin 45 %, Fonds 30 %, du 15 %, Angels 10 %: Gründerin und Fonds zusammen setzen alles durch.",
    inGame: "Finanzierungsrunden brauchen die Zustimmung der Gesellschafterversammlung. Ab über 50 % bist du Mehrheitsgesellschafter.",
  },
  {
    id: "secondary",
    title: "Anteile kaufen (Secondary)",
    summary:
      "Nicht jede Beteiligung entsteht in einer Runde. Bestehende Gesellschafter können ihre Anteile verkaufen, meist mit Abschlag, weil sie Liquidität wollen. Für Käufer ist das ein Weg zu mehr Einfluss, ohne dass die Firma Geld bekommt.",
    example: "Ein Angel will nach fünf Jahren aussteigen und verkauft seine 4 % mit 15 % Abschlag auf die letzte Bewertung.",
    inGame: "Angebote kommen von selbst oder über dein Netzwerk. Mit genug Vertrauen verkaufen auch Gründer einen Teil.",
  },
  {
    id: "netzwerk",
    title: "Netzwerk als Kapital",
    summary:
      "Ein guter Kontakt bringt Kunden, Personal, Kredite oder Investoren schneller als jede Anzeige. Beziehungen brauchen Pflege: Wer nur anruft, wenn er etwas will, verbraucht sein Netzwerk.",
    example: "Eine Empfehlung an den richtigen Einkäufer verkürzt einen Verkauf von neun Monaten auf sechs Wochen.",
    inGame: "Kontakte pflegen kostet einen Tag. Einen Kontakt in eine Firma einbringen kostet Wärme, und erst ab einem guten Ruf öffnen sich die äußeren Ringe.",
  },
  {
    id: "reziprozitaet",
    title: "Beziehungskapital und Gegenseitigkeit",
    summary:
      "Ein Netzwerk ist kein Automat, sondern ein Konto: Wer Gefallen tut, darf später um Gefallen bitten. Wer nur nimmt, bekommt irgendwann ein Nein. Beziehungskapital wächst langsam und ist schnell verbraucht.",
    rule: "Erst geben, dann nehmen. Eine abgelehnte Bitte kostet weniger als eine, die man unbeantwortet liegen lässt.",
    example: "Die Steuerberaterin bittet dich, einen Mandanten anzusehen. Zwei Tage später hilft sie deiner Firma doppelt so gern und fragt nicht, was es kostet.",
    inGame:
      "Kontakte bitten per Post um Gefallen. Zusagen kostet Tage, Geld oder ein kleines Risiko und füllt das Vertrauenskonto. Ist es gut gefüllt, helfen sie stärker und öfter; ist es leer, sagen sie Nein.",
  },
  {
    id: "warm_intro",
    title: "Warm Intro",
    summary:
      "Eine Empfehlung von jemandem, dem beide Seiten vertrauen, öffnet Türen, an denen kalte Anfragen abprallen. Investoren, Einkäufer und Banken lesen eine warme Empfehlung zuerst.",
    rule: "Die Empfehlung ist so viel wert wie das Vertrauen in den, der empfiehlt.",
    example: "Eine kalte E-Mail an eine VC-Partnerin wird in einem von hundert Fällen beantwortet. Eine Empfehlung ihres Lieblingsgründers fast immer.",
    inGame: "„Einbringen“ und der Hinweis vor einer Sitzung sind Warm Intros: Sie kosten Wärme, nicht Tage. Je höher die Person aufgestiegen ist, desto mehr wiegt ihre Hilfe.",
  },
  {
    id: "deal_sourcing",
    title: "Deal Sourcing",
    summary:
      "Gute Investoren warten nicht auf Angebote, sie finden sie. Deals aus dem eigenen Netzwerk (proprietär) sind oft günstiger als Auktionen, in denen viele Bieter den Preis treiben.",
    rule: "Jeder zusätzliche Bieter kostet Rendite. Wer die Inhaberin zuerst kennt, verhandelt allein.",
    example: "Eine Nachfolge über eine Empfehlung kostet 4,5 × EBITDA, dieselbe Firma in der Auktion einer Boutique 5,2 ×.",
    inGame:
      "Gefallen, Veranstaltungen und Spezialisten bringen Deals und Mandate. Bietet ein Kontakt bei derselben Firma mit, steigt der Preis, bis die Beziehung warm genug ist, dass er zurückzieht.",
  },
  {
    id: "berater_mna",
    title: "Berater im M&A-Prozess",
    summary:
      "Bei einem Firmenkauf arbeiten viele mit: Wirtschaftsprüfer prüfen Zahlen und Steuern, Anwälte die Verträge, Banken strukturieren den Kredit, Kartellrechtler melden den Zusammenschluss an, Interim-Manager halten den Betrieb in der Übergabe zusammen.",
    rule: "Berater kosten Geld, Fehler ohne sie meist mehr.",
    example: "Die Legal DD findet eine Change-of-Control-Klausel des größten Kunden. Ohne Prüfung hätte der Käufer 20 % Umsatz verloren.",
    inGame:
      "Spezialisten aus Ring 2 und 3 helfen bei Übernahmen, Mandaten und Plattformen: günstigere Prüfung, mehr Spielraum beim Covenant, weniger Kartellrisiko, ruhigere Übergaben.",
  },
  {
    id: "netzwerk_events",
    title: "Netzwerk-Veranstaltungen",
    summary:
      "Konferenzen, Galas und Empfänge sind teuer und kosten Zeit, aber man trifft viele auf einmal und lernt neue Leute kennen. Wer auf der Bühne steht, wird angesprochen, statt selbst ansprechen zu müssen.",
    rule: "Ein Abend mit fünf Bekannten ersetzt fünf Einzeltermine, aber nur, wenn die Richtigen da sind.",
    example: "Auf der M&A-Konferenz triffst du die Wirtschaftsprüferin, den Anwalt und die Bankerin, und in der Kaffeepause fragt jemand nach einem Mandat.",
    inGame: "Einladungen kommen einen Monat vorher in die Post. Wer zusagt, steht im Kalender. Manche Termine gibt es erst ab einem gewissen Ruf, Vorträge bringen Ruf. In den Kreisen lernst du Leute an festen Orten kennen und bringst sie zusammen.",
  },
  {
    id: "liquiditaet",
    title: "Liquidität",
    summary:
      "Vermögen ist nicht gleich verfügbares Geld. Startup-Anteile lassen sich oft jahrelang nicht verkaufen, Aktien an einem Tag. Wer alles in Unverkäufliches steckt, muss im Notfall mit Abschlag verkaufen.",
    rule: "Reserve für 6 bis 12 Monate Lebenshaltung plus geplante Nachschüsse liquide halten",
    example: "Ein Angel hält 400.000 € in Startup-Anteilen und 5.000 € auf dem Konto. Kommt eine Runde, kann er nicht mitziehen und wird verwässert.",
    inGame: "Lebenshaltung kostet jeden Monat Geld. Rutscht das Konto zu tief ins Minus, verkauft die Bank erst dein Depot und dann deinen kleinsten Anteil mit Abschlag.",
  },
  {
    id: "absicherung",
    title: "Depot absichern",
    summary:
      "Mit einer Verkaufsoption auf den Markt kaufst du dir einen Boden: Fällt der Markt unter eine Schwelle, zahlt die Gegenseite die Differenz. Das kostet eine Prämie, die weg ist, wenn nichts passiert. Je nervöser der Markt, desto teurer der Schutz.",
    rule: "Auszahlung = Summe × (Verlust des Marktes − Selbstbehalt)",
    example: "Du sicherst 10 Mio. € mit 10 % Selbstbehalt ab. Der Markt fällt um 25 %: Du bekommst 1,5 Mio. €. Fällt nur deine eigene Aktie, bekommst du nichts.",
    inGame: "An der Börse unter „Schutz und Kredit“, privat und für jede Holding. Der Schutz läuft sechs Monate.",
  },
  {
    id: "lombardkredit",
    title: "Lombardkredit und Nachschuss",
    summary:
      "Die Depotbank leiht dir Geld gegen deine Wertpapiere. So kommst du an Kapital, ohne zu verkaufen und Steuern auszulösen. Fallen die Kurse, deckt das Depot den Kredit nicht mehr: Die Bank verlangt Geld nach, und wenn es nicht kommt, verkauft sie zum schlechtesten Zeitpunkt.",
    rule: "Kreditrahmen = Wert der Papiere × Beleihungsquote",
    example: "20 Mio. € in Aktien, Quote 50 %: bis zu 10 Mio. € Kredit. Wer ihn voll ausschöpft, muss schon nach 13 % Kursverlust nachzahlen.",
    inGame: "An der Börse unter „Schutz und Kredit“. Ein laufender Schutz erhöht die Quote um 10 Punkte.",
  },
  {
    id: "eigene_ki",
    title: "Trefferquote und Sicherheit",
    summary:
      "Eine Vorhersage ist nur so gut wie ihre Trefferquote. Wer 70 % richtig liegt, irrt sich in drei von zehn Fällen und klingt dabei genauso überzeugt. Deshalb zählt nicht eine einzelne Antwort, sondern wie viele Antworten sich bestätigt haben.",
    rule: "Trefferquote = bestätigte Antworten ÷ geklärte Antworten",
    example: "Ein Modell liegt 14 von 20 Mal richtig: 70 %. Wer auf jede Antwort sein ganzes Geld setzt, ist trotzdem bald pleite.",
    inGame: "Deine eigene KI beantwortet eine Frage im Monat. Auf ihrer Seite siehst du, wie sicher sie war und ob sie recht hatte.",
  },
  {
    id: "diversifikation",
    title: "Diversifikation",
    summary:
      "Wer sein Geld auf verschiedene Anlagen verteilt, deren Werte sich nicht im Gleichschritt bewegen, senkt das Risiko, ohne viel Rendite aufzugeben. Startups, Aktien und Anleihen reagieren unterschiedlich auf das Marktklima.",
    example: "Im Crash fällt der Tech-Index um 20 %, der Anleihen-Fonds kaum. Ein gemischtes Depot verliert deutlich weniger als ein reines Tech-Depot.",
    inGame: "Vier Anlagen an der Börse, alle am selben Marktklima, aber unterschiedlich stark. Im schwachen Markt werden auch Startup-Runden schwieriger und billiger.",
  },
  {
    id: "dividendenrendite",
    title: "Dividenden- und Zinsrendite",
    summary:
      "Die laufende Rendite zeigt, wie viel eine Anlage jedes Jahr ausschüttet, gemessen am Preis. Sie ist planbar, aber nicht alles: Fällt der Kurs, kann ein Jahr Dividende in einem Monat weg sein.",
    rule: "Dividendenrendite = Ausschüttung pro Jahr ÷ Kurs",
    example: "50.000 € in Dividenden-Aktien mit 3,2 % Rendite bringen 1.600 € im Jahr, also 400 € pro Quartal.",
    inGame: "Tagesgeld und Anleihen zahlen monatlich, Dividenden-Aktien jedes Quartal, der Tech-Index gar nicht.",
  },
  {
    id: "liquidationspraeferenz",
    title: "Liquidationspräferenz",
    summary:
      "Investoren, die in einer Runde Geld geben, bekommen beim Verkauf der Firma zuerst ihr Geld zurück. Erst danach wird der Rest nach Anteilen verteilt. Bei einer einfachen, nicht partizipierenden Präferenz wählt der Investor das Bessere: Geld zurück oder seinen Anteil am Kaufpreis.",
    rule: "Erlös = max(eingezahltes Geld, Anteil × Restkaufpreis)",
    example: "Ein Fonds hat 1 Mio. € für 20 % gegeben. Bei 3 Mio. € Kaufpreis nimmt er 1 Mio. € zurück statt 600.000 €; die anderen teilen 2 Mio. €.",
    inGame: "Bei jedem Verkauf zeigt die Gesellschafterversammlung den Wasserfall: wer zuerst bezahlt wird und was für dich übrig bleibt.",
  },
  {
    id: "carry",
    title: "Syndikat und Carry",
    summary:
      "Wer ein Syndikat anführt, bündelt das Geld anderer Angels und investiert es gemeinsam. Dafür bekommt er einen Anteil am Gewinn des Syndikats, den Carry. Verliert das Syndikat Geld, gibt es keinen Carry.",
    rule: "Carry = 20 % × (Erlös des Syndikats − eingezahltes Geld)",
    example: "Das Syndikat gibt 200.000 € und erhält beim Verkauf 600.000 €. Der Gewinn beträgt 400.000 €, dein Carry 80.000 €.",
    inGame: "Ab 50 Ruf und mit einem warmen Draht zum Angel-Club kannst du Runden mit einem Syndikat anführen.",
  },
  {
    id: "aufsichtsrat",
    title: "Aufsichtsrat",
    summary:
      "Der Aufsichtsrat bestellt und kontrolliert den Vorstand einer Aktiengesellschaft. In großen deutschen Firmen sitzen dort auch Vertreter der Belegschaft. Er führt nicht selbst, aber er entscheidet über große Investitionen, Zukäufe und die Vergütung des Vorstands.",
    rule: "Der Vorstand führt, der Aufsichtsrat kontrolliert.",
    example: "Der Vorstand will ein Werk verlagern. Der Aufsichtsrat wägt Marge gegen Streikrisiko ab und stimmt mit Auflagen zu.",
    inGame:
      "Mit hohem Ruf bietet dir die Nordhafen AG ein Mandat an: feste Vergütung, eine Sitzung pro Quartal, keine Anteile. Mit mehr Ruf fragen weitere Konzerne, höchstens drei Mandate gleichzeitig.",
  },
  {
    id: "kapitalallokation",
    title: "Kapitalallokation",
    summary:
      "Jeder Euro Gewinn kann ausgeschüttet, investiert, für Zukäufe genutzt oder zur Schuldentilgung verwendet werden. Gute Kapitalallokation gibt Geld dorthin, wo es am meisten verdient, und schüttet aus, wenn es nichts Besseres gibt.",
    rule: "Investieren lohnt, wenn die erwartete Rendite höher ist als das, was die Eigentümer anderswo bekämen.",
    example: "Ein Programm verspricht 12 % Rendite, erfahrungsgemäß werden es 8 %. Bekommen Aktionäre am Markt 6 %, lohnt es sich knapp.",
    inGame: "Im Aufsichtsrat und bei deinem eigenen Geld: Börse, Startups und Büro konkurrieren um dasselbe Kapital.",
  },
  {
    id: "lbo",
    title: "Kauf mit Kredit (Leveraged Buyout)",
    summary:
      "Wer eine Firma kauft, muss nicht alles selbst bezahlen: Eine Bank leiht einen Teil des Kaufpreises. Das hebt die Rendite auf das eigene Geld, solange die Gewinne die Raten tragen. Läuft es schlecht, frisst die Rate das Eigenkapital.",
    rule: "Lohnt sich, wenn Ausschüttungen und Wertzuwachs größer sind als Zins und Tilgung.",
    example: "Kaufpreis 2 Mio. €, davon 800.000 € Kredit zu 5,5 %: Die Rate liegt bei rund 10.000 € im Monat. Schüttet die Firma 15.000 € im Monat aus, bleibt Geld übrig.",
    inGame:
      "Familienbetriebe kaufst du mit Bankkredit bis 3× EBITDA. Der Kredit liegt in der Firma: Sie zahlt Zins und Tilgung aus ihrem Ertrag, und die Bank achtet auf den Covenant. Ältere Nachfolgen laufen mit einem Kaufkredit über dein Konto.",
  },
  {
    id: "ausschuettung",
    title: "Ausschüttung",
    summary:
      "Eine Firma, die Geld verdient, kann es behalten und investieren oder an die Eigentümer auszahlen. Wer die Mehrheit hält, entscheidet darüber. Eine gesunde Firma behält eine Reserve für schlechte Monate.",
    rule: "Ausschüttung = (Kasse − Reserve) × Ausschüttungsquote, verteilt nach Anteilen.",
    example: "Kasse 500.000 €, Reserve drei Monatskosten von je 100.000 €: Von 200.000 € Überschuss werden 70 % ausgeschüttet, bei 70 % Anteil bekommst du 98.000 €.",
    inGame: "Firmen, an denen du (mit deinem Fonds) die Mehrheit hältst und die Geld verdienen, schütten jedes Quartal aus.",
  },
  {
    id: "fonds",
    title: "Fonds: LPs, Gebühr, Carry",
    summary:
      "Ein Fonds sammelt Geld von Investoren (Limited Partners) ein und legt es in Firmen an. Der Manager bekommt eine jährliche Verwaltungsgebühr und einen Anteil am Gewinn, den Carry. Die Investoren bekommen ihr Geld zurück, wenn Beteiligungen verkauft werden.",
    rule: "Üblich: 2 % Gebühr pro Jahr, 20 % Carry auf den Gewinn des ganzen Fonds, erst nach Kapital und Hurdle.",
    example:
      "Ein Fonds über 5 Mio. € bringt 100.000 € Gebühr im Jahr. Zahlt er am Ende 9 Mio. € an die Investoren aus, die 5 Mio. € eingezahlt haben, gehen rund 800.000 € Carry an den Manager.",
    inGame:
      "Mit 85 Ruf, zwei erfolgreichen Verkäufen und einem Family Office, das seit einem Jahr läuft, kannst du einen Fonds auflegen. Er investiert bei jedem neuen Einstieg das Doppelte deines Tickets.",
  },
  {
    id: "ipo",
    title: "Börsengang und Lock-up",
    summary:
      "Beim Börsengang (IPO) werden Aktien einer Firma öffentlich handelbar. Bisherige Eigentümer dürfen meist nicht sofort alles verkaufen: Eine Sperrfrist (Lock-up) von sechs bis zwölf Monaten soll den Kurs schützen. Bis dahin schwankt der Wert mit dem Markt.",
    rule: "Erlös = sofort verkaufter Teil + gesperrter Teil × (Kurs nach der Sperrfrist ÷ Kurs beim Börsengang)",
    example: "Dein Anteil ist beim Börsengang 1 Mio. € wert. 500.000 € bekommst du sofort; fällt der Markt bis zum Ende der Sperrfrist um 20 %, bringt der Rest 400.000 €.",
    inGame: "Große, wachsende Firmen (ab 12 Mio. € Wert) bekommen manchmal das Angebot eines Börsengangs. Die gesperrte Hälfte ist zwölf Monate gesperrt und folgt dem Tech-Index.",
  },
  {
    id: "covenants",
    title: "Auflagen und Covenants",
    summary:
      "Investoren und Banken sagen selten einfach Ja. Sie knüpfen ihr Geld an Bedingungen: Covenants sind vereinbarte Kennzahlen, etwa eine Mindestkasse oder eine Höchstverschuldung. Reißt eine, darf der Geldgeber nachverhandeln oder kündigen.",
    rule: "Eine gute Auflage trifft das eigentliche Risiko. Eine Auflage, die nichts absichert, kostet nur Zeit und Vertrauen.",
    example: "Ein Kredit über 500.000 € mit der Auflage: Die Kasse darf nie unter drei Monatskosten fallen. Fällt sie darunter, muss die Firma der Bank einen Sparplan vorlegen.",
    inGame:
      "Wer im Beirat „Auflagen“ wählt, sagt auch welche. Jedes Themenfeld (Finanzierung, Team, Produkt, Ausschüttung, Zukauf, Vertrieb, Führung, Krise) hat drei eigene Auflagen, eine davon passt. Welche, verrät die Rückfrage zum Risiko, der CFO oder ein Vorgespräch. Eine Auflage wirkt einen Monat später und nur ganz, wenn du sie im Folgetermin nachprüfst.",
  },
  {
    id: "stage_gate",
    title: "Stage-Gate und Meilensteinfinanzierung",
    summary:
      "Geld kommt nicht auf einmal, sondern in Tranchen. Die nächste Tranche gibt es erst, wenn ein vorher vereinbarter Meilenstein erreicht ist, etwa ein Umsatzziel oder ein fertiges Produkt. So begrenzt der Geldgeber seinen Schaden, wenn ein Vorhaben scheitert.",
    rule: "Lohnt sich bei großem Einsatz und unsicherem Ausgang. Bei einem sicheren Vorhaben kostet es nur Tempo.",
    example: "Statt 300.000 € für ein neues Produkt: 100.000 € jetzt, der Rest nach 50 zahlenden Testkunden. Scheitert der Test, sind 200.000 € gerettet.",
    inGame:
      "Auflagen mit Stufen („Freigabe nach Meilenstein“, „Auszahlung in Tranchen“, „Übernahme in Stufen“) passen zu großen Wetten mit offenem Ausgang, etwa einem zweiten Produkt oder einem Zukauf.",
  },
  {
    id: "zustimmungsvorbehalt",
    title: "Zustimmungsvorbehalt",
    summary:
      "Bestimmte Geschäfte darf die Geschäftsführung nur mit Zustimmung des Beirats oder Aufsichtsrats abschließen, etwa große Einstellungen, Kredite oder Verträge über einer Wertgrenze. Das steht in der Satzung oder Geschäftsordnung.",
    rule: "Ein Vetorecht schützt, wo Vertrauen oder Erfahrung fehlen. Wo die Führung es im Griff hat, wirkt es wie Misstrauen und bremst.",
    example: "Einstellungen über 80.000 € Jahresgehalt und alle Verträge über 50.000 € brauchen die Zustimmung des Beirats.",
    inGame: "Der „Zustimmungskatalog“ und der „Stellenplan mit Freigabe“ passen, wenn das Vertrauen in die Steuerung angeschlagen ist oder der Plan schnell Personal aufbaut.",
  },
  {
    id: "pilotprojekt",
    title: "Pilotprojekt und Testmarkt",
    summary:
      "Bevor eine Firma etwas groß ausrollt, testet sie es im Kleinen: in einer Stadt, mit wenigen Kunden, für ein paar Monate. Der Pilot liefert den Beleg, dass Kunden wirklich kaufen, bevor das große Geld fließt.",
    rule: "Ein Pilot lohnt sich, wenn die Nachfrage die offene Frage ist. Ist sie belegt, verschenkt er nur Zeit.",
    example:
      "Ein Lieferdienst startet erst in Köln-Ehrenfeld. Nach drei Monaten zeigt sich: Nur ein Drittel der Kunden bestellt ein zweites Mal. Der große Start wird verschoben und das Angebot verbessert.",
    inGame:
      "Auflagen wie „Erst ein Testmarkt“, „Erst mit einem Teil der Kunden“ oder „Testphase mit Zielen“ passen zu Expansionen, neuen Preisen und neuen Angeboten, besonders bei schwacher Marktstellung.",
  },
  {
    id: "budgetdeckel",
    title: "Budgetdeckel",
    summary: "Ein Vorhaben bekommt eine feste Obergrenze für Ausgaben (Cap). Was darüber hinausgeht, muss neu genehmigt werden. Das schützt die Kasse, wenn Kosten davonlaufen.",
    rule: "Der Deckel passt, wenn das Geld knapp ist. Ist genug da, bremst er nur.",
    example: "Die Werbekampagne darf höchstens 40.000 € kosten statt der geplanten 60.000 €. Bringen die ersten 40.000 € genug Kunden, wird nachgelegt.",
    inGame: "Auflagen mit Deckel („Fester Projektdeckel“, „Krisenbudget mit Deckel“, „Kreditrahmen mit Deckel“) passen bei kurzer Reichweite und teuren Plänen.",
  },
  {
    id: "kreditrahmen",
    title: "Kreditrahmen (Kreditlinie)",
    summary:
      "Statt eines festen Darlehens, das auf einmal ausgezahlt wird, bekommt die Firma einen Rahmen, aus dem sie bei Bedarf Geld abruft. Zinsen fallen nur auf den genutzten Teil an. Ein Deckel begrenzt, wie viel pro Monat abgerufen werden darf.",
    rule: "Ein gedeckelter Rahmen passt, wenn das Geld knapp ist und die Kosten sonst mitwachsen würden.",
    example: "Die Bank sagt 200.000 € zu, abrufbar höchstens 30.000 € im Monat. Die Firma zahlt Zinsen nur auf das, was sie wirklich braucht.",
    inGame: "Die Auflage „Kreditrahmen mit Deckel“ gehört zum Themenfeld Finanzierung und passt bei kurzer Reichweite.",
  },
  {
    id: "mindestkasse",
    title: "Mindestkasse (Liquiditätsreserve)",
    summary:
      "Eine Firma hält immer einen Puffer an Geld, der nicht verteilt und nicht investiert wird. Er fängt schwache Monate, späte Zahlungen und Überraschungen ab. Ausgeschüttet wird nur, was darüber liegt.",
    rule: "Faustregel: drei bis sechs Monatskosten als Reserve, mehr bei schwankendem Geschäft.",
    example: "Monatskosten 80.000 €, Mindestkasse 480.000 €. Liegen 700.000 € auf dem Konto, dürfen höchstens 220.000 € ausgeschüttet werden.",
    inGame: "Die Auflage „Mindestkasse halten“ gehört zum Themenfeld Ausschüttung und passt, wenn die Reichweite nach der Ausschüttung zu kurz würde.",
  },
  {
    id: "garantien",
    title: "Garantien im Kaufvertrag",
    summary:
      "Beim Kauf einer Firma sichert der Verkäufer im Vertrag zu, dass bestimmte Angaben stimmen, etwa Umsatz, Schulden oder laufende Verträge (Representations & Warranties). Stellt sich eine Angabe als falsch heraus, muss er den Schaden ersetzen.",
    rule: "Je weniger man vor der Unterschrift prüfen kann, desto wichtiger sind Garantien.",
    example: "Der Verkäufer garantiert ein EBITDA von 1,2 Mio. €. Es waren nur 1,0 Mio. €: Er zahlt einen Teil des Kaufpreises zurück.",
    inGame: "Die Auflage „Garantien im Kaufvertrag“ gehört zum Themenfeld Zukauf und passt, wenn die Zahlen unsicher sind.",
  },
  {
    id: "margenuntergrenze",
    title: "Margen-Untergrenze",
    summary:
      "Eine Firma legt fest, unter welcher Marge sie keine Aufträge annimmt. So verhindert sie, dass der Vertrieb Umsatz mit Rabatten kauft, der am Ende kein Geld verdient.",
    rule: "Rohmarge = (Preis − direkte Kosten) ÷ Preis. Liegt sie unter dem, was die Fixkosten brauchen, kostet jeder Auftrag Geld.",
    example: "Mindestmarge 35 %. Ein Großkunde will 30 % Rabatt, die Marge fiele auf 20 %: Der Auftrag geht zurück ins Gremium.",
    inGame: "Die Auflage „Margen-Untergrenze“ gehört zum Themenfeld Preis und Vertrieb und passt, wenn die Zahlen schwach sind.",
  },
  {
    id: "reporting",
    title: "Reporting-Pflicht",
    summary:
      "Die Geschäftsführung legt dem Gremium regelmäßig feste Kennzahlen vor: Umsatz, Kasse, Marge, Abweichungen vom Plan. Wer früh sieht, dass eine Zahl kippt, kann gegensteuern, bevor es teuer wird.",
    rule: "Wenige Kennzahlen, jeden Monat, immer gleich gerechnet. Ein Bericht, den keiner liest, ist nur Aufwand.",
    example: "Jeden Monat eine Seite: Umsatz gegen Plan, Kasse, Reichweite, größter Kunde. Fällt die Reichweite unter sechs Monate, gibt es eine Sondersitzung.",
    inGame: "Auflagen wie „Monatsbericht an das Gremium“, „Krisenstab mit Wochenbericht“ und „Erst nach dem Quartalsabschluss“ passen, wenn die Finanzsteuerung schwach ist.",
  },
  {
    id: "stellenplan",
    title: "Stellenplan",
    summary:
      "Ein Stellenplan legt fest, wie viele Stellen eine Firma hat und was sie kosten dürfen. Neue Stellen, Gehaltssprünge oder Beteiligungen außerhalb des Plans brauchen eine Freigabe.",
    rule: "Personal ist die schwerste Kosten-Entscheidung: leicht zugesagt, schwer zurückgenommen.",
    example: "Der Plan sieht 24 Stellen vor. Für zwei zusätzliche Vertriebler braucht die Geschäftsführung die Zustimmung des Beirats.",
    inGame: "Die Auflage „Stellenplan mit Freigabe“ gehört zum Themenfeld Team und passt, wenn das Vertrauen in die Steuerung angeschlagen ist.",
  },
  {
    id: "ebitda_multiple",
    title: "EBITDA-Multiple",
    summary:
      "Familienunternehmen werden nach dem bewertet, was sie verdienen: EBITDA, also Gewinn vor Zinsen, Steuern und Abschreibungen. Der Unternehmenswert ist ein Vielfaches (Multiple) davon. Kleine Firmen kosten wenig, große mehr, weil sie sicherer sind und mehr Käufer sie bezahlen können.",
    rule: "Unternehmenswert = EBITDA × Multiple; Eigenkapitalwert = Unternehmenswert + Kasse − Schulden",
    example: "Eine Firma verdient 600.000 € EBITDA. Bei 5,5× ist sie 3,3 Mio. € wert. Hat sie 1 Mio. € Schulden, gehören den Eigentümern 2,3 Mio. €.",
    inGame:
      "Firmen aus dem Nachfolge-Programm werden so bewertet: Das Vielfache steigt mit der Größe und dem Wachstum, ein Klumpenkunde drückt es. In Mandaten setzt du das Multiple selbst.",
  },
  {
    id: "multiple_arbitrage",
    title: "Multiple-Arbitrage",
    summary:
      "Kleine Firmen werden mit einem niedrigen Vielfachen gehandelt, große mit einem höheren. Wer viele kleine kauft und zu einer großen Gruppe zusammenfügt, kann sie am Ende teurer verkaufen, als die Teile gekostet haben. Das ist der Kern von Buy-and-Build.",
    rule: "Wertgewinn = EBITDA des Zukaufs × (Multiple der Gruppe − bezahltes Multiple) − Integrationskosten",
    example:
      "Ein Zukauf mit 200.000 € EBITDA kostet 4,5×, also 900.000 €. In einer Gruppe, die mit 7× bewertet wird, ist er 1,4 Mio. € wert. Kommen Kunden abhanden, ist der Vorteil schnell weg.",
    inGame: "Deine Plattform kauft Firmen derselben Branche. Je größer das EBITDA der Gruppe, desto höher ihr Multiple beim Verkauf.",
  },
  {
    id: "covenant",
    title: "Covenant: was die Bank verlangt",
    summary:
      "Ein Covenant ist eine Bedingung im Kreditvertrag, meist eine Obergrenze für die Verschuldung im Verhältnis zum Ertrag. Wird sie gebrochen, darf die Bank den Zins erhöhen, Ausschüttungen sperren, frisches Eigenkapital verlangen und im äußersten Fall den Kredit kündigen.",
    rule: "Nettoverschuldung ÷ EBITDA ≤ vereinbarte Grenze (im Spiel 3,5×)",
    example: "3 Mio. € Bankschulden, 1 Mio. € EBITDA: 3,0×, alles gut. Fällt das EBITDA in der Krise auf 800.000 €, sind es 3,75×: Covenant gebrochen.",
    inGame:
      "Die Bank prüft jedes Quartal. Erster Bruch: Zinsaufschlag, keine Ausschüttung, kein Zukauf. Zweiter Bruch: Du musst Geld nachschießen, sonst verkauft die Bank die Firma.",
  },
  {
    id: "earn_out",
    title: "Earn-out",
    summary:
      "Ein Teil des Kaufpreises wird erst später gezahlt, und nur, wenn die Firma ein Ziel erreicht. So teilen Käufer und Verkäufer das Risiko, dass die Zahlen schöner aussehen, als sie sind. Der Verkäufer bleibt motiviert, die Übergabe gut zu machen.",
    rule: "Kaufpreis = fester Teil + bedingter Teil (fällig, wenn das Ziel erreicht ist)",
    example: "3 Mio. € Kaufpreis, davon 300.000 € als Earn-out nach zwei Jahren, wenn das EBITDA mindestens so hoch ist wie beim Kauf.",
    inGame:
      "Bis 15 % des Preises. Nach 24 Monaten zahlt die Firma, wenn das EBITDA das Ziel erreicht; sonst entfällt der Betrag und der Verkäufer ist verärgert. Ein Earn-out senkt das Risiko einer holprigen Übergabe.",
  },
  {
    id: "verkaeuferdarlehen",
    title: "Verkäuferdarlehen",
    summary:
      "Der Verkäufer bekommt nicht den ganzen Preis sofort, sondern leiht dem Käufer einen Teil. Das ist günstiger als Eigenkapital, steht aber hinter der Bank. Ein Verkäufer, der noch Geld in der Firma hat, hilft eher bei der Übergabe.",
    rule: "Im Spiel bis 20 % des Preises, 4 % Zins, Rückzahlung in einer Summe nach vier Jahren",
    example: "Von 2 Mio. € Kaufpreis bleiben 300.000 € als Darlehen stehen. Die Firma zahlt 1.000 € Zinsen im Monat und nach vier Jahren die 300.000 €.",
    inGame: "Ist das Darlehen fällig und die Kasse zu knapp, finanziert die Bank nur, wenn die Verschuldung es zulässt. Sonst wird es eng.",
  },
  {
    id: "search_fund",
    title: "Search Fund: Nachfolge mit fremder Hilfe",
    summary:
      "Eine junge Unternehmerin sucht mit dem Geld von Investoren ein bis zwei Jahre nach einem Familienbetrieb ohne Nachfolge. Findet sie einen, kaufen die Investoren ihn, und sie wird Geschäftsführerin mit einem wachsenden Anteil. Viele Suchen scheitern; dann ist das Suchkapital weg.",
    rule: "Suchkapital (Gehalt, Reisen) → Kauf mit Eigenkapital und Kredit → Earn-in der Suchenden bis etwa 25 %",
    example: "18 Monate Suche à 12.000 € kosten 216.000 €. Die gefundene Firma kostet 5× EBITDA statt 6× im Bieterverfahren, weil der Inhaber nur mit ihr spricht.",
    inGame: "Im Nachfolge-Programm wählst du eine Suchende. Nach drei Monaten kommen Zielfirmen; nach 24 Monaten ohne Kauf endet die Suche.",
  },
  {
    id: "pmi",
    title: "Integration nach dem Kauf (PMI)",
    summary:
      "Post-Merger-Integration heißt: zwei Firmen werden eine. Einkauf, IT, Verwaltung und Standorte werden zusammengelegt, das spart Geld (Synergien). Dabei gehen oft Kunden und gute Leute verloren. Synergien kommen langsamer und seltener als im Plan.",
    rule: "Schnell integrieren: früher fertig, mehr Unruhe. Behutsam: teurer und länger, aber weniger Verluste.",
    example: "Zwei Speditionen legen ihre Disposition zusammen und sparen 120.000 € im Jahr. Drei Fahrer und ein Großkunde gehen zur Konkurrenz.",
    inGame:
      "Jeder Zukauf deiner Plattform wird integriert. Allein schaffst du eine Integration gleichzeitig, mit Team und einem Operating Partner auf der Plattform mehr. Zu viele auf einmal kosten Einsparungen und Kunden.",
  },
  {
    id: "verschmelzung",
    title: "Zwei Firmen verschmelzen",
    summary:
      "Bei einer Verschmelzung geht eine Firma mit allem, was sie hat und schuldet, in einer anderen auf. Die Gesellschafter bekommen Anteile an der gemeinsamen Firma, je nachdem, was ihre alte Firma wert war. Verkauft wird nichts, deshalb fällt in der Regel auch keine Steuer an.",
    rule: "Beschluss mit drei Vierteln der Stimmen in beiden Firmen, Vertrag beim Notar",
    example: "Firma A ist 6 Mio. € wert, Firma B 2 Mio. €. Wer 100 % von B hatte, hält danach 25 % der gemeinsamen Firma.",
    inGame: "Auf der Firmenseite unter Gesellschafter nimmst du eine kleinere eigene Firma auf. Ob du sparst oder Kunden verlierst, zeigt sich nach vier bis sechs Monaten.",
  },
  {
    id: "bieterverfahren",
    title: "Bieterverfahren",
    summary:
      "Statt mit einem Käufer zu verhandeln, lädt der Verkäufer mehrere ein. Erst kommen unverbindliche Angebote, dann prüfen die besten Bieter und geben ein verbindliches Angebot ab. Wettbewerb treibt den Preis, aber der Prozess dauert länger und es spricht sich herum.",
    rule: "Exklusiv: schnell, diskret, der Preis orientiert sich an deiner Forderung. Bieterverfahren: höherer Preis, mehr Aufwand, Risiko von Indiskretionen.",
    example: "Ein Konzern bietet exklusiv 5 Mio. €. Im Bieterverfahren zahlt ein Finanzinvestor 5,6 Mio. €, weil zwei andere mitbieten.",
    inGame: "In Verkaufsmandaten und beim Verkauf deiner Plattform wählst du den Prozess. Bei Konzernen am Tisch kann der Verkauf durchsickern.",
  },
  {
    id: "dd_bausteine",
    title: "Due Diligence: die vier Bausteine",
    summary:
      "Eine gründliche Prüfung vor dem Kauf hat vier Teile. Financial: Stimmt das EBITDA, wenn man Einmaleffekte und das fehlende Gehalt des Inhabers bereinigt? Legal: Verträge, Klagen, Klauseln beim Eigentümerwechsel. Tax: offene Prüfungen und Nachzahlungen. Commercial: Markt, Kunden, Wettbewerb.",
    rule: "Jeder Befund vor der Unterschrift senkt den Preis; jeder übersehene Befund trifft nach dem Kauf den neuen Eigentümer.",
    example: "Die Financial DD zeigt, dass das EBITDA 15 % niedriger ist. Bei 5× sind das 450.000 € weniger Kaufpreis für eine Firma mit 600.000 € EBITDA.",
    inGame: "Beim Kauf von Firmen und in Mandaten wählst du die Bausteine. Jeder kostet einen Tag und Beraterhonorar.",
  },
  {
    id: "quality_of_earnings",
    title: "Quality of Earnings: Ist der Gewinn echt?",
    summary:
      "Die Financial Due Diligence prüft nicht nur, ob die Zahlen addieren, sondern ob der Gewinn echt und wiederkehrend ist (Quality of Earnings). Vorgezogene Umsätze, aufgeblähte Lager, Rechnungen an Firmen des Inhabers oder fehlende Kosten lassen das EBITDA größer aussehen, als es ist. Selten steckt Absicht dahinter: Bilanzbetrug.",
    rule: "Je auffälliger die Zahlen (hohe Marge, Eile beim Verkäufer), desto wichtiger die Financial DD. Was sie nicht findet, kostet nach dem Kauf einen Anteil am Kaufpreis, nicht ein paar Tausend Euro.",
    example: "Eine Firma für 20 Mio. € zeigt 3 Mio. € EBITDA, echt sind 1,8 Mio. €. Bei 6,7× ist sie 8 Mio. € weniger wert; die Bank misst den Covenant am echten EBITDA und verlangt frisches Eigenkapital.",
    inGame: "Nur der Schritt „Finanzen prüfen“ mit dem Wirtschaftsprüfer bzw. der Baustein Financial deckt einen Betrug auf. Vor dem Kauf zeigt die Übernahme, wie viel ungeprüftes Risiko noch offen ist.",
  },
  {
    id: "garantien_wi",
    title: "Garantien und W&I-Versicherung",
    summary:
      "Im Kaufvertrag (SPA) garantiert der Verkäufer, dass Bilanz, Verträge und Steuern so sind wie dargestellt (Reps & Warranties). Stimmt etwas nicht, haftet er bis zu einer Obergrenze. Verkäufer mögen das nicht: Sie wollen nach dem Verkauf ihre Ruhe und verlangen dafür mehr Geld. Die Alternative ist eine Warranty-&-Indemnity-Versicherung, die der Käufer bezahlt.",
    rule: "Eine Garantie ersetzt keine Prüfung, sie verteilt nur das Risiko. Bekannte Probleme deckt keine Versicherung; sie gehören in den Preis.",
    example: "Prämie 1,25 % von 20 Mio. € = 250.000 €. Taucht ein Steuerrisiko über 2 Mio. € auf, zahlt die Versicherung 60 %, also 1,2 Mio. €.",
    inGame: "Am Verhandlungstisch kannst du Garantien verlangen (der Inhaber will dann mehr), beim Kaufvertrag eine W&I-Versicherung abschließen. Beide erstatten 60 % eines übersehenen Schadens, höchstens 30 % des Preises. Ohne beides bleibt bei Betrug nur eine Klage mit offenem Ausgang.",
  },
  {
    id: "dpi_tvpi",
    title: "DPI und TVPI",
    summary:
      "Zwei Kennzahlen zeigen, wie gut ein Fonds läuft. DPI (Distributions to Paid-In) zählt nur, was die Investoren schon zurückbekommen haben. TVPI (Total Value to Paid-In) zählt auch den heutigen Wert der Beteiligungen, die noch im Fonds stecken, also Papierwerte.",
    rule: "DPI = Ausschüttungen ÷ eingezahltes Kapital; TVPI = (Ausschüttungen + heutiger Wert) ÷ eingezahltes Kapital",
    example: "Investoren haben 10 Mio. € eingezahlt, 4 Mio. € sind zurückgeflossen, die übrigen Beteiligungen sind 11 Mio. € wert: DPI 0,4x, TVPI 1,5x.",
    inGame: "Auf der Fonds-Seite. Für Fonds II und III schauen Investoren auf DPI und TVPI deiner Fonds; manche wollen echtes Geld zurück sehen, nicht nur Papierwerte.",
  },
  {
    id: "hurdle",
    title: "Hurdle (Vorzugsrendite)",
    summary:
      "Bevor der Manager Carry bekommt, sollen die Investoren nicht nur ihr Geld zurückhaben, sondern auch eine Mindestrendite: die Hurdle. Üblich sind 8 % im Jahr auf das eingezahlte Kapital.",
    rule: "Hurdle = eingezahltes, noch nicht zurückgezahltes Kapital × 8 % pro Jahr",
    example: "5 Mio. € stecken drei Jahre im Fonds: Die Investoren bekommen zuerst 5 Mio. € zurück und dann rund 1,2 Mio. € Hurdle, bevor Carry fließt.",
    inGame: "Der Wasserfall auf der Fonds-Seite zeigt, wo die Hurdle heute liegt und ab welchem Ergebnis du Carry bekommst.",
  },
  {
    id: "catch_up",
    title: "Catch-up und europäischer Wasserfall",
    summary:
      "Im europäischen Wasserfall zählt der ganze Fonds: erst Kapital zurück, dann Hurdle, dann holt der Manager auf (Catch-up), bis er 20 % des gesamten Gewinns hat. Danach wird jeder weitere Euro 80 zu 20 geteilt. Im amerikanischen Modell gäbe es Carry schon Deal für Deal.",
    rule: "Reihenfolge: Kapital → Hurdle → Catch-up (alles an den Manager) → 80/20",
    example:
      "Eingezahlt 10 Mio. €, Hurdle 2 Mio. €, Ausschüttungen 20 Mio. €: Investoren bekommen 10 + 2 Mio. €, der Catch-up 0,5 Mio. €, vom Rest (7,5 Mio. €) gehen 6 Mio. € an die Investoren und 1,5 Mio. € an dich. Zusammen 2 Mio. € Carry = 20 % des Gewinns.",
    inGame: "Alle deine Fonds rechnen so. Ein früher guter Verkauf bringt deshalb oft noch keinen Carry: Erst müssen die Investoren alles zurückhaben.",
  },
  {
    id: "lpac",
    title: "LPAC (Investorenbeirat)",
    summary:
      "Im LPAC (Limited Partner Advisory Committee) sitzen Vertreter der größten Investoren eines Fonds. Er entscheidet nicht über einzelne Deals, sondern dann, wenn der Manager auf beiden Seiten des Tisches sitzt (Interessenkonflikt), über Verlängerungen der Laufzeit und über Gebühren.",
    rule: "Wer einen Konflikt offenlegt und den Preis unabhängig prüfen lässt, bekommt meist ein Ja.",
    example: "Fonds I will einen Anteil an Fonds II verkaufen. Ohne Gutachten fragen die Investoren von Fonds II zu Recht: Wer hat den Preis gemacht?",
    inGame: "Fragen an den LPAC stehen auf der Fonds-Seite. Faires Vorgehen stärkt das Vertrauen der Investoren, und das hilft beim nächsten Fonds.",
  },
  {
    id: "co_invest",
    title: "Co-Investment: Fonds und Manager kaufen gemeinsam",
    summary:
      "Kauft ein Fondsmanager eine Firma, steigt sein Fonds oft mit ein, zu genau demselben Preis und denselben Bedingungen. So ist der Fonds investiert, und der Manager braucht weniger eigenes Geld. Was der Fonds verdient, gehört aber den Investoren: Erst bekommen sie Kapital und Hurdle zurück, dann teilt der Wasserfall den Gewinn 80 zu 20.",
    rule: "Gleicher Preis für alle; Fonds-Erlöse gehen an die Investoren, an dich gehen Gebühr und Carry.",
    example:
      "Eine Übernahme braucht 4 Mio. € Eigenkapital. Dein Fonds zahlt 2 Mio. €, du 2 Mio. €. Wird die Firma für das Doppelte verkauft, gehen 4 Mio. € an dich und 4 Mio. € in den Fonds, also an die Investoren. Liegt der Fonds insgesamt über Kapital und Hurdle, bekommst du davon 20 % Carry.",
    inGame:
      "Bei Übernahmen im Nachfolge-Programm, am Verhandlungstisch und bei Zukäufen deiner Plattform beteiligt sich der investierende Fonds automatisch. Auf dem Kaufbildschirm siehst du seinen Teil und kannst ihn für einen Deal abwählen. Ab 70 % investiert kannst du den nächsten, größeren Fonds auflegen.",
  },
  {
    id: "fruehphase",
    title: "Früh, klein und oft",
    summary:
      "Ganz junge Firmen scheitern meistens, und niemand weiß vorher, welche. Wer früh investiert, verteilt deshalb kleine Beträge auf viele Gründungen. Wenige Treffer bezahlen alle Ausfälle. Das wichtigste Recht ist, bei den Gewinnern in der nächsten Runde wieder dabei zu sein (Pro-rata-Recht).",
    rule: "Viele kleine Einsätze, Geld für die nächste Runde der Gewinner zurückhalten",
    example: "20 Beteiligungen zu je 75.000 €: 12 gehen leer aus, 5 bringen etwa den Einsatz zurück, 3 das Fünf- bis Zehnfache.",
    inGame: "Im Venture Studio lässt du einen Operating Partner für dich früh investieren. Zweimal im Jahr stellen sich die besten vor. Wer es schafft, landet mit Vorrecht und Preisnachlass in deiner Post.",
  },
  {
    id: "venture_studio",
    title: "Venture Studio",
    summary:
      "Ein Venture Studio gründet Firmen selbst: Es sucht ein Problem, stellt ein Gründerteam zusammen und gibt Geld. Dafür hält es anfangs die Mehrheit. Das Geld kommt in Schritten, jeweils wenn ein Meilenstein erreicht ist.",
    rule: "Geld in Schritten begrenzt das Risiko. Das Gründerteam braucht genug Anteil, um dranzubleiben.",
    example: "Ein Studio gibt 105.000 € zur Gründung, 140.000 € nach dem Prototyp und 210.000 €, wenn die ersten Kunden zahlen. Scheitert die Idee früh, ist nur die erste Tranche weg.",
    inGame:
      "Ab Ruf 75 und zwei Verkäufen. Bis zu drei Firmen gleichzeitig im Aufbau, jede kostet einen Tag im Monat. Löst sie ein Problem in einer deiner Firmen, ist diese ihr erster Kunde. Fragst du deinen eigenen Fonds um Geld, muss der LPAC zustimmen.",
  },
  {
    id: "venture_path",
    title: "Wachstumsrunden und Papierwert",
    summary:
      "Wächst eine junge Firma schnell, steigen Wachstumsinvestoren ein: Serie A, B, C, D. Jede Runde setzt einen neuen Preis für die ganze Firma, den Papierwert. Er ist kein Geld auf dem Konto: Erst ein Verkauf oder Börsengang macht daraus Erlös.",
    rule: "Papierwert deines Anteils = dein Anteil × Bewertung der letzten Runde",
    example:
      "Du hältst nach drei Runden 7,6 % an einer Firma mit 70 Mio. € Bewertung: auf dem Papier 5,3 Mio. €. Im Spiel zählt bis zum Exit nur ein Teil davon zu deinem Vermögen.",
    inGame: "Firmenseite, Bereich „Wachstum“: Stufen, Voraussetzungen, Chance auf die nächste Runde und angerechneter Wert.",
  },
  {
    id: "unicorn",
    title: "Unicorn",
    summary:
      "Ein Unicorn ist eine junge, nicht börsennotierte Firma mit mehr als einer Milliarde Bewertung. Das ist sehr selten: Von hundert Firmen mit Serie A schaffen es nur wenige.",
    rule: "Unicorn = Bewertung ab 1 Mrd. € vor dem Börsengang",
    example: "Nach Seed, Serie A bis D und einer Pre-IPO-Runde ist die Firma 1,05 Mrd. € wert. Wer am Anfang 20 % hatte, hält jetzt vielleicht 5 %: gut 50 Mio. € auf dem Papier.",
    inGame: "Am ehesten trifft es Firmen, die einen Trend erwischen. Nach der Milliarde geht es mit privaten Runden weiter, und du kannst nach jeder Runde eigene Anteile verkaufen.",
  },
  {
    id: "hypergrowth",
    title: "Hypergrowth",
    summary:
      "Manche Firmen treffen genau den Moment, in dem ein ganzer Markt aufwacht. Dann verdoppelt sich der Umsatz mehrmals, und Investoren überbieten sich. Das Wachstum ist mit viel Geld erkauft: Die Firma lebt von der nächsten Runde.",
    rule: "Verdopplung alle sechs Monate heißt: in zwei Jahren das Sechzehnfache",
    example: "Aus 50.000 € Umsatz im Monat werden in zwei Jahren 800.000 €. Bei hundertfachem Jahresumsatz wäre die Firma fast eine Milliarde wert, obwohl sie noch Verlust macht.",
    inGame: "Junge Firmen mit starkem Produkt können jederzeit durchstarten, mit einem Trend im Rücken noch leichter. Wie schnell es geht, hängt vom Geschäftsmodell ab. Beides steht auf ihrer Seite unter „Wachstum“.",
  },
  {
    id: "engpass",
    title: "Engpässe im Wachstum",
    summary: "Wer schnell wächst, stößt immer wieder an eine Stelle, die nicht mitkommt: Technik, Leute, Geld oder ein wichtiger Partner. Solange sie klemmt, hilft mehr Einsatz an anderer Stelle nichts.",
    rule: "Erst den Engpass finden, dann die Leute dorthin schicken",
    example: "Eine Firma stellt zehn Verkäufer ein, obwohl die Server jeden zweiten Tag ausfallen. Die neuen Kunden kündigen sofort wieder. Sechs Leute in der Technik hätten mehr gebracht.",
    inGame: "Schnell wachsende Firmen melden sich alle vier bis sechs Monate mit einer Aufgabe unter „Wachstum“. Die Lösung steckt in dem, was dort steht.",
  },
  {
    id: "grosse_haeuser",
    title: "Wer investiert, ist auch ein Signal",
    summary: "Steigt ein berühmter Fonds ein, glauben auch andere an die Firma: Kunden, Bewerber und die nächsten Investoren. Dafür erwartet er mehr Tempo als ein kleiner Fonds, und sein Ausstieg spricht sich genauso herum.",
    rule: "Nicht nur der Preis zählt, sondern wer am Tisch sitzt",
    example: "Zwei Fonds bieten für 20 % einer Firma: ein unbekannter mit 12 Mio. €, Sequoia mit 10 Mio. €. Viele Gründer nehmen Sequoia, weil die nächste Runde danach leichter wird.",
    inGame: "Auf der Seite einer jungen Firma unter „Gesellschafter“ siehst du, welche Häuser hinschauen und warum. Nach einem Jahr wollen sie wissen, wie es läuft.",
  },
  {
    id: "streubesitz",
    title: "Wem eine Aktiengesellschaft gehört",
    summary: "Einen großen Teil der Aktien im Handel halten Fonds für Millionen Sparer: Vermögensverwalter, Indexfonds und Staatsfonds. Viele kaufen erst, wenn eine Firma groß genug ist, und stimmen auf der Hauptversammlung mit ab.",
    rule: "Je größer die Firma, desto größer die Fonds",
    example: "BlackRock und Vanguard gehören bei den meisten großen Aktiengesellschaften der Welt zu den größten Aktionären, oft mit jeweils mehreren Prozent.",
    inGame: "Bei deinen Firmen an der Börse steht unter „Gesellschafter“, welche Fonds dabei sind. Vertrauen sie der Führung, stimmen sie gegen einen Aktivisten mit dir.",
  },
  {
    id: "gipfel",
    title: "Wer dir etwas anbietet, hat einen Grund",
    summary: "Bei jedem großen Geschäft weiß die andere Seite etwas, das du nicht weißt. Wer dich kaum kennt, erzählt die schöne Hälfte. Vertrauen ist deshalb bares Geld wert: Es bringt dir die andere Hälfte.",
    rule: "Frag, warum gerade jetzt verkauft wird, und wie gut du die Person kennst, die antwortet",
    example: "Warren Buffett kaufte 2008 mit einem Telefonat Anteile an Goldman Sachs. Die Bank rief ihn an, weil sein Name mehr wert war als sein Geld.",
    inGame: "Unter „Die ganz Großen“ sagt dir nur jemand die Wahrheit, der dir vertraut. Treffen, gemeinsame Käufe und gehaltene Zusagen bringen euch näher.",
  },
  {
    id: "mondprojekt",
    title: "Große Wetten in Etappen",
    summary: "Ein Vorhaben, das meistens scheitert, kann sich trotzdem lohnen, wenn der Erfolg groß genug ist. Damit ein Fehlschlag nicht alles kostet, zahlt man in Etappen und prüft nach jeder, ob es weitergeht.",
    rule: "Nie alles auf einmal zahlen, sondern immer nur bis zum nächsten Test",
    example: "Die ersten drei Raketen von SpaceX stürzten ab. Für den vierten Start 2008 reichte das Geld gerade noch, und er gelang.",
    inGame: "Beim Mondprojekt gibst du jede Etappe einzeln frei und kannst nach jedem Test aufhören. Was die Chance hebt, steht vor jeder Entscheidung dabei.",
  },
  {
    id: "eigenes_haus",
    title: "Erst prüfen, dann zahlen",
    summary: "Ein Haus zahlt man in Raten, immer für das, was schon steht. Solange die nächste Rate offen ist, hat die Baufirma einen guten Grund, Mängel schnell zu beheben. Ist alles bezahlt, wird es mühsam.",
    rule: "Geld fließt nach der Leistung, nie davor",
    example: "Ein Riss in der Kellerwand kostet im Rohbau ein paar Tage Arbeit. Zwei Jahre später sind Boden und Möbel nass, und die Reparatur kostet 5 % der Bausumme.",
    inGame: "Der Polier lädt dich zum Rundgang ein, wenn der Rohbau steht. Du schaffst drei von fünf Stellen. Hör genau hin, was er nebenbei sagt.",
  },
  {
    id: "hotelbetrieb",
    title: "Pacht oder selbst führen",
    summary: "Ein Pächter zahlt jeden Monat dasselbe, egal wie voll das Haus ist. Führst du es selbst, gehört dir alles, was übrig bleibt, im August wie im Februar. Im Schnitt ist das mehr, dafür trägst du schlechte Jahre selbst.",
    rule: "Ergebnis = belegte Zimmer × Preis − feste Kosten − Kosten je Gast",
    example: "200 Zimmer zu 190 € sind bei 74 % Auslastung rund 10 Mio. € im Jahr, mit Bar und Frühstück 14 Mio. €. Ein Pächter gäbe dir davon knapp 4 Mio. €, selbst geführt bleiben etwa 5 Mio. €.",
    inGame: "Unter „Hotels“ stellst du eine Direktion ein und legst Preise für volle und ruhige Monate fest. In vollen Monaten schreckt ein höherer Preis kaum jemanden ab.",
  },
  {
    id: "hotelmarke",
    title: "Was ein großer Name kostet",
    summary: "Ketten wie Marriott bauen selten Hotels. Sie verleihen ihren Namen und ihr Buchungssystem und nehmen dafür einen Teil vom Umsatz, auch wenn du Verlust machst. Dafür kommen Gäste, die dich sonst nie gefunden hätten.",
    rule: "Der Name lohnt sich, wenn die zusätzlichen Gäste mehr bringen als die Gebühr",
    example: "8,5 % Gebühr auf 14 Mio. € Umsatz sind 1,2 Mio. € im Jahr. Dafür müssen rund 15 % mehr Zimmer belegt sein.",
    inGame: "Im Hotel wählst du unter „Name über der Tür“. Die Seite rechnet dir für jeden Namen ein ganzes Jahr aus.",
  },
  {
    id: "hotelsteuer",
    title: "Warum ein Hotel die Holding teurer macht",
    summary: "Eine Holding, die nur Häuser vermietet, zahlt auf Mieten keine Gewerbesteuer. Ein Hotel zu führen ist aber ein Gewerbe. Dann fällt der Vorteil für alle Häuser dieser Holding weg.",
    rule: "Vermieten rund 16 % Steuer, Gewerbe rund 30 %",
    example: "Verdient die Holding 2 Mio. € mit Mieten und führt dazu ein Hotel, kosten die Mieten rund 600.000 € statt 320.000 € Steuer.",
    inGame: "Lege Hotels, die du selbst führst, in eine eigene Holding. Deine Mietshäuser bleiben in der anderen.",
  },
  {
    id: "betrieb_und_haus",
    title: "Betrieb und Gebäude trennen",
    summary: "Große Hotelgruppen besitzen ihre Häuser meist nicht. Das Gebäude gehört dem einen und bringt ruhige Pacht, der Betrieb gehört dem anderen und kann schnell wachsen. Käufer zahlen für beides getrennt oft mehr.",
    rule: "Gebäude: Pacht ÷ Rendite. Betrieb: Gewinn nach Pacht × Vielfaches",
    example: "Drei Häuser bringen 12 Mio. € Pacht und sind damit rund 200 Mio. € wert. Bleiben dem Betrieb danach 3 Mio. €, ist er bei achtfachem Gewinn noch einmal 24 Mio. € wert.",
    inGame: "Ab drei Häusern gründest du unter „Hotels“ eine Gruppe. Sie kann zukaufen, verkauft werden oder an die Börse gehen, die Häuser behältst du.",
  },
  {
    id: "bauland",
    title: "Warum Bauland kein Haus ist",
    summary: "Beim Bauland zahlst du für das, was dort erlaubt ist, nicht für die Fläche. Dürfen acht Etagen stehen, ist der Boden mehr wert als bei vier. Dazu kommen Risiken, die man nicht sieht: Öl im Boden, Grundwasser oder alte Mauern.",
    rule: "Grundstückspreis = Wert des fertigen Hauses − Baukosten − Zinsen − Gewinn",
    example: "Kostet der Bau 20 Mio. €, die Zinsen 1 Mio. € und ist das Haus 26 Mio. € wert, darf der Boden für 3 Mio. € Gewinn höchstens 2 Mio. € kosten.",
    inGame: "Unter „Bauprojekte“ lässt du den Boden prüfen, bevor du kaufst. Sonst zeigt sich ein Mangel erst, wenn der Bagger da ist.",
  },
  {
    id: "baurecht",
    title: "Wer höher bauen will, muss reden",
    summary: "Der Bebauungsplan sagt, wie hoch gebaut werden darf. Mehr geht nur mit einer Ausnahme, und dabei reden die Nachbarn mit. Wer ihnen etwas gibt, das sie wirklich brauchen, bekommt öfter ein Ja.",
    rule: "Jede zusätzliche Etage verteilt den Bodenpreis auf mehr Fläche",
    example: "Ein Grundstück für 8 Mio. € kostet bei 8 Etagen 1 Mio. € je Etage, bei 10 Etagen nur noch 800.000 €.",
    inGame: "In der Bürgeranhörung hörst du drei Nachbarn zu und versprichst höchstens zwei Dinge. Triffst du ihre Sorgen, steigt die Chance.",
  },
  {
    id: "baukredit",
    title: "Der Baukredit fließt mit dem Beton",
    summary: "Die Bank zahlt einen Baukredit nicht auf einmal aus, sondern nach Baufortschritt. Zuerst wird dein eigenes Geld verbaut. Zinsen laufen nur auf das, was schon ausgezahlt ist, dafür bis zum letzten Tag. Verzögerung kostet deshalb doppelt.",
    rule: "Zinskosten ≈ halber Kredit × Zins × Bauzeit in Jahren",
    example: "20 Mio. € Kredit zu 6 % über zwei Jahre: rund 1,2 Mio. € Zinsen. Sechs Monate länger kosten noch einmal etwa 600.000 €.",
    inGame: "Verkaufst du Wohnungen schon vor dem Bau, wird der Zins niedriger und du brauchst weniger eigenes Geld. Dafür bekommst du 5 % weniger für sie.",
  },
  {
    id: "secondary_buyout",
    title: "Warum Fonds verkaufen müssen",
    summary: "Ein Private-Equity-Fonds leiht sich das Geld seiner Anleger nur für etwa zehn Jahre. Jede Firma muss deshalb nach vier bis sieben Jahren wieder weg, auch wenn der Zeitpunkt schlecht ist. Je näher das Ende rückt, desto billiger wird sie.",
    rule: "Frag nicht nur, was eine Firma kostet, sondern wann der Verkäufer verkaufen muss",
    example: "Der Fonds hat noch vier Monate. Statt 100 Mio. € nimmt er am Ende 88 Mio. €, weil seine Anleger ihr Geld erwarten.",
    inGame: "Unter „Private Equity“ siehst du bei jeder Firma, ab wann der Fonds verkaufen muss. Frag nach, was er gestrichen hat, bevor du kaufst.",
  },
  {
    id: "minderheitsfonds",
    title: "Ein Fonds als Miteigentümer",
    summary: "Verkaufst du 30 %, bekommst du Geld und behältst die Kontrolle. Der Fonds bringt Leute und Kontakte mit, will aber mitreden und nach etwa fünf Jahren wieder aussteigen. Diesen Ausstieg planst du am besten schon beim Einstieg.",
    rule: "Wer hereinkommt, will auch wieder hinaus",
    example: "Du verkaufst 30 % für 30 Mio. €. Fünf Jahre später ist die Firma doppelt so viel wert, und der Rückkauf kostet 60 Mio. €.",
    inGame: "Der Fonds stellt etwa einmal im Jahr eine Forderung. Am Ende kaufst du ihm den Anteil ab, ihr verkauft zusammen, oder ein anderer Fonds übernimmt.",
  },
  {
    id: "carve_out",
    title: "Eine Sparte herauslösen",
    summary: "Konzerne verkaufen Sparten oft unter Wert, weil sie nicht mehr passen. Der Haken: Computer, Name und Verwaltung kamen bisher vom Konzern. Wer die Trennung gut plant, verdient an ihr.",
    rule: "Der Preisnachlass ist die Bezahlung für die Trennungsarbeit",
    example: "Eine Sparte kostet 80 Mio. € statt 100 Mio. €. Eigene Systeme und ein neuer Name kosten 5 Mio. €, der Rest ist Gewinn.",
    inGame: "Nach dem Kauf entscheidest du in drei Schritten über Computer, Name und Verwaltung. Bis dahin schickt der Konzern jeden Monat eine Rechnung.",
  },
  {
    id: "take_private",
    title: "Von der Börse nehmen",
    summary: "Wer alle Aktien kauft, nimmt eine Firma von der Börse. Dafür zahlst du deutlich mehr als den Kurs. Danach fragt niemand mehr jedes Quartal nach Zahlen, und du kannst umbauen, was sich vor Aktionären nicht umbauen lässt.",
    rule: "Der Aufschlag lohnt sich nur, wenn du mit der Firma etwas Besseres vorhast",
    example: "Michael Dell nahm seine Firma 2013 mit dem Fonds Silver Lake für rund 25 Mrd. $ von der Börse, baute sie um und brachte sie 2018 zurück.",
    inGame: "Mit einem Fonds geht es ab 10 % der Aktien, allein ab 50 %. Später kannst du die Firma wieder an die Börse bringen.",
  },
  {
    id: "ehemalige",
    title: "Gute Leute gehen lassen",
    summary: "Wer bei dir viel gelernt hat, will irgendwann selbst gründen. Wer das verbietet, verliert die Person trotzdem. Wer mitmacht, bekommt früh Anteile an Firmen, die andere erst Jahre später sehen.",
    rule: "Wen du nicht halten kannst, den begleite",
    example: "Frühere Mitarbeiter von PayPal gründeten später YouTube, LinkedIn und Tesla mit. Sie investierten gegenseitig in ihre Firmen.",
    inGame: "Wer lange in deinem Team ist, fragt dich irgendwann. Danach steht die Person unter „Im Blick“, mit dir oder ohne dich.",
  },
  {
    id: "kundenstimmen",
    title: "Warum Kunden gehen",
    summary: "Kunden sagen selten Bescheid, bevor sie gehen. Meist liegt es an einem von vier Gründen: Preis, Qualität, Service oder weil sie euch gar nicht kennen. Wer den falschen behebt, gibt Geld aus und verliert sie trotzdem.",
    rule: "Erst den Grund finden, dann Geld ausgeben",
    example: "Domino's ließ 2009 im Fernsehen Kunden sagen, die Pizza schmecke nach Pappe, und änderte dann das Rezept. Im Jahr darauf stieg der Umsatz je Filiale um rund zehn Prozent.",
    inGame: "Auf jeder Firmenseite unter Zahlen stehen vier Werte mit dem Grund dahinter. Fällt einer unter 35, gehen Kunden, und du wählst eine von drei Antworten.",
  },
  {
    id: "krise",
    title: "Krisen: erst die Lage klären, dann handeln",
    summary: "In einer Krise fehlen immer Informationen, und die Zeit reicht nicht für alle Fragen. Gute Krisenteams suchen die eine Antwort, von der die Entscheidung abhängt, und handeln dann schnell und offen.",
    rule: "Frag nach dem, was deine Entscheidung ändern würde",
    example: "1982 wurden in den USA Tylenol-Kapseln vergiftet. Der Hersteller rief 31 Millionen Packungen zurück, obwohl er nicht schuld war. Ein Jahr später lag die Marke wieder vorn.",
    inGame: "Etwa alle zwei Jahre brennt es bei einer deiner Firmen. In jeder von drei Runden darfst du eine Person fragen. Lies zuerst die drei Wege: Sie zeigen dir, welche Antwort den Unterschied macht.",
  },
  {
    id: "dachmarke",
    title: "Ein Name für alles",
    summary: "Steht derselbe Name auf vielen Firmen, hilft jede der anderen: Kunden und Bewerber kennen ihn schon. Dafür haften alle gemeinsam. Ein Skandal an einer Stelle kostet überall Vertrauen.",
    rule: "Gib deinen Namen nur dem, wofür du selbst geradestehst",
    example: "Virgin steht auf Flugzeugen, Musik, Handys und Fitnessstudios. Die meisten dieser Firmen gehören Richard Branson nur zum Teil, viele zahlen Gebühren dafür, dass sie so heißen dürfen.",
    inGame: "Unter Deine Marke entscheidest du für jede Firma: ganz, als Zusatz oder gar nicht. Der Zusatz bringt die Hälfte und kostet im Skandal auch nur die Hälfte.",
  },
  {
    id: "grosse_krise",
    title: "In der Krise kaufen",
    summary: "Wenn Banken kaum Kredit geben, fallen die Preise für Firmen, auch für gute. Wer dann noch Geld hat, kauft günstig. Wer hoch verschuldet ist, muss verkaufen.",
    rule: "Bargeld ist in guten Zeiten langweilig und in schlechten unbezahlbar",
    example: "Im Herbst 2008 steckte Warren Buffett fünf Milliarden Dollar in Goldman Sachs, als sonst niemand wollte. Mit Zinsen und Kursgewinnen verdiente er über drei Milliarden.",
    inGame: "Etwa alle acht Jahre kommt eine große Krise und hält ein halbes Jahr. Familienfirmen kosten dann rund 40 % weniger. Du legst fest, wie deine Firmen durchkommen.",
  },
  {
    id: "index",
    title: "Was ein Aktienindex bewirkt",
    summary: "Ein Index wie der DAX ist eine Liste der größten Firmen. Viele Fonds kaufen genau diese Liste nach. Wer aufgenommen wird, bekommt dadurch automatisch neue Käufer, und wer herausfällt, verliert sie.",
    rule: "Aufnahme: Fonds müssen kaufen. Abstieg: Fonds müssen verkaufen",
    example: "Als Tesla Ende 2020 in den S&P 500 kam, mussten Indexfonds Aktien für rund 80 Mrd. Dollar kaufen. Der Kurs stieg schon Wochen vorher.",
    inGame: "Bei deinen Firmen an der Börse steht unter „Gesellschafter“, welcher Index in Reichweite ist. Geprüft wird im März, Juni, September und Dezember, und die Latte steigt jedes Jahr.",
  },
  {
    id: "talente",
    title: "Firmen kaufen, um Menschen zu bekommen",
    summary: "Große Firmen übernehmen junge Startups oft vor allem wegen der Person an der Spitze. Damit sie bleibt, kommt ein Teil des Preises erst nach Jahren, und sie leitet einen eigenen Bereich.",
    rule: "Du kaufst die Firma, aber du gewinnst den Menschen",
    example: "Meta zahlte 2025 rund 14 Mrd. Dollar für 49 % an Scale AI. Der Gründer Alexandr Wang wechselte zu Meta und führt dort seitdem die KI-Sparte.",
    inGame: "Unter Rangliste, „Im Blick“, siehst du junge Leute mit eigener Firma. Finde heraus, was sie antreibt, und wähle dann das passende Argument.",
  },
  {
    id: "vorstand",
    title: "Vorstand und Aufsichtsrat",
    summary: "In großen Firmen führt ein Vorstand das Geschäft auf eigene Verantwortung. Die Eigentümer reden nicht in den Alltag hinein, sie wählen über den Aufsichtsrat die Leute und geben die Richtung vor.",
    rule: "Wer die richtige Person einsetzt, muss weniger selbst entscheiden",
    example: "Eine Firma mit 140 Mio. € Wert holt einen Vorstand für Zukäufe. Im ersten Jahr kauft er für 4 Mio. € eine kleinere Firma aus eigener Kasse, ohne dass die Eigentümer jeden Schritt freigeben.",
    inGame: "Ab 100 Mio. € Firmenwert setzt du ihn auf der Seite der Firma unter „Zahlen“ ein. Er entscheidet den Alltag selbst. Du vereinbarst ein Jahresziel und gibst zweimal im Jahr ein großes Vorhaben frei.",
  },
  {
    id: "aktivist",
    title: "Aktivistische Aktionäre",
    summary: "Manche Fonds kaufen Aktien schwacher Firmen, um laut Änderungen zu fordern: weniger Kosten, ein Sitz im Aufsichtsrat oder eine neue Führung. Wer die Mehrheit hat, kann sie abwehren.",
    rule: "Verfehlte Ziele machen angreifbar, eine Mehrheit macht unabhängig",
    example: "Eine Firma verfehlt zweimal ihre Quartalsziele. Ein Fonds kauft 6 % und verlangt einen Sitz im Aufsichtsrat. Die Eigentümerfamilie hält 60 % und lehnt ab, der Kurs fällt um 4 %.",
    inGame: "Nach zwei verfehlten Quartalen meldet sich ein Fonds bei deinen notierten Firmen. Du gibst einen Sitz, lässt die Firma Aktien zurückkaufen oder wehrst ihn ab.",
  },
  {
    id: "blase",
    title: "Wenn der Hype platzt",
    summary:
      "Preise in einem Hype beruhen auf Erwartungen. Kippt die Stimmung, fragen dieselben Investoren nach Gewinn, und die Bewertung fällt oft um mehr als die Hälfte. Gefährlich sind dann die Kosten, die für schnelles Wachstum gebaut wurden.",
    rule: "Papierwert ist erst Geld, wenn jemand bezahlt hat",
    example: "Eine Firma war 600 Mio. € wert und gibt 2 Mio. € im Monat mehr aus, als sie verdient. Nach dem Hype bietet niemand mehr eine Runde: Sie muss umbauen, verkaufen oder untergehen.",
    inGame: "Verkaufe nach einer großen Runde einen Teil deiner Anteile, solange der Trend läuft. Platzt er, entscheidest du zwischen Umbau, Durchhalten und Verkauf.",
  },
  {
    id: "meilensteine",
    title: "Meilensteine einer Runde",
    summary:
      "Jede Runde hat ihre eigene Frage. Vor der Serie A: Wollen Kunden das Produkt wirklich (Product-Market-Fit)? Vor der Serie B: Lässt sich der Vertrieb wiederholen, verdient jeder Kunde genug? Vor der Serie C: Trägt die Firma die Größe? Danach zählt der Weg zum Gewinn.",
    rule: "Erst die Ziele der nächsten Runde erfüllen, dann Investoren ansprechen, nicht umgekehrt",
    example: "Eine Firma mit 120.000 € Umsatz im Monat, 4 % Wachstum und breiter Kundschaft ist reif für die Serie A. Für die Serie B fehlen ihr noch Umsatz und Marge.",
    inGame: "Firmenseite, Bereich „Wachstum“: Runde vorbereiten, Fortschritt zu den Zielen, Investoren ansprechen.",
  },
  {
    id: "rule_of_40",
    title: "Rule of 40",
    summary:
      "Junge Firmen müssen schnell wachsen. Ab einer gewissen Größe schauen Wachstumsinvestoren auf eine einfachere Faustregel: Wachstum pro Jahr plus EBITDA-Marge sollen zusammen mindestens 40 % ergeben. Wer langsamer wächst, aber gut verdient, ist genauso interessant wie eine Firma, die schnell wächst und Geld verbrennt.",
    rule: "Rule of 40 = Umsatzwachstum pro Jahr in % + EBITDA-Marge in % ≥ 40",
    example:
      "943.000 € Umsatz im Monat, 1,8 % Wachstum im Monat (gut 24 % im Jahr) und 18 % EBITDA-Marge: 24 + 18 = 42. Die Firma besteht den Test, obwohl sie die 4 % Wachstum im Monat einer Seed-Firma nie schafft.",
    inGame:
      "Firmenseite, Bereich „Wachstum“: Ab der Serie B und bei Firmen ab 200.000 € Umsatz im Monat zählt beim Ziel „Wachstum“ auch die Rule of 40. So kommen große, profitable Firmen auf den Wachstumspfad.",
  },
  {
    id: "runden_kriterien",
    title: "Was Investoren je Runde sehen wollen",
    summary:
      "Frühe Runden kaufen Wachstum: Umsatz, Wachstum im Monat und erste Kundentreue. Ab der Serie B zählt, ob Wachstum und Marge zusammen tragen (Rule of 40) und ob der Vertrieb wiederholbar ist. Späte Runden wollen Größe, prüfbare Zahlen und einen Weg zum Gewinn. Sind alle Ziele erfüllt, gehst du selbst auf die Investoren zu, statt zu warten.",
    rule: "Erst die Ziele der Runde erfüllen, dann zwei bis drei Monate Vorbereitung: Investoren treffen, Intro holen, Term Sheet verhandeln",
    example: "Eine Firma erfüllt alle Ziele der Serie B. Ihr Beirat startet die Runde mit zwei Monaten Vorlauf; in der Zeit kommen kaum Kaufangebote, weil alle auf die Runde schauen.",
    inGame: "Firmenseite, Bereich „Wachstum“: Ziele mit Fortschritt, „Runde vorbereiten“. Mit allen Zielen erfüllt geht es auch ohne großen Ruf.",
  },
  {
    id: "wachstumshebel",
    title: "Wachstumshebel",
    summary:
      "Wachstum lässt sich kaufen, aber nicht garantieren: Vertriebsoffensive, neues Land, neues Produkt, eine starke Führungskraft oder ein kleiner Zukauf. Jeder Hebel kostet Geld und Marge und braucht Monate, bis er wirkt. Zu viele gleichzeitig überfordern das Team.",
    rule: "Ein Hebel lohnt sich, wenn das zusätzliche Wachstum mehr Firmenwert schafft, als er an Geld und Runway kostet",
    example:
      "Eine Vertriebsoffensive kostet 400.000 € und 60.000 € im Monat. Gelingt sie, wächst die Firma ein halbes Jahr lang gut einen Punkt schneller im Monat. Misslingt sie, bleibt nur ein Teil davon, und das Team ist frustriert.",
    inGame: "Firmenseite, Bereich „Wachstum“: fünf Hebel mit Kosten, Wirkung und Risiko. Höchstens zwei laufen gleichzeitig, jeder hat eine Abklingzeit.",
  },
  {
    id: "term_sheet",
    title: "Term Sheet",
    summary:
      "Das Term Sheet ist die Absichtserklärung eines Investors: Betrag, Bewertung und Bedingungen wie Liquidationspräferenz und Sitz im Beirat. Verhandelt wird vor der Unterschrift. Ein zweites Term Sheet ist das beste Argument.",
    rule: "Bewertung und Bedingungen gehören zusammen: Ein hoher Preis mit harter Präferenz ist oft schlechter als ein fairer Preis mit sauberen Bedingungen",
    example: "Fonds A bietet 80 Mio. € Bewertung mit 1,5× Präferenz, Fonds B 72 Mio. € mit 1×. Bei einem mittelmäßigen Verkauf bekommen die Gründer mit B mehr.",
    inGame: "Gesellschafterversammlung einer Wachstumsrunde: Bewertung, Präferenz und Beiratssitz verhandeln, bevor abgestimmt wird.",
  },
  {
    id: "spaete_runden",
    title: "Serie B, C und D",
    summary:
      "Späte Runden sind größer: zweistellige oder dreistellige Millionenbeträge zu hohen Bewertungen. Es führen Growth-Fonds, die Plätze im Beirat und Vorzugsrechte verlangen. Jede Runde verwässert weniger, aber alle bisherigen Gesellschafter.",
    rule: "Volumen = Bewertung nach dem Geld × Anteil der neuen Investoren",
    example: "Serie B: 12,6 Mio. € bei 70 Mio. € Bewertung, die neuen Investoren bekommen 18 %. Wer 8 % hielt, hat danach 6,6 %.",
    inGame: "Ab der Serie C reden Growth-Fonds erst mit dir, wenn dein Ruf stimmt. Die Runde kommt aber auch ohne dich, wenn die Zahlen passen.",
  },
  {
    id: "bridge",
    title: "Bridge (Brückenfinanzierung)",
    summary:
      "Fehlt für die nächste Runde nur wenig, geben die bisherigen Investoren oft eine Bridge: meist ein Wandeldarlehen, das bei der nächsten Runde in Anteile umgewandelt wird. Es kauft Zeit, löst aber kein Problem.",
    example: "Für die Serie B fehlen noch 20 % Umsatz. Die Bestandsinvestoren geben 1,2 Mio. € für sechs Monate. Wächst die Firma bis dahin nicht, droht eine Down Round.",
    inGame: "Erreicht eine Firma drei Viertel der Ziele, kommt statt der Runde eine Bridge, einmal pro Stufe.",
  },
  {
    id: "crossover",
    title: "Crossover-Investoren",
    summary:
      "Crossover-Fonds kaufen sonst Aktien an der Börse und steigen kurz vor dem Börsengang in private Firmen ein. Sie bringen viel Geld und Glaubwürdigkeit bei anderen Fondsmanagern, wollen aber einen klaren Weg an die Börse.",
    example: "Ein Crossover-Fonds führt die Serie D mit 60 Mio. € und zeichnet beim Börsengang später noch einmal Aktien.",
    inGame: "Die Serie D und die Pre-IPO-Runde führen Crossover-Investoren. Ab der Serie D kann die Firma an die Börse.",
  },
  {
    id: "lockup",
    title: "Lock-up (Sperrfrist)",
    summary:
      "Nach einem Börsengang dürfen die bisherigen Gesellschafter ihre Aktien eine Zeit lang nicht verkaufen, meist sechs bis zwölf Monate. So fällt der Kurs nicht gleich, weil alle auf einmal verkaufen wollen.",
    rule: "Erlös aus gesperrten Aktien = Anteil × Kurs am Ende der Sperrfrist",
    example: "Du hältst Aktien für 4 Mio. €. Die Hälfte ist zwölf Monate gesperrt. Fällt der Markt um 20 %, sind diese 2 Mio. € danach nur noch 1,6 Mio. € wert.",
    inGame: "Beim Börsengang kommt die Hälfte deines Erlöses sofort, die andere Hälfte folgt nach der Sperrfrist und schwankt bis dahin mit dem Markt.",
  },
  {
    id: "operating_partner",
    title: "Operating Partner",
    summary:
      "Operating Partner sind erfahrene Manager in einer Beteiligungsgesellschaft. Sie sitzen nicht nur im Beirat, sondern arbeiten in den Firmen mit: Vertrieb aufbauen, Kosten senken, Zukäufe integrieren. Bezahlt werden sie mit Gehalt und einer Beteiligung am Erfolg, meist als Carry beim Verkauf.",
    rule: "Vergütung = Grundgehalt + kleiner laufender Anteil am Wertzuwachs + Carry auf den Gewinn beim Exit",
    example:
      "Eine Sanierungsexpertin betreut zwei Familienbetriebe. Sie bekommt 9.500 € im Monat und 6 % deines Gewinns, wenn die Firmen verkauft werden: bei 2 Mio. € Gewinn 120.000 €.",
    inGame:
      "Unter Holding › Operating Partner stellst du sie ein und gibst ihnen Firmen. Passt die Stärke zum Firmentyp, sparen sie mehr Tage, entscheiden besser und bereiten auf der Plattform Zukäufe vor.",
  },
  {
    id: "zwischenholding",
    title: "Zwischenholding und Haftungstrennung",
    summary:
      "Eine Zwischenholding ist eine eigene Gesellschaft zwischen dem Eigentümer und seinen Firmen. Geht eine Tochter pleite, haftet die Holding mit ihrem Anteil, nicht der Eigentümer privat. Banken verlangen ohne diese Trennung oft eine persönliche Bürgschaft.",
    rule: "Privatvermögen → Family Office → Zwischenholding → Töchter; jede GmbH haftet nur mit ihrem eigenen Vermögen",
    example:
      "Ohne Holding bürgt der Käufer für ein Viertel des Bankkredits von 4 Mio. €. Fällt die Firma aus, zahlt er bis zu 1 Mio. € privat. Mit Holding verliert er nur, was er in die Firma gesteckt hat.",
    inGame:
      "Unter Holding › Struktur gründest du sie für 12.000 € Notar und Steuerberatung. Ohne sie greift bei Insolvenz oder Zwangsverkauf einer gekauften Firma deine Bürgschaft.",
  },
  {
    id: "vetorecht",
    title: "Vetorecht der Mitgesellschafter",
    summary:
      "Minderheitsgesellschafter lassen sich im Gesellschaftervertrag Zustimmungsrechte geben: Bei wichtigen Entscheidungen, etwa großen Zukäufen, brauchen sie ihr Ja. So schützen sie sich davor, dass die Mehrheit Geld in schlechte Deals steckt.",
    rule: "Vetorecht = Zustimmungsvorbehalt für festgelegte Entscheidungen, unabhängig von der Mehrheit",
    example: "Der alte Inhaber hält noch 10 %. Er blockiert einen Zukauf, der die Gruppe halb so groß macht, bis eine Prüfung zeigt, dass beide Firmen zusammenpassen.",
    inGame: "Mitgesellschafter deiner Plattform mit mindestens 5 % stimmen großen Zukäufen nur mit geprüfter Passung zu und legen bei schlecht passenden ein Veto ein.",
  },
  {
    id: "mitverkaufspflicht",
    title: "Mitverkaufspflicht (Drag-along)",
    summary:
      "Käufer wollen meist 100 % einer Firma. Die Mitverkaufspflicht zwingt Minderheitsgesellschafter, zu denselben Bedingungen mitzuverkaufen, wenn die Mehrheit verkauft. Im Gegenzug schützt ein Mitverkaufsrecht (Tag-along) die Minderheit davor, zurückzubleiben.",
    rule: "Drag-along: Mehrheit verkauft, alle verkaufen mit. Ohne sie zahlt der Käufer weniger oder springt ab.",
    example: "Ein Investor bietet 30 Mio. € für 100 %. Ohne Drag-along könnte die Suchende mit 8 % ihre Anteile behalten; der Käufer zieht deshalb 5 % vom Preis ab.",
    inGame: "Die Gesellschaftervereinbarung deiner Zwischenholding enthält sie. Ohne Zwischenholding ziehen Käufer deiner Plattform 5 % ab.",
  },
  {
    id: "passung",
    title: "Passung von Zukäufen",
    summary:
      "Ob ein Zukauf Wert schafft, hängt an der Passung: gleiches Geschäft, ähnliche Kultur, nahe Standorte und Kunden, die auch beim anderen kaufen. Passt es, kommen Synergien. Passt es nicht, entstehen Dis-Synergien: Integrationskosten, Kündigungen, Kundenverluste.",
    rule: "Wert des Zukaufs = Kaufpreis-Vorteil (Multiple) + Synergien − Integrationskosten − Dis-Synergien",
    example: "Zwei Bäckereien in derselben Stadt bündeln Einkauf und Auslieferung. Ein Großhändler am anderen Ende des Landes bringt nur doppelte Verwaltung.",
    inGame:
      "Die Passung siehst du nach einer Commercial Due Diligence oder wenn ein Operating Partner den Zukauf vorbereitet. Gute Passung bringt extra Einsparungen, schlechte kostet Leute und Marge.",
  },
  {
    id: "zinsbindung",
    title: "Zinsbindung und Anschlusszins",
    summary:
      "Bei einer Hypothek legt die Bank den Zins für eine feste Zeit fest, meist 5, 10 oder 15 Jahre. Danach gilt für die Restschuld der Zins, den der Markt dann verlangt: der Anschlusszins. Lange Bindung kostet etwas mehr, schützt aber vor einer Zinswende.",
    rule: "Rate = Darlehen × (Zins + anfängliche Tilgung) ÷ 12; nach der Bindung: Restschuld × (Anschlusszins + Tilgung) ÷ 12",
    example:
      "2 Mio. € zu 3,4 % mit 2 % Tilgung kosten 9.000 € im Monat. Nach zehn Jahren sind noch gut 1,5 Mio. € offen. Bei 5,4 % Anschlusszins steigt die Rate auf 9.400 €, obwohl die Schuld kleiner ist.",
    inGame:
      "Bei jedem Immobilienkauf wählst du die Bindung. Die Wirtschaftsnachrichten kündigen eine Zinswende neun Monate vorher an; sechs Monate vor Ablauf schreibt dir die Bank.",
  },
  {
    id: "beleihungsauslauf",
    title: "Beleihungsauslauf",
    summary:
      "Der Beleihungsauslauf (Loan to Value, LTV) sagt, welcher Teil des Objektwerts mit Kredit bezahlt ist. Je höher er ist, desto weniger eigenes Geld steckt drin, desto teurer der Zins und desto schneller wird es eng, wenn der Wert fällt.",
    rule: "Beleihungsauslauf = Darlehen ÷ Marktwert",
    example:
      "Haus für 3 Mio. €, Darlehen 2,1 Mio. €: 70 %. Fällt der Wert nach einer Zinswende auf 2,6 Mio. €, sind es 81 %. Verlangt die Bank höchstens 75 %, musst du 150.000 € nachschießen.",
    inGame:
      "Wohnungen beleiht die Bank bis 80 %, Mehrfamilienhäuser bis 75 %, Gewerbe bis 65 %, ein Penthouse bis 60 %. Über 60 % kostet jeder angefangene 5-Punkte-Schritt 0,1 Prozentpunkte Zins. Bei der Anschlussfinanzierung prüft die Bank neu.",
  },
  {
    id: "mietrendite",
    title: "Mietrendite und Kaufpreisfaktor",
    summary:
      "Die Bruttomietrendite setzt die Jahresmiete ins Verhältnis zum Kaufpreis. Der Kaufpreisfaktor ist der Kehrwert: wie viele Jahresmieten das Objekt kostet. Netto bleibt weniger: Leerstand, Instandhaltung und Nebenkosten beim Kauf gehen ab.",
    rule: "Bruttomietrendite = Jahresmiete ÷ Kaufpreis; Faktor = Kaufpreis ÷ Jahresmiete",
    example: "Ein Mehrfamilienhaus für 2,4 Mio. € bringt 115.000 € Miete: 4,8 % brutto, Faktor 20,9. Nach 3 % Leerstand und 1,4 % Instandhaltung bleiben etwa 3,3 %.",
    inGame: "Jedes Angebot im Immobilienmarkt zeigt Faktor und Rendite. Gewerbe bringt mehr, schwankt aber beim Leerstand mit der Konjunktur.",
  },
  {
    id: "gemeinnuetzigkeit",
    title: "Gemeinnützige Stiftung",
    summary:
      "Eine Stiftung ist Vermögen mit einem festen Zweck, das niemandem mehr gehört. Das Grundstockvermögen bleibt für immer erhalten, nur der Ertrag fließt in den Zweck. Dient der Zweck der Allgemeinheit, ist die Stiftung gemeinnützig: Zuwendungen mindern die Steuer.",
    rule: "Im Spiel vereinfacht: Zustiftungen bis 1 Mio. € in zehn Jahren werden zu 42 % erstattet. Was einmal gestiftet ist, kommt nie zurück.",
    example:
      "Du stiftest 1 Mio. €. Das Finanzamt erstattet 420.000 €, die Stiftung schüttet jedes Jahr etwa 30.000 € für Stipendien aus. Dein Vermögen sinkt um 580.000 €, dein Ruf steigt.",
    inGame:
      "Unter Stiftung & Dynastie errichtest du die Stiftung ab 70 Ruf und 5 Mio. € Vermögen. Sie zählt zum Lebenswerk und zum verwalteten Vermögen, nicht mehr zu deinem eigenen.",
  },
  {
    id: "aum",
    title: "Verwaltetes Vermögen (AuM)",
    summary:
      "Assets under Management (AuM) ist alles Geld, über dessen Anlage du entscheidest, egal wem es gehört. Bei Fondsmanagern zählt das zugesagte Kapital aller Fonds, also auch das Geld der Investoren. Davon hängen Gebühren und Ansehen ab.",
    rule: "AuM = Familienvermögen im Family Office + Größe aller eigenen Fonds (mit Investorengeld) + Stiftungskapital",
    example:
      "20 Mio. € Familienvermögen, ein Fonds über 15 Mio. € und 2 Mio. € in der Stiftung: 37 Mio. € AuM. Bei 2 % Verwaltungsgebühr bringt allein der Fonds 300.000 € im Jahr.",
    inGame: "Die Stufe Fondsfamilie verlangt 1 Mrd. € AuM. Der Wert steht unter Stiftung & Dynastie.",
  },
  {
    id: "family_governance",
    title: "Family Governance",
    summary:
      "Familienvermögen zerfällt selten an schlechten Anlagen, öfter an Streit. Family Governance sind die Regeln, mit denen eine Familie gemeinsam entscheidet: eine Familiencharta, ein Familienrat und eine geplante Nachfolge, lange vor dem Ernstfall.",
    rule: "Regeln vereinbaren, solange alle sich einig sind; Nachfolge über Jahre aufbauen, nicht an einem Tag übergeben.",
    example:
      "Die Charta legt fest: Familienmitglieder arbeiten erst nach fünf Jahren außerhalb im Family Office. Als die Cousine einsteigen will, ist die Antwort klar und niemand fühlt sich übergangen.",
    inGame:
      "Unter Stiftung & Dynastie wählst du eine Nachfolge, begleitest sie mit Mentoring-Tagen und ordnest die Familie mit Charta und Familienrat. Übergeben kannst du ab Reife 80 und Zusammenhalt 60.",
  },
  {
    id: "werttreiber",
    title: "Werttreiber: woher der Wert einer Firma kommt",
    summary:
      "Der Wert eines Familienbetriebs für die Eigentümer hat vier Treiber: das EBITDA, das Multiple, die Schulden und die freie Kasse. Steigt das EBITDA um 10 %, steigt der Unternehmenswert um etwa 10 %; der Eigenkapitalwert steigt stärker, weil die Schulden gleich bleiben. Das ist der Hebel, in beide Richtungen.",
    rule: "Eigenkapitalwert = EBITDA × Multiple + freie Kasse − Bankkredit − Verkäuferdarlehen − erwarteter Earn-out",
    example:
      "2 Mio. € EBITDA × 6 = 12 Mio. € Unternehmenswert, 5 Mio. € Schulden: 7 Mio. € für die Eigentümer. Fällt das EBITDA auf 1,6 Mio. € und das Multiple auf 5,5, sind es 8,8 − 5 = 3,8 Mio. €: −20 % Ertrag, −46 % Eigenkapital.",
    inGame:
      "Auf der Firmenseite siehst du die Treiber und ihren Verlauf, im Monatsbericht steht bei jeder größeren Wertänderung, woher sie kommt. Ein Earn-out zählt nur so weit, wie sein Ziel erreichbar ist.",
  },
  {
    id: "interim_management",
    title: "Interim-Management und Führungswechsel",
    summary:
      "Läuft eine Firma über Monate schlecht, liegt es oft an der Führung. Eine Interim-Managerin kommt für einige Monate, ordnet Abläufe und Kosten und entlastet die Geschäftsführung. Reicht das nicht, tauscht der Gesellschafter die Geschäftsführung aus: teuer, riskant, aber manchmal der einzige Weg.",
    rule: "Erst verstehen (Zahlen, Gespräch), dann stützen (Interim), erst zuletzt austauschen.",
    example: "Nach dem Abgang des Prokuristen fällt das EBITDA zwei Quartale. Eine Interim-Managerin für sechs Monate kostet 45.000 € und bringt die Kosten wieder zum Umsatz.",
    inGame:
      "Bei eigenen Mittelstandsfirmen mit Mehrheit findest du unter „Eingreifen“ das Interim-Management (sechs Monate, die Firma zahlt). Über das Netzwerk bekommst du die Interim-Managerin günstiger.",
  },
  {
    id: "ltm_ebitda",
    title: "LTM-EBITDA: die letzten zwölf Monate",
    summary:
      "Käufer und Banken bewerten eine Firma nicht nach einem einzelnen Monat, sondern nach dem Ergebnis der letzten zwölf Monate (englisch: last twelve months, LTM). Ein schlechter Monat zieht den Wert nur ein wenig nach unten; hält die Schwäche an, sinkt der Wert Monat für Monat weiter, bis der Zwölfmonatswert das neue Niveau erreicht hat.",
    rule: "Wert = LTM-EBITDA × Multiple − Nettoschulden. Ein Monat zählt etwa ein Sechstel.",
    example:
      "Ein Großkunde geht, das laufende EBITDA fällt von 160.000 € auf 90.000 € im Jahr. Im ersten Monat sinkt das LTM-EBITDA nur auf 148.000 €, nach einem halben Jahr liegt es bei etwa 113.000 €.",
    inGame: "Auf der Firmenseite siehst du neben dem Zwölfmonatswert auch das laufende EBITDA. Auch der Covenant der Bank rechnet mit dem Zwölfmonatswert.",
  },
  {
    id: "refinanzierung",
    title: "Refinanzierung",
    summary:
      "Ein laufender Kredit wird durch einen neuen ersetzt, meist mit längerer Laufzeit oder besserem Zins. Die monatliche Rate sinkt, die Firma hat mehr Luft. Der Preis: Die Schulden bleiben länger, insgesamt zahlt man oft mehr Zinsen. Banken refinanzieren nur, solange die Kreditbedingungen eingehalten sind.",
    rule: "Niedrigere Rate = mehr freier Cashflow heute, mehr Zinsen über die Laufzeit",
    example: "3 Mio. € Restschuld, noch drei Jahre: 90.000 € Rate im Monat. Neu über sieben Jahre zu 6,5 %: 44.500 €. Die Firma behält jeden Monat 45.500 € mehr.",
    inGame:
      "Unter „Eingreifen“ refinanzierst du den Bankkredit einer gekauften Firma, auch fällige Verkäuferdarlehen kann die Bank übernehmen. Bei gebrochenem Covenant verhandelt sie nicht.",
  },
  {
    id: "teaser",
    title: "Teaser",
    summary:
      "Der Teaser ist das erste Blatt, das mögliche Käufer sehen: ein anonymes Kurzprofil auf ein bis zwei Seiten, ohne den Namen des Verkäufers. Wer interessiert ist, unterschreibt eine Geheimhaltungsvereinbarung und bekommt erst dann das ausführliche Infomemo.",
    rule: "Mehr verraten bringt mehr Bieter und höhere Gebote, aber das Risiko, dass etwas durchsickert. Wesentliche Probleme gehören hinein: Was verschwiegen wird, findet die Due Diligence trotzdem.",
    example: "Ein Konzern verkauft eine Sparte mit 84 Mio. € Umsatz. Der Teaser nennt „Umsatz 80 bis 90 Mio. €“ statt der genauen Zahl und lässt den Namen des Konzerns weg.",
    inGame: "Bei großen Mandaten (Carve-outs ab Ruf 80 mit Family Office) wählst du in der Vorbereitung, welche Angaben in den Teaser kommen.",
  },
  {
    id: "batna",
    title: "BATNA und Verhandlungsmacht",
    summary:
      "BATNA heißt „Best Alternative to a Negotiated Agreement“: die beste Alternative, wenn die Verhandlung scheitert. Wer eine glaubwürdige Alternative hat, etwa einen zweiten Bieter, kann mehr fordern. Exklusivität gibt diese Macht für einen kleinen Aufschlag aus der Hand.",
    rule: "Je mehr ernsthafte Bieter noch am Tisch sitzen, desto stärker wirkt der Hinweis auf Konkurrenzgebote. Ein Earn-out hebt die Schlagzeile, nicht den sicheren Barpreis.",
    example: "Zwei Bieter liegen bei 68 und 74 Mio. €. Du nennst dem Zweiten das bessere Gebot, er legt auf 76 Mio. € nach.",
    inGame: "In großen Mandaten verhandelst du nach den ersten Geboten drei Runden mit vier Hebeln. Dein Erfolgshonorar steigt mit dem Preis.",
  },
  {
    id: "league_table",
    title: "League Table",
    summary:
      "Eine League Table ist die Rangliste der Berater: Wer hat im Jahr die meisten oder die größten Deals begleitet? Banken und Boutiquen werben damit, Mandanten schauen darauf.",
    rule: "Gezählt wird das Volumen (Summe der Unternehmenswerte) oder die Anzahl der Deals. Ein großer Deal bewegt das Volumen, viele kleine die Anzahl.",
    example: "Ein Haus berät zwölf Verkäufe mit zusammen 380 Mio. €. Ein anderes nur drei, darunter einen Carve-out über 250 Mio. €: nach Volumen liegt es fast gleichauf.",
    inGame: "Unter „Rangliste“ siehst du dich, die übrigen Häuser und deine Rivalen. Wer zum Jahresende unter den ersten fünf steht, bekommt mehr und größere Anfragen.",
  },
  {
    id: "bietgefecht",
    title: "Bietgefecht und Gewinnerfluch",
    summary:
      "Bieten zwei Käufer um dieselbe Firma, entscheidet nicht nur der Preis. Ein Inhaber im Mittelstand fragt auch: Was wird aus meinen Leuten, meinem Standort, meinem Namen? Wer dafür ein gutes Konzept hat, kann einen höheren Preis schlagen.",
    rule: "Gewinnerfluch: Wer im Bietgefecht gewinnt, hat oft zu viel bezahlt. Jeder Euro über dem fairen Wert senkt die Rendite. Aussteigen ist manchmal der beste Zug.",
    example: "Ein Fonds bietet 8,6 Mio. €, du 8,0 Mio. € und sicherst den Standort fünf Jahre. Dem Inhaber ist das 0,9 Mio. € wert: Du bekommst den Zuschlag.",
    inGame: "Ab Ruf 50 bieten drei Rivalen um Familienbetriebe mit. Du erhöhst, legst ein Nachfolge-Konzept vor oder steigst aus, höchstens drei Runden.",
  },
  {
    id: "bietstrategie",
    title: "Bietstrategie: Grenzpreis, Signale, keine Absprachen",
    summary:
      "Wer bietet, legt vorher seinen Grenzpreis fest: den höchsten Preis, bei dem sich der Kauf noch rechnet. Im Gefecht zählen dann Signale: Wird die Gegenseite nervös, ist sie nah an ihrer Grenze. Halten statt erhöhen zwingt sie, Farbe zu bekennen. Absprachen unter Bietern sind dagegen verboten.",
    rule: "Grenzpreis vorher festlegen und nie im Eifer überschreiten. Bieterabsprachen sind ein Kartell (§ 1 GWB) und kosten Bußgeld und Ruf.",
    example: "Dein Grenzpreis liegt bei 9 Mio. €. Der Rivale steht bei 8,6 Mio. € und telefoniert auffällig oft mit seiner Bank: Du hältst bei 8,8 Mio. € statt auf 9,2 Mio. € zu gehen, und er steigt aus.",
    inGame: "Im Bietgefecht siehst du das Signal des Rivalen und kannst dein Gebot halten. Ein Rivale ruft manchmal an und schlägt eine Absprache vor.",
  },
  {
    id: "krisenkommunikation",
    title: "Krisenkommunikation",
    summary:
      "In einer Krise entscheidet die erste Stunde. Wer schnell eindämmt, offen informiert und eine Person sprechen lässt, verliert weniger Kunden und Vertrauen als wer schweigt oder vertuscht. Bei Datenpannen gilt in der EU eine Meldefrist von 72 Stunden.",
    rule: "Erst eindämmen, dann informieren: Fakten, Verantwortung, nächster Schritt. Nie löschen, nie lügen, kein „Kein Kommentar“.",
    example: "Nach einem Hackerangriff gehen die Systeme vom Netz, die Polizei kommt, Kunden und Datenschutzbehörde erfahren es binnen 72 Stunden. Der Umsatz sinkt kaum, das Vertrauen steigt sogar.",
    inGame: "Gerät eine Portfoliofirma in eine Krise (Hackerangriff, Großkunde kündigt, Rückruf, Shitstorm, Schlüsselperson geht), entscheidest du in zwei Schritten oder gibst an deinen Operating Partner ab.",
  },
  {
    id: "pitch_bewertung",
    title: "Pitches bewerten",
    summary:
      "Ein guter Pitch klingt immer gut. Unterschiede zeigen sich bei konkreten Fragen: Wachstum, Kundenkonzentration, Reichweite des Geldes, Erfahrung im Team, Kündigungen, Wettbewerb, Anteile der Gründer und der größte Fehler bisher. Ausweichen ist ein Warnsignal.",
    rule: "Warnsignale: Marktgröße statt Zahlen, ein Kunde trägt die Firma, weniger als ein halbes Jahr Geld, „keine Konkurrenz“, kein Fehler. Stärken: ehrliche Zahlen, breite Kunden, erfahrenes Team.",
    example: "Gründerin A nennt 8 % Wachstum im Monat und drei Prozent Kündigungen im Jahr. Gründer B spricht vom Milliardenmarkt und sagt, Konkurrenz gebe es nicht. A ist das bessere Investment.",
    inGame: "Einmal im Quartal ist Pitch Day: Drei Gründer pitchen, du stellst jedem drei von acht Fragen und lädst höchstens eine Firma ein.",
  },
  {
    id: "ipo_zuteilung",
    title: "IPO-Zuteilung und Kurssprünge",
    summary:
      "Bei einem begehrten Börsengang ist das Buch überzeichnet: Es gibt mehr Nachfrage als Aktien. Die Banken teilen dann vor allem guten Kunden zu. Oft steigt der Kurs am ersten Tag, aber nicht immer. Springt ein Kurs nach Quartalszahlen, ist die Nachricht meist schon eingepreist.",
    rule: "Zuteilung nur über Kontakte und nur so viel, wie man verlieren kann. Nach einem Kurssprung hinterherkaufen ist Glücksspiel; Gewinne mitnehmen ist nie falsch.",
    example: "Du bekommst 50.000 € eines achtfach überzeichneten Börsengangs. Am ersten Handelstag +18 %: 9.000 € Gewinn vor Steuern. Beim nächsten Börsengang fällt der Kurs um 10 %.",
    inGame: "Manchmal ruft deine Bank mit einer IPO-Zuteilung an, oder Quartalszahlen lassen einen Kurs springen. Du entscheidest in einer Minute.",
  },
  {
    id: "wiederwahl",
    title: "Amtszeit und Wiederwahl im Aufsichtsrat",
    summary:
      "Aufsichtsräte werden von der Hauptversammlung für eine feste Amtszeit gewählt, meist bis zu fünf Jahre. Danach entscheiden die Aktionäre, ob sie weitermachen dürfen. Wer gute Entscheidungen trifft, Sitzungen nicht schwänzt und mit dem Gremium auskommt, wird meist wiedergewählt.",
    rule: "Mehr als eine Handvoll Mandate gleichzeitig gilt als zu viel: Wer überall sitzt, hat nirgends genug Zeit (Overboarding).",
    example: "Nach vier Jahren steht die Hauptversammlung an. Der Umsatz ist gewachsen, die Vorlagen waren gut entschieden: 85 % der Stimmen für die Wiederwahl.",
    inGame:
      "Jedes Konzernmandat läuft drei bis fünf Jahre. Auf der Konzernseite siehst du die Hauptversammlung und deine Aussicht auf die Wiederwahl. Rücktritt ist jederzeit möglich.",
  },
  {
    id: "aufsichtsratsvorsitz",
    title: "Vorsitz im Aufsichtsrat",
    summary:
      "Die oder der Vorsitzende leitet die Sitzungen, spricht für den Aufsichtsrat mit dem Vorstand und hat bei Stimmengleichheit oft eine zweite Stimme. Dafür gibt es deutlich mehr Vergütung und mehr Verantwortung.",
    rule: "Der Vorsitz ist das Gegenüber des Vorstandschefs: Vertrauen ja, Nähe nein.",
    example: "Ein Konzern zahlt einfachen Mitgliedern 60.000 € im Jahr, dem Vorsitz 105.000 €. Bei einer knappen Abstimmung gibt seine Stimme den Ausschlag.",
    inGame: "Bei einer Wiederwahl ab Ruf 82 und gutem Vertrauen im Gremium wählt der Aufsichtsrat dich zum Vorsitz: 1,75-fache Vergütung, deine Stimme zählt 1,5-fach.",
  },
  {
    id: "dd_ablauf",
    title: "Ablauf einer Due Diligence",
    summary:
      "Eine Due Diligence (DD) ist die gründliche Prüfung vor einem Kauf oder Einstieg. Sie folgt fast immer denselben Schritten: Vertraulichkeitsvereinbarung, Datenraum und Fragenliste, Finanzen, Steuern, Recht, Markt, Technik, dann der Bericht und der Vertrag beim Notar. Für jeden Schritt braucht es die richtigen Fachleute.",
    rule: "Jeder rote Punkt im Bericht hat drei Auswege: Preis senken, eine Garantie verlangen oder eine Bedingung vor dem Abschluss.",
    example: "Der Wirtschaftsprüfer findet 140.000 € Einmalumsatz. Statt 8,0 Mio. € bietest du 7,2 Mio. € und verlangst, dass die Code-Rechte vor dem Abschluss übertragen werden.",
    inGame:
      "Bei Startup-Angeboten und Übernahmen gehst du die Prüfung mit deiner CFO Marie Lenz durch. Wer fehlt, übersieht etwas, das nach dem Kauf teuer wird. Eine gründliche Prüfung verrät auch die Schmerzgrenze des Verkäufers.",
  },
  {
    id: "verhandlung_uebernahme",
    title: "Kaufpreisverhandlung und Schmerzgrenze",
    summary:
      "Bei einer Übernahme verhandeln Käufer und Inhaber nicht nur den Preis, sondern auch, wann und wie er gezahlt wird: sofort in bar, als Verkäuferdarlehen (der Inhaber leiht dir einen Teil) oder als Earn-out (ein Teil fließt nur, wenn die Firma ihre Ziele erreicht). Jeder Verkäufer hat eine Schmerzgrenze, unter der er nie verkauft.",
    rule: "Bargeld heute ist dem Verkäufer mehr wert als ein Versprechen für morgen. Wer mehr Earn-out will, muss beim Preis drauflegen. Zusagen wie eine Standortgarantie kosten wenig und sind dem Inhaber viel wert.",
    example:
      "Der Inhaber fordert 29,4 Mio. €. Du bietest 27,1 Mio. € mit 10 % Verkäuferdarlehen und Standortgarantie, er kontert mit 28,4 Mio. €. Ihr einigt euch bei 27,9 Mio. €.",
    inGame:
      "Am Verhandlungstisch legst du in Runden Angebote hin. Jede Runde kostet einen Tag. Gute Laune bringt eine Runde mehr, ein zu tiefes Angebot verärgert den Inhaber, bis er aufsteht.",
  },
  {
    id: "abgeltungsteuer",
    title: "Abgeltungsteuer",
    summary:
      "Auf Zinsen, Dividenden und Kursgewinne zahlst du in Deutschland pauschal 25 % Abgeltungsteuer plus 5,5 % Solidaritätszuschlag darauf, zusammen 26,375 %. Die Bank oder die ausschüttende Firma behält sie gleich ein und führt sie ab. Kursverluste landen im Verlusttopf und mindern spätere Gewinne.",
    rule: "Steuer = Gewinn × 26,375 %; der Sparer-Pauschbetrag von 1.000 € im Jahr spielt bei diesen Summen kaum eine Rolle",
    example: "Du verkaufst Aktien für 60.000 €, gekauft hattest du sie für 40.000 €. Die Bank behält 5.275 € ein, auf dein Konto kommen 54.725 €.",
    inGame: "Verkäufe im Depot, Depot-Ausschüttungen und Gewinnausschüttungen an dich privat werden sofort versteuert. Unter Steuern siehst du, was dieses Jahr schon einbehalten wurde.",
  },
  {
    id: "veraeusserungsgewinn",
    title: "Verkauf einer Beteiligung: Teileinkünfteverfahren",
    summary:
      "Hältst du privat mindestens 1 % an einer GmbH, ist das eine wesentliche Beteiligung (§ 17 EStG). Beim Verkauf sind 60 % des Gewinns zu deinem persönlichen Satz steuerpflichtig, bei hohen Einkünften rund 47,5 % mit Soli. Das sind effektiv gut 28 % des Gewinns. Die Steuer kommt nicht sofort, sondern mit dem Bescheid für das Verkaufsjahr.",
    rule: "Steuer ≈ (Erlös − Anschaffungskosten) × 60 % × 47,5 % ≈ 28,5 % des Gewinns. Unter 1 % gilt die Abgeltungsteuer.",
    example:
      "Du hast 150.000 € investiert und verkaufst für 1,15 Mio. €. Gewinn 1 Mio. €, davon 600.000 € steuerpflichtig: rund 285.000 € Steuer, fällig im Folgejahr. Wer das Geld vorher wieder investiert, hat ein Problem.",
    inGame: "Bei jedem Verkauf siehst du vor Steuer und nach Steuer. Leg die Steuer zurück: Reicht das Konto beim Bescheid nicht, laufen Säumniszuschläge.",
  },
  {
    id: "holdingprivileg",
    title: "Holdingprivileg (§ 8b KStG)",
    summary:
      "Gehören deine Anteile einer eigenen GmbH, einer Holding, sind Veräußerungsgewinne zu 95 % steuerfrei. Nur 5 % gelten als nicht abziehbare Kosten und werden mit Körperschaft- und Gewerbesteuer (rund 30 %) belastet. Dividenden sind ebenso begünstigt, aber nur ab 10 % Beteiligung. Erst wenn die Holding an dich ausschüttet, fällt die Abgeltungsteuer an.",
    rule: "Steuer in der Holding ≈ Gewinn × 5 % × 30 % ≈ 1,5 %. Ausschüttung an dich: 26,375 % auf den ausgeschütteten Gewinn; deine Einlagen kommen steuerfrei zurück.",
    example:
      "Gewinn 1 Mio. €: privat rund 285.000 € Steuer, in der Holding rund 15.000 €. Die Holding kauft mit 985.000 € die nächste Firma. Den Vorteil hast du, solange das Geld in der Holding arbeitet.",
    inGame: "Unter Holding › Struktur gründest du Holdings (25.000 € Stammkapital, 2.500 € Notar), hängst Firmen um und bestimmst, welche Holding neue Beteiligungen kauft.",
  },
  {
    id: "einbringung",
    title: "Einbringung und Sperrfrist",
    summary:
      "Private Anteile kannst du zum Buchwert in deine Holding einbringen: Heute fällt keine Steuer an. Damit niemand kurz vor dem Verkauf umhängt, gilt eine Sperrfrist von sieben Jahren (§ 22 UmwStG). Verkauft die Holding vorher, wird der Wertzuwachs bis zur Einbringung nachträglich privat versteuert, für jedes volle Jahr ein Siebtel weniger.",
    rule: "Einbringungsgewinn = (Wert bei Einbringung − Anschaffungskosten) × (7 − volle Jahre) ÷ 7, privat nach dem Teileinkünfteverfahren",
    example:
      "Eingebracht bei 800.000 € Wert, gekauft für 200.000 €. Verkauf nach drei Jahren: 600.000 € × 4/7 ≈ 343.000 € werden privat versteuert, der Rest des Gewinns nach § 8b.",
    inGame: "Früh umhängen lohnt sich: Dann ist der eingefrorene Wertzuwachs klein. Was die Holding selbst kauft, hat keine Sperrfrist.",
  },
  {
    id: "steuertermine",
    title: "Steuertermine, Bescheid und Zuschläge",
    summary:
      "Vorauszahlungen sind am 10. März, 10. Juni, 10. September und 10. Dezember fällig, je ein Viertel der Steuer aus dem letzten Bescheid. Die Erklärung für ein Jahr ist bis 31. Juli des Folgejahres fällig. Danach kommt der Bescheid: Nachzahlung binnen eines Monats oder Erstattung. Wer zu spät zahlt, zahlt Säumniszuschläge, wer zu spät erklärt, einen Verspätungszuschlag.",
    rule: "Säumniszuschlag: 1 % je angefangenem Monat auf den Rückstand. Verspätungszuschlag: 0,25 % der Steuer je angefangenem Monat, mindestens 25 €.",
    example:
      "40.000 € Nachzahlung, drei Monate nicht bezahlt: 1.200 € Säumniszuschläge. Eine Steuerberatung gibt rechtzeitig ab, passt die Vorauszahlungen an und findet Gestaltungen, die die Last senken.",
    inGame: "Unter Steuern siehst du Termine, offene Beträge und Zuschläge. Die Erklärung machst du selbst (zwei Tage) oder deine Steuerberatung aus dem Netzwerk (Honorar).",
  },
  {
    id: "familienholding",
    title: "Familienholding: Geld arbeiten lassen statt ausschütten",
    summary:
      "Eine Familienholding steht oben in der Struktur und hält deine anderen Holdings. Schütten die an sie aus, sind 95 % steuerfrei (§ 8b KStG, ab 10 % Beteiligung), es bleiben rund 1,5 % Steuer. In der Familienholding legst du das Geld an: Immobilien, Depot, neue Beteiligungen. Ihre laufenden Erträge kosten rund 30 % (Körperschaft- und Gewerbesteuer), bei reiner Grundstücks- und Kapitalverwaltung ohne Gewerbesteuer rund 16 % (erweiterte Kürzung). Privat kostet erst die Ausschüttung an dich 26,375 %.",
    rule: "Thesaurieren: rund 30 % (oder 16 %) in der Holding, später 26,375 % beim Ausschütten. Sofort privat: 26,375 % auf die Ausschüttung, danach Abgeltungsteuer auf jeden Ertrag. Immobilien privat sind nach zehn Jahren steuerfrei verkauft, in der Holding nie.",
    example:
      "Die Mittelstand Holding hat 70 Mio. € Gewinn aus Firmenverkäufen. Direkt an dich: rund 18,5 Mio. € Steuer. An die Familienholding: rund 1 Mio. €, 69 Mio. € kaufen dort Mietshäuser. Brauchst du das Geld privat, etwa für eine Villa, schüttest du später nur so viel aus, wie du brauchst.",
    inGame: "Unter Holding › Struktur gründest du eine Familienholding, hängst die anderen darunter und schüttest an sie aus. Immobilien kaufst du dann mit der Holding als Käuferin.",
  },
  {
    id: "vga",
    title: "Dienstwagen und verdeckte Gewinnausschüttung",
    summary:
      "Bezahlt deine Holding etwas, das du privat nutzt, gilt das als verdeckte Gewinnausschüttung (vGA): Die Holding darf es nicht als Kosten abziehen, und du versteuerst es wie eine Ausschüttung. Erlaubt ist der Dienstwagen, dessen Privatnutzung du jeden Monat mit 1 % des Listenpreises versteuerst. Jet, Yacht oder Villa gehen nur für den nachweisbar betrieblich genutzten Teil durch.",
    rule: "Dienstwagen: 1 % des Listenpreises im Monat als Einkommen. vGA bei einer Prüfung: Körperschaft- und Gewerbesteuer der Holding plus Abgeltungsteuer bei dir, zusammen rund 56 %, dazu Zinsen.",
    example:
      "Ein Sportwagen für 160.000 € als Dienstwagen: 1.600 € im Monat zusätzliches Einkommen, rund 760 € Steuer. Eine Yacht für 8 Mio. € über die Holding, nur privat genutzt: Jedes Jahr rund 960.000 € vGA. Nach drei Jahren findet die Prüfung 2,9 Mio. € und will rund 1,6 Mio. € plus Zinsen.",
    inGame: "Im Fuhrpark und beim Immobilienkauf wählst du, wer zahlt. Die Betriebsprüfung kommt alle paar Jahre, eher, wenn viel Luxus in der Holding steckt.",
  },
  {
    id: "wegzugsteuer",
    title: "Wegzugsteuer (§ 6 AStG)",
    summary:
      "Wer Deutschland verlässt und mindestens 1 % an einer Kapitalgesellschaft hält, etwa an der eigenen Holding, wird besteuert, als hätte er die Anteile am Tag des Wegzugs verkauft. Die stillen Reserven kosten nach dem Teileinkünfteverfahren rund 28,5 %, zahlbar in sieben Jahresraten. Danach gelten die Regeln des neuen Landes und das Doppelbesteuerungsabkommen.",
    rule: "Wegzugsteuer ≈ (Wert der Anteile − Anschaffungskosten) × 60 % × 47,5 %. Schweiz: 15 % Quellensteuer auf deutsche Dividenden. Dubai: kein Abkommen, deutsche Dividenden kosten weiter 26,375 %.",
    example:
      "Holding wert 80 Mio. €, eingelegt 26 Mio. €: 54 Mio. € stille Reserven, rund 15,4 Mio. € Wegzugsteuer, 2,2 Mio. € im Jahr. Wer danach 60 Mio. € ausschüttet, spart in Zug rund 6,8 Mio. € gegenüber Deutschland.",
    inGame: "Unter Holding › Struktur: einmalige Entscheidung mit Erklärkarte. Danach fehlen dir jeden Monat zwei Tage, und dein Netzwerk kühlt ab.",
  },
  {
    id: "hinzurechnung",
    title: "Auslandsholding und Hinzurechnungsbesteuerung",
    summary:
      "Eine Holding in Luxemburg zahlt dort rund 25 % auf ihre Erträge. Hat sie keine echte Substanz, also kein eigenes Büro und keinen Geschäftsführer vor Ort, rechnet das deutsche Finanzamt ihre passiven Erträge (Zinsen, Mieten, Kursgewinne) dir privat zu und besteuert sie mit deinem persönlichen Satz, die Steuer in Luxemburg wird angerechnet. Briefkastenfirmen lohnen sich also nicht.",
    rule: "Ohne Substanz: passive Erträge × 47,5 % (abzüglich Luxemburger Steuer). Mit Substanz: rund 25 % statt rund 30 % in Deutschland, dafür Büro und Geschäftsführer.",
    example: "Eine Luxemburger Holding mit 60 Mio. € im Depot verdient 3 Mio. € im Jahr. Mit Substanz spart sie gut 140.000 € gegenüber Deutschland, ihr Büro kostet 180.000 €. Richtig rechnet es sich erst nach einem Wegzug nach Dubai: Ausschüttungen aus Luxemburg sind dort steuerfrei.",
    inGame: "Unter Holding › Struktur gründest du eine Luxemburger Holding. Auf der Europakarte entscheidest du, wer sie dort führt, und fährst zu Versammlungen und Prüfungen.",
  },
  {
    id: "ankermieter",
    title: "Ankermieter und WALT",
    summary:
      "Große Gewerbeobjekte leben von wenigen großen Mietern. Der Ankermieter trägt oft mehr als die Hälfte der Miete. Wie lange die Verträge im Schnitt noch laufen, heißt WALT (gewichtete Restlaufzeit). Je kürzer der WALT und je schwächer die Bonität des Mieters, desto mehr rechnet ein Käufer vom Wert ab.",
    rule: "WALT = Σ (Restlaufzeit × Jahresmiete) ÷ Σ Jahresmiete. Zinsdeckung (ICR) = Miete nach Kosten ÷ Zinsen; die Bank verlangt meist mindestens 1,3 bis 2.",
    example:
      "Ein Büroturm für 120 Mio. € bringt 6 Mio. € Miete, 60 % davon zahlt eine Bank bis in zwei Jahren. Zieht sie aus, fehlen 3,6 Mio. € im Jahr, ein Makler kostet drei Monatsmieten und der Neue will sechs Monate mietfrei. Mit 70 Mio. € Kredit zu 4,5 % fällt die Zinsdeckung von 1,7 auf 0,6: Die Bank verlangt Geld.",
    inGame:
      "Im Immobilienmarkt erscheinen ab 20 Mio. € Vermögen oder mit Family Office Logistikparks, Bürotürme, Hotels, Shoppingcenter und Stadtquartiere. Im Bestand siehst du Ankermieter, Bonität und Restlaufzeit; bei Leerstand hilft ein Makler oder ein Umbau.",
  },
  {
    id: "infrastruktur",
    title: "Infrastruktur als Anlage",
    summary:
      "Windparks, Solarparks und Rechenzentren bringen lange, planbare Erträge aus Einspeisevergütung oder Mietverträgen. Sie schwanken weniger als Aktien, sind aber nicht risikolos: Wind- und Sonnenjahre, Strompreis, Technikausfälle und große Kunden bewegen den Ertrag, und die Anlagen altern.",
    rule: "Gesamtrendite ≈ Ausschüttungsrendite + Indexierung − Wertverlust durch Alterung. Realistisch: 5 bis 8 % im Jahr vor Steuern.",
    example:
      "Ein Windpark für 40 Mio. € schüttet bei normalem Wind 8 % aus, 3,2 Mio. €. In einem schwachen Windjahr sind es 2,7 Mio. €. Der Wert sinkt jedes Jahr um etwa 1,5 %, weil die Restlaufzeit kürzer wird: Unterm Strich bleiben rund 6,5 %.",
    inGame:
      "Unter Anlagen kaufst du Beteiligungen ab 10 Mio. €, privat oder über eine Holding. Privat sind die Erträge gewerblich: Nach Abschreibung zahlst du den persönlichen Satz. In einer Holding endet damit die erweiterte Kürzung für Mieten.",
  },
  {
    id: "private_credit",
    title: "Private Credit",
    summary:
      "Statt einer Bank leihst du einer Firma oder einem Projektentwickler direkt Geld, gegen Zins und Sicherheit. Der Zins ist höher als bei Anleihen, weil das Darlehen nicht handelbar ist und Ausfälle vorkommen. Fällt ein Kreditnehmer aus, wird die Sicherheit verwertet; was sie bringt, hängt von ihrer Art ab.",
    rule: "Erwarteter Verlust im Jahr = Ausfallwahrscheinlichkeit × (1 − Verwertungsquote). Nettorendite ≈ Zins − erwarteter Verlust.",
    example:
      "10 Mio. € zu 11 % an einen Maschinenbauer mit Bonität D: 8 % Ausfallrisiko im Jahr, die Maschinen bringen bei Verwertung etwa 50 %. Erwarteter Verlust 4 %, netto bleiben rund 7 %, vor Steuer. Ein solides A-Darlehen mit Grundschuld bringt 7,5 % fast ohne Verlust.",
    inGame:
      "Unter Anlagen vergibst du Darlehen von 2 bis 50 Mio. € mit Laufzeit, Zins und Sicherheit. Privat kostet der Zins Abgeltungsteuer, in der Holding Körperschaft- und Gewerbesteuer. Verluste mindern die Steuer. In Krisen fallen mehr Kredite aus.",
  },
  {
    id: "club_deal",
    title: "Konsortium und Club Deal",
    summary:
      "Große Übernahmen ab 100 Mio. € stemmt selten ein Käufer allein. Mehrere Investoren legen ihr Eigenkapital zusammen, eine Bank leiht den Rest. Der Lead führt die Verhandlung, stellt den Aufsichtsrat und bekommt Gebühren; Co-Investoren zahlen ihren Anteil und reden weniger mit.",
    rule: "Erlös und Nachschüsse laufen nach Anteil. Der Lead bekommt beim Abschluss rund 1 % des Kaufpreises und laufend eine kleine Monitoring-Gebühr.",
    example:
      "Kaufpreis 400 Mio. €, davon 220 Mio. € Bankkredit. Du nimmst 30 % des Eigenkapitals: rund 55 Mio. €. Verkauft das Konsortium nach fünf Jahren für 650 Mio. € und sind noch 150 Mio. € Schulden offen, gehen dir 30 % von rund 490 Mio. €.",
    inGame:
      "Ab Ruf 75 und 25 Mio. € Vermögen schicken dir Banken und Fonds Teaser für Konsortien. Unter Nachfolge › Konsortien wählst du Rolle und Anteil, prüfst, verhandelst und entscheidest im Beirat mit.",
  },
  {
    id: "meldeschwellen",
    title: "Meldeschwellen (WpHG)",
    summary:
      "Wer Aktien einer börsennotierten Firma kauft, muss melden, sobald sein Anteil 3, 5, 10, 15, 20, 25, 30 oder 50 % über- oder unterschreitet. Die Meldung ist öffentlich: Der Markt sieht, dass jemand einsteigt, und der Kurs reagiert.",
    rule: "Jede überschrittene Schwelle wird veröffentlicht. Großes Kaufvolumen treibt den Kurs gegen dich.",
    example:
      "Du hältst 4,8 % an einer Firma mit 600 Mio. € Börsenwert und kaufst für 2 Mio. € nach. Damit überschreitest du 5 %, die Meldung erscheint, der Kurs steigt um rund 1,5 %. Der Rest deines Pakets wird teurer.",
    inGame:
      "An der Börse unter Strategische Beteiligungen. Pro Monat kannst du nur einen Teil des Handelsvolumens kaufen, jeder Kauf hebt den Kurs.",
  },
  {
    id: "pflichtangebot",
    title: "Pflichtangebot (WpÜG)",
    summary:
      "Wer 30 % der Stimmrechte erreicht, hat die Kontrolle und muss allen anderen Aktionären ein Angebot machen. Der Preis darf nicht unter dem Durchschnittskurs der letzten drei Monate und nicht unter dem höchsten Preis liegen, den der Bieter zuletzt selbst gezahlt hat.",
    rule: "Unter 30 % bleiben oder ein Übernahmeangebot mit Prämie machen und genug Geld für alle Aktien nachweisen.",
    example:
      "Eine Firma ist an der Börse 900 Mio. € wert, du hältst 22 %. Ein Angebot mit 20 % Prämie kostet für die restlichen 78 % bis zu 840 Mio. €. Nimmt nur die Hälfte an, zahlst du rund 420 Mio. € und hältst 61 %.",
    inGame:
      "An der Börse: Über 29,9 % kaufst du nicht, solange du kein Angebot machst. Ab 20 % kannst du ein Übernahmeangebot mit Prämie abgeben; es läuft bis zum Monatsende.",
  },
  {
    id: "hauptversammlung",
    title: "Hauptversammlung",
    summary:
      "Einmal im Jahr stimmen die Aktionäre über Dividende, Entlastung von Vorstand und Aufsichtsrat und manchmal über Strategie oder Wahlen ab. Weil oft nur gut die Hälfte des Kapitals anwesend ist, reicht ein Paket von 20 bis 25 % häufig, um Abstimmungen zu kippen. Ab 25 % hast du eine Sperrminorität.",
    rule: "Deine Stimmen zählen gegen das anwesende Kapital, nicht gegen alle Aktien.",
    example:
      "Bei 55 % Präsenz macht ein Paket von 15 % schon gut ein Viertel der Stimmen aus. Stimmen 40 % der übrigen Anwesenden mit dir, hast du die Mehrheit.",
    inGame:
      "Die Einladung kommt einen Monat vor der Hauptversammlung per Post. Abstimmen kannst du an der Börse bei der Beteiligung, ab 15 % auch einen Aufsichtsratssitz beantragen.",
  },
  {
    id: "korruption",
    title: "Korruption: Bestechung und Bestechlichkeit",
    summary:
      "Wer als Gremiumsmitglied oder Angestellter Geld dafür nimmt, jemanden zu bevorzugen, macht sich strafbar (§ 299 StGB); bei Amtsträgern gelten §§ 331 ff. StGB, für beide Seiten. Neben Haft- oder Geldstrafe schöpft der Staat den Vorteil ab, und gegen die Firma kann eine Verbandsgeldbuße fallen (§ 30 OWiG).",
    rule: "Strafbar ist schon das Versprechen. Aufgedeckt wird Korruption meist durch Hinweisgeber, Steuerprüfungen und Medien, oft Jahre später.",
    example: "Ein Lieferant zahlt einem Beirat 80.000 € „Beraterhonorar“ für eine Zustimmung. Eine Mitarbeiterin meldet die Zahlung über das Hinweisgebersystem; Durchsuchung, Abschöpfung der 80.000 €, Geldstrafe, Abberufung.",
    inGame:
      "Angebote der Grauzone kommen per Post und stehen in der Akte. Wer annimmt, bekommt sofort Geld und hinterlässt eine Spur. Fliegt es auf: Bußgeld das Zwei- bis Fünffache, Ruf weg, Mandate weg, eine Sperre für Gremien.",
  },
  {
    id: "insiderhandel",
    title: "Insiderhandel",
    summary:
      "Wer mit Wissen, das der Markt noch nicht hat, Aktien kauft oder verkauft, handelt verboten (Art. 14 Marktmissbrauchsverordnung, MAR). Aufsichtsräte sind typische Insider: Sie kennen Übernahmen und Zahlen vor der Pflichtmitteilung (Ad-hoc).",
    rule: "Die BaFin wertet jedes Geschäft aus. Große Käufe kurz vor einer Meldung fallen fast immer auf.",
    example: "Ein Aufsichtsrat kauft drei Tage vor dem Übernahmeangebot für 400.000 € Aktien. Die Marktüberwachung meldet den Kauf, die Staatsanwaltschaft ermittelt; der Gewinn wird eingezogen, dazu Strafe.",
    inGame: "Mit einem Aufsichtsratsmandat kommen Insider-Angebote. Ein großer Kauf bringt viermal so viel und fällt viel eher auf.",
  },
  {
    id: "steuerhinterziehung",
    title: "Steuerhinterziehung und Selbstanzeige",
    summary:
      "Erträge zu verschweigen ist Steuerhinterziehung (§ 370 AO). Briefkastenfirmen ohne Substanz helfen nicht: Banken melden Konten automatisch ins Wohnsitzland, und Datenlecks tauchen immer wieder auf. Wer sich selbst anzeigt, bevor die Ermittler da sind, bleibt straffrei (§ 371 AO), zahlt aber nach, mit Zinsen und ab 25.000 € einem Zuschlag (§ 398a AO).",
    rule: "Je länger es läuft, desto größer die Summe und desto wahrscheinlicher die Entdeckung. Nach der Durchsuchung ist die Selbstanzeige gesperrt.",
    example: "300.000 € Steuer verschwiegen. Selbstanzeige: Nachzahlung, 6 % Zinsen im Jahr, 10 % Zuschlag, keine Strafe. Entdeckt: Nachzahlung plus Strafe, oft mehr als das Doppelte.",
    inGame: "In der Akte kannst du eine Offshore-Gesellschaft gründen. Sie spart jedes Jahr Steuern, die Spur wächst jedes Jahr. Die Selbstanzeige ist der Ausweg, solange kein Verfahren läuft.",
  },
  {
    id: "bilanzdelikte",
    title: "Bilanzkosmetik und Garantien",
    summary:
      "Wer Zahlen vor einem Verkauf schönt, haftet gleich doppelt: zivil aus den Garantien im Kaufvertrag (Rückzahlung und Schadenersatz) und strafrechtlich wegen Betrugs und unrichtiger Darstellung (§ 263 StGB, § 331 HGB). Käufer prüfen nach dem Closing gründlich, weil sie nur dann Ansprüche haben.",
    rule: "Ein höherer Preis heute ist ein Kredit auf die Ehrlichkeit von morgen.",
    example: "Ein Verkäufer zeigt 1,2 Mio. € EBITDA statt 1,0 Mio. € und erzielt 1,6 Mio. € mehr. Ein Jahr später findet der Käufer die Lücke: Rückzahlung, Schadenersatz, Strafanzeige.",
    inGame: "Läuft ein Verkauf einer Firma, die dir mehrheitlich gehört, kann dein Finanzchef „freundlichere“ Zahlen anbieten. Der Käufer prüft danach drei Jahre lang.",
  },
  {
    id: "compliance",
    title: "Compliance und Kooperation",
    summary:
      "Eine Compliance-Abteilung sorgt dafür, dass Regeln in der Gruppe eingehalten werden: Richtlinien, Schulungen, ein Hinweisgebersystem (Pflicht ab 50 Mitarbeitenden), Prüfung von Zahlungen. Wer Aufsicht unterlässt, haftet selbst (§ 130 OWiG). Kommt es doch zu einem Verfahren, senken ein gutes System und Kooperation mit den Behörden die Geldbuße deutlich.",
    rule: "Bußgelder bemessen sich am Vorteil: Er wird abgeschöpft, dazu kommt die Ahndung. Kooperation senkt den zweiten Teil.",
    example: "Zwei Firmen, derselbe Verstoß: Die eine hat ein System und arbeitet mit, sie zahlt 2,5-mal den Vorteil. Die andere mauert, sie zahlt 4-mal.",
    inGame: "In der Akte baust du eine Compliance-Abteilung auf. Sie kostet jeden Monat, fängt die Hälfte der Grauzonen-Angebote und jede Bilanzkosmetik ab und senkt in einem Verfahren Bußgeld und Sperre.",
  },
];

/** Order in which "Weiterbildung" unlocks cards. */
export const CURRICULUM = [
  "runway",
  "unit_economics",
  "verwaesserung",
  "bewertung",
  "due_diligence",
  "governance",
  "fixkosten",
  "preiselastizitaet",
  "klumpenrisiko",
  "working_capital",
  "leverage",
  "erwartungswert",
  "opportunitaetskosten",
  "esop",
  "pmf",
  "burggraben",
  "schluesselpersonen",
  "pre_post_money",
  "pro_rata",
  "stimmrechte",
  "covenants",
  "budgetdeckel",
  "pilotprojekt",
  "stage_gate",
  "zustimmungsvorbehalt",
  "stellenplan",
  "reporting",
  "kreditrahmen",
  "mindestkasse",
  "margenuntergrenze",
  "garantien",
  "down_round",
  "hypergrowth",
  "engpass",
  "talente",
  "grosse_haeuser",
  "streubesitz",
  "index",
  "gipfel",
  "mondprojekt",
  "ehemalige",
  "hotelbetrieb",
  "eigenes_haus",
  "hotelmarke",
  "hotelsteuer",
  "betrieb_und_haus",
  "bauland",
  "baurecht",
  "baukredit",
  "secondary_buyout",
  "minderheitsfonds",
  "carve_out",
  "take_private",
  "kundenstimmen",
  "krise",
  "dachmarke",
  "grosse_krise",
  "blase",
  "vorstand",
  "aktivist",
  "secondary",
  "netzwerk",
  "reziprozitaet",
  "warm_intro",
  "deal_sourcing",
  "liquiditaet",
  "diversifikation",
  "dividendenrendite",
  "liquidationspraeferenz",
  "carry",
  "aufsichtsrat",
  "kapitalallokation",
  "lbo",
  "ausschuettung",
  "fonds",
  "ipo",
  "ebitda_multiple",
  "dd_bausteine",
  "quality_of_earnings",
  "garantien_wi",
  "bieterverfahren",
  "verkaeuferdarlehen",
  "earn_out",
  "covenant",
  "search_fund",
  "multiple_arbitrage",
  "pmi",
  "verschmelzung",
  "berater_mna",
  "netzwerk_events",
  "dpi_tvpi",
  "hurdle",
  "catch_up",
  "lpac",
  "co_invest",
  "fruehphase",
  "venture_studio",
  "venture_path",
  "unicorn",
  "meilensteine",
  "rule_of_40",
  "runden_kriterien",
  "wachstumshebel",
  "term_sheet",
  "spaete_runden",
  "bridge",
  "crossover",
  "lockup",
  "operating_partner",
  "zwischenholding",
  "passung",
  "vetorecht",
  "mitverkaufspflicht",
  "mietrendite",
  "zinsbindung",
  "beleihungsauslauf",
  "aum",
  "gemeinnuetzigkeit",
  "family_governance",
  "werttreiber",
  "ltm_ebitda",
  "interim_management",
  "refinanzierung",
  "teaser",
  "batna",
  "league_table",
  "bietgefecht",
  "bietstrategie",
  "krisenkommunikation",
  "pitch_bewertung",
  "ipo_zuteilung",
  "wiederwahl",
  "aufsichtsratsvorsitz",
  "dd_ablauf",
  "verhandlung_uebernahme",
  "abgeltungsteuer",
  "veraeusserungsgewinn",
  "steuertermine",
  "holdingprivileg",
  "einbringung",
  "familienholding",
  "vga",
  "wegzugsteuer",
  "hinzurechnung",
  "ankermieter",
  "infrastruktur",
  "private_credit",
  "club_deal",
  "absicherung",
  "lombardkredit",
  "eigene_ki",
  "meldeschwellen",
  "pflichtangebot",
  "hauptversammlung",
  "korruption",
  "insiderhandel",
  "steuerhinterziehung",
  "bilanzdelikte",
  "compliance",
];

export function lessonOf(id: string): Lesson {
  const lesson = LESSONS.find((l) => l.id === id);
  if (!lesson) throw new Error(`Unknown lesson ${id}`);
  return lesson;
}
