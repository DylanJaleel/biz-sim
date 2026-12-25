import type { MarktView } from "@/lib/game/markt";
import { eur, pct } from "@/components/game/format";

// Wie voll der Markt einer Firma ist: warum sie langsamer wird und was die Decke hebt.

export function Markt({ view, revenue, growth }: { view: MarktView; revenue: number; growth: number }) {
  const voll = Math.round(view.voll * 100);
  const ganz = view.voll >= 1;
  // Eine Schätzung, keine Buchhaltung: zwei Stellen reichen.
  const stelle = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, view.decke))) - 1));
  const decke = Math.round(view.decke / stelle) * stelle;
  // Solange viel Platz ist, reicht ein Satz: Der Markt ist dann nicht das Thema.
  if (view.voll < 0.4) {
    return (
      <p className="small muted markt__satz">
        Der Markt bremst nicht: erst {Math.max(1, voll)} % genutzt, Platz bis etwa {eur(decke)} Umsatz im Monat.
      </p>
    );
  }
  return (
    <div className={`markt${view.eng ? " markt--eng" : ""}`}>
      <h3 className="venture__sub">{ganz ? "Der Markt ist ausgeschöpft" : view.eng ? "Der Markt wird eng" : "Im Markt ist noch Platz"}</h3>
      <div className="markt__balken" role="img" aria-label={`${voll} % des erreichbaren Marktes`}>
        <span style={{ width: `${Math.max(2, voll)}%` }} />
      </div>
      <p className="markt__zahlen">
        <span>
          Heute <b>{eur(revenue)}</b> im Monat
        </span>
        <span>
          Decke bei etwa <b>{eur(decke)}</b>
        </span>
      </p>
      <p className="small muted">
        {ganz
          ? "Mehr gibt der heutige Markt nicht her, der Umsatz bröckelt eher. Ein neues Land, ein neues Produkt oder ein Zukauf hebt die Decke auf Dauer."
          : view.eng
            ? `Das Wachstum läuft von ${pct(growth)} auf etwa ${pct(Math.max(0, view.trend))} im Monat zu. Ein neues Land, ein neues Produkt oder ein Zukauf hebt die Decke auf Dauer.`
            : "Je voller der Markt, desto langsamer wächst die Firma. Produkt, Marktstärke, Vorsprung und Führung bestimmen, wie hoch die Decke liegt."}
        {view.raum > 1.05 ? ` Bisher habt ihr den Markt auf das ${view.raum.toLocaleString("de-DE", { maximumFractionDigits: 1 })}-Fache vergrößert.` : ""}
      </p>
    </div>
  );
}
