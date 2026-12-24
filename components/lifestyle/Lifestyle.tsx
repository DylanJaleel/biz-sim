import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { monthName } from "@/lib/game/config";
import { payerChoices } from "@/lib/game/consumption";
import { netWorth } from "@/lib/game/engine";
import { holdingsOf } from "@/lib/game/tax";
import type { ConsumptionKind } from "@/lib/game/tax-types";
import type { GameAction } from "@/lib/game/types";
import {
  artBlocker,
  artIndex,
  artPrice,
  artProceeds,
  ART_COMMISSION,
  ART_PREMIUM,
  BUDGETS,
  buyBlocker,
  CLUBS,
  clubOf,
  clubPrice,
  clubStake,
  clubValue,
  galaBlocker,
  GALAS,
  guestsOf,
  LEAGUES,
  lifestyleRead,
  lifestyleValue,
  MEASURED_FROM,
  MEASURED_TO,
  monthlyCosts,
  openAuction,
  ppg,
  PROTZ_SHARE,
  protzState,
  RACING,
  seasonMonth,
  VINTAGES,
  WINERY,
  WORKS,
  workValue,
  YACHTS,
  type BuyItem,
  type WorkDef,
} from "@/lib/game/lifestyle";
import { garageUpkeep } from "@/lib/game/travel";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { WealthTabs } from "@/components/wealth/WealthTabs";
import { HostForm } from "./HostForm";

// Lebensstil: Geld ausgeben, das etwas bewirkt. Jedes Stück hat einen Nutzen
// (Kontakte, Ruf, Prestige) und einen Preis. Wer im Verhältnis zum Vermögen zu
// viel zeigt, liest davon in der Zeitung.

const ICONS: Record<string, string> = {
  yacht: "M6 44h52l-7 12H13zM32 8v34M32 10c10 6 17 17 18 30H32M32 16c-7 6-13 14-14 24h14",
  art: "M10 14h44v36H10zM18 42l10-12 8 8 6-6 10 10",
  club: "M32 8a24 24 0 100 48 24 24 0 000-48zM32 22l9 7-3 11H26l-3-11zM32 8v14M41 29l13-4M38 40l8 11M26 40l-8 11M23 29L10 25",
  wine: "M22 8h20c0 14-3 22-10 22S22 22 22 8zM32 30v22M22 56h20M23 17h18",
  racing: "M8 44l6-14 12-8h18l10 10 4 12zM18 48a6 6 0 100 .1M46 48a6 6 0 100 .1M26 22l-4 8M36 22v8",
  gala: "M32 10l6 14 15 2-11 10 3 15-13-8-13 8 3-15L11 26l15-2z",
};

function Pic({ kind, label }: { kind: keyof typeof ICONS; label?: string }) {
  return (
    <div className="ls-ph" role="img" aria-label={label ?? "Platzhalter für ein Bild"}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d={ICONS[kind]} />
      </svg>
    </div>
  );
}

function hueOf(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/** A placeholder canvas in abstract colour fields: no photo, but every work looks different. */
function Canvas({ work }: { work: WorkDef }) {
  const h = hueOf(work.id);
  return (
    <div className="ls-ph" role="img" aria-label={`Platzhalter für ${work.title}`}>
      <div className="ls-frame">
        <i style={{ background: `linear-gradient(${h}deg, hsl(${h} 45% 62%) 0 38%, hsl(${(h + 70) % 360} 40% 48%) 38% 70%, hsl(${(h + 200) % 360} 35% 34%) 70% 100%)` }} />
      </div>
    </div>
  );
}

function IndexChart({ points }: { points: { month: number; value: number }[] }) {
  const w = 640;
  const h = 150;
  const pad = { l: 40, r: 12, t: 12, b: 24 };
  const min = Math.min(...points.map((p) => p.value));
  const max = Math.max(...points.map((p) => p.value));
  const lo = Math.floor(min / 20) * 20;
  const hi = Math.ceil(max / 20) * 20;
  const x = (i: number) => pad.l + (i / Math.max(1, points.length - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / Math.max(1, hi - lo)) * (h - pad.t - pad.b);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return (
    <svg className="wl-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Kunstmarkt-Index der letzten ${points.length} Monate: von ${Math.round(first.value)} auf ${Math.round(last.value)}`}>
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line className="wl-chart-grid" x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} />
          <text x={4} y={y(v) + 4}>
            {Math.round(v)}
          </text>
        </g>
      ))}
      <path className="wl-chart-line" d={line} />
      <text x={pad.l} y={h - 6}>
        {monthName(first.month).slice(0, 3)}
      </text>
      <text x={w - 40} y={h - 6}>
        {monthName(last.month).slice(0, 3)}
      </text>
    </svg>
  );
}

