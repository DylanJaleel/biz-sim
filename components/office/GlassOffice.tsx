import Link from "next/link";
import { monthLabel, monthName } from "@/lib/game/config";
import { careerOf } from "@/lib/game/career";
import { ownsPenthouse } from "@/lib/game/estate";
import { altTotals } from "@/lib/game/alternatives";
import { heirInCharge } from "@/lib/game/dynasty";
import { daysLeft, netWorth } from "@/lib/game/engine";
import { honorarStufe } from "@/lib/game/gigs";
import { holdingsValue } from "@/lib/game/market";
import { monthDays, OFFICES, officeOf } from "@/lib/game/office";
import { LESSONS } from "@/lib/game/lessons";
import { deskView, nextStepView } from "@/lib/game/views";
import { estatePage } from "@/lib/game/wealth-views";
import { creditedValue } from "@/lib/game/venture";
import { calendarEvents } from "@/lib/game/network-views";
import { consortiumValue } from "@/lib/game/consortium";
import { kellerWert } from "@/lib/game/home-life";
import { scoutWert } from "@/lib/game/scout";
import { lifestyleValue } from "@/lib/game/lifestyle";
import { garageOf, garageValue } from "@/lib/game/travel";
import { depotValue } from "@/lib/game/holdco";
import { holdingsOf } from "@/lib/game/tax";
import { TROPHIES } from "@/lib/game/trophies";
import { cityOf } from "@/lib/game/travel";
import { currentGame } from "@/lib/current-game";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, eurShort, pct } from "@/components/game/format";
import { DotChart, Gauge, LineChart } from "@/components/ui/Charts";
import { Disclosure } from "@/components/ui/Disclosure";
import { dateParts } from "@/components/network/ring";
import { NextStepCard } from "./NextStepCard";
import { todayView } from "@/lib/game/moments-views";
import { TodayBar } from "@/components/moments/TodayBar";
import { rang } from "@/lib/game/ruf";

// Das Büro als Finanz-Dashboard: Vermögen und seine Zusammensetzung, der
// Verlauf, Kennzahlen, was heute zu entscheiden ist, Post, Termine und der
// Zufluss aufs Privatkonto. Alles aus dem Spielstand, nichts erfunden.

const TONE: Record<"urgent" | "normal" | "calm", string> = { urgent: "k-neg", normal: "k-warn", calm: "k-pos" };

function initials(name: string): string {
  const parts = name
    .replace(/[^\p{L}\s-]/gu, "")
    .split(/\s+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "numeric", hour12: false }).format(new Date()));
  return hour < 11 ? "Guten Morgen." : hour < 18 ? "Guten Tag." : "Guten Abend.";
}

