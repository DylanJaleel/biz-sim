import { anteilView } from "@/lib/game/anteile";
import { Anteilskauf } from "@/components/shares/Anteilskauf";
import { Berufen, DeinPlatz } from "./Beirat";
import { FirmenZeichen } from "@/components/marke/FirmenZeichen";
import { MarkenSchild } from "@/components/marke/Zeichen";
import { zeichenVon, logoVon } from "@/lib/game/marke";
import Link from "next/link";
import { saleBlocker, saleFee } from "@/lib/game/grossdeals";
import { PLATFORM_SALE, PLATFORM_SALE_DAYS } from "@/lib/game/mna-config";
import { SaleForm } from "@/components/mna/SaleForm";
import { notFound, redirect } from "next/navigation";
import { currentGame } from "@/lib/current-game";
import { ACTION_DAYS, monthLabel } from "@/lib/game/config";
import { companyView } from "@/lib/game/views";
import { companyRedirect } from "@/lib/game/mna-views";
import { familyValueView } from "@/lib/game/family";
import { COVENANT } from "@/lib/game/mna-config";
import { kassenbuch } from "@/lib/game/kasse";
import { FamilyValue } from "./FamilyValue";
import { Kunden } from "./Kunden";
import { kundenView } from "@/lib/game/kunden";
import { Kassenbuch } from "./Kassenbuch";
import { ActionButton } from "@/components/game/ActionButton";
import { Quartale } from "./Quartale";
import { annualGrowth, eur, kassenText, pct, runwayText } from "@/components/game/format";
import { INTEREST_LABEL, PERSONALITY_LABEL, peopleOf } from "@/components/boardroom/people";
import { VOTE_LABEL } from "@/components/boardroom/derive";
import { CapTableBar } from "@/components/shares/CapTableBar";
import { Haeuser } from "@/components/shares/Haeuser";
import { Indizes } from "@/components/shares/Indizes";
import { indexView } from "@/lib/game/indizes";
import { gesellschafter, haeuserView } from "@/lib/game/haeuser";
import { fmtPct } from "@/components/shares/holders";
import { ShareOfferRow } from "@/components/shares/ShareOfferRow";
import { shareBuyers } from "@/lib/game/holdco";
import { Disclosure } from "@/components/ui/Disclosure";
import { CompanyTabs, type CompanyPane } from "./CompanyTabs";
import { CovenantPrep } from "./CovenantPrep";
import { HelpersPanel } from "@/components/network/HelpersPanel";
import { helpersForCompany, hintsFor } from "@/lib/game/network-views";
import { ForecastTool } from "./ForecastTool";
import { LEANING_LABEL, PACE_LABEL, PHASE_LABEL } from "./labels";
import { Sparkline } from "./Sparkline";
import { VenturePane } from "./VenturePane";
import { companyValue, rundenStand, ventureEligible } from "@/lib/game/venture";
import { IPO_VALUE, ipoView } from "@/lib/game/boersengang";
import { FUSION, fusionView } from "@/lib/game/fusion";
import { RIVALE, rivalView } from "@/lib/game/rivalen";
import { FusionPanel } from "./FusionPanel";
import { RivalPanel } from "./RivalPanel";
import { Zukaeufe } from "@/components/mna/Zukaeufe";
import { zukaufView } from "@/lib/game/ma-view";
import { Teilverkauf } from "./Hype";
import { IpoPanel } from "./IpoPanel";
import { Notiert } from "./Notiert";
import { vorstandView } from "@/lib/game/vorstand";
import { VorstandPanel } from "./VorstandPanel";
import { notiertView } from "@/lib/game/notiert";
import { teilView } from "@/lib/game/teilverkauf";
import { corporatesView } from "@/lib/game/corporates";
import { CorporateSeat } from "./CorporateSeat";

/** So viele Entscheidungen stehen offen da, ältere sind eingeklappt. */
const PAST_SHOWN = 4;

const JUDGMENT_LABEL = {
  strong: "stark",
  fair: "vertretbar",
  weak: "schwach",
} as const;

