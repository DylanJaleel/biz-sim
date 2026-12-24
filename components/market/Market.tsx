import Link from "next/link";
import { kurstafel, meldungen, thesen, wartet } from "@/lib/boerse-view";
import { currentGame } from "@/lib/current-game";
import { monthLabel, monthName } from "@/lib/game/config";
import { depotbankView } from "@/lib/game/depotbank";
import { ASSETS, marktIndex, REGIME_LABEL } from "@/lib/game/market";
import { holdingsOf } from "@/lib/game/tax";
import type { Regime } from "@/lib/game/types";
import { eur } from "@/components/game/format";
import { AssetCard } from "./AssetCard";
import { Depotbank } from "./Depotbank";
import { Kurschart } from "./Kurschart";
import { Kurstafel } from "./Kurstafel";

// Börse: oben, was du hältst und was wartet, dann die Kurstafel mit allen Aktien,
// Schutz und Kredit, deine Thesen und die vier Fonds. Jede Aktie hat eine eigene Seite.

const REGIME_K: Record<Regime, string> = { boom: "k-pos", normal: "k-acc", weak: "k-warn", crash: "k-neg" };
const pz = (v: number, d = 1) => `${(v * 100).toLocaleString("de-DE", { maximumFractionDigits: d, signDisplay: "exceptZero" })} %`;