const shortMonth = (m: number) => monthName(m).slice(0, 3);
const mio = (v: number) => (Math.abs(v) >= 999_500_000 ? eurShort(v) : (Math.abs(v) >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio.` : Math.abs(v) >= 1000 ? `${Math.round(v / 1000).toLocaleString("de-DE")} Tsd.` : `${Math.round(v)}`));

export async function GlassOffice() {
  const { state, revision } = await currentGame();
  const desk = deskView(state, LESSONS.length);
  const office = officeOf(state);
  const upgrade = OFFICES[office.level + 1];
  const worth = netWorth(state);
  const total = monthDays(state);
  const free = daysLeft(state);
  const career = careerOf(state);
  const next = career.steps.find((s) => !s.done && !s.side);
  const step = nextStepView(state);
  const estate = estatePage(state);
  const alt = altTotals(state);

  // Zusammensetzung des Vermögens: die Posten ergeben genau das Vermögen aus dem Kopf der Seite.
  const active = state.startups.filter((s) => s.status === "active" && !s.corporate);
  const own = active.filter((s) => s.stake >= 50);
  const minority = active.filter((s) => s.stake < 50);
  const sum = (xs: typeof active) => xs.reduce((a, s) => a + creditedValue(s), 0);
  const locked = state.lockups.reduce((a, l) => a + l.amount * (state.market.prices.tech / l.index), 0);
  const debt = state.loans.reduce((a, l) => a + l.balance, 0);
  const holdings = holdingsOf(state);
  const heldCash = holdings.reduce((a, h) => a + h.cash, 0);
  const heldDepot = holdings.reduce((a, h) => a + depotValue(state, h), 0);
  const parts = [
    { id: "depot", label: "Depot", note: "Wertpapiere im Markt", value: holdingsValue(state.market), color: "var(--c1)" },
    { id: "firmen", label: "Eigene Firmen", note: own.length === 1 ? "1 Firma, Wert deines Anteils" : `${own.length} Firmen, Wert deiner Anteile`, value: sum(own), color: "var(--c2)" },
    { id: "immo", label: "Immobilien", note: estate.totals.count === 0 ? "noch kein Objekt" : `${estate.totals.count === 1 ? "1 Objekt" : `${estate.totals.count} Objekte`}, nach Hypothek`, value: estate.totals.equity, color: "var(--c3)" },
    { id: "anlagen", label: "Anlagen", note: alt.count === 1 ? "1 Beteiligung oder Darlehen" : `${alt.count} Beteiligungen und Darlehen`, value: alt.total, color: "color-mix(in srgb, var(--c3) 50%, var(--c5))" },
    { id: "konto", label: "Konto", note: "Privatkapital", value: state.cash, color: "var(--c4)" },
    { id: "holdings", label: "Geld in Holdings", note: heldDepot > 0 ? "Konten und Depots deiner Holdings" : "Konten deiner Holdings", value: heldCash + heldDepot, color: "color-mix(in srgb, var(--c2) 50%, var(--c4))" },
    { id: "beteiligungen", label: "Beteiligungen", note: minority.length === 1 ? "1 Minderheitsanteil" : `${minority.length} Minderheitsanteile`, value: sum(minority) + scoutWert(state), color: "var(--c5)" },
    { id: "konsortien", label: "Konsortien", note: "Dein Teil an gemeinsamen Käufen", value: consortiumValue(state), color: "color-mix(in srgb, var(--c5) 55%, var(--c1))" },
    { id: "sonst", label: "Fuhrpark, Lebensstil, Sperrfristen", note: "Fahrzeuge, Kunst, Verein, Yacht zum Restwert; gesperrte Anteile", value: garageValue(state) + lifestyleValue(state) + kellerWert(state) + locked, color: "var(--c6)" },
  ].filter((p) => p.value > 0.5 || p.id === "konto");
  const gross = parts.reduce((a, p) => a + Math.max(0, p.value), 0);

  // Verlauf: Monatsabschlüsse, älteste zuerst, dazu der Stand von heute.
  const past = [...state.reports].reverse().filter((r) => r.worth !== undefined);
  const series = [...past.map((r) => ({ label: shortMonth(r.month), value: r.worth! })), { label: shortMonth(state.month), value: Math.max(0, worth) }];
  const last = past.at(-1);
  const delta = last ? worth - last.worth! : null;
  const yearChange = state.yearWorth > 0 ? (worth - state.yearWorth) / state.yearWorth : null;

  // Zufluss aufs Privatkonto: Einnahmen der letzten Monate, ohne Ausgaben.
  const inflow = [...state.reports]
    .reverse()
    .slice(-12)
    .map((r) => {
      const i = r.income;
      return { label: shortMonth(r.month), value: i ? Math.max(0, i.consulting) + Math.max(0, i.boardFees) + Math.max(0, i.payouts) + Math.max(0, i.dividends ?? 0) + Math.max(0, i.interest) + Math.max(0, i.mandates ?? 0) + Math.max(0, i.estate ?? 0) + Math.max(0, i.anlagen ?? 0) : 0 };
    });
  const flowMax = Math.max(1, ...inflow.map((f) => f.value));
  const flowStep = (() => {
    const raw = flowMax / 9;
    const p = 10 ** Math.floor(Math.log10(raw));
    return (raw / p <= 1 ? 1 : raw / p <= 2 ? 2 : raw / p <= 5 ? 5 : 10) * p;
  })();

  const mails = [...state.mails].sort((a, b) => b.month - a.month).slice(0, 4);
  const events = calendarEvents(state).slice(0, 3);
  const booked = state.calendar.slice(0, 4);
  const gigs = state.gigs.filter((g) => g.month === state.month && g.status !== "expired");
  const ride = [...garageOf(state)].sort((a, b) => b.price - a.price)[0];
  const showcase = [...estate.owned].sort((a, b) => b.value - a.value)[0];
  const earned = state.trophies.length;

  return (
    <div className="page buero">
      <header className="page__head head-split">
        <div>
          <p className="eyebrow">{monthLabel(state.month)}</p>
          <h1 className="page__title" id="buero-title">
            {greeting()}
          </h1>
          <p className="page__lead">
            {delta !== null && last ? `Dein Vermögen ist seit dem letzten Abschluss um ${eur(Math.abs(delta))} ${delta >= 0 ? "gewachsen" : "gesunken"}. ` : ""}
            {desk.tasks.length === 0 ? "Heute liegt nichts an." : desk.tasks.length === 1 ? "Eine Sache braucht heute deine Aufmerksamkeit." : `${desk.tasks.length} Dinge brauchen heute deine Aufmerksamkeit.`}
          </p>
        </div>
        <div className="row head-actions">
          <Link href="/schreibtisch" className="btn btn--hero-ghost">
            Laptop zuklappen
          </Link>
          <Link href="/kalender" className="btn btn--hero-ghost">
            Kalender
          </Link>
          <Link href="/post" className="btn btn--hero">
            {desk.unread > 0 ? `Post (${desk.unread} neu)` : "Zur Post"}
          </Link>
        </div>
      </header>

      <TodayBar today={todayView(state)} revision={revision} />

      {step && (
        <div className="card mb">
          <NextStepCard step={step} revision={revision} />
        </div>
      )}

      {heldCash >= 1_000_000 && (
        <p className="card mb notice">
          <b>Geld in der Holding: {eur(heldCash)}.</b> Ausschütten oder dort investieren, etwa über eine Familienholding in Immobilien.{" "}
          <Link href="/holding">Zur Holding</Link>
        </p>
      )}

      <div className="g g-buero">
        <section className="card a-verm" aria-labelledby="verm-t">
          <div className="ch">
            <div>
              <h2 id="verm-t">Vermögen</h2>
              <small>Stand {monthLabel(state.month)}</small>
            </div>
          </div>
          <div className="big">{eur(worth)}</div>
          <div className={delta !== null && delta < 0 ? "neg" : "pos"}>
            {delta !== null ? (
              <>
                {delta >= 0 ? "+" : "−"}
                {eur(Math.abs(delta))} zum letzten Abschluss
              </>
            ) : yearChange !== null ? (
              <>
                {yearChange >= 0 ? "+" : "−"}
                {pct(Math.abs(yearChange))} im Jahr
              </>
            ) : (
              "Der Verlauf füllt sich mit jedem Monatsabschluss."
            )}
          </div>
          <p className="lbl mt" style={{ margin: "14px 0 0" }}>
            Zusammensetzung, Balkenlänge = Anteil am Bruttovermögen {eur(gross)}
          </p>
          <div className="stack" role="img" aria-label="Zusammensetzung des Vermögens">
            {parts.map((p) => (
              <i key={p.id} style={{ width: `${(Math.max(0, p.value) / Math.max(1, gross)) * 100}%`, background: p.color }} />
            ))}
          </div>
          {debt > 0 && (
            <div className="stack debt" role="img" aria-label="Schulden" style={{ width: `${Math.min(100, (debt / Math.max(1, gross)) * 100)}%` }}>
              <i style={{ width: "100%" }} />
            </div>
          )}
          <ul className="comp">
            {parts.map((p) => (
              <li key={p.id}>
                <span className="dt" style={{ background: p.color }} aria-hidden="true" />
                <span>
                  <b>{p.label}</b>
                  <small>{p.note}</small>
                </span>
                <span className="v">{eur(p.value)}</span>
                <span className="p">{pct(Math.max(0, p.value) / Math.max(1, gross))}</span>
              </li>
            ))}
            {debt > 0 && (
              <li>
                <span className="dt debt-dt" aria-hidden="true" />
                <span>
                  <b>Schulden</b>
                  <small>Kredite aus dem Spiel</small>
                </span>
                <span className="v neg">{eur(-debt)}</span>
                <span className="p">{pct(debt / Math.max(1, gross))}</span>
              </li>
            )}
          </ul>
        </section>

        <section className="card a-verl" aria-labelledby="verl-t">
          <div className="ch">
            <div>
              <h2 id="verl-t">Vermögensverlauf</h2>
              <small>Monatsabschlüsse, zuletzt {monthLabel(state.month)}</small>
            </div>
          </div>
          {series.length >= 3 ? (
            <LineChart x={series.map((s) => s.label)} y={series.map((s) => s.value)} fmt={mio} tipFmt={eur} label={`Vermögen der letzten ${series.length} Monate`} height={260} />
          ) : (
            <p className="muted">Der Verlauf füllt sich mit jedem Monatsabschluss.</p>
          )}
        </section>

        <div className="kenn a-kenn">
          <div className="card tile">
            <div className="lbl">Privatkapital</div>
            <div className="mid">{eur(state.cash)}</div>
            <div className="sub">auf dem Konto</div>
          </div>
          <div className="card tile">
            <div className="lbl">Depot</div>
            <div className="mid">{eur(holdingsValue(state.market))}</div>
            <div className="sub">
              <Link href="/boerse">zur Börse</Link>
            </div>
          </div>
          <div className="card tile">
            <div className="lbl">Ruf</div>
            <Gauge value={state.reputation} max={100} text={String(state.reputation)} label={`Ruf ${state.reputation} von 100`} />
          </div>
          <div className="card tile">
            <div className="lbl">Tage frei im {monthName(state.month)}</div>
            <div className="mid">
              {free} von {total}
            </div>
            <div className="prog" role="img" aria-label={`${free} von ${total} Tagen frei`}>
              <i style={{ width: `${(free / total) * 100}%` }} />
            </div>
          </div>
        </div>

        <section className="card feature a-hand" aria-labelledby="hand-t">
          <div className="ch">
            <div>
              <h2 id="hand-t">Handlungsbedarf</h2>
              <small>{desk.tasks.length === 1 ? "1 Punkt" : `${desk.tasks.length} Punkte`}</small>
            </div>
          </div>
          {desk.tasks.length === 0 ? (
            <p className="muted">Gerade liegt nichts an. Schließ den Monat ab, wenn deine Tage verbraucht sind.</p>
          ) : (
            <ul className="dl">
              {desk.tasks.slice(0, 5).map((t, i) => (
                <li key={i}>
                  <span className={`dot ${TONE[t.tone]}`} aria-hidden="true" />
                  <Link href={t.href} className="tx">
                    <b>{t.text}</b>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {honorarStufe(worth).faktor > 1 && <p className="muted small">Kleine Anfragen sagt dein Büro für dich ab. Zu dir kommen höchstens {honorarStufe(worth).hoechstens === 1 ? "ein Auftrag" : `${honorarStufe(worth).hoechstens} Aufträge`} im Monat, mit einem Honorar, das zu dir passt.</p>}
        </section>

        <section className="card a-post" aria-labelledby="post-t">
          <div className="ch">
            <div>
              <h2 id="post-t">Post</h2>
              <small>{desk.unread === 0 ? "alles gelesen" : `${desk.unread} ungelesen`}</small>
            </div>
            <Link href="/post">Alle</Link>
          </div>
          {mails.length === 0 ? (
            <p className="muted">Noch keine Post.</p>
          ) : (
            <ul className="dl">
              {mails.map((m) => (
                <li key={m.id}>
                  <span className="av" aria-hidden="true">
                    {initials(m.from)}
                  </span>
                  <Link href={`/post?mail=${m.id}`} className="tx">
                    <b>{m.from}</b>
                    <small>{m.subject}</small>
                  </Link>
                  {!m.read && <span className="tag--soft">Neu</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card a-term" aria-labelledby="term-t">
          <div className="ch">
            <div>
              <h2 id="term-t">Termine und Aufträge</h2>
              <small>{monthName(state.month)}</small>
            </div>
            <Link href="/kalender">Kalender</Link>
          </div>
          {events.length === 0 && booked.length === 0 && gigs.length === 0 ? (
            <p className="muted">In diesem Monat steht nichts im Kalender.</p>
          ) : (
            <ul className="dl">
              {events.map((e) => {
                const d = dateParts(e.month);
                return (
                  <li key={e.id}>
                    <span className="date" aria-hidden="true">
                      <small>{d.year || "Jahr"}</small>
                      <b>{d.month}</b>
                    </span>
                    <Link href="/netzwerk#termine" className="tx">
                      <b>{e.name}</b>
                      <small>{e.status === "invited" ? "Einladung offen" : e.status === "attended" ? "besucht" : "zugesagt"}</small>
                    </Link>
                  </li>
                );
              })}
              {booked.map((c, i) => (
                <li key={`b${i}`}>
                  <span className="date" aria-hidden="true">
                    <small>Tag</small>
                    <b>{c.day}</b>
                  </span>
                  <span className="tx">
                    <b>{c.label}</b>
                    <small>{c.days === 1 ? "1 Tag" : `${c.days} Tage`}</small>
                  </span>
                </li>
              ))}
              {gigs.map((g) => (
                <li key={g.id}>
                  <span className="date" aria-hidden="true">
                    <small>{g.lux ? "Luxemburg" : g.standort ? "Standort" : "Auftrag"}</small>
                    <b>{g.standort || g.lux ? "Besuch" : eurShort(g.fee)}</b>
                  </span>
                  <Link href={`/auftrag/${g.id}`} className="tx">
                    <b>{g.title}</b>
                    <small>
                      {g.client} · {cityOf(g).name} · {g.status === "booked" ? (g.trip ? g.trip.head : "gebucht") : "Reise planen"}
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card a-flow" aria-labelledby="flow-t">
          <div className="ch">
            <div>
              <h2 id="flow-t">Zufluss aufs Privatkonto</h2>
              <small>Letzte Monate · Aufträge, Beiratshonorare, Ausschüttungen, Mieten · 1 Punkt = {eur(flowStep)}</small>
            </div>
          </div>
          {inflow.length >= 2 ? (
            <DotChart x={inflow.map((f) => f.label)} y={inflow.map((f) => f.value)} step={flowStep} fmt={mio} tipFmt={eur} label="Einnahmen der letzten Monate" height={250} />
          ) : (
            <p className="muted">Sobald du einen Monat abgeschlossen hast, siehst du hier, woher dein Geld kommt.</p>
          )}
        </section>

        <section className="card a-immo" aria-labelledby="immo-t">
          <div className="ph">
            {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
            <img src={`/boardroom/${showcase?.image ?? "immo-buero"}.webp`} alt="" loading="lazy" decoding="async" />
            {showcase && <span className="chipov bl">{showcase.cityName}</span>}
          </div>
          <div className="foot">
            <div>
              <h2 id="immo-t" className="mid" style={{ fontSize: 18, margin: 0 }}>
                {estate.totals.count === 0 ? "Immobilien" : estate.totals.count === 1 ? "1 Objekt" : `${estate.totals.count} Objekte`}
                {estate.totals.count > 0 && ` · ${eur(estate.totals.value)}`}
              </h2>
              <small className="muted">
                {estate.totals.count > 0
                  ? `Cashflow ${estate.totals.cashflowMonth >= 0 ? "+" : ""}${eur(estate.totals.cashflowMonth)} im Monat`
                  : estate.unlocked
                    ? "Noch kein Objekt im Bestand"
                    : "Noch kein Termin bei der Bank"}
              </small>
            </div>
            <Link href="/immobilien" className="btn">
              Immobilien
            </Link>
          </div>
        </section>
      </div>

      <nav className="quick" aria-label="Weitere Bereiche">
        <Link href="/vitrine" className="qlink">
          Vitrine · {earned} / {TROPHIES.length}
        </Link>
        <Link href="/fuhrpark" className="qlink">
          {ride && (
            // eslint-disable-next-line @next/next/no-img-element -- small static thumbnail
            <img src={`/boardroom/${ride.image}.webp`} alt="" />
          )}
          {ride ? `Fuhrpark · ${ride.name}` : "Fuhrpark"}
        </Link>
        <Link href="/holding" className="qlink">
          Holding
        </Link>
        <Link href="/notizbuch" className="qlink">
          Notizbuch · {desk.lessons} / {desk.lessonsTotal}
        </Link>
        <Link href="/netzwerk" className="qlink">
          Netzwerk
        </Link>
        <Link href="/boerse" className="qlink">
          {state.news.find((n) => n.month >= state.month - 1)?.title ?? state.market.headline}
        </Link>
      </nav>

      <section className="card mt" aria-label="Büro und Karriere">
        <Disclosure title="Büro und Karriere" hint={`${office.name} · ${career.title}`} quietOnWide>
          <div className="buero-grid">
            <div>
              <div className="lbl">Büro</div>
              <h2 id="buero-name" style={{ margin: "2px 0 6px", fontSize: 18 }}>
                {office.name}
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                {ownsPenthouse(state) ? "Du arbeitest aus deinem Penthouse: keine Büromiete. " : office.rent > 0 ? `${eur(office.rent)} Miete im Monat. ` : "Keine Miete. "}
                {heirInCharge(state) && `Generation 2: ${heirInCharge(state)!.name} führt das Tagesgeschäft. `}
                {office.perks.join(". ")}.
              </p>
              <div className="row mt">
                {upgrade && (
                  <ActionButton
                    action={{ type: "moveOffice", level: upgrade.level }}
                    revision={revision}
                    size="sm"
                    disabled={rang(state) < upgrade.reputation || worth < upgrade.worth || state.cash < upgrade.rent}
                  >
                    {`Umziehen: ${upgrade.name}`}
                  </ActionButton>
                )}
                {office.level > 0 && (
                  <ActionButton action={{ type: "moveOffice", level: office.level - 1 }} revision={revision} size="sm" variant="ghost">
                    {`Kleiner ziehen: ${OFFICES[office.level - 1]!.name}`}
                  </ActionButton>
                )}
              </div>
              {upgrade && (
                <p className="muted small" style={{ marginTop: 8 }}>
                  Nächste Stufe braucht {upgrade.reputation} Ruf{upgrade.worth > 0 && ` und ${eur(upgrade.worth)} Vermögen`}. Umzug kostet eine Monatsmiete.
                </p>
              )}
            </div>
            <div>
              <div className="lbl">Karriere</div>
              <h2 style={{ margin: "2px 0 6px", fontSize: 18 }}>{career.title}</h2>
              {next && (
                <p className="muted" style={{ margin: 0 }}>
                  Nächster Schritt: {next.requirement}
                </p>
              )}
              <div className="career-line">
                {career.steps.map((s) => (
                  <span key={s.title} className={s.done ? "is-done" : s === next ? "is-next" : undefined}>
                    {s.title}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Disclosure>
      </section>
    </div>
  );
}