export async function Company({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const found = state.startups.find((s) => s.id === id);
  if (!found || found.status === "offered" || found.status === "declined") {
    // An offer has its own page, an add-on lives on in its platform.
    const next = companyRedirect(state, id);
    if (next) redirect(next);
    notFound();
  }
  const view = companyView(state, id);
  const s = view.startup;
  const m = s.metrics;
  const kasse = kassenText(m.cash, m.opex, view.cashFlow);
  const vorstand = vorstandView(state, s);
  const notiert = notiertView(state, s);
  const aktien = notiert ? teilView(state, s) : null;
  const vormonat = s.history.find((h) => h.month === state.month - 1)?.cash ?? null;
  const buch = kassenbuch(s, state.month);
  const grund = buch && vormonat !== null ? [...buch.zeilen, ...buch.seither].filter((z) => Math.sign(z.betrag) === Math.sign(m.cash - vormonat)).sort((a, b) => Math.abs(b.betrag) - Math.abs(a.betrag))[0] : undefined;
  const people = peopleOf(view.board, Boolean(s.corporate), s.flags.includes("mittelstand"));
  const anteile = s.status === "active" && !s.corporate && !s.notiert ? anteilView(state, s) : null;
  const active = s.status === "active";
  const stand = rundenStand(state, s);
  const item = view.item;
  const corporate = Boolean(s.corporate);
  const verkaufSperre = saleBlocker(state, s);
  const fusion = fusionView(state, s);
  const vorJahr = s.history.find((h) => h.month === state.month - 12)?.revenue;
  const rivalen = rivalView(state, s);
  const haeuser = haeuserView(state, s);
  const indizes = indexView(state, s);
  const zukauf = zukaufView(state, s);
  const board = corporate ? "Aufsichtsrat" : "Beirat";
  const prepDays = (days: number) => (view.analyst ? 0 : days);
  // Family businesses valued on EBITDA: value drivers, trend and the owner's levers.
  const family = familyValueView(state, s, COVENANT);
  const canSit = view.agenda.length > 0 && (view.sitting || view.daysLeft >= ACTION_DAYS.meeting);
  // Vier Bereiche statt acht: Was entschieden wird, wie es läuft, wie es wächst und wem es gehört.
  const open = view.agenda.length + view.followUps.length;
  const owners = view.offers.length + view.exits.filter((e) => e.status === "open").length + (view.round ? 1 : 0);
  const panes: CompanyPane[] = [
    { id: "agenda", label: board, count: open },
    { id: "zahlen", label: "Zahlen" },
    ...(ventureEligible(s) && (active || s.venture) ? [{ id: "wachstum", label: "Wachstum" }] : []),
    ...(active && (zukauf || rivalen || fusion) ? [{ id: "zukaeufe", label: "Zukäufe", count: zukauf?.kandidaten.filter((k) => !k.pruefung).length }] : []),
    ...(!corporate ? [{ id: "anteile", label: "Gesellschafter", count: owners }] : []),
  ];

  const kunden = kundenView(state, s);
  const pastRow = (p: (typeof view.past)[number]) => (
                    <li key={p.id}>
                      <Link href={`/sitzung/${p.id}`} className="decision">
                        <span className="decision__month">{monthLabel(p.month)}</span>
                        <span className="decision__title">{p.title}</span>
                        <span className="decision__meta">
                          {p.status === "lapsed" ? (
                            <span className="tag tag--no">ohne Beirat</span>
                          ) : (
                            <>
                              {p.outcome && <span className={`tag tag--${p.outcome}`}>{p.outcomeLabel}</span>}
                              {p.judgment && <span className={`tag tag--judgment-${p.judgment}`}>Urteil {p.close ? "knapp" : JUDGMENT_LABEL[p.judgment]}</span>}
                              {p.delegated && <span className="tag">Operating Partner</span>}
                            </>
                          )}
                        </span>
                        {p.result && <span className={`decision__result decision__result--${p.result.good ? "good" : "bad"}`}>{p.result.text}</span>}
                      </Link>
                    </li>
  );

  const logo = logoVon(state);
  return (
    <div className="page company">
      <header className="page__head">
        <nav className="crumbs" aria-label="Pfad">
          <Link href="/">Büro</Link>
          <span aria-hidden="true">/</span>
          <Link href="/portfolio">Portfolio</Link>
          <span aria-hidden="true">/</span>
          <span>{s.name}</span>
        </nav>
        <div className="company__title">
          <FirmenZeichen name={s.name} sector={s.sector} eigen={zeichenVon(state, s.id)} art="weiss" className="firmenzeichen firmenzeichen--gross" />
          <div>
            <h1 className="page__title">{s.name}</h1>
            <p className="page__lead">
              {s.tagline} · {s.sector}
            </p>
            {logo && state.marke?.firmen[s.id] && <MarkenSchild logo={logo} wie={state.marke.firmen[s.id]!} />}
          </div>
          <span className="company__pills">
            {stand ? (
              <>
                <span className="pill">{stand.stufe}</span>
                {stand.bereit && <span className="pill pill--bereit">Bereit für {stand.bereit}</span>}
              </>
            ) : (
              s.stage && !active && <span className="pill">{s.stage}</span>
            )}
            <span className="pill">{PHASE_LABEL[s.phase]}</span>
            {active && s.pace && s.pace.kind !== "normal" && (
              <span className={`pill pill--pace-${s.pace.kind}`} title={s.pace.kind === "busy" ? s.pace.reason : "Gerade stehen wenige Themen an."}>
                {PACE_LABEL[s.pace.kind]}
              </span>
            )}
          </span>
        </div>
        {s.status === "dead" && <p className="notice notice--bad">Insolvent. Dein Anteil ist verloren. Was hätte man früher sehen können?</p>}
        {s.status === "sold" && <p className="notice notice--bad">Deinen Anteil musstest du mit Abschlag verkaufen, um flüssig zu bleiben.</p>}
        {s.status === "exited" && <p className="notice notice--good">Verkauft für {eur(s.exitValue ?? 0)}. Dein Erlös ging an dich oder an die Holding, der die Firma gehörte.</p>}
        {s.status === "merged" && (
          <p className="notice">
            Aufgegangen in <Link href={`/firma/${s.mergedInto}`}>{state.startups.find((x) => x.id === s.mergedInto)?.name ?? "einer anderen Firma"}</Link>. Hier siehst du nur noch die Zeit davor.
          </p>
        )}
        {view.associate && active && (
          <p className="notice">
            {s.vorstand
              ? `${s.vorstand.name} führt die Firma als Vorstand und entscheidet den Alltag. ${view.associate} hält als Operating Partner den Kontakt.`
              : `${view.associate} betreut diese Firma als Operating Partner. Vorlagen, die du bis Monatsende nicht selbst entscheidest, entscheidet ${view.associate} für dich.`}
          </p>
        )}
        {s.flags.includes("mittelstand") && active && s.stake > 50 && !s.lbo && (
          <p className="notice">Du hältst die Mehrheit. Verdient die Firma Geld, schüttet sie jedes Quartal aus, was über drei Monatskosten in der Kasse liegt.</p>
        )}
        {s.lbo && active && (
          <p className="notice">
            {s.lbo.bank > 0
              ? "Gekauft mit Bankkredit: Die Firma zahlt Zins und Tilgung, die Bank prüft jedes Quartal den Covenant. Ausschüttungen gibt es nur bei niedriger Verschuldung."
              : s.lbo.vendors.length > 0
                ? "Der Bankkredit ist abbezahlt, offen ist noch das Darlehen des Verkäufers. Was über drei Monatskosten in der Kasse liegt, wird jedes Quartal ausgeschüttet."
                : "Schuldenfrei: Alle Kredite aus dem Kauf sind abbezahlt. Was über drei Monatskosten in der Kasse liegt, wird jedes Quartal ausgeschüttet."}{" "}
            <Link href={`/plattform/${s.id}`}>{s.lbo.bank > 0 || s.lbo.vendors.length > 0 ? "Schulden und Bank ansehen" : "Kaufpreis und Kennzahlen"}</Link>
          </p>
        )}
        {corporate && (
          <p className="notice">Du sitzt im Aufsichtsrat: keine Anteile, feste Vergütung, eine Sitzung pro Quartal. Du kontrollierst den Vorstand, du führst nicht selbst.</p>
        )}
        {corporate && active && <CorporateSeat view={corporatesView(state)} id={s.id} revision={revision} month={state.month} />}
      </header>

      <CompanyTabs panes={panes} start={open > 0 || !active ? "agenda" : owners > 0 ? "anteile" : "zahlen"}>
        <section className="kpis" aria-label="Kennzahlen" data-pane="zahlen">
          <div>
            <small>Umsatz/Monat</small>
            <b>{eur(m.revenue)}</b>
            <span>{m.valuedOn !== "ebitda" ? `${pct(annualGrowth(m.growth))} Wachstum im Jahr` : vorJahr ? `${pct(m.revenue / vorJahr - 1)} zum Vorjahr` : `${pct(annualGrowth(m.growth))} Wachstum im Jahr`}</span>
          </div>
          <div>
            <small>Cashflow/Monat</small>
            <b className={view.cashFlow < 0 ? "neg" : "pos"}>{eur(view.cashFlow)}</b>
            <span>{view.service > 0 ? `nach ${eur(view.service)} Zins und Tilgung` : `Rohmarge ${pct(m.grossMargin, 0)}`}</span>
          </div>
          <div>
            <small>Kasse</small>
            <b>{eur(m.cash)}</b>
            <span className={kasse.knapp ? "neg" : undefined}>{kasse.text}</span>
            {vormonat !== null && Math.abs(m.cash - vormonat) > 0.5 * m.opex && <span>{m.cash < vormonat ? "−" : "+"}{eur(Math.abs(m.cash - vormonat))} seit dem Vormonat{grund ? `, vor allem: ${grund.was}` : ""}</span>}
          </div>
          <div>
            <small>{corporate ? "Firmenwert" : s.notiert ? "Börsenwert" : "Bewertung"}</small>
            <b>{eur(view.valuation)}</b>
            <span>{corporate ? "Mandat ohne Anteile" : `Dein Anteil ${s.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % = ${eur(view.stakeValue)}`}</span>
          </div>
          <div>
            <small>Team</small>
            <b>{Math.round(m.team).toLocaleString("de-DE")} Leute</b>
            <span>Stimmung {Math.round(m.morale)}</span>
          </div>
          <div>
            <small>{corporate ? "Vertrauen des Vorstands" : s.flags.includes("mittelstand") ? "Vertrauen der Geschäftsführung" : "Vertrauen der Gründung"}</small>
            <b>{Math.round(m.trust)}</b>
            <span className="meter" aria-hidden="true">
              <i style={{ width: `${m.trust}%` }} />
            </span>
          </div>
        </section>

        <div className="company__grid">
          <div className="company__main">
            {view.agenda.length > 1 && (
              <section className="panel agenda-head" aria-label="Tagesordnung" data-pane="agenda">
                <p className="eyebrow">
                  Tagesordnung · {view.agenda.length} Punkte{s.pace?.kind === "busy" ? ` · ${PACE_LABEL.busy}` : ""}
                </p>
                {s.pace?.kind === "busy" && s.pace.reason && <p className="agenda-head__reason">{s.pace.reason}</p>}
                <ol className="agenda-head__list">
                  {view.agenda.map((a) => (
                    <li key={a.id}>
                      <a href={`#top-${a.id}`}>{a.title}</a>
                      {a.urgent && <span className="tag tag--no">dringend</span>}
                      {a.postponed && <span className="tag tag--conditions">vertagt</span>}
                    </li>
                  ))}
                </ol>
                <p className="muted small">
                  Alle Punkte werden in einer Sitzung beraten: Der erste kostet {ACTION_DAYS.meeting} Tag, jeder weitere keinen. Vorbereitung kostet pro Punkt Tage. Was bis
                  Monatsende offen bleibt, wird einmal vertagt; Dringendes entscheidet sonst {corporate ? "der Vorstand" : "die Gründung"} allein.
                </p>
              </section>
            )}
            {view.agenda.length > 0
              ? view.agenda.map((item, n) => (
                  <section
                    key={item.id}
                    id={`top-${item.id}`}
                    className={`panel item${item.urgent ? " item--urgent" : ""}`}
                    aria-labelledby={`item-title-${item.id}`}
                    data-pane="agenda"
                  >
                    <p className="eyebrow">
                      {view.agenda.length > 1 ? `TOP ${n + 1} · ` : ""}Vorlage für den {board}
                      {item.urgent ? " · dringend" : ""}
                      {item.postponed ? " · vertagt aus dem Vormonat" : ""}
                    </p>
                    <Disclosure
                      as="h2"
                      headingId={`item-title-${item.id}`}
                      headingClass="panel__title panel__title--serif"
                      title={item.title}
                      defaultOpen={n === 0}
                      className="item__acc"
                      actions={
                        canSit && n > 0 ? (
                          <Link className="btn btn--sm btn--primary" href={`/sitzung/${item.id}`}>
                            {view.sitting ? "Punkt beraten" : "Sitzung einberufen"}
                          </Link>
                        ) : undefined
                      }
                    >
                      <p className="item__motion">{item.motion}</p>
                      <p>{item.context}</p>

                      <div className="item__options">
                        {(["go", "conditions", "no"] as const).map((v) => (
                          <div key={v} className={`option option--${v}`}>
                            <span className="option__vote">{VOTE_LABEL[v]}</span>
                            <span>{v === "conditions" ? item.covenants.options.map((c) => c.name).join(" · ") : item.outcomeLabels[v]}</span>
                          </div>
                        ))}
                      </div>

                      <p className="item__covenant-link muted small">
                        Bei „Auflagen“ wählst du in der Sitzung, welche. <a href="#auflagen">Auflagen vorbereiten</a>
                      </p>

                      <Disclosure title="Mehr vorbereiten" hint="Rückfragen, CFO, Vorgespräche" quietOnWide className="item__prep">
                        <h3 className="item__h">Rückfragen an {corporate ? "den Vorstand" : "die Gründung"}</h3>
                        <ul className="qa">
                          {item.questions.map((q) => (
                            <li key={q.id}>
                              <p className="qa__q">{q.q}</p>
                              {q.a ? (
                                <p className="qa__a">{q.a}</p>
                              ) : (
                                <ActionButton
                                  action={{
                                    type: "question",
                                    itemId: item.id,
                                    questionId: q.id,
                                  }}
                                  revision={revision}
                                  days={prepDays(ACTION_DAYS.question)}
                                  size="sm"
                                >
                                  Fragen
                                </ActionButton>
                              )}
                            </li>
                          ))}
                        </ul>

                        <h3 className="item__h">CFO-Gespräch</h3>
                        {item.outcomes ? (
                          <div className="cfo-table" role="table" aria-label="Was der CFO zu jeder Option sagt">
                            <div role="row" className="cfo-table__head">
                              <span role="columnheader">Option</span>
                              <span role="columnheader">Kasse danach</span>
                              <span role="columnheader">Runway</span>
                              <span role="columnheader">{view.basis.short}</span>
                            </div>
                            {item.outcomes.map((o) => (
                              <div role="row" key={o.vote} className={`cfo-table__row cfo-table__row--${o.vote}`}>
                                <span role="cell">
                                  <b>{VOTE_LABEL[o.vote]}</b> {o.label}
                                </span>
                                <span role="cell">{eur(o.cashAfter)}</span>
                                <span role="cell">{runwayText(o.runwayAfter)}</span>
                                <span role="cell">
                                  {eur(o.outlook.value * view.basis.scale)}
                                  {o.outlook.chance !== undefined && (
                                    <small>
                                      {" "}
                                      · {Math.round(o.outlook.chance * 100)} % Chance: {eur((o.outlook.good ?? 0) * view.basis.scale)}, sonst{" "}
                                      {eur((o.outlook.bad ?? 0) * view.basis.scale)}
                                    </small>
                                  )}
                                </span>
                              </div>
                            ))}
                            {item.covenants.plans?.map((o) => (
                              <div role="row" key={o.id} className="cfo-table__row cfo-table__row--conditions cfo-table__row--covenant">
                                <span role="cell">
                                  <b>Auflage</b> {o.name}
                                </span>
                                <span role="cell">{eur(o.cashAfter)}</span>
                                <span role="cell">{runwayText(o.runwayAfter)}</span>
                                <span role="cell">
                                  {eur(o.outlook.value * view.basis.scale)}
                                  {o.outlook.chance !== undefined && (
                                    <small>
                                      {" "}
                                      · {Math.round(o.outlook.chance * 100)} % Chance: {eur((o.outlook.good ?? 0) * view.basis.scale)}, sonst{" "}
                                      {eur((o.outlook.bad ?? 0) * view.basis.scale)}
                                    </small>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="item__row">
                            <p className="muted">
                              {view.analyst ? "Dein Analyst" : "Der CFO"} rechnet jede Option durch, auch die drei Auflagen: Kasse, Runway und was{" "}
                              {corporate ? "die Firma" : "dein Anteil"} in einem Jahr wert sein dürfte.
                            </p>
                            <ActionButton action={{ type: "cfo", itemId: item.id }} revision={revision} days={prepDays(ACTION_DAYS.cfo)} size="sm">
                              Durchrechnen lassen
                            </ActionButton>
                          </div>
                        )}

                        {view.agenda.length > 1 && (
                          <div className="item__talks">
                            <h3 className="item__h">Vorgespräche zu diesem Punkt</h3>
                            <div className="item__talk-row">
                              {item.members.map((m) =>
                                m.pretalked ? (
                                  <span key={m.seat} className={`tag tag--${m.leaning === "open" ? "open" : m.leaning}`}>
                                    {m.short}: {LEANING_LABEL[m.leaning ?? "open"]}
                                  </span>
                                ) : (
                                  <ActionButton
                                    key={m.seat}
                                    action={{ type: "pretalk", itemId: item.id, seat: m.seat }}
                                    revision={revision}
                                    days={ACTION_DAYS.pretalk}
                                    size="sm"
                                    variant="ghost"
                                  >
                                    {m.short}
                                  </ActionButton>
                                ),
                              )}
                            </div>
                          </div>
                        )}
                      </Disclosure>

                      <div className={`item__cta${canSit ? " item__cta--dup" : ""}`}>
                        <p className="muted">
                          {view.sitting
                            ? `Der ${board} tagt heute schon: Dieser Punkt kostet keinen weiteren Tag. Gelernt wird: ${item.lesson}.`
                            : view.daysLeft >= ACTION_DAYS.meeting
                              ? `Die Sitzung kostet ${ACTION_DAYS.meeting} Tag${view.agenda.length > 1 ? ", weitere Punkte derselben Sitzung keinen" : ""}. Gelernt wird: ${item.lesson}.`
                              : `Kein Tag mehr frei. Schließe den Monat ab: ${item.urgent ? `Dann entscheidet ${corporate ? "der Vorstand" : "die Gründung"} allein.` : "Der Punkt wird einmal vertagt."}`}
                        </p>
                        {(view.sitting || view.daysLeft >= ACTION_DAYS.meeting) && (
                          <Link className="btn btn--primary btn--lg" href={`/sitzung/${item.id}`}>
                            {view.sitting ? "Punkt beraten" : "Sitzung einberufen"}
                          </Link>
                        )}
                      </div>
                    </Disclosure>
                  </section>
                ))
              : active && (
                  <section className="panel" data-pane="agenda">
                    <p className="eyebrow">{board}</p>
                    <p className="panel__title">Keine offene Vorlage</p>
                    <p className="muted">
                      {corporate
                        ? "Der Aufsichtsrat tagt einmal im Quartal. Bis dahin führt der Vorstand."
                        : s.pace?.kind === "calm"
                          ? "Eine ruhige Phase: Die Firma arbeitet, der Beirat wird gerade kaum gebraucht. Das kann ein, zwei Monate so bleiben."
                          : "Nicht jeden Monat gibt es etwas zu entscheiden. Du kannst die Zeit nutzen, um mit der Gründung zu sprechen."}
                    </p>
                  </section>
                )}

            <CovenantPrep view={view} revision={revision} hints={view.agenda.map((i) => hintsFor(state, i.id))} />

            {active && kunden && <Kunden view={kunden} revision={revision} daysLeft={view.daysLeft} bis={kunden.offen ? monthLabel(kunden.offen.bis) : undefined} />}
            {buch && !corporate && <Kassenbuch b={buch} heute={m.cash} />}
            {family && <FamilyValue view={family} startupId={s.id} revision={revision} daysLeft={view.daysLeft} />}

            {vorstand && <VorstandPanel view={vorstand} startupId={s.id} revision={revision} daysLeft={view.daysLeft} />}
            <Quartale s={s} />

            <section className="panel" data-pane="zahlen">
              <div className="panel__row">
                <div>
                  <p className="eyebrow">Umsatz pro Monat</p>
                  <p className="panel__title">{eur(m.revenue)}</p>
                </div>
                {active && (
                  <ActionButton action={{ type: "founderCall", startupId: s.id }} revision={revision} days={ACTION_DAYS.founderCall} size="sm" disabled={view.calledThisMonth}>
                    {view.calledThisMonth
                      ? "Diesen Monat gesprochen"
                      : corporate
                        ? "Vorstand anrufen"
                        : s.flags.includes("mittelstand")
                          ? "Geschäftsführung anrufen"
                          : "Gründung anrufen"}
                  </ActionButton>
                )}
              </div>
              <Sparkline history={s.history} current={m.revenue} />
            </section>

            {ventureEligible(s) && (active || s.venture) && <VenturePane state={state} s={s} revision={revision} />}

            {zukauf && <Zukaeufe view={zukauf} id={s.id} name={s.name} revision={revision} stand={state.month} />}
            {rivalen && (
              <RivalPanel view={rivalen} startupId={s.id} name={s.name} stake={s.stake} buyers={shareBuyers(state, s.id)} revision={revision} daysLeft={view.daysLeft} days={RIVALE.days} zeigt={RIVALE.zeigt} />
            )}

            {!corporate && (
              <section className="panel" id="anteile" aria-labelledby="shares-title" data-pane="anteile">
                <div className="panel__row">
                  <div>
                    <p className="eyebrow">Gesellschafter</p>
                    <h2 id="shares-title" className="panel__title">
                      Wem {s.name} gehört
                    </h2>
                  </div>
                </div>
                <CapTableBar holders={gesellschafter(s)} stake={s.stake} />
                {view.exits
                  .filter((e) => e.status === "open")
                  .map((e) => (
                    <Link key={e.id} href={`/verkauf/${e.id}`} className="banner">
                      <span>
                        <b>Kaufangebot:</b> {e.buyer} bietet {eur(e.price)} für die ganze Firma. Die Gesellschafter entscheiden bis Monatsende.
                      </span>
                      <span className="banner__cta">Zum Verkauf</span>
                    </Link>
                  ))}
                {view.round && (
                  <Link href={`/gv/${view.round.id}`} className="banner">
                    <span>
                      <b>{view.round.label} läuft:</b> {eur(view.round.amount)} von {view.round.lead}. Die Gesellschafterversammlung entscheidet bis Monatsende.
                    </span>
                    <span className="banner__cta">Zur Versammlung</span>
                  </Link>
                )}
                {anteile && <Anteilskauf view={anteile} startupId={s.id} buyers={shareBuyers(state, s.id)} revision={revision} />}
                {view.offers.map((o) => (
                  <ShareOfferRow key={o.id} offer={o} buyers={shareBuyers(state, s.id)} revision={revision} />
                ))}
                {view.rounds.length > 0 && (
                  <ul className="rounds">
                    {view.rounds.map((r) => (
                      <li key={r.id}>
                        <Link href={`/gv/${r.id}`}>
                          <span className="decision__month">{monthLabel(r.month)}</span>
                          <span>
                            {r.label} · {eur(r.amount)}
                          </span>
                          <span className={`tag tag--${r.status === "closed" ? "go" : "no"}`}>{r.status === "closed" ? "angenommen" : "abgelehnt"}</span>
                          {r.stakeBefore !== undefined && r.stakeAfter !== undefined && (
                            <span className="muted small">
                              {fmtPct(r.stakeBefore)} → {fmtPct(r.stakeAfter)}
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="muted small">Anteile bekommst du auch in Runden und als Leistungsanteile für gute Beiratsarbeit.</p>
                {view.exits.some((e) => e.status !== "open") && (
                  <ul className="rounds">
                    {view.exits
                      .filter((e) => e.status !== "open")
                      .map((e) => (
                        <li key={e.id}>
                          <Link href={`/verkauf/${e.id}`}>
                            <span className="decision__month">{monthLabel(e.month)}</span>
                            <span>
                              Kaufangebot {e.buyer} · {eur(e.price)}
                            </span>
                            <span className={`tag tag--${e.status === "accepted" ? "go" : "no"}`}>
                              {e.status === "accepted" ? "verkauft" : e.status === "withdrawn" ? "zurückgezogen" : "abgelehnt"}
                            </span>
                          </Link>
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            )}
            {haeuser && <Haeuser view={haeuser} startupId={s.id} name={s.name} revision={revision} daysLeft={view.daysLeft} />}

            {notiert && <Notiert view={notiert} name={s.name} stake={s.stake} startupId={s.id} revision={revision} daysLeft={view.daysLeft} />}
            {indizes && <Indizes view={indizes} name={s.name} startupId={s.id} revision={revision} daysLeft={view.daysLeft} />}
            {notiert && aktien && (
              <section className="panel" data-pane="anteile">
                <Teilverkauf view={aktien} startupId={s.id} revision={revision} daysLeft={view.daysLeft} boerse />
              </section>
            )}
            {active && !corporate && !s.notiert && (s.gang || companyValue(s) >= IPO_VALUE / 2) && <IpoPanel view={ipoView(state, s)} name={s.name} startupId={s.id} revision={revision} daysLeft={view.daysLeft} />}

            {fusion && <FusionPanel view={fusion} startupId={s.id} name={s.name} stake={s.stake} revision={revision} daysLeft={view.daysLeft} days={FUSION.days} />}

            {active && s.platform && s.lbo && !s.notiert && (
              <section className="panel" aria-labelledby="gruppe-title" data-pane="anteile">
                <h2 id="gruppe-title" className="panel__title">
                  Die ganze Gruppe verkaufen
                </h2>
                <p className="muted">
                  {s.name} hat andere Firmen im Bauch. Käufer zahlen den Preis einer Gruppe, laufende Integrationen drücken ihn. <Link href={`/plattform/${s.id}`}>{s.platform.sale ? "Der Verkauf läuft" : "Verkauf vorbereiten"}</Link>
                </p>
              </section>
            )}
            {active && !corporate && !(s.platform && s.lbo) && !s.notiert && (
              <section className="panel" aria-labelledby="sell-title" data-pane="anteile">
                <Disclosure as="h2" headingId="sell-title" headingClass="panel__title" title={`${s.name} verkaufen`} hint={s.verkauf ? "läuft" : undefined} defaultOpen={Boolean(s.verkauf)}>
                  {s.verkauf ? (
                    <>
                      <p>
                        {s.verkauf.process === "auction" ? "Das Bieterverfahren" : "Das exklusive Gespräch"} mit {s.verkauf.buyers === "strategic" ? "Konzernen" : "Finanzinvestoren"} läuft seit{" "}
                        {monthLabel(s.verkauf.started)}. Die Gebote kommen Ende {monthLabel(s.verkauf.due)}.
                      </p>
                      <ActionButton action={{ type: "verkauf", startupId: s.id, move: "stop" }} revision={revision} variant="ghost" size="sm">
                        Verkauf abbrechen
                      </ActionButton>
                    </>
                  ) : verkaufSperre ? (
                    <p className="muted">{verkaufSperre}</p>
                  ) : (
                    <>
                      <p className="muted small">Du musst nicht warten, bis jemand anklopft. Berater sprechen Käufer an, jeder nennt Preis und Grund, danach stimmen die Gesellschafter ab.</p>
                      <SaleForm id={s.id} revision={revision} days={PLATFORM_SALE_DAYS} months={{ exclusive: PLATFORM_SALE.exclusive.months, auction: PLATFORM_SALE.auction.months }} fee={eur(saleFee(s))} />
                    </>
                  )}
                </Disclosure>
              </section>
            )}

            {active && !corporate && <ForecastTool startup={s} />}

            {view.past.length > 0 && (
              <section className="panel" data-pane="agenda">
                <p className="eyebrow">Entscheidungen</p>
                <ul className="decisions">
                  {view.past.slice(0, PAST_SHOWN).map(pastRow)}
                </ul>
                {view.past.length > PAST_SHOWN && (
                  <details className="more-past">
                    <summary>{view.past.length - PAST_SHOWN === 1 ? "Eine ältere Entscheidung" : `${view.past.length - PAST_SHOWN} ältere Entscheidungen`}</summary>
                    <ul className="decisions">{view.past.slice(PAST_SHOWN).map(pastRow)}</ul>
                  </details>
                )}
              </section>
            )}
          </div>

          <aside className="company__side" data-pane="agenda">
            <section className="panel" aria-labelledby="board-title">
              <p className="eyebrow">{board}</p>
              <h2 id="board-title" className="panel__title">
                Wer am Tisch sitzt
              </h2>
              <ul className="members">
                {view.beirat && <DeinPlatz v={view.beirat} />}
                {view.board.map((b) => {
                  const p = people[b.seat];
                  return (
                    <li key={b.seat} className="member" style={{ ["--member" as string]: p.color }}>
                      <span className="member__avatar">{p.initials}</span>
                      <span className="member__body">
                        <span className="member__name">
                          {b.name} <small>{p.role}</small>
                        </span>
                        <span className="member__title">
                          {b.title} · {PERSONALITY_LABEL[b.personality]}
                        </span>
                        {b.warum && <span className="member__warum">{b.warum}</span>}
                        {view.beirat?.fachleute
                          .filter((f) => b.rolle === "Fachrat" && f.name === b.name)
                          .map((f) => (
                            <ActionButton key={f.id} action={{ type: "beirat", startupId: s.id, move: "abberufen", kontakt: f.id }} revision={revision} size="sm" variant="ghost">
                              Abberufen
                            </ActionButton>
                          ))}
                        {b.pretalked ? (
                          <span className="member__talk">
                            <span className={`tag tag--${b.leaning === "open" ? "open" : b.leaning}`}>{LEANING_LABEL[b.leaning ?? "open"]}</span>
                            <span className="muted">wichtig: {b.interests.map((i) => INTEREST_LABEL[i]).join(", ")}</span>
                          </span>
                        ) : (
                          item &&
                          b.rolle !== "Fachrat" &&
                          view.agenda.length === 1 && (
                            <ActionButton
                              action={{
                                type: "pretalk",
                                itemId: item.id,
                                seat: b.seat,
                              }}
                              revision={revision}
                              days={ACTION_DAYS.pretalk}
                              size="sm"
                              variant="ghost"
                            >
                              Vorgespräch
                            </ActionButton>
                          )
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {item?.rat.map((r) => (
                <p key={r.name} className="eig-rat">
                  <b>{r.name}</b> rät zur aktuellen Vorlage: {r.text}
                </p>
              ))}
              {view.beirat && active && <Berufen v={view.beirat} startupId={s.id} revision={revision} />}
              <p className="muted small">
                Im Vorgespräch erfährst du, wohin jemand neigt und worauf es dieser Person ankommt. In der Sitzung hört sie dann genauer auf dein Argument.
              </p>
            </section>
            {active && !corporate && <HelpersPanel helpers={helpersForCompany(state, s.id)} revision={revision} targetId={s.id} />}
          </aside>
        </div>
      </CompanyTabs>

      {canSit && (
        <div className="company__bar">
          <span className="company__bar-text">
            <b>{view.agenda.length === 1 ? "1 Punkt offen" : `${view.agenda.length} Punkte offen`}</b>
            <small>{view.sitting ? "Der Beirat tagt schon: kein weiterer Tag." : `Die Sitzung kostet ${ACTION_DAYS.meeting} Tag.`}</small>
          </span>
          <Link className="btn btn--primary" href={`/sitzung/${view.agenda[0]!.id}`}>
            {view.sitting ? "Punkt beraten" : "Sitzung einberufen"}
          </Link>
        </div>
      )}
    </div>
  );
}