export async function Market() {
  const { state, revision } = await currentGame();
  const m = state.market;
  const depots = depotbankView(state);
  const brutto = depots.reduce((n, d) => n + d.brutto, 0);
  const kredit = depots.reduce((n, d) => n + d.kredit, 0);
  const rahmen = depots.reduce((n, d) => n + d.rahmen, 0);
  const offen = wartet(state);
  const news = meldungen(state, 4);
  const t = thesen(state);
  const index = m.history.filter((h) => h.listed).map((h) => ({ month: h.month, wert: marktIndex(m, h.listed) }));
  const jahr = index.length > 1 ? index.at(-1)!.wert / index[Math.max(0, index.length - 13)]!.wert - 1 : 0;
  const series = m.history.filter((h) => typeof h.depot === "number");
  const privat = series.length >= 3 && series.some((h) => (h.depot ?? 0) > 0);
  const holdings = holdingsOf(state);
  return (
    <div className="page">
      <header className="page__head">
        <p className="eyebrow">Börse</p>
        <h1 className="page__title">{m.headline}</h1>
        <p className="page__lead">Einmal im Quartal legt jede Firma Zahlen vor. Wer besser ist als erwartet, steigt. Kaufen kannst du privat oder über eine Holding, ohne Tage zu verlieren.</p>
      </header>

      <div className="kenn mb">
        <div className="card tile">
          <div className="lbl">Deine Wertpapiere</div>
          <div className="mid">{eur(brutto)}</div>
          <div className="sub">{depots.filter((d) => d.brutto > 0).map((d) => d.name).join(", ") || "noch nichts gekauft"}</div>
        </div>
        <div className="card tile">
          <div className="lbl">Kredit auf Depots</div>
          <div className="mid">{eur(kredit)}</div>
          <div className="sub">
            <a href="#bank">{eur(Math.max(0, rahmen - kredit))} noch frei</a>
          </div>
        </div>
        <div className="card tile">
          <div className="lbl">Deine Thesen</div>
          <div className="mid">{t.richtig + t.falsch > 0 ? `${t.richtig} von ${t.richtig + t.falsch}` : "–"}</div>
          <div className="sub">{t.richtig + t.falsch > 0 ? "waren richtig" : t.offen.length > 0 ? `${t.offen.length} laufen` : "noch keine"}</div>
        </div>
        <div className="card tile">
          <div className="lbl">Gesamtmarkt</div>
          <div className="mid">
            <span className={`schip ${REGIME_K[m.regime]}`}>{REGIME_LABEL[m.regime]}</span>
          </div>
          <div className="sub">{index.length > 1 ? `${pz(jahr)} in ${Math.min(12, index.length - 1)} Monaten` : `Stand ${monthLabel(state.month)}`}</div>
        </div>
      </div>

      {offen.length > 0 && (
        <section className="boerse__wartet" aria-label="Wartet auf dich">
          {offen.map((w) => (
            <Link key={w.id} href={w.href} className={`card${w.dringend ? " is-dringend" : ""}`}>
              <b>{w.titel}</b>
              <span className="muted">{w.text}</span>
            </Link>
          ))}
        </section>
      )}

      <div className="g g-boerse">
        <section className="card b-wide" aria-labelledby="depot-t">
          <div className="ch">
            <div>
              <h2 id="depot-t">{privat ? "Dein Privatdepot" : "Der Gesamtmarkt"}</h2>
              <small>{privat ? "Wertpapiere nach Kredit, Monatsabschlüsse" : "Alle Aktien zusammen, 100 zum Start"}</small>
            </div>
          </div>
          <Kurschart name={privat ? "Privatdepot" : "Gesamtmarkt"} einstand={null} punkte={(privat ? series.map((h) => ({ month: h.month, wert: h.depot ?? 0 })) : index).map((h) => ({ monat: monthLabel(h.month), kurz: monthName(h.month).slice(0, 3), kurs: h.wert, meldungen: [] }))} />
        </section>

        <section className="card b-news" aria-labelledby="news-title">
          <div className="ch">
            <div>
              <h2 id="news-title">Was Kurse bewegt</h2>
              <small>Deine Aktien zuerst, dann die lautesten Meldungen</small>
            </div>
          </div>
          {news.length === 0 ? (
            <p className="muted">Die ersten Meldungen kommen mit dem nächsten Monatsabschluss.</p>
          ) : (
            <ul className="boerse__news">
              {news.map((n, i) => (
                <li key={`${n.id}-${n.month}-${i}`}>
                  <Link href={`/boerse/${n.id}`}>{n.titel}</Link>
                  {Math.abs(n.sprung) >= 0.005 && <span className={n.sprung > 0 ? "pos" : "neg"}>{pz(n.sprung)}</span>}
                  <small className="muted">{n.text}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="page__section" aria-labelledby="tafel-t">
        <h2 id="tafel-t" className="section-title">
          Aktien
        </h2>
        <Kurstafel zeilen={kurstafel(state)} />
      </section>

      <section className="page__section" id="bank" aria-labelledby="bank-t">
        <h2 id="bank-t" className="section-title">
          Schutz und Kredit
        </h2>
        <Depotbank depots={depots} revision={revision} />
      </section>

      {(t.offen.length > 0 || t.fertig.length > 0) && (
        <section className="page__section" aria-labelledby="thesen-t">
          <h2 id="thesen-t" className="section-title">
            Deine Thesen
          </h2>
          <p className="muted">{t.richtig + t.falsch < 3 ? "Ab drei Urteilen zählt dein Ruf als Anleger: Vorstände hören eher zu, andere Anleger ziehen mit." : "Je besser deine Bilanz, desto eher hören Vorstände auf dich und desto stärker ziehen andere Anleger mit."}</p>
          <ul className="card boerse__thesen">
            {[...t.offen, ...t.fertig.slice(0, 5)].map((z) => (
              <li key={z.id}>
                <span>
                  <Link href={`/boerse/${z.listedId}`}>{z.firma}</Link>
                  <b>{z.these}</b>
                </span>
                <span className="muted">{z.stand}</span>
                <span className={`schip ${z.urteil === null ? "k-acc" : z.urteil ? "k-pos" : "k-neg"}`}>{z.urteil === null ? `noch ${z.noch} Mon.` : z.urteil ? "richtig" : "falsch"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="page__section" aria-labelledby="assets-t">
        <h2 id="assets-t" className="section-title">
          Fonds und Tagesgeld
        </h2>
        <div className="assets assets--vier">
          {ASSETS.map((a) => (
            <AssetCard
              key={a.id}
              asset={a}
              price={m.prices[a.id]}
              history={m.history.map((h) => h.prices[a.id])}
              depots={[
                { id: "p", name: "Privat", cash: Math.round(state.cash), units: m.holdings[a.id], invested: m.invested[a.id] },
                ...holdings.map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash), units: h.depot?.units[a.id] ?? 0, invested: h.depot?.invested[a.id] ?? 0 })),
              ]}
              revision={revision}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
