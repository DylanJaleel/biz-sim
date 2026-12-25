import Link from "next/link";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { currentGame } from "@/lib/current-game";
import { assistenzName } from "@/lib/game/assistenz";
import { netWorth } from "@/lib/game/engine";
import { kostenBloecke, nachschub, POLSTER_MONATE, reichweite, stilOf, stilSperre } from "@/lib/game/privat";
import { STILE } from "@/lib/game/privat-regeln";
import { holdingsOf, rateIn, rawTax, taxRead, taxYearOf } from "@/lib/game/tax";
import { auszuegeVon } from "@/lib/game/konto";
import { Kontoauszug } from "@/components/holding/Kontoauszug";
import { Lohnzahler } from "./Lohnzahler";
import { gehaltsliste } from "@/lib/game/assistenz";
import { gehaelterOf } from "@/lib/game/privat";
import { Gehalt } from "./Gehalt";

// Privatfinanzen: Wie lange reicht das Geld, was kostet dein Leben im Jahr, was zahlt dir
// die Holding, und wie willst du leben?

function dauer(monate: number): string {
  if (monate >= 120) return "über zehn Jahre";
  if (monate >= 36) return `${Math.floor(monate / 12)} Jahre`;
  return monate === 1 ? "1 Monat" : `${monate} Monate`;
}

