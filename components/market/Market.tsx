import { currentGame } from "@/lib/current-game";
import { monthLabel, monthName } from "@/lib/game/config";
import { ASSETS, holdingsValue, REGIME_LABEL } from "@/lib/game/market";
import { stakeCards, STAKE } from "@/lib/game/stakes";
import { holdingsOf } from "@/lib/game/tax";
import type { Regime } from "@/lib/game/types";
import { eur } from "@/components/game/format";
import { LineChart } from "@/components/ui/Charts";
import { AssetCard } from "./AssetCard";
import { Spark } from "./Spark";
import { StakePanel, type StakePanelCard } from "./StakePanel";

// Börse im Petrol-Stil: oben Kennzahlen und der Depotwert, dann deine Positionen als Karten,
// die Merkliste, die Anlageklassen zum Handeln und die strategischen Beteiligungen.

const REGIME_K: Record<Regime, string> = { boom: "k-pos", normal: "k-acc", weak: "k-warn", crash: "k-neg" };
const mio = (n: number) => `${(n / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio.`;
const p1 = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export async function Market() {
  const { state, revision } = await currentGame();
  const m = state.market;
  const depot = holdingsValue(m);
  const invested = Object.values(m.invested).reduce((a, b) => a + b, 0);
  const cards = stakeCards(state);
  // Was der Server kennt, das Spiel aber verdeckt hält (ob eine Strategie taugt), bleibt hier.
  const panels: StakePanelCard[] = cards.map(({ hv, ...c }) => ({
    ...c,
    ...(hv ? { hv: { month: hv.month, items: hv.items.map((i) => ({ id: i.id, title: i.title, text: i.text, ...(i.hint ? { hint: i.hint } : {}) })), votes: hv.votes, tally: hv.tally } } : {}),
  }));
  const held = cards.filter((c) => c.shares > 0);
  const stakesTotal = held.reduce((s, c) => s + c.value, 0);
  const watched = cards.filter((c) => c.watched && c.shares === 0);
  const positions = ASSETS.filter((a) => m.holdings[a.id] > 0);
  const series = m.history.filter((h) => typeof h.depot === "number");
  const payers = [{ id: "p", name: "Privat", cash: Math.round(state.cash) }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash) }))];
  return (
    <div className="page">
      <header className="page__head">
        <p className="eyebrow">Börse</p>
        <h1 className="page__title">{m.headline}</h1>
        <p className="page__lead">
          Wertpapiere kaufst und verkaufst du an jedem Tag, ohne Tage zu verlieren, für 0,1 % Gebühr. Große Pakete an börsennotierten Firmen bauen sich langsamer auf: Meldeschwellen,
          Hauptversammlung und ab 30 % ein Pflichtangebot.
        </p>
      </header>

      <div className="kenn mb">
        <div className="card tile">
          <div className="lbl">Depot</div>
          <div className="mid">{eur(depot)}</div>
          <div className={`sub ${depot - invested >= 0 ? "pos" : "neg"}`}>
            {depot - invested >= 0 ? "+" : "−"}
            {eur(Math.abs(depot - invested))} Kursgewinn
          </div>
        </div>
        <div className="card tile">
          <div className="lbl">Strategische Beteiligungen</div>
          <div className="mid">{eur(stakesTotal)}</div>
          <div className="sub">{held.length === 0 ? "noch keine" : held.length === 1 ? "eine Firma" : `${held.length} Firmen`}</div>
        </div>
        <div className="card tile">
          <div className="lbl">Konto</div>
          <div className="mid">{eur(state.cash)}</div>
          <div className="sub">Privatkapital</div>
        </div>
        <div className="card tile">
          <div className="lbl">Marktlage</div>
          <div className="mid">
            <span className={`schip ${REGIME_K[m.regime]}`}>{REGIME_LABEL[m.regime]}</span>
          </div>
          <div className="sub">Stand {monthLabel(state.month)}</div>
        </div>
      </div>

      <div className="g g-boerse">
        <section className="card b-wide" aria-labelledby="depot-t">
          <div className="ch">
            <div>
              <h2 id="depot-t">Depotwert</h2>
              <small>Wertpapiere und private Beteiligungen, Monatsabschlüsse</small>
            </div>
          </div>
          {series.length >= 3 ? (
            <LineChart x={series.map((h) => monthName(h.month).slice(0, 3))} y={series.map((h) => h.depot ?? 0)} fmt={mio} tipFmt={eur} label={`Depotwert der letzten ${series.length} Monate`} height={300} />
          ) : (
            <p className="muted">Der Verlauf füllt sich mit jedem Monatsabschluss, sobald du etwas im Depot hast.</p>
          )}
        </section>

        <section className="card b-news" aria-labelledby="news-title">
          <div className="ch">
            <div>
              <h2 id="news-title">Wirtschaftsblatt</h2>
              <small>Meldungen der letzten Monate</small>
            </div>
          </div>
          {state.news.length === 0 ? (
            <p className="muted">Noch keine Meldungen.</p>
          ) : (
            <ul className="news__list">
              {state.news.slice(0, 3).map((n, i) => {
                const about = n.startupIds.map((id) => state.startups.find((s) => s.id === id)?.name ?? id);
                return (
                  <li key={`${n.month}-${i}`} className="news__item">
                    <span className="decision__month">{monthLabel(n.month)}</span>
                    <b>{n.title}</b>
                    <span className="muted">
                      {n.text}
                      {about.length > 0 ? ` Betrifft: ${about.join(", ")}.` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {(positions.length > 0 || held.length > 0) && (
        <section className="page__section" aria-labelledby="pos-t">
          <h2 id="pos-t" className="section-title">
            Deine Positionen
          </h2>
          <div className="ocards">
            {positions.map((a) => {
              const value = m.holdings[a.id] * m.prices[a.id];
              const gain = value - m.invested[a.id];
              return (
                <article key={a.id} className="card pos-card">
                  <div className="ch">
                    <div>
                      <h3>{a.name}</h3>
                      <small>{a.kind}</small>
                    </div>
                    <b>{eur(value)}</b>
                  </div>
                  {a.vol > 0 ? <Spark values={m.history.map((h) => h.prices[a.id])} label={`Kursverlauf ${a.name}`} /> : <div className="asset__chart asset__chart--flat" aria-hidden="true" />}
                  <p className={`small ${gain >= 0 ? "pos" : "neg"}`}>
                    {gain >= 0 ? "+" : "−"}
                    {eur(Math.abs(gain))} seit Kauf
                  </p>
                </article>
              );
            })}
            {held.map((c) => (
              <article key={c.id} className="card pos-card">
                <div className="ch">
                  <div>
                    <h3>
                      <a href={`#b-${c.id}`}>{c.name}</a>
                    </h3>
                    <small>
                      {p1(c.pct)} · {c.ownerName}
                    </small>
                  </div>
                  <b>{eur(c.value)}</b>
                </div>
                <Spark values={c.history} label={`Kursverlauf ${c.name}`} />
                <p className={`small ${c.value - c.cost >= 0 ? "pos" : "neg"}`}>
                  {c.value - c.cost >= 0 ? "+" : "−"}
                  {eur(Math.abs(c.value - c.cost))} seit Kauf
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {watched.length > 0 && (
        <section className="page__section" aria-labelledby="watch-t">
          <h2 id="watch-t" className="section-title">
            Merkliste
          </h2>
          <div className="tblw card">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Firma</th>
                  <th scope="col" className="n">
                    Kurs
                  </th>
                  <th scope="col" className="n">
                    Seit Beginn
                  </th>
                  <th scope="col" className="n">
                    Börsenwert
                  </th>
                  <th scope="col" className="n">
                    Dividende
                  </th>
                </tr>
              </thead>
              <tbody>
                {watched.map((c) => {
                  const ch = c.history[0] ? c.price / c.history[0] - 1 : 0;
                  return (
                    <tr key={c.id}>
                      <td>
                        <a href={`#b-${c.id}`}>{c.name}</a>
                      </td>
                      <td className="n">{c.price.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</td>
                      <td className={`n ${ch >= 0 ? "pos" : "neg"}`}>{(ch * 100).toLocaleString("de-DE", { maximumFractionDigits: 1, signDisplay: "always" })} %</td>
                      <td className="n">{eur(c.cap)}</td>
                      <td className="n">{p1(c.yield * 100)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="page__section" aria-labelledby="assets-t">
        <h2 id="assets-t" className="section-title">
          Anlageklassen
        </h2>
        <div className="assets">
          {ASSETS.map((a) => (
            <AssetCard
              key={a.id}
              asset={a}
              price={m.prices[a.id]}
              history={m.history.map((h) => h.prices[a.id])}
              units={m.holdings[a.id]}
              invested={m.invested[a.id]}
              cash={state.cash}
              revision={revision}
            />
          ))}
        </div>
      </section>

      <section className="page__section" id="beteiligungen" aria-labelledby="stakes-t">
        <h2 id="stakes-t" className="section-title">
          Strategische Beteiligungen
        </h2>
        <p className="muted">
          Pakete an börsennotierten Firmen. Pro Monat kannst du höchstens {p1(STAKE.volume * 100)} der Aktien kaufen. Ab {STAKE.talkPct} % empfängt dich der Vorstand, ab {STAKE.seatPct} %
          gibt es einen Sitz im Aufsichtsrat, ab {STAKE.blockPct} % eine Sperrminorität. Wer {STAKE.controlPct} % erreicht, muss allen Aktionären ein Angebot machen.
          {m.tender ? ` Laufendes Übernahmeangebot: ${cards.find((c) => c.id === m.tender!.listedId)?.name ?? ""} zu ${m.tender.price.toLocaleString("de-DE", { minimumFractionDigits: 2 })} € je Aktie, Ergebnis zum Monatsende.` : ""}
        </p>
        <div className="g g-boerse">
          {panels.map((c) => (
            <StakePanel key={c.id} c={c} payers={payers} revision={revision} />
          ))}
        </div>
      </section>
    </div>
  );
}