const MONATE = (n: number) => (n === 1 ? "1 Monat" : `${n} Monate`);

export async function Lifestyle() {
  const { state, revision } = await currentGame();
  const ls = lifestyleRead(state);
  const worth = netWorth(state);
  const press = protzState(state, worth);
  const costs = monthlyCosts(state);
  const garage = garageUpkeep(state);
  const costSum = costs.reduce((a, c) => a + c.amount, 0) + garage;
  const owned = lifestyleValue(state);
  // With a holding, the payer is chosen per purchase; the cash check then sits in the choice.
  const withHolding = holdingsOf(state).length > 0;
  const pay = withHolding ? null : "p";
  const buy = (item: BuyItem) => buyBlocker(state, item, pay);
  const buyBtn = (action: GameAction, kind: ConsumptionKind, amount: number, label: string, why: string | null, days?: number) =>
    withHolding && why === null ? (
      <PayerBuy action={action} payers={payerChoices(state, amount, kind)} revision={revision} label={label} />
    ) : (
      <ActionButton action={action} revision={revision} days={days} size="sm" disabled={why !== null}>
        {label}
      </ActionButton>
    );

  const meterTop = PROTZ_SHARE * 1.6;
  const at = (v: number) => `${Math.min(100, (v / meterTop) * 100)}%`;
  const verdict = {
    none: ["Unauffällig", "Du gibst im Verhältnis zu deinem Vermögen wenig sichtbar aus. Das Leben darf ruhig etwas mehr Spaß machen."],
    measured: ["Genuss mit Maß", "Das Verhältnis stimmt: Man gönnt dir deinen Lebensstil, und die Familie auch. Einmal im Jahr gibt es dafür ein freundliches Wort in der Presse."],
    high: ["Gefährlich auffällig", `Ab ${pct(PROTZ_SHARE, 0)} deines Vermögens im Jahr schreibt die Presse vom „Protz-Investor“. Das kostet Ruf und Zusammenhalt in der Familie.`],
    flagged: ["Als Protz-Investor bekannt", "Die Presse hat dich auf dem Kieker. Spare dir sichtbaren Luxus, bis der Anteil unter 4 % des Vermögens fällt, dann ist es vergessen."],
  }[press.level];

  const yacht = ls.yacht ? YACHTS[ls.yacht.id] : null;
  const club = ls.club;
  const clubDef = club ? clubOf(club.id) : null;
  const k = seasonMonth(state.month);
  const art = ls.art;
  const auction = art?.auction && art.auction.month === state.month ? art.auction : null;
  const open = openAuction(state);
  const auctionWork = auction ? WORKS.find((w) => w.id === auction.workId)! : null;
  const series = Array.from({ length: Math.min(36, state.month) }, (_, i) => {
    const m = Math.max(1, state.month - Math.min(36, state.month) + 1) + i;
    return { month: m, value: artIndex(state.seed, m) };
  });
  const index = artIndex(state.seed, state.month);
  const collection = (art?.owned ?? []).map((o) => ({ o, w: WORKS.find((x) => x.id === o.id)!, value: workValue(state.seed, state.month, WORKS.find((x) => x.id === o.id)!) }));
  const collectionValue = collection.reduce((a, c) => a + artProceeds(c.value), 0);
  const guests = guestsOf(state);

  return (
    <div className="page lifestyle">
      <header className="page__head">
        <p className="eyebrow">Besitz &amp; Leben</p>
        <h1 className="page__title">Lebensstil</h1>
        <p className="page__lead">
          Was bringt dir ein hoher Kontostand, wenn du ihn nie ausgibst? Hier kaufst du Dinge, die etwas bewirken: ein Dinner an Bord öffnet Türen, eine Gala bringt neue Kontakte, ein Verein macht
          dich bekannt. Alles kostet laufend Geld. Dein Vermögen zählt die Werte mit, aber nicht zum vollen Preis.
        </p>
      </header>

      <WealthTabs
        storageKey="boardroom:lifestyle-tab"
        tabs={[
          { id: "overview", label: "Überblick" },
          { id: "yacht", label: "Yacht", count: yacht ? 1 : 0 },
          { id: "art", label: "Kunst", count: open ? 1 : 0 },
          { id: "club", label: "Fußballclub", count: club ? 1 : 0 },
          { id: "estate", label: "Weingut & Rennstall", count: (ls.winery ? 1 : 0) + (ls.racing ? 1 : 0) },
          { id: "gala", label: "Gala & Mäzen" },
        ]}
      >
        <section aria-label="Überblick">
          <div className="kpis">
            <div>
              <small>Werte im Lebensstil</small>
              <b>{eur(owned)}</b>
              <span>zählen zum Vermögen</span>
            </div>
            <div>
              <small>Laufende Kosten im Monat</small>
              <b>{eur(costSum)}</b>
              <span>inklusive Fuhrpark {eur(garage)}</span>
            </div>
            <div>
              <small>Sichtbarer Luxus, 12 Monate</small>
              <b>{eur(press.amount)}</b>
              <span>{pct(press.share, 1)} deines Vermögens</span>
            </div>
            <div>
              <small>Die Presse sagt</small>
              <b>{verdict[0]}</b>
              <span>Stand der Wahrnehmung</span>
            </div>
          </div>

          <section className="panel">
            <h2 className="panel__title">Wie viel Show verträgt dein Vermögen?</h2>
            <div
              className="ls-meter"
              role="img"
              aria-label={`Sichtbarer Luxus ${pct(press.share, 1)} des Vermögens. Maßvoll zwischen ${pct(MEASURED_FROM, 1)} und ${pct(MEASURED_TO, 0)}, Protz ab ${pct(PROTZ_SHARE, 0)}.`}
              style={{ ["--ok-from" as string]: at(MEASURED_FROM), ["--ok-to" as string]: at(MEASURED_TO), ["--hi-from" as string]: at(PROTZ_SHARE) }}
            >
              <i style={{ left: at(Math.min(press.share, meterTop)) }} />
              <small style={{ left: at(MEASURED_FROM) }}>{pct(MEASURED_FROM, 1)}</small>
              <small style={{ left: at(MEASURED_TO) }}>{pct(MEASURED_TO, 0)}</small>
              <small style={{ left: at(PROTZ_SHARE) }}>Protz ab {pct(PROTZ_SHARE, 0)}</small>
            </div>
            <p>
              <b>{verdict[0]}.</b> {verdict[1]}
            </p>
            <p className="muted small">
              Gezählt wird, was andere sehen: Yacht und Rennstall voll, Verein, Weingut und Kunst nur zu einem Teil, dazu Fuhrpark und Jet. Wohltätigkeit zählt nicht. Käufe zahlst du privat oder,
              wenn du eine Holding hast, über die Holding; laufende Kosten gehen vom Privatkonto.
            </p>
          </section>

          <section className="panel">
            <h2 className="panel__title">Laufende Kosten</h2>
            {costs.length === 0 && garage === 0 ? (
              <p className="muted">Noch nichts im Besitz. Die Reiter zeigen, was es gibt.</p>
            ) : (
              <table className="ls-table">
                <thead>
                  <tr>
                    <th>Posten</th>
                    <th>Im Monat</th>
                  </tr>
                </thead>
                <tbody>
                  {costs.map((c) => (
                    <tr key={c.id}>
                      <td>{c.label}</td>
                      <td>{eur(c.amount)}</td>
                    </tr>
                  ))}
                  {garage > 0 && (
                    <tr>
                      <td>Fuhrpark (Fahrzeuge, Fahrer, Jet)</td>
                      <td>{eur(garage)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
            <p className="muted small mt">
              Im Monatsüberblick steht alles in der Zeile „Lebensstil“, Prämien, Preisgelder und die Weinlese schon abgezogen. Lernkarten im <Link href="/notizbuch">Notizbuch</Link>: Kunst als Anlage,
              Vereinsfinanzen.
            </p>
          </section>
        </section>

        <section aria-label="Yacht">
          <div className="ocards">
            {Object.values(YACHTS).map((y) => {
              const has = ls.yacht?.id === y.id;
              const why = buy(y.id === "motor" ? "yacht-motor" : "yacht-super");
              return (
                <article key={y.id} className={`card ocard${has ? " is-owned" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
                  <img className="ocard__foto" src={`/boardroom/yacht-${y.id}.webp`} alt="" width={888} height={528} loading="lazy" />
                  <div className="bd">
                    <div className="ch" style={{ margin: 0 }}>
                      <h3>{y.name}</h3>
                      <b>{eur(y.price)}</b>
                    </div>
                    <p className="muted small" style={{ margin: 0 }}>
                      {y.text}
                    </p>
                    <div className="specs">
                      <span>
                        Unterhalt <b>{eur(y.upkeep)}</b>
                      </span>
                      <span>
                        Dinner <b>+{y.warmth} Wärme</b>
                      </span>
                      <span>
                        Restwert <b>{eur(Math.round(y.price * y.resale))}</b>
                      </span>
                    </div>
                    <div className="row">
                      {has ? (
                        <ActionButton action={{ type: "lifestyle", move: "sell", item: "yacht" }} revision={revision} size="sm" variant="ghost">
                          Verkaufen für {eur(Math.round(y.price * y.resale))}
                        </ActionButton>
                      ) : (
                        <>
                          {buyBtn({ type: "lifestyle", move: "buy", item: y.id === "motor" ? "yacht-motor" : "yacht-super" }, "yacht", y.price, "Kaufen", why)}
                          {why && <span className="muted small">{why}</span>}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <section className="panel mt">
            <h2 className="panel__title">Dinner an Bord</h2>
            {yacht ? (
              <>
                <p className="muted">
                  Einmal im Monat lädst du einen Bekannten auf die {yacht.name} ein. Kostet einen Tag und {eur(yacht.dinner)}. Die Wärme steigt um {yacht.warmth} Punkte (Gesellige und Kulturfreunde noch
                  etwas mehr), und der Gast erinnert sich an den Gastgeber, wenn du später um einen Gefallen bittest.
                </p>
                <p>
                  <Link className="btn btn--primary" href="/toern">
                    Wochenende an Bord planen
                  </Link>
                </p>
                <HostForm place="yacht" guests={guests} revision={revision} label={`Dinner an Bord (${eur(yacht.dinner)})`} blocked={ls.yacht?.dinner === state.month ? "In diesem Monat schon eingeladen." : null} />
              </>
            ) : (
              <p className="muted">Mit einer Yacht lädst du einmal im Monat jemanden aus deinem Netzwerk zum Dinner ein. Das wärmt eine Beziehung stärker als jede Veranstaltung.</p>
            )}
          </section>
        </section>

        <section aria-label="Kunst">
          <div className="kpis">
            <div>
              <small>Kunstmarkt-Index</small>
              <b>{index.toLocaleString("de-DE", { maximumFractionDigits: 0 })}</b>
              <span>Start 100</span>
            </div>
            <div>
              <small>Deine Sammlung</small>
              <b>{eur(collectionValue)}</b>
              <span>
                {collection.length === 1 ? "1 Werk" : `${collection.length} Werke`}, nach {pct(ART_COMMISSION, 0)} Provision
              </span>
            </div>
            <div>
              <small>Gewinn aus Verkäufen</small>
              <b className={(art?.gains ?? 0) < 0 ? "neg" : undefined}>{eur(art?.gains ?? 0)}</b>
              <span>{art?.sold ?? 0} verkauft</span>
            </div>
          </div>
          <section className="panel">
            <h2 className="panel__title">Der Markt der letzten Jahre</h2>
            <IndexChart points={series} />
            <p className="muted small">
              Junge Kunst schwankt stärker als der Index, alte Meister ruhiger. Beim Kauf zahlst du {pct(ART_PREMIUM, 0)} Aufgeld, beim Verkauf über das Auktionshaus bleiben dir nach{" "}
              {pct(ART_COMMISSION, 0)} Provision rund {pct(1 - ART_COMMISSION, 0)} des Marktwerts. Dazu kommen Versicherung und Lager.
            </p>
          </section>

          {auction && auctionWork && (
            <section className="panel" aria-labelledby="ls-auction">
              <h2 className="panel__title" id="ls-auction">
                Live-Auktion bei Kessler &amp; Brandt
              </h2>
              <div className="ls-auction">
                <Canvas work={auctionWork} />
                <div>
                  <h3 style={{ margin: 0 }}>
                    {auctionWork.title} <span className="muted small">({auctionWork.year})</span>
                  </h3>
                  <p className="muted small" style={{ margin: "2px 0 8px" }}>
                    {auctionWork.artist} · Schätzpreis des Hauses {eur(workValue(state.seed, state.month, auctionWork))}
                  </p>
                  <ul className="ls-log" aria-live="polite">
                    {auction.log.map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                  {auction.status === "open" ? (
                    <div className="row">
                      {buyBtn(
                        { type: "lifestyle", move: "bid" },
                        "luxury",
                        Math.round((auction.bid + auction.step) * (1 + ART_PREMIUM)),
                        `Bieten: ${eur(auction.bid + auction.step)}`,
                        auction.top === "you" ? "Du hältst bereits das höchste Gebot." : pay === "p" && state.cash < Math.round((auction.bid + auction.step) * (1 + ART_PREMIUM)) ? "Dafür reicht das Konto nicht." : null,
                        auction.round === 0 ? 1 : undefined,
                      )}
                      <ActionButton action={{ type: "lifestyle", move: "leave" }} revision={revision} variant="ghost">
                        Aussteigen
                      </ActionButton>
                      <span className="muted small">
                        Höchstgebot {eur(auction.bid)} ({auction.top === "you" ? "du" : auction.top}) · {auction.rivals.length === 1 ? "ein weiterer Bieter" : "zwei weitere Bieter"} im Saal · plus {pct(ART_PREMIUM, 0)} Aufgeld
                      </span>
                    </div>
                  ) : (
                    <p>
                      <b>{auction.status === "won" ? "Zugeschlagen: das Werk ist deins." : "Die Auktion ist vorbei."}</b>
                    </p>
                  )}
                  <p className="muted small">Wer über den Marktwert hinaus bietet, kauft den Preis des Saals, nicht das Bild. Steig aus, bevor das Bieterfieber zuschlägt. Die Auktion läuft nur in diesem Monat.</p>
                </div>
              </div>
            </section>
          )}

          {collection.length > 0 && (
            <section className="panel">
              <h2 className="panel__title">Deine Sammlung</h2>
              <table className="ls-table">
                <thead>
                  <tr>
                    <th>Werk</th>
                    <th>Gezahlt</th>
                    <th>Marktwert</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {collection.map(({ o, w, value }) => (
                    <tr key={o.id}>
                      <td>
                        <b>{w.title}</b>
                        <br />
                        <small className="muted">
                          {w.artist}, {w.year}
                        </small>
                      </td>
                      <td>{eur(o.paid)}</td>
                      <td>{eur(value)}</td>
                      <td>
                        <ActionButton action={{ type: "lifestyle", move: "artSell", workId: o.id }} revision={revision} size="sm" variant="ghost">
                          Verkaufen für {eur(artProceeds(value))}
                        </ActionButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <h2 className="panel__title">Galerie</h2>
          <div className="ocards">
            {WORKS.filter((w) => !collection.some((c) => c.w.id === w.id)).map((w) => {
              const why = artBlocker(state, w.id, pay);
              return (
                <article key={w.id} className={`card ocard${why !== null ? " is-secondary" : ""}`}>
                  <Canvas work={w} />
                  <div className="bd">
                    <div className="ch" style={{ margin: 0 }}>
                      <h3>{w.title}</h3>
                      <b>{eur(artPrice(state, w))}</b>
                    </div>
                    <p className="muted small" style={{ margin: 0 }}>
                      {w.artist}, {w.year} · {w.beta >= 1.4 ? "junge Kunst, schwankt stark" : w.beta >= 1.1 ? "etabliert, mittleres Risiko" : "Klassiker, ruhiger Wert"}
                    </p>
                    <div className="row">
                      {buyBtn({ type: "lifestyle", move: "art", workId: w.id }, "luxury", artPrice(state, w), "Kaufen", why)}
                      {why && <span className="muted small">{why}</span>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-label="Fußballclub">
          {club && clubDef ? (
            <>
              <div className="kpis">
                <div>
                  <small>{clubDef.name}</small>
                  <b>{LEAGUES[club.league].name}</b>
                  <span>
                    {k < 10 ? `Spieltag ${club.played} von 34` : "Sommerpause"} · {club.points} Punkte
                  </span>
                </div>
                <div>
                  <small>Dein Anteil (51 %)</small>
                  <b>{eur(clubStake(club))}</b>
                  <span>Verein gesamt {eur(clubValue(club))}</span>
                </div>
                <div>
                  <small>Zuschuss im Monat</small>
                  <b>{eur(-LEAGUES[club.league].net[club.budget])}</b>
                  <span>Transferbudget {BUDGETS[club.budget].label.toLowerCase()}</span>
                </div>
                <div>
                  <small>Saisons</small>
                  <b>{club.seasons}</b>
                  <span>
                    {club.titles} Titel · {club.promotions} Aufstiege · {club.relegations} Abstiege
                  </span>
                </div>
              </div>
              <section className="panel">
                <h2 className="panel__title">Transferbudget</h2>
                <p className="muted small">Die Entscheidung gilt ab sofort: Jeden Monat wird die Mannschaft stärker oder schwächer, sie fällt aber immer wieder Richtung Durchschnitt zurück.</p>
                <div className="ls-opts">
                  {(Object.keys(BUDGETS) as (keyof typeof BUDGETS)[]).map((b) => (
                    <div key={b} style={{ maxWidth: 320 }}>
                      <ActionButton action={{ type: "lifestyle", move: "budget", level: b }} revision={revision} variant={club.budget === b ? "primary" : "ghost"} size="sm" disabled={club.budget === b}>
                        {BUDGETS[b].label}: {eur(-LEAGUES[club.league].net[b])} im Monat
                      </ActionButton>
                      <p className="muted small" style={{ margin: "4px 0 0" }}>
                        {BUDGETS[b].text}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="small">
                  Stärke <b>{Math.round(club.strength)}</b> von 100 (erwartet {ppg(club.strength).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Punkte pro Spiel) · Stimmung der Fans <b>{Math.round(club.fans)}</b> von 100
                </p>
                <span className={`wl-bar${club.fans < 25 ? " wl-bar-warn" : club.fans >= 60 ? " wl-bar-good" : ""}`} role="img" aria-label={`Stimmung der Fans ${Math.round(club.fans)} von 100`}>
                  <i style={{ width: `${Math.round(club.fans)}%` }} />
                </span>
                {club.fans < 25 && <p className="neg small">Die Fans sind sauer. Bleibt das so, kostet es dich regelmäßig Ruf.</p>}
              </section>
              {club.history.length > 0 && (
                <section className="panel">
                  <h2 className="panel__title">Bisherige Saisons</h2>
                  <table className="ls-table">
                    <thead>
                      <tr>
                        <th>Saison</th>
                        <th>Liga</th>
                        <th>Ergebnis</th>
                        <th>Platz</th>
                      </tr>
                    </thead>
                    <tbody>
                      {club.history.map((h) => (
                        <tr key={h.season}>
                          <td>{h.season}</td>
                          <td>{LEAGUES[h.league].name}</td>
                          <td>{h.note}</td>
                          <td>{h.rank}.</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
              <div className="row">
                <ActionButton action={{ type: "lifestyle", move: "sell", item: "club" }} revision={revision} variant="ghost" size="sm">
                  Verein verkaufen für {eur(clubStake(club))}
                </ActionButton>
                {club.fans >= 70 && <span className="muted small">Die Fans lieben dich: Ein Verkauf kostet Ruf.</span>}
              </div>
            </>
          ) : (
            <>
              <p className="muted">
                Mit 51 % bist du Mehrheitseigner und zahlst jeden Monat das Defizit. Dafür trägst du das Prestige des Vereins, wirst in der Presse genannt und fieberst mit. Auf- und Abstieg bewegen
                Wert, Fanstimmung und deinen Ruf. Namen und Vereine sind frei erfunden. Lernkarte: Vereinsfinanzen.
              </p>
              <div className="ocards">
                {CLUBS.map((c) => {
                  const why = buy(`club-${c.id}`);
                  const price = clubPrice(c);
                  return (
                    <article key={c.id} className={`card ocard${why !== null ? " is-secondary" : ""}`}>
                      <Pic kind="club" />
                      <div className="bd">
                        <div className="ch" style={{ margin: 0 }}>
                          <h3>{c.name}</h3>
                          <b>{eur(price)}</b>
                        </div>
                        <p className="muted small" style={{ margin: 0 }}>
                          {LEAGUES[c.league].name} · {c.text}
                        </p>
                        <div className="specs">
                          <span>
                            Zuschuss <b>{eur(-LEAGUES[c.league].net.normal)}/Mon.</b>
                          </span>
                          <span>
                            Stärke <b>{c.strength}</b>
                          </span>
                        </div>
                        <div className="row">
                          {buyBtn({ type: "lifestyle", move: "buy", item: `club-${c.id}` }, "luxury", clubPrice(c), "Mehrheit kaufen", why)}
                          {why && <span className="muted small">{why}</span>}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>

        <section aria-label="Weingut und Rennstall">
          <h2 className="panel__title">Weingut</h2>
          <div className="ocards">
            <article className={`card ocard${ls.winery ? " is-owned" : ""}`}>
              <Pic kind="wine" />
              <div className="bd">
                <div className="ch" style={{ margin: 0 }}>
                  <h3>{WINERY.name}</h3>
                  <b>{eur(ls.winery ? ls.winery.value : WINERY.price)}</b>
                </div>
                <p className="muted small" style={{ margin: 0 }}>
                  {WINERY.text}
                </p>
                <div className="specs">
                  <span>
                    Unterhalt <b>{eur(WINERY.upkeep)}</b>
                  </span>
                  <span>
                    Lese im Oktober <b>um {eur(WINERY.harvest)}</b>
                  </span>
                  <span>
                    Events <b>+3 Wärme</b>
                  </span>
                </div>
                <div className="row">
                  {ls.winery ? (
                    <ActionButton action={{ type: "lifestyle", move: "sell", item: "winery" }} revision={revision} size="sm" variant="ghost">
                      Verkaufen für {eur(ls.winery.value)}
                    </ActionButton>
                  ) : (
                    <>
                      {buyBtn({ type: "lifestyle", move: "buy", item: "winery" }, "luxury", WINERY.price, "Kaufen", buy("winery"))}
                      {buy("winery") && <span className="muted small">{buy("winery")}</span>}
                    </>
                  )}
                </div>
              </div>
            </article>
            <article className="card ocard" style={{ gridColumn: "span 2" }}>
              <div className="bd">
                <h3>Jahrgänge und Weinproben</h3>
                {ls.winery ? (
                  <>
                    <p className="muted small" style={{ margin: 0 }}>
                      Jeden Oktober kommt die Lese: {Object.values(VINTAGES).map((v) => `${v.label} (${Math.round(v.chance * 100)} %)`).join(", ")}. Ein Jahrhundertjahrgang bringt Ruf, ein schwacher
                      kostet Wert.
                    </p>
                    <p className="small" style={{ margin: 0 }}>
                      {ls.winery.vintages} Lesen bisher, {ls.winery.tops} Spitzenjahrgänge.
                      {ls.winery.last && ` Zuletzt: ${VINTAGES[ls.winery.last.quality].label}, ${eur(ls.winery.last.revenue)}.`}
                    </p>
                    <HostForm place="winery" guests={guests} revision={revision} label={`Weinprobe (${eur(3500)})`} blocked={ls.winery.tasting === state.month ? "In diesem Monat schon eingeladen." : null} />
                  </>
                ) : (
                  <p className="muted small" style={{ margin: 0 }}>
                    Mit dem Gut lädst du zur Weinprobe ein (+16 Wärme, einmal im Monat), und bei jedem Netzwerk-Event sind die Gäste etwas wärmer, weil du eine Flasche mitbringst.
                  </p>
                )}
              </div>
            </article>
          </div>

          <h2 className="panel__title mt">Rennstall</h2>
          <div className="ocards">
            {Object.values(RACING).map((r) => {
              const item = r.tier === "kunden" ? "racing-kunden" : "racing-werk";
              const has = ls.racing?.tier === r.tier;
              const why = buy(item);
              return (
                <article key={r.tier} className={`card ocard${has ? " is-owned" : ""}`}>
                  <Pic kind="racing" />
                  <div className="bd">
                    <div className="ch" style={{ margin: 0 }}>
                      <h3>{r.name}</h3>
                      <b>{eur(r.price)}</b>
                    </div>
                    <p className="muted small" style={{ margin: 0 }}>
                      {r.text}
                    </p>
                    <div className="specs">
                      <span>
                        Unterhalt <b>{eur(r.upkeep)}</b>
                      </span>
                      <span>
                        Sieg <b>{pct(r.win, 0)}</b> pro Rennen
                      </span>
                      <span>
                        Titel <b>{r.title} Siege</b>
                      </span>
                    </div>
                    {has && ls.racing && (
                      <p className="small" style={{ margin: 0 }}>
                        {ls.racing.races} Rennen: {ls.racing.wins} Siege, {ls.racing.podiums} Podien, {ls.racing.titles} Titel. Saison April bis Oktober, in diesem Jahr {ls.racing.seasonWins} Siege.
                      </p>
                    )}
                    <div className="row">
                      {has ? (
                        <ActionButton action={{ type: "lifestyle", move: "sell", item: "racing" }} revision={revision} size="sm" variant="ghost">
                          Verkaufen für {eur(Math.round(r.price * r.resale))}
                        </ActionButton>
                      ) : (
                        <>
                          {buyBtn({ type: "lifestyle", move: "buy", item }, "luxury", r.price, "Kaufen", why)}
                          {why && <span className="muted small">{why}</span>}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-label="Gala und Mäzen">
          <p className="muted">
            Wohltätigkeit zählt nicht als Show. Ein Abend für einen guten Zweck bringt Ruf und neue Gesichter, einmalig und ohne laufende Kosten.
            {state.wealth?.foundation ? " Deine Stiftung steht als Partner auf der Einladung und bringt einen Ruf-Punkt extra." : " Mit einer Stiftung (Stiftung & Dynastie) bringt jede Gala einen Ruf-Punkt extra."}
          </p>
          <div className="ocards">
            {Object.values(GALAS).map((g) => {
              const why = galaBlocker(state, g.tier, pay);
              return (
                <article key={g.tier} className={`card ocard${why !== null ? " is-secondary" : ""}`}>
                  <Pic kind="gala" />
                  <div className="bd">
                    <div className="ch" style={{ margin: 0 }}>
                      <h3>{g.name}</h3>
                      <b>{eur(g.cost)}</b>
                    </div>
                    <p className="muted small" style={{ margin: 0 }}>
                      {g.text}
                    </p>
                    <div className="specs">
                      <span>
                        Ruf <b>+{g.reputation}</b>
                      </span>
                      <span>
                        Neue Kontakte <b>bis {g.meet}</b>
                      </span>
                      <span>
                        Wieder nach <b>{MONATE(g.cooldown)}</b>
                      </span>
                    </div>
                    <div className="row">
                      {buyBtn({ type: "lifestyle", move: "gala", tier: g.tier }, "event", g.cost, "Ausrichten", why, g.days)}
                      {why && <span className="muted small">{why}</span>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </WealthTabs>
    </div>
  );
}