export async function Finanzen() {
  const { state, revision } = await currentGame();
  const worth = netWorth(state);
  const bloecke = kostenBloecke(state, worth);
  const r = reichweite(state, worth);
  const fehlt = nachschub(state, r);
  const raten = state.loans.reduce((n, l) => n + l.payment, 0);
  const summe = bloecke.reduce((n, b) => n + b.monat, 0);
  const wer = assistenzName(state);
  const stil = stilOf(state);
  const holdings = holdingsOf(state);
  const gehaelter = gehaelterOf(state);
  const teamKosten = gehaltsliste(state, worth).reduce((n, z) => n + (z.vonHolding ? z.betrag : 0), 0);
  const jahr = taxRead(state).years.find((y) => y.year === taxYearOf(state.month));
  return (
    <div className="page finanzen">
      <header className="page__head">
        <p className="eyebrow">Privat · Finanzen</p>
        <h1 className="page__title">Dein Privatgeld</h1>
      </header>

      <section className="fin-reich" data-knapp={r.monate !== null && r.monate < POLSTER_MONATE ? "" : undefined} aria-label="Wie lange dein Geld reicht">
        <div className="fin-reich__satz">
          <p>{r.monate === null ? "Dein Gehalt trägt dein ganzes Leben." : r.monate === 0 ? "Ohne neue Einnahmen reicht dein Privatgeld keinen Monat mehr." : "Ohne neue Einnahmen reicht dein Privatgeld"}</p>
          {r.monate !== null && r.monate > 0 && <strong>{dauer(r.monate)}</strong>}
        </div>
        <dl>
          <div>
            <dt>Auf dem Konto</dt>
            <dd>{eur(state.cash)}</dd>
          </div>
          <div>
            <dt>Kosten im Monat</dt>
            <dd>{eur(r.kosten)}</dd>
          </div>
          <div>
            <dt>Gehalt, netto</dt>
            <dd>{r.gehalt > 0 ? eur(r.gehalt) : "keins"}</dd>
          </div>
        </dl>
        {fehlt && (
          <div className="fin-rat">
            <p>
              <b>{wer ? `${wer} schlägt vor` : "Vorschlag"}</b>
              {fehlt.holding
                ? `Für ein Polster von zwölf Monaten fehlen ${eur(fehlt.fehlt)}. Die ${fehlt.holding.name} kann ${eur(fehlt.holding.betrag)} ausschütten, die Steuer auf Gewinne geht davon ab.`
                : `Für ein Polster von zwölf Monaten fehlen ${eur(fehlt.fehlt)}. Aus einer Holding kommt gerade nichts. Verkauf etwas aus dem Depot oder leb eine Weile bescheidener.`}
            </p>
            {fehlt.holding ? (
              <ActionButton action={{ type: "holding", move: "distribute", holdingId: fehlt.holding.id, amount: fehlt.holding.betrag }} revision={revision} variant="primary">
                {eur(fehlt.holding.betrag)} ausschütten
              </ActionButton>
            ) : (
              <Link href="/boerse" className="btn">
                Zum Depot
              </Link>
            )}
          </div>
        )}
      </section>

      <section className="panel fin-auszug">
        <Kontoauszug auszuege={auszuegeVon(state, "p")} titel="Dein Privatkonto im Monat" />
      </section>

      {teamKosten > 0 && holdings.length > 0 && (
        <section className="panel" aria-labelledby="fin-lohn">
          <h2 id="fin-lohn" className="panel__title">
            Wer bezahlt dein Team?
          </h2>
          <Lohnzahler revision={revision} jetzt={state.privat?.lohn ?? "p"} kosten={teamKosten} privat={state.cash} holdings={holdings.map((h) => ({ id: h.id, name: h.name, geld: Math.max(0, h.cash) }))} />
        </section>
      )}

      <section className="panel fin-kosten" aria-labelledby="fin-kosten">
        <header className="fin-kopf">
          <h2 id="fin-kosten">Was dein Leben im Jahr kostet</h2>
          <b>{eur((summe + raten) * 12)}</b>
        </header>
        <div className="fin-anteile" aria-hidden="true">
          {bloecke.map((b) => (b.monat > 0 ? <i key={b.id} data-b={b.id} style={{ flexGrow: b.monat }} /> : null))}
        </div>
        <div className="fin-bloecke">
          {bloecke.map((b) => (
            <article key={b.id} className="fin-block" data-b={b.id}>
              <header>
                <h3>{b.name}</h3>
                <b>{eur(b.monat * 12)}</b>
                <small>{eur(b.monat)} im Monat</small>
              </header>
              {b.posten.length === 0 ? (
                <p className="muted">Kostet dich gerade nichts.</p>
              ) : (
                <ul>
                  {b.posten.map((p) => (
                    <li key={p.id}>
                      <Link href={p.href}>
                        <span>{p.name}</span>
                        {p.hinweis && <small>{p.hinweis}</small>}
                      </Link>
                      <b>{eur(p.monat * 12)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
        {raten > 0 && <p className="muted">Dazu kommen Kreditraten von {eur(raten)} im Monat.</p>}
      </section>

      <section className="panel fin-gehalt" aria-labelledby="fin-gehalt">
        <h2 id="fin-gehalt" className="panel__title">
          Dein Gehalt aus deinen Holdings
        </h2>
        {holdings.length === 0 ? (
          <p className="muted">
            Mit einer eigenen Holding kannst du dir jeden Monat ein Gehalt zahlen. <Link href="/holding">Zur Holding</Link>
          </p>
        ) : (
          <Gehalt
            key={gehaelter.map((g) => `${g.holding}-${g.betrag}`).join("|")}
            revision={revision}
            jetzt={gehaelter}
            kosten={r.kosten}
            satzAusschuettung={rateIn(state, "p", "payout")}
            holdings={holdings.map((h) => ({ id: h.id, name: h.name, geld: Math.max(0, h.cash), satz: rateIn(state, h.id, "hcost"), steuer: jahr ? rawTax(jahr, h.id) : 0 }))}
          />
        )}
      </section>

      <section aria-labelledby="lebensstil" className="fin-leben">
        <header className="fin-kopf">
          <h2 id="lebensstil">Wie du lebst</h2>
        </header>
        <div className="fin-stile">
          {STILE.map((x) => {
            const an = x.id === stil.id;
            const why = stilSperre(state, x.id);
            return (
              <article key={x.id} className="panel fin-stil" data-an={an || undefined}>
                <h3>{x.name}</h3>
                <p>{x.text}</p>
                <b>{eur(x.kosten)} im Monat</b>
                <ul>
                  {x.gut.map((t) => (
                    <li key={t} className="is-gut">
                      {t}
                    </li>
                  ))}
                  {x.schlecht.map((t) => (
                    <li key={t} className="is-schlecht">
                      {t}
                    </li>
                  ))}
                </ul>
                {an && state.privat?.stil !== undefined ? (
                  <span className="fin-stil__an">So lebst du gerade</span>
                ) : (
                  <span className="action">
                    <ActionButton action={{ type: "privat", move: "stil", stil: x.id }} revision={revision} disabled={why !== null}>
                      {an ? "Dabei bleiben" : "So leben"}
                    </ActionButton>
                    {why && <small className="muted">{why}</small>}
                  </span>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
