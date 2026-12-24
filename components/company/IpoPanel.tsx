import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { Disclosure } from "@/components/ui/Disclosure";
import type { IpoView } from "@/lib/game/boersengang";
import { monthLabel } from "@/lib/game/config";

// Der Weg an die Börse: vier Etappen, jede eine Entscheidung mit Preis und Folge.
export function IpoPanel({ view: v, name, startupId, revision, daysLeft }: { view: IpoView; name: string; startupId: string; revision: number; daysLeft: number }) {
  return (
    <section className="panel" aria-labelledby="ipo-title" data-pane="anteile">
      <Disclosure as="h2" headingId="ipo-title" headingClass="panel__title" title={`${name} an die Börse bringen`} hint={v.running ? "läuft" : undefined} defaultOpen={v.running || !v.blocker}>
        {v.running && (
          <ol className="gang" aria-label="Etappen">
            {v.steps.map((x) => (
              <li key={x.id} className={x.done ? "is-done" : v.now?.id === x.id ? "is-now" : undefined}>
                <b>{x.title}</b>
                <span>{x.done ?? (v.now?.id === x.id ? (v.wait ? `ab ${monthLabel(v.ab)}` : "jetzt offen") : "später")}</span>
              </li>
            ))}
          </ol>
        )}
        {!v.running && v.blocker ? (
          <p className="muted">{v.blocker}</p>
        ) : (
          <>
            <p className="gang__stand">
              {v.running ? "Stand heute" : "Heute wären das"} <b>{eur(v.price)}</b> für die ganze Firma, Chance <b>{pct(v.chance, 0)}</b>.
            </p>
            <dl className="gang__dir">
              <div>
                <dt>Sofort in bar</dt>
                <dd>{eur(v.dir.sofort)}</dd>
                <small>Die Hälfte deines Anteils von {v.dir.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %, vor Steuern, an {v.dir.an}</small>
              </div>
              <div>
                <dt>In Aktien</dt>
                <dd>{eur(v.dir.aktien)}</dd>
                <small>Die andere Hälfte. {v.dir.sperre} Monate gesperrt, danach entscheidest du: halten oder verkaufen</small>
              </div>
              <div>
                <dt>Danach</dt>
                <dd>{v.dir.notiert ? "An der Börse" : "Verkauft"}</dd>
                <small>
                  {v.dir.notiert
                    ? "Die Firma verlässt dein Portfolio. Du findest sie unter Börse, mit Kurs, Nachrichten und Quartalszahlen. Beirat und Ausschüttungen fallen weg."
                    : "Für eine eigene Aktie ist die Firma zu klein. Du bekommst dein Geld nach der Sperrfrist."}
                </small>
              </div>
            </dl>
            {!v.running && (
              <>
                <p className="muted small">
                  Vier Entscheidungen in acht Monaten: Abschlüsse, Führung, Geschichte und Preis. Was du wählst, muss zu den Zahlen der Firma passen, sonst springen die Fonds ab. In dieser Zeit
                  gibt es keine Kaufangebote.
                </p>
                <ActionButton action={{ type: "boersengang", startupId, move: "start" }} revision={revision} days={1} variant="primary" disabled={daysLeft < 1}>
                  Börsengang vorbereiten
                </ActionButton>
              </>
            )}
            {v.now && (
              <div className="gang__now">
                <h3>{v.now.title}</h3>
                <p className="muted small">{v.now.text}</p>
                <ul className="mna-cards">
                  {v.now.options.map((o) => (
                    <li key={o.id} className="mna-card">
                      <b>{o.label}</b>
                      <span className="muted">{o.text}</span>
                      {o.fit && <small className={o.fit.ok ? "pos" : "neg"}>{o.fit.text}</small>}
                      <small>{o.cost > 0 ? `Kostet die Firma ${eur(o.cost)}` : "Kostet nichts"}</small>
                      <ActionButton action={{ type: "boersengang", startupId, move: "wahl", wahl: o.id }} revision={revision} days={1} size="sm" disabled={v.wait || daysLeft < 1}>
                        Festlegen
                      </ActionButton>
                    </li>
                  ))}
                </ul>
                {v.wait && <p className="muted small">Die letzte Etappe wird noch umgesetzt. Weiter geht es im {monthLabel(v.ab)}.</p>}
              </div>
            )}
            {v.running && !v.now && <p>Alles ist entschieden. Die Banken sprechen mit den Fonds, das Orderbuch schließt im {monthLabel(v.ab)}.</p>}
            {v.running && (
              <ActionButton action={{ type: "boersengang", startupId, move: "stop" }} revision={revision} variant="ghost" size="sm">
                Vorbereitung abbrechen
              </ActionButton>
            )}
          </>
        )}
      </Disclosure>
    </section>
  );
}
