import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { payerChoices } from "@/lib/game/consumption";
import { netWorth } from "@/lib/game/engine";
import { holdingsOf } from "@/lib/game/tax";
import type { ConsumptionKind } from "@/lib/game/tax-types";
import type { GameAction } from "@/lib/game/types";
import {
  buyBlocker,
  guestsOf,
  lifestyleRead,
  lifestyleValue,
  MEASURED_FROM,
  MEASURED_TO,
  monthlyCosts,
  PROTZ_SHARE,
  protzState,
  RACING,
  VINTAGES,
  WINERY,
  YACHTS,
  type BuyItem,
} from "@/lib/game/lifestyle";
import { garageUpkeep } from "@/lib/game/travel";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { WealthTabs } from "@/components/wealth/WealthTabs";
import { WELT, type WeltBild } from "@/lib/welt";
import { HostForm } from "./HostForm";

// Lebensstil: Geld ausgeben, das etwas bewirkt. Jedes Stück hat einen Nutzen
// (Kontakte, Ruf, Prestige) und einen Preis. Wer im Verhältnis zum Vermögen zu
// viel zeigt, liest davon in der Zeitung.

const ICONS: Record<string, string> = {
  wine: "M22 8h20c0 14-3 22-10 22S22 22 22 8zM32 30v22M22 56h20M23 17h18",
  racing: "M8 44l6-14 12-8h18l10 10 4 12zM18 48a6 6 0 100 .1M46 48a6 6 0 100 .1M26 22l-4 8M36 22v8",
};

function Pic({ kind, label, bild }: { kind: keyof typeof ICONS; label?: string; bild?: WeltBild }) {
  if (bild) return <div className="ls-ph ls-ph--bild" role="img" aria-label={bild.alt} style={{ backgroundImage: `url(${bild.img})` }} />;
  return (
    <div className="ls-ph" role="img" aria-label={label ?? "Platzhalter für ein Bild"}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d={ICONS[kind]} />
      </svg>
    </div>
  );
}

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
  const guests = guestsOf(state);

  return (
    <div className="page lifestyle">
      <header className="page__head">
        <p className="eyebrow">Besitz &amp; Leben</p>
        <h1 className="page__title">Lebensstil</h1>
        <p className="page__lead">
          Was bringt dir ein hoher Kontostand, wenn du ihn nie ausgibst? Hier kaufst du Dinge, die etwas bewirken: ein Wochenende an Bord bringt Leute zusammen, eine Weinprobe wärmt Kontakte. Alles kostet laufend Geld. Dein Vermögen zählt die Werte mit, aber nicht zum vollen Preis.
        </p>
      </header>

      <WealthTabs
        storageKey="boardroom:lifestyle-tab"
        tabs={[
          { id: "overview", label: "Überblick" },
          { id: "yacht", label: "Yacht", count: yacht ? 1 : 0 },
          { id: "estate", label: "Weingut & Rennstall", count: (ls.winery ? 1 : 0) + (ls.racing ? 1 : 0) },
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
              Gezählt wird, was andere sehen: Yacht und Rennstall voll, das Weingut nur zu einem Teil, dazu Fuhrpark und Jet. Käufe zahlst du privat oder,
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
              Im Monatsüberblick steht alles in der Zeile „Lebensstil“, Prämien, Preisgelder und die Weinlese schon abgezogen.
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

        <section aria-label="Weingut und Rennstall">
          <h2 className="panel__title" style={{ color: "#fff" }}>
            Weingut
          </h2>
          <div className="ocards">
            <article className={`card ocard${ls.winery ? " is-owned" : ""}`}>
              <Pic kind="wine" bild={WELT.weinkeller} />
              <div className="bd">
                <div className="ch" style={{ margin: 0 }}>
                  <h3>{WINERY.name}</h3>
                  <b>{eur(ls.winery ? ls.winery.value : WINERY.price)}</b>
                </div>
                <p className="muted small" style={{ margin: 0 }}>
                  {WINERY.text}
                  {!ls.winery && " Einmal im Monat lädst du jemanden aus deinem Netzwerk zur Weinprobe ein, das wärmt eine Beziehung um 16 Punkte."}
                </p>
                <div className="specs">
                  <span>
                    Unterhalt <b>{eur(WINERY.upkeep)}</b>
                  </span>
                  <span>
                    Lese im Oktober <b>um {eur(WINERY.harvest)}</b>
                  </span>
                  <span>
                    Kreis <b>Unternehmerfamilien</b>
                  </span>
                  <span>
                    Kellerabend <b>bei dir, alle kommen</b>
                  </span>
                </div>
                <div className="row">
                  {ls.winery ? (
                    <>
                    <Link className="btn btn--primary btn--sm" href="/netzwerk#kreise">
                      Zum Kellerabend einladen
                    </Link>
                    <ActionButton action={{ type: "lifestyle", move: "sell", item: "winery" }} revision={revision} size="sm" variant="ghost">
                      Verkaufen für {eur(ls.winery.value)}
                    </ActionButton>
                    </>
                  ) : (
                    <>
                      {buyBtn({ type: "lifestyle", move: "buy", item: "winery" }, "luxury", WINERY.price, "Kaufen", buy("winery"))}
                      {buy("winery") && <span className="muted small">{buy("winery")}</span>}
                    </>
                  )}
                </div>
              </div>
            </article>
            {ls.winery && (
            <article className="card ocard" style={{ gridColumn: "span 2", alignSelf: "start" }}>
              <div className="bd" style={{ alignContent: "start", gap: 14 }}>
                <h3>Jahrgänge und Weinproben</h3>
                    <p className="muted small" style={{ margin: 0 }}>
                      Jeden Oktober kommt die Lese: {Object.values(VINTAGES).map((v) => `${v.label} (${Math.round(v.chance * 100)} %)`).join(", ")}. Ein Jahrhundertjahrgang bringt Ruf, ein schwacher
                      kostet Wert.
                    </p>
                    <p className="small" style={{ margin: 0 }}>
                      {ls.winery.vintages === 1 ? "Eine Lese" : `${ls.winery.vintages} Lesen`} bisher, {ls.winery.tops === 1 ? "ein Spitzenjahrgang" : `${ls.winery.tops} Spitzenjahrgänge`}.
                      {ls.winery.last && ` Zuletzt: ${VINTAGES[ls.winery.last.quality].label}, ${eur(ls.winery.last.revenue)}.`}
                    </p>
                    <HostForm place="winery" guests={guests} revision={revision} label={`Weinprobe (${eur(3500)})`} blocked={ls.winery.tasting === state.month ? "In diesem Monat schon eingeladen." : null} />
              </div>
            </article>
            )}
          </div>

          <h2 className="panel__title" style={{ marginTop: 28 }}>
            Rennstall
          </h2>
          <div className="ocards">
            {Object.values(RACING).map((r) => {
              const item = r.tier === "kunden" ? "racing-kunden" : "racing-werk";
              const has = ls.racing?.tier === r.tier;
              const why = buy(item);
              return (
                <article key={r.tier} className={`card ocard${has ? " is-owned" : ""}`}>
                  <Pic kind="racing" bild={WELT.garage} />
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
                      <span>
                        Kreis <b>Industrievorstände</b>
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
      </WealthTabs>
    </div>
  );
}
