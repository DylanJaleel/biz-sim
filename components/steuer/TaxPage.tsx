import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { TAX } from "@/lib/game/tax";
import { TAX_RATES, taxView, type TaxViewSubject } from "@/lib/game/tax-view";
import { lessonOf } from "@/lib/game/lessons";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";

// Steuern: was dieses Jahr anfällt, was offen ist, welche Termine kommen, wer erklärt.

const pct = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 2 })} %`;

function Subject({ s }: { s: TaxViewSubject }) {
  return (
    <div className="st-subject">
      <h3 className="st-subject__name">{s.name}</h3>
      {s.lines.length === 0 ? (
        <p className="muted small">Dieses Jahr noch nichts Steuerpflichtiges.</p>
      ) : (
        <table className="st-table">
          <caption className="sr-only">Steuerpflichtige Vorgänge: {s.name}</caption>
          <thead>
            <tr>
              <th scope="col">Art</th>
              <th scope="col">Gewinn</th>
              <th scope="col">Steuer</th>
              <th scope="col">Wann</th>
            </tr>
          </thead>
          <tbody>
            {s.lines.map((l) => (
              <tr key={l.kind}>
                <th scope="row">{l.label}</th>
                <td className={l.gross < 0 ? "neg" : undefined}>{eur(l.gross)}</td>
                <td>
                  {eur(l.tax)}
                  {l.gross > 0 && <small className="st-rate">{pct(l.rate)}</small>}
                </td>
                <td>{l.withheld ? "einbehalten" : "mit dem Bescheid"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="st-subject__sum">
        Einbehalten {eur(s.withheld)} · mit dem Bescheid {eur(s.assessed)}
        {s.prepaid > 0 ? ` · vorausgezahlt ${eur(s.prepaid)}` : ""}
      </p>
    </div>
  );
}

const CARDS = ["abgeltungsteuer", "veraeusserungsgewinn", "steuertermine", "holdingprivileg", "einbringung", "familienholding", "vga", "wegzugsteuer", "hinzurechnung"] as const;

export async function TaxPage() {
  const { state, revision } = await currentGame();
  const v = taxView(state);
  const due = v.debts.filter((d) => d.overdue);
  return (
    <div className="page st-page">
      <header className="page__head">
        <p className="eyebrow">Steuern · Jahr {v.year}</p>
        <h1 className="page__title">Steuern &amp; Termine</h1>
        <p className="page__lead">
          Das Steuerjahr ist das Kalenderjahr. Auf Depot und Dividenden behält die Bank die Steuer gleich ein. Verkäufe von Beteiligungen, Mieten und Carry kommen mit dem
          Bescheid, die Erklärung ist bis 31. Juli des Folgejahres fällig.
        </p>
      </header>

      <section className="st-kpis" aria-label="Überblick">
        <div className="st-kpi">
          <span>Dieses Jahr einbehalten</span>
          <b>{eur(v.withheld)}</b>
        </div>
        <div className="st-kpi">
          <span>Kommt mit dem Bescheid</span>
          <b>{eur(Math.max(0, v.assessed - v.prepaid))}</b>
          {v.prepaid > 0 && <small>{eur(v.prepaid)} schon vorausgezahlt</small>}
        </div>
        <div className={v.open > 0 ? "st-kpi st-kpi--warn" : "st-kpi"}>
          <span>Offen beim Finanzamt</span>
          <b>{eur(v.open)}</b>
          {v.surcharges > 0 && <small>davon {eur(v.surcharges)} Säumniszuschläge</small>}
        </div>
        <div className="st-kpi">
          <span>Vorauszahlung je Quartal</span>
          <b>{eur(v.quarter)}</b>
          <small>10. März, Juni, September, Dezember</small>
        </div>
      </section>

      {(v.debts.length > 0 || v.late > 0) && (
        <section className="panel" aria-labelledby="st-open">
          <p className="eyebrow">Offene Beträge</p>
          <h2 id="st-open" className="panel__title">
            {due.length > 0 ? "Überfällig: Zuschläge laufen" : "Bald fällig"}
          </h2>
          <ul className="st-list">
            {v.debts.map((d) => (
              <li key={d.id} className={d.overdue ? "st-item st-item--due" : "st-item"}>
                <span>
                  <b>{d.label}</b>
                  <small>
                    fällig {d.due}
                    {d.surcharge > 0 ? ` · Säumniszuschlag ${eur(d.surcharge)}` : ""}
                  </small>
                </span>
                <b className="st-amount">{eur(d.open + d.surcharge)}</b>
              </li>
            ))}
            {v.late > 0 && (
              <li className="st-item st-item--due">
                <span>
                  <b>Verspätungszuschlag (läuft noch)</b>
                  <small>0,25 % der Steuer je angefangenem Monat, mindestens 25 €; kommt mit dem Bescheid</small>
                </span>
                <b className="st-amount">{eur(v.late)}</b>
              </li>
            )}
          </ul>
          {v.debts.length > 0 && (
            <>
              <p className="muted small">
                Am Fälligkeitstag bucht das Finanzamt ab, wenn das Geld auf dem Konto liegt. Sonst kommt für jeden angefangenen Monat {pct(TAX.late * 100)} Säumniszuschlag dazu.
              </p>
              <ActionButton action={{ type: "tax", move: "pay" }} revision={revision} variant="primary">
                {`Jetzt bezahlen (${eur(v.open)})`}
              </ActionButton>
            </>
          )}
        </section>
      )}

      <div className="st-grid">
        <section className="panel" aria-labelledby="st-dates">
          <p className="eyebrow">Termine</p>
          <h2 id="st-dates" className="panel__title">
            Die nächsten zwölf Monate
          </h2>
          {v.dates.length === 0 ? (
            <p className="muted">Keine Steuertermine. Sobald du etwas verkaufst oder Miete einnimmst, stehen sie hier und im Kalender.</p>
          ) : (
            <ol className="st-dates">
              {v.dates.map((d, i) => (
                <li key={i} className={`st-date st-date--${d.tone}`}>
                  <span className="st-date__when">{d.when}</span>
                  <span className="st-date__text">{d.text}</span>
                  {d.amount !== undefined && <b className="st-amount">{eur(d.amount)}</b>}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel" aria-labelledby="st-file">
          <p className="eyebrow">Erklärung</p>
          <h2 id="st-file" className="panel__title">
            {v.fileable.length > 0 ? `Erklärung für Jahr ${v.fileable.map((f) => f.year).join(", ")} fällig` : "Gerade nichts zu erklären"}
          </h2>
          {v.fileable.map((f) => (
            <p key={f.year} className={f.late ? "notice notice--bad" : "notice"}>
              Jahr {f.year}: Abgabe bis {f.deadline}.{" "}
              {f.late ? "Die Frist ist vorbei, der Verspätungszuschlag läuft. Im Dezember schätzt das Finanzamt mit 10 % Aufschlag." : ""}
            </p>
          ))}
          {v.fileable.length > 0 && (
            <div className="st-actions">
              <ActionButton action={{ type: "tax", move: "file" }} revision={revision} days={TAX.fileDays} variant="primary">
                Selbst erklären
              </ActionButton>
              {v.advisor.on && (
                <ActionButton action={{ type: "tax", move: "fileAdvisor" }} revision={revision}>
                  {`Kanzlei jetzt abgeben lassen (${eur(v.advisor.fee * v.fileable.length)})`}
                </ActionButton>
              )}
            </div>
          )}
          <div className="st-advisor">
            <h3>Steuerberatung</h3>
            {v.advisor.on ? (
              <p>
                {v.advisor.name} gibt deine Erklärungen jeden Mai ab ({eur(v.advisor.fee)} je Jahr), passt die Vorauszahlungen an dein tatsächliches Jahr an und spart durch Gestaltung
                rund {pct(v.advisor.cut)} der veranlagten Steuer.
              </p>
            ) : (
              <p>
                {v.advisor.met ? `${v.advisor.name} aus deinem Netzwerk` : "Eine Steuerberatung aus deinem Netzwerk"} übernimmt die Erklärungen für {eur(v.advisor.fee)} im Jahr:
                keine Fristen verpassen, passende Vorauszahlungen, rund {pct(v.advisor.cut)} weniger Steuer durch Gestaltung.
              </p>
            )}
            <div className="st-actions">
              {v.advisor.on ? (
                <ActionButton action={{ type: "tax", move: "dismiss" }} revision={revision} variant="ghost">
                  Mandat beenden
                </ActionButton>
              ) : v.advisor.met ? (
                <ActionButton action={{ type: "tax", move: "advisor" }} revision={revision} variant="primary">
                  Steuerberatung beauftragen
                </ActionButton>
              ) : (
                <Link className="btn" href="/netzwerk">
                  Im Netzwerk kennenlernen
                </Link>
              )}
              {v.quarter > 0 && (
                <ActionButton action={{ type: "tax", move: "reduce" }} revision={revision} days={TAX.reduceDays} variant="ghost">
                  Vorauszahlungen anpassen
                </ActionButton>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="panel" aria-labelledby="st-year">
        <p className="eyebrow">Laufendes Jahr</p>
        <h2 id="st-year" className="panel__title">
          Jahr {v.year}: {v.period}
        </h2>
        <div className="st-subjects">
          {v.subjects.map((s) => (
            <Subject key={s.id} s={s} />
          ))}
        </div>
        {v.lossPot > 0 && <p className="muted small">Verlusttopf: {eur(v.lossPot)} Kursverluste mindern deine nächsten Kursgewinne.</p>}
        {v.holdings === 0 && (
          <p className="muted small">
            Mit einer <Link href="/holding/struktur">Holding</Link> zahlst du auf Verkaufsgewinne rund {pct(TAX_RATES.holding)} statt rund {pct(TAX_RATES.stake)} privat.
          </p>
        )}
      </section>

      {v.history.length > 0 && (
        <section className="panel" aria-labelledby="st-history">
          <p className="eyebrow">Bescheide</p>
          <h2 id="st-history" className="panel__title">
            Bisher {eur(v.total)} Steuern
          </h2>
          <ul className="st-list">
            {v.history.map((h) => (
              <li key={h.year} className="st-item">
                <span>
                  <b>Jahr {h.year}</b>
                  <small>
                    {h.by}
                    {h.pending ? " · Bescheid kommt" : ""}
                    {h.saved > 0 ? ` · ${eur(h.saved)} gespart` : ""}
                    {h.late > 0 ? ` · ${eur(h.late)} Verspätungszuschlag` : ""}
                  </small>
                </span>
                <b className="st-amount">{eur(h.tax)}</b>
              </li>
            ))}
          </ul>
          <p className="muted small">
            Bescheide und Mahnungen findest du auch in der <Link href="/post">Post</Link>.
          </p>
        </section>
      )}

      <section className="st-cards" aria-labelledby="st-cards">
        <h2 id="st-cards" className="panel__title">
          So rechnet das Finanzamt
        </h2>
        <ul className="st-rates" aria-label="Sätze">
          <li>
            <b>{pct(TAX_RATES.flat)}</b> Abgeltungsteuer auf Zinsen, Dividenden, Kursgewinne
          </li>
          <li>
            <b>≈ {pct(TAX_RATES.stake)}</b> auf den Verkauf einer Beteiligung ab 1 % (60 % × Spitzensatz)
          </li>
          <li>
            <b>≈ {pct(TAX_RATES.holding)}</b> in der Holding (5 % × {pct(TAX_RATES.corp)}, § 8b KStG), ebenso bei Ausschüttungen an die Familienholding
          </li>
          <li>
            <b>{pct(TAX_RATES.corp)}</b> auf Mieten in der Holding, <b>{pct(TAX_RATES.kst)}</b> mit erweiterter Kürzung (nur Grundbesitz und Kapital)
          </li>
          <li>
            <b>1 %</b> des Listenpreises im Monat für den Dienstwagen der Holding, zum persönlichen Satz
          </li>
        </ul>
        {v.abroad && (
          <p className="notice">
            Du wohnst in {v.abroad.name}: {v.abroad.text}
          </p>
        )}
        <div className="st-cards__grid">
          {CARDS.map((id) => {
            const l = lessonOf(id);
            return (
              <article key={id} className="st-card">
                <h3>{l.title}</h3>
                <p>{l.summary}</p>
                <p className="st-card__rule">{l.rule}</p>
              </article>
            );
          })}
        </div>
        <p className="muted small">
          Freigeschaltete Lernkarten sammelst du im <Link href="/notizbuch">Notizbuch</Link>.
        </p>
      </section>
    </div>
  );
}
