import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct, signed } from "@/components/game/format";
import type { teilWege } from "@/lib/game/boersengang";
import { monthLabel } from "@/lib/game/config";
import type { NotiertView } from "@/lib/game/notiert";

// Eine Firma an der Börse, die dir weiter gehört: Kurs, was die Börse als Nächstes sehen will,
// Ausblick, neue Aktien und die Antwort an unzufriedene Aktionäre.

const zahl = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 1 });

function Kursbild({ werte }: { werte: number[] }) {
  const min = Math.min(...werte);
  const max = Math.max(...werte);
  const y = (v: number) => 56 - ((v - min) / Math.max(1, max - min)) * 48;
  const x = (i: number) => (i / Math.max(1, werte.length - 1)) * 300;
  const linie = werte.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <svg className="notiert__bild" viewBox="0 0 300 64" preserveAspectRatio="none" role="img" aria-label={`Börsenwert von ${eur(werte[0]!)} auf ${eur(werte.at(-1)!)}`}>
      <path d={`${linie} L300 64 L0 64 Z`} fill="var(--accent-soft)" />
      <path d={linie} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Notiert({ view: v, name, stake, startupId, revision, daysLeft }: { view: NotiertView; name: string; stake: number; startupId: string; revision: number; daysLeft: number }) {
  const seitStart = v.kurs / v.start - 1;
  return (
    <section className="panel notiert" aria-labelledby="notiert-title" data-pane="anteile">
      <h2 id="notiert-title" className="panel__title">
        {name} an der Börse
      </h2>
      <div className="notiert__kopf">
        <div>
          <strong>{eur(v.kurs)}</strong>
          <span className={seitStart >= 0 ? "pos" : "neg"}>{signed(seitStart * 100, " %")} seit dem Börsengang</span>
          <small>
            Dein Anteil von {zahl(stake)} % ist {eur((v.kurs * stake) / 100)} wert und zählt voll. {zahl(v.frei)} % der Aktien werden frei gehandelt.
          </small>
        </div>
        <Kursbild werte={v.verlauf} />
      </div>

      {v.aktivist && (
        <div className="hype hype--aus">
          <h3>Der Falkenstein Aktionärsfonds stellt Forderungen</h3>
          <p>Zwei schwache Quartale hintereinander. Antworte bis Ende {monthLabel(v.aktivist.bis)}, sonst kommt es zur Abstimmung über die Führung.</p>
          <ul className="mna-cards">
            {v.aktivist.options.map((o) => (
              <li key={o.id} className="mna-card">
                <b>{o.label}</b>
                <span className="muted">{o.text}</span>
                {o.zusatz && <small>{o.sperre ?? o.zusatz}</small>}
                <ActionButton action={{ type: "notiert", startupId, move: "aktivist", wahl: o.id }} revision={revision} days={1} size="sm" disabled={daysLeft < 1 || Boolean(o.sperre)}>
                  So antworten
                </ActionButton>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3>Nächste Quartalszahlen im {monthLabel(v.zahlen)}</h3>
      <p className="small">
        Die Börse erwartet dann <b>{eur(v.soll)}</b> Umsatz im Monat, heute sind es {eur(v.heute)}.
        {v.letzte && ` Zuletzt waren es ${eur(v.letzte.ist)} bei erwarteten ${eur(v.letzte.soll)}, der Kurs ${v.letzte.gut ? "stieg" : "fiel"} um ${pct(Math.abs(v.letzte.effekt), 0)}.`}
      </p>
      <ul className="teil__wahl" aria-label="Ausblick">
        {v.wahl.map((o) => (
          <li key={o.id} className={o.id === v.ausblick ? "is-gewaehlt" : undefined}>
            <span>{o.label}</span>
            <b>{eur(o.soll)}</b>
            <small>{o.text}</small>
            {o.id === v.ausblick ? (
              <em>Dein Ausblick</em>
            ) : (
              !v.fest && (
                <ActionButton action={{ type: "notiert", startupId, move: "ausblick", wahl: o.id }} revision={revision} size="sm">
                  Kurs heute {signed(o.sofort * 100, " %")}
                </ActionButton>
              )
            )}
          </li>
        ))}
      </ul>
      {v.fest && <p className="muted small">{v.fest}</p>}

      <h3>Neue Aktien ausgeben</h3>
      <p className="small">
        Zehn Prozent neue Aktien bringen der Firma etwa <b>{eur(v.kapital.geld)}</b>, zum Beispiel für ein neues Land oder einen großen Zukauf. Dein Anteil sinkt von {zahl(stake)} auf {zahl(v.kapital.anteil)} %.
      </p>
      {v.kapital.sperre ? (
        <p className="muted small">{v.kapital.sperre}</p>
      ) : (
        <ActionButton action={{ type: "notiert", startupId, move: "kapital" }} revision={revision} days={1} size="sm" disabled={daysLeft < 1}>
          Kapitalerhöhung starten
        </ActionButton>
      )}
    </section>
  );
}

/** Beim Angebot der Banken: nur einen Teil an die Börse bringen. */
export function TeilBoerse({ wege, startupId, revision, daysLeft }: { wege: ReturnType<typeof teilWege>; startupId: string; revision: number; daysLeft: number }) {
  return (
    <section className="panel" aria-labelledby="teil-title">
      <h2 id="teil-title" className="panel__title">
        Oder nur einen Teil abgeben und dabeibleiben
      </h2>
      <ul className="teil__wahl">
        {wege.map((w) => (
          <li key={w.id}>
            <span>{w.label}</span>
            <b>{eur(w.dir > 0 ? w.dir : w.firma)}</b>
            <small>{w.dir > 0 ? `für dich vor Steuern, dazu ${eur(w.firma)} für die Firma` : "für die Firma, du verkaufst nichts"}</small>
            <small>
              {w.text} Dir bleiben {zahl(w.bleibt)} %.
            </small>
            <ActionButton action={{ type: "boersengang", startupId, move: "teil", wahl: w.id }} revision={revision} days={1} size="sm" disabled={daysLeft < 1}>
              So an die Börse
            </ActionButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
