import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { altPage } from "@/lib/game/wealth-views";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { HBar } from "@/components/ui/Charts";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { WealthTabs } from "./WealthTabs";

// Anlagen: große Tickets neben Immobilien und Börse. Beteiligungen an Wind,
// Sonne und Rechenzentren, Darlehen an Mittelstand und Projektentwickler.
// Bilder gibt es keine: schlichte Platzhalter im Petrol-Stil.

const yrs = (n: number) => (n === 12 ? "1 Jahr" : `${(n / 12).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Jahre`);
const factor = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Placeholder({ kind, label, sub }: { kind: string; label: string; sub: string }) {
  return (
    <div className="wl-card-img wl-ph" data-kind={kind} aria-hidden="true">
      <span className="wl-kind">{label}</span>
      <span className="wl-city">{sub}</span>
    </div>
  );
}

export async function Anlagen() {
  const { state, revision } = await currentGame();
  const v = altPage(state);
  const t = v.totals;
  return (
    <div className="page estate">
      <header className="page__head">
        <p className="eyebrow">Anlageklassen</p>
        <h1 className="page__title">Anlagen</h1>
        <p className="page__lead">
          Große Tickets für viel Geld: Beteiligungen an Windparks, Solarparks und Rechenzentren, dazu Darlehen an Firmen und Projektentwickler. Stabiler als Aktien, aber nicht
          ohne Risiko. Große Immobilien mit Ankermieter findest du unter <Link href="/immobilien">Immobilien</Link>.
        </p>
      </header>

      <div className="kpis">
        <div>
          <small>Infrastruktur</small>
          <b>{eur(t.infraValue)}</b>
          <span>Marktwert der Beteiligungen</span>
        </div>
        <div>
          <small>Private Credit</small>
          <b>{eur(t.creditValue)}</b>
          <span>ausstehende Darlehen</span>
        </div>
        <div>
          <small>Erträge im Monat</small>
          <b>{eur(t.incomeMonth)}</b>
          <span>Ausschüttungen und Zinsen</span>
        </div>
        <div>
          <small>Strompreis</small>
          <b>{pct(v.power, 0)}</b>
          <span>vom Niveau bei Spielstart</span>
        </div>
        <div>
          <small>Ausfälle bisher</small>
          <b>{v.record.defaults}</b>
          <span>{v.record.losses > 0 ? `${eur(v.record.losses)} Verlust` : "kein Verlust"}</span>
        </div>
      </div>

      {!v.unlocked && t.count === 0 ? (
        <section className="panel">
          <h2 className="panel__title">Noch zu klein für große Tickets</h2>
          <p className="muted">{v.unlockText}</p>
          <Link href="/immobilien" className="btn btn--sm">
            Zu den Immobilien
          </Link>
        </section>
      ) : (
        <WealthTabs
          storageKey="boardroom:alt-tab"
          tabs={[
            { id: "infra", label: "Infrastruktur", count: v.infraOffers.length },
            { id: "credit", label: "Private Credit", count: v.creditOffers.length },
            { id: "owned", label: "Bestand", count: v.infra.length + v.credits.length },
            { id: "compare", label: "Renditen im Vergleich" },
          ]}
        >
          <section aria-label="Infrastruktur">
            {v.infraOffers.length === 0 ? (
              <p className="muted">Gerade ist keine Beteiligung zu haben. Neue Angebote kommen zum Quartalsbeginn.</p>
            ) : (
              <div className="wl-cards wl-cards-wide">
                {v.infraOffers.map((o) => (
                  <article key={o.id} className="wl-card">
                    <Placeholder kind={o.kind} label={o.label} sub={o.region} />
                    <div className="wl-card-body">
                      <b>{o.name}</b>
                      <span className="muted small">
                        {o.mw} MW{o.customer ? ` · Großkunde ${o.customer.name} mit ${pct(o.customer.share, 0)} des Ertrags, Vertrag bis ${o.customerUntil}` : ""}
                      </span>
                      <dl className="wl-facts">
                        <div>
                          <dt>Preis</dt>
                          <dd>{eur(o.price)}</dd>
                        </div>
                        <div>
                          <dt>Ausschüttung</dt>
                          <dd>{pct(o.yield)}</dd>
                        </div>
                        <div>
                          <dt>Im Jahr</dt>
                          <dd>{eur(o.income)}</dd>
                        </div>
                      </dl>
                      <span className="muted small">{o.text}</span>
                      <span className="muted small">Nebenkosten {eur(o.costs)} (Prüfung, Berater, Notar). Steht bis Ende des Quartals.</span>
                      <PayerBuy
                        action={{ type: "alt", move: "infra", offerId: o.id }}
                        payers={o.payers}
                        revision={revision}
                        label={`Beteiligen (${v.days.infra} Tage)`}
                        disabled={v.daysLeft < v.days.infra || !v.unlocked}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section aria-label="Private Credit">
            {v.creditOffers.length === 0 ? (
              <p className="muted">Gerade sucht niemand ein Darlehen. Neue Anfragen kommen zum Quartalsbeginn.</p>
            ) : (
              <div className="wl-cards wl-cards-wide">
                {v.creditOffers.map((o) => (
                  <article key={o.id} className="wl-card">
                    <Placeholder kind={`credit-${o.grade}`} label={`Bonität ${o.grade}`} sub={o.kindLabel} />
                    <div className="wl-card-body">
                      <b>{o.borrower}</b>
                      <span className="muted small">
                        {o.purpose} · {o.gradeLabel}
                      </span>
                      <dl className="wl-facts">
                        <div>
                          <dt>Betrag</dt>
                          <dd>{eur(o.amount)}</dd>
                        </div>
                        <div>
                          <dt>Zins</dt>
                          <dd>{pct(o.rate)}</dd>
                        </div>
                        <div>
                          <dt>Laufzeit</dt>
                          <dd>{yrs(o.months)}</dd>
                        </div>
                      </dl>
                      <span className="muted small">
                        Sicherheit: {o.collateral}, deckt das {factor(o.cover)}-Fache, Verwertungsquote {pct(o.quote, 0)}: Bei Ausfall kommen rund {pct(o.recovery, 0)} zurück.
                      </span>
                      <span className="muted small">
                        Erwarteter Verlust {pct(o.loss)} im Jahr, netto bleiben rund <b>{pct(o.net)}</b> vor Steuer.
                      </span>
                      <PayerBuy
                        action={{ type: "alt", move: "credit", offerId: o.id }}
                        payers={o.payers}
                        revision={revision}
                        label={`Darlehen geben (${v.days.credit} Tag)`}
                        disabled={v.daysLeft < v.days.credit || !v.unlocked}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section aria-label="Bestand">
            {v.infra.length + v.credits.length === 0 ? (
              <p className="muted">Noch keine Beteiligung und kein Darlehen. Angebote findest du in den Reitern davor.</p>
            ) : (
              <div className="wl-table">
                {v.infra.map((s) => (
                  <article key={s.id} className="wl-row">
                    <div className="wl-row-img wl-ph" data-kind={s.label} aria-hidden="true" />
                    <div className="wl-cell">
                      <b>{s.name}</b>
                      <small>
                        {s.label} · seit {s.bought}
                        {s.owner ? ` · gehört der ${s.owner}` : ""}
                      </small>
                      <small>
                        {s.weather !== null && `${s.weather >= 1.05 ? "Gutes" : s.weather <= 0.95 ? "Schwaches" : "Normales"} ${s.label === "Windpark" ? "Windjahr" : "Sonnenjahr"} (${pct(s.weather, 0)})`}
                        {s.customer && (s.customer.vacant ? `Großkunde weg, neue Mieter bis ${s.customer.vacant}` : `Großkunde ${s.customer.name} bis ${s.customer.until}`)}
                      </small>
                      {s.outage && (
                        <small>
                          <span className="schip k-neg">Technikausfall bis {s.outage}</span>
                        </small>
                      )}
                    </div>
                    <div className="wl-cell">
                      <small>Marktwert</small>
                      <b>{eur(s.value)}</b>
                      <small>Kauf {eur(s.price)}</small>
                    </div>
                    <div className="wl-cell">
                      <small>Letzte Ausschüttung</small>
                      <b className="pos">{eur(s.last)}</b>
                      <small>seit Kauf {eur(s.received)}</small>
                    </div>
                    <div className="wl-row-actions">
                      <ActionButton action={{ type: "alt", move: "sellInfra", stakeId: s.id }} revision={revision} size="sm" variant="ghost" days={v.days.sell}>
                        {`Verkaufen: ${eur(s.sale.proceeds)}`}
                      </ActionButton>
                      <span className="muted small">Kosten {eur(s.sale.costs)}</span>
                    </div>
                  </article>
                ))}
                {v.credits.map((c) => (
                  <article key={c.id} className="wl-row">
                    <div className="wl-row-img wl-ph" data-kind="credit" aria-hidden="true" />
                    <div className="wl-cell">
                      <b>{c.borrower}</b>
                      <small>
                        {c.kindLabel} · {c.purpose}
                        {c.owner ? ` · gehört der ${c.owner}` : ""}
                      </small>
                      <small>{c.gradeLabel}</small>
                      {c.workout && (
                        <small>
                          <span className="schip k-neg">Ausgefallen, Verwertung bis {c.workout}</span>
                        </small>
                      )}
                    </div>
                    <div className="wl-cell">
                      <small>Darlehen</small>
                      <b>{eur(c.amount)}</b>
                      <small>{c.workout ? `erwartet zurück ${eur(c.value)}` : `zu ${pct(c.rate)} bis ${c.until}`}</small>
                    </div>
                    <div className="wl-cell">
                      <small>Zinsen bisher</small>
                      <b className="pos">{eur(c.received)}</b>
                      <small>{c.workout ? "keine Zinsen mehr" : `noch ${c.monthsLeft} Monate`}</small>
                    </div>
                    <div className="wl-row-actions">
                      <span className="muted small">
                        Sicherheit: {c.collateral} (rund {pct(c.recovery, 0)} bei Ausfall). Darlehen sind nicht handelbar: Das Geld kommt am Ende der Laufzeit zurück.
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section aria-label="Renditen im Vergleich" className="wl-two">
            <div className="panel">
              <h2 className="panel__title">Rendite im Jahr, Richtwerte</h2>
              <p className="muted small">
                Zehn Jahre halten, ohne Kredit, am Ende verkaufen. Dunkel vor Steuer, hell nach Steuer in einer Familienholding (Aktien: privat mit Abgeltungsteuer). Gerechnet mit
                den Regeln dieses Spiels über viele Marktverläufe.
              </p>
              <HBar rows={v.guide.map((g) => ({ l: g.label, v: [g.pre * 100, g.post * 100] }))} fmt={(x) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 0 })} %`} vfmt={(x) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`} label="Rendite im Jahr je Anlageklasse, vor und nach Steuer" />
            </div>
            <div className="panel">
              <h2 className="panel__title">Was die Zahlen nicht zeigen</h2>
              <ul className="wl-list">
                {v.guide.map((g) => (
                  <li key={g.label}>
                    <b>{g.label}</b> <span className="muted small">{g.spread}</span>
                  </li>
                ))}
              </ul>
              <p className="muted small">
                Aktien bringen im Schnitt mehr, schwanken aber stark. Infrastruktur und Private Credit sind ruhiger, doch ein Ausfall kann einen großen Teil kosten. Privat zahlst du
                auf Infrastruktur den persönlichen Satz nach Abschreibung, auf Zinsen Abgeltungsteuer; in einer Holding rund 30 %, und das Geld bleibt dort. Bei Ausfall dauert die
                Verwertung etwa {v.workout} Monate.
              </p>
            </div>
          </section>
        </WealthTabs>
      )}
    </div>
  );
}
