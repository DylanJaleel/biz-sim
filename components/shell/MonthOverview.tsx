"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Grund, KontoZeile } from "@/lib/game/abschluss";
import type { Fluss } from "@/lib/game/fluss";
import { monthLabel, monthName } from "@/lib/game/config";
import type { Light } from "@/lib/game/cockpit-view";
import type { MonthOutlook } from "@/lib/game/month-view";
import type { MonthReport, ReportLine } from "@/lib/game/types";
import { eur, signed } from "@/components/game/format";

/** Der Monatsabschluss in Schritten: Was hat den Monat gemacht, wo liegt das Geld, was kommt. Am Quartalsende dazu die Ziele, im Dezember das Jahr. */

const COUNT_MS = 1200;
const COUNT_DELAY_MS = 250;

export function Change({ before, after, money = true }: { before: number; after: number; money?: boolean }) {
  const diff = after - before;
  const tone = diff > 0 ? "up" : diff < 0 ? "down" : "flat";
  return (
    <span className={`change change--${tone}`}>
      {money ? eur(after) : after}
      <small>{money ? signed(Math.round(diff / 100) / 10, " Tsd.") : signed(diff)}</small>
    </span>
  );
}

const sEur = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±") + eur(Math.abs(n));
const sPct = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±") + (Math.abs(n) * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " %";
const tone = (n: number) => (n > 0 ? "up" : n < 0 ? "down" : "flat");

/** Zählt von `from` auf `to`. Ohne Animation oder bei reduzierter Bewegung steht sofort das Ergebnis da. */
function useCountUp(from: number, to: number, animate: boolean): number {
  const [progress, setProgress] = useState(() =>
    animate && from !== to && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1,
  );
  useEffect(() => {
    if (progress >= 1) return;
    let raf = 0;
    const start = performance.now() + COUNT_DELAY_MS;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Der Lauf startet einmal beim Öffnen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return from + (to - from) * (1 - Math.pow(1 - progress, 3));
}

interface Row {
  line: ReportLine;
  /** Veränderung deines Anteils am Firmenwert in Euro (Mandate: 0, kein Anteil). */
  mine: number;
  /** Veränderung des Firmenwerts in Prozent; null, wenn vorher kein Wert da war. */
  pct: number | null;
  light: Light | null;
  reason: string | null;
  reasons: string[];
  why: string;
}

const LIGHT_LABEL: Record<Light, string> = { green: "Ruhig", yellow: "Achtung", red: "Kritisch" };

function buildRows(report: MonthReport, outlook?: MonthOutlook): Row[] {
  const rows = report.lines.map((line): Row => {
    const diff = line.valuation - line.valuationBefore;
    const mine = line.corporate ? 0 : (line.stake / 100) * diff;
    const pct = line.valuationBefore > 0 ? diff / line.valuationBefore : null;
    const o = outlook?.firms[line.startupId];
    const gone = line.status === "dead" ? "Insolvent." : line.status === "exited" ? "Die Firma ist verkauft." : line.status === "sold" ? "Du hast deinen Anteil verkauft." : null;
    const light: Light | null = line.status === "dead" ? "red" : (o?.light ?? null);
    const reason = o && o.light !== "green" ? o.reason : null;
    const why = line.valueWhy ?? line.events[0] ?? gone ?? reason ?? "Keine Besonderheiten im Monat.";
    return { line, mine, pct, light, reason, reasons: o && o.light !== "green" ? o.reasons : [], why };
  });
  const size = (r: Row) => Math.abs(r.line.valuation - r.line.valuationBefore);
  return rows.sort((a, b) => Math.abs(b.mine) - Math.abs(a.mine) || size(b) - size(a) || a.line.name.localeCompare(b.line.name, "de"));
}

function Lamp({ light }: { light: Light | null }) {
  if (!light) return <span className="mbd-lamp mbd-lamp--none" aria-hidden="true" />;
  return <span className={`mbd-lamp mbd-lamp--${light}`} role="img" aria-label={LIGHT_LABEL[light]} title={LIGHT_LABEL[light]} />;
}

function FirmRow({ row, open, onToggle, index, onNavigate }: { row: Row; open: boolean; onToggle: () => void; index: number; onNavigate: () => void }) {
  const { line } = row;
  const id = `mbd-firm-${line.startupId}`;
  const arrow = line.corporate ? "" : row.mine > 0 ? "▲ " : row.mine < 0 ? "▼ " : "";
  return (
    <li className={`mbd-firm${open ? " is-open" : ""}`} style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <button type="button" className="mbd-firm__head" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <Lamp light={row.light} />
        <span className="mbd-firm__name">
          <b>
            {line.name}
            {line.status === "dead" && <span className="tag tag--no">insolvent</span>}
            {line.status === "exited" && <span className="tag tag--go">verkauft</span>}
            {line.status === "sold" && <span className="tag tag--no">Anteil verkauft</span>}
          </b>
          <span className="mbd-firm__why">{row.why}</span>
        </span>
        <span className={`mbd-firm__delta mbd-firm__delta--${tone(line.corporate ? line.valuation - line.valuationBefore : row.mine)}`}>
          {line.corporate ? (
            <>
              {sEur(line.valuation - line.valuationBefore)}
              <small>Mandat, kein Anteil</small>
            </>
          ) : (
            <>
              {arrow}
              {sEur(row.mine)}
              <small>{row.pct === null ? "Dein Anteil" : `Firmenwert ${sPct(row.pct)}`}</small>
            </>
          )}
        </span>
        <svg className="mbd-firm__caret" viewBox="0 0 18 18" aria-hidden="true">
          <path d="m4.5 7 4.5 4.5L13.5 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="mbd-firm__body" id={id} hidden={!open}>
        <div className="report__figures">
          <span>
            Umsatz/Monat <Change before={line.revenueBefore} after={line.revenue} />
          </span>
          <span>
            Kasse <Change before={line.cashBefore} after={line.cash} />
          </span>
          <span>
            Bewertung <Change before={line.valuationBefore} after={line.valuation} />
          </span>
          <span>
            {line.corporate ? (
              <>
                Rolle <b>Aufsichtsrat</b>
              </>
            ) : (
              <>
                Dein Anteil <b>{line.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %</b>
              </>
            )}
          </span>
        </div>
        {line.valueWhy && <p className="report__why">{line.valueWhy}</p>}
        {line.events.length > 0 && (
          <ul className="report__events">
            {line.events.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
        {row.reasons.length > 0 && (
          <p className="mbd-firm__lamp">
            <b>Ampel: {row.light ? LIGHT_LABEL[row.light] : ""}.</b> {row.reasons.join(" ")}
          </p>
        )}
        {line.status === "active" && (
          <Link className="mbd-firm__go" href={`/firma/${line.startupId}`} onClick={onNavigate}>
            Zur Firma
          </Link>
        )}
      </div>
    </li>
  );
}

const WAAGE = 5;

/** Vom Vermögen vorher zum Vermögen nachher: Jeder Grund setzt dort an, wo der vorige aufhört. */
function Bruecke({ von, bis, gruende, onNavigate }: { von: number; bis: number; gruende: Grund[]; onNavigate: () => void }) {
  const gross = gruende.filter((g) => g.id !== "rest").slice(0, WAAGE);
  const klein = gruende.filter((g) => !gross.includes(g));
  const rest = klein.reduce((n, g) => n + g.betrag, 0);
  const zeilen: Grund[] = rest === 0 ? gross : [...gross, { id: "uebrig", text: "Alles andere", was: klein.map((g) => g.text).join(", "), betrag: rest }];
  const punkte = zeilen.reduce<number[]>((n, g) => [...n, n[n.length - 1]! + g.betrag], [von]);
  const min = Math.min(...punkte, bis);
  const spanne = Math.max(1, Math.max(...punkte, bis) - min);
  const x = (v: number) => ((v - min) / spanne) * 100;
  if (zeilen.length === 0) return <p className="dialog__muted">In diesem Monat hat sich kaum etwas bewegt.</p>;
  return (
    <ol className="abs-bruecke">
      {zeilen.map((g, i) => {
        const l = Math.min(punkte[i]!, punkte[i + 1]!);
        return (
          <li key={g.id} style={{ "--i": i } as React.CSSProperties}>
            <span className="abs-bruecke__was">
              {g.href ? (
                <Link href={g.href} onClick={onNavigate}>
                  {g.text}
                </Link>
              ) : (
                <b>{g.text}</b>
              )}
              {g.was && <small>{g.was}</small>}
            </span>
            <span className="abs-bruecke__bahn" aria-hidden="true">
              <i className={g.betrag >= 0 ? "is-plus" : "is-minus"} style={{ left: `${x(l)}%`, width: `max(3px, ${(Math.abs(g.betrag) / spanne) * 100}%)` }} />
            </span>
            <span className={`abs-bruecke__betrag mbd__d--${tone(g.betrag)}`}>{sEur(g.betrag)}</span>
          </li>
        );
      })}
    </ol>
  );
}

const ART: Record<KontoZeile["art"], string> = { privat: "Dir selbst", holding: "Holding", fonds: "Geld der Investoren" };

function Konten({ konten, fluesse }: { konten: KontoZeile[]; fluesse: Fluss[] }) {
  const name = (id: string) => (id === "firmen" ? "Deine Firmen" : id === "fonds" ? "Deine Fonds" : (konten.find((k) => k.id === id)?.name ?? "Holding"));
  return (
    <>
      <ul className="abs-konten">
        {konten.map((k) => {
          const d = k.geld - k.geldVorher;
          return (
            <li key={k.id} className={`abs-konto abs-konto--${k.art}`}>
              <small>{ART[k.art]}</small>
              <b>{k.name}</b>
              <strong className={k.geld < 0 ? "mbd__d--down" : undefined}>{eur(k.geld)}</strong>
              <span className={`mbd__d mbd__d--${tone(d)}`}>{d === 0 ? "unverändert" : `${sEur(d)} im Monat`}</span>
              {(k.depot > 0 || k.depotVorher > 0) && (
                <span className="abs-konto__depot">
                  Depot {eur(k.depot)} <em className={`mbd__d--${tone(k.depot - k.depotVorher)}`}>{sEur(k.depot - k.depotVorher)}</em>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <h3 className="abs-titel">Zwischen den Konten geflossen</h3>
      {fluesse.length === 0 ? (
        <p className="dialog__muted">Nichts. Jedes Konto blieb für sich.</p>
      ) : (
        <ul className="abs-fluesse">
          {fluesse.map((f, i) => (
            <li key={i}>
              <span className="abs-fluesse__weg">
                <b>{name(f.von)}</b>
                <svg viewBox="0 0 28 12" aria-label="an" role="img">
                  <path d="M1 6h24M20 1.5 25.5 6 20 10.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <b>{name(f.nach)}</b>
              </span>
              <span className="abs-fluesse__was">
                {f.was}
                {f.steuer ? `, davon ${eur(f.steuer)} Steuer` : ""}
              </span>
              <strong>{eur(f.betrag)}</strong>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Mehr({ titel, zahl, offen, children }: { titel: string; zahl?: string | number; offen?: boolean; children: React.ReactNode }) {
  return (
    <details className="abs-mehr" open={offen}>
      <summary>
        <span>{titel}</span>
        {zahl !== undefined && <small>{zahl}</small>}
        <svg className="mbd-firm__caret" viewBox="0 0 18 18" aria-hidden="true">
          <path d="m4.5 7 4.5 4.5L13.5 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div>{children}</div>
    </details>
  );
}

type SchrittId = "monat" | "geld" | "ziele" | "jahr" | "kommt";

export function MonthOverview({ report, outlook, animate, onClose }: { report: MonthReport; outlook?: MonthOutlook; animate: boolean; onClose: () => void }) {
  const rows = useMemo(() => buildRows(report, outlook), [report, outlook]);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [schritt, setSchritt] = useState(0);
  const blatt = useRef<HTMLDivElement>(null);

  // Vermögen vor und nach dem Monat; ältere Berichte kennen das „Vorher“ nicht und bekommen eine Schätzung.
  const after = report.worth ?? report.playerCash + report.portfolioValue;
  const before =
    report.start ??
    report.worthBefore ??
    (report.worth !== undefined
      ? report.worth - (report.playerCash - report.playerCashBefore) - (report.portfolioValue - report.portfolioValueBefore)
      : report.playerCashBefore + report.portfolioValueBefore);
  const diff = after - before;
  const rel = before > 0 ? diff / before : 0;
  const headline =
    Math.abs(rel) < 0.0005
      ? "Dein Vermögen bleibt stabil"
      : `Dein Vermögen ${rel > 0 ? "wächst" : "sinkt"} um ${(Math.abs(rel) * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
  // Ältere Berichte haben keine Gründe gespeichert: die Firmen daraus, der Rest als ein Posten.
  const gruende: Grund[] =
    report.gruende ??
    (() => {
      const firmen = rows.filter((r) => Math.abs(r.mine) >= 500).map((r): Grund => ({ id: r.line.startupId, text: r.line.name, was: r.why, betrag: Math.round(r.mine) }));
      return [...firmen, { id: "rest", text: "Übriges", betrag: Math.round(diff) - firmen.reduce((n, g) => n + g.betrag, 0) }];
    })();
  const worthShown = useCountUp(before, after, animate);

  const incomeRows = report.income
    ? (
        [
          ["Beratung", report.income.consulting],
          ["Beiratsvergütung", report.income.boardFees],
          ["M&A-Mandate", report.income.mandates ?? 0],
          ["Suchkapital", report.income.search ?? 0],
          ["Zinsen und Dividenden", report.income.payouts],
          ["Dein Gehalt aus der Holding", report.income.gehalt ?? 0],
          ["Lebenshaltung", report.income.living],
          ["Büromiete", report.income.rent ?? 0],
          ["Fuhrpark", report.income.vehicles ?? 0],
          ["Immobilien", report.income.estate ?? 0],
          ["Infrastruktur und Private Credit", report.income.anlagen ?? 0],
          ["Lebensstil", report.income.lifestyle ?? 0],
          ["Stiftung und Familie", report.income.foundation ?? 0],
          ["Gehälter", report.income.salaries ?? 0],
          ["Fondsgebühr", report.income.fundFee ?? 0],
          ["Ausschüttungen", report.income.dividends ?? 0],
          ["Kaufkredite", report.income.loans ?? 0],
          ["Aktien nach Sperrfrist", report.income.lockups ?? 0],
          ["Steuern", report.income.taxes ?? 0],
          ["Grauzone und Verfahren", report.income.gray ?? 0],
          ["Dispozinsen", report.income.interest],
        ] as [string, number][]
      ).filter(([, v]) => v !== 0)
    : [];
  const inSum = incomeRows.reduce((s, [, v]) => s + Math.max(0, v), 0);
  const outSum = incomeRows.reduce((s, [, v]) => s + Math.min(0, v), 0);

  const next = monthName(report.month + 1);
  const toggle = (id: string) =>
    setOpen((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const kommt = outlook && outlook.month === report.month + 1 ? outlook : undefined;
  const schritte: { id: SchrittId; kurz: string; titel: string }[] = [
    { id: "monat", kurz: "Der Monat", titel: headline },
    { id: "geld", kurz: "Das Geld", titel: "Wo dein Geld liegt" },
    ...(report.ziele ? [{ id: "ziele" as const, kurz: "Ziele", titel: "Was aus den Zielen im Quartal wurde" }] : []),
    ...(report.jahr ? [{ id: "jahr" as const, kurz: "Das Jahr", titel: "Dein Jahr" }] : []),
    { id: "kommt", kurz: next, titel: kommt ? "Was jetzt ansteht" : "Was sonst noch war" },
  ];
  const jetzt = schritte[Math.min(schritt, schritte.length - 1)]!;
  const letzter = schritt >= schritte.length - 1;
  const geh = (i: number) => {
    setSchritt(i);
    blatt.current?.scrollTo({ top: 0 });
  };
  const drei = kommt?.aufgaben.slice(0, 3) ?? [];
  const spaeter = kommt?.aufgaben.slice(3) ?? [];

  return (
    <div className={`mbd${animate ? " mbd--play" : ""}`}>
      <div className="mbd__scroll" ref={blatt}>
        <header className="mbd__head">
          <div className="mbd__sheet" aria-hidden="true">
            <span className="mbd__face mbd__face--old">{monthName(report.month).slice(0, 3)}</span>
            <span className="mbd__face mbd__face--new">{next.slice(0, 3)}</span>
          </div>
          <div>
            <p className="eyebrow">Monatsabschluss · {monthLabel(report.month)}</p>
            <h2 className="dialog__title">{jetzt.titel}</h2>
          </div>
          <nav className="abs-schritte" aria-label="Schritte im Abschluss">
            {schritte.map((x, i) => (
              <button key={x.id} type="button" aria-current={i === schritt ? "step" : undefined} className={i < schritt ? "is-done" : undefined} onClick={() => geh(i)}>
                {x.kurz}
              </button>
            ))}
          </nav>
        </header>

        {jetzt.id === "monat" && (
          <>
            <section className="abs-summe" aria-label="Vermögen vorher und nachher">
              <div>
                <small>Vorher</small>
                <b>{eur(before)}</b>
              </div>
              <div className="abs-summe__jetzt">
                <small>Heute</small>
                <b aria-label={eur(after)}>{eur(worthShown)}</b>
              </div>
              <div>
                <small>Im Monat</small>
                <b className={`mbd__d--${tone(diff)}`}>{sEur(diff)}</b>
              </div>
              <div>
                <small>Ruf</small>
                <b>
                  {report.reputation} <em className={`mbd__d mbd__d--${tone(report.reputation - report.reputationBefore)}`}>{signed(report.reputation - report.reputationBefore)}</em>
                </b>
              </div>
            </section>
            <Bruecke von={before} bis={after} gruende={gruende} onNavigate={onClose} />
            {rows.length > 0 && (
              <Mehr titel="Alle Firmen im Einzelnen" zahl={rows.length}>
                <ul className="mbd-firms">
                  {rows.map((row, i) => (
                    <FirmRow key={row.line.startupId} row={row} index={i} open={open.has(row.line.startupId)} onToggle={() => toggle(row.line.startupId)} onNavigate={onClose} />
                  ))}
                </ul>
              </Mehr>
            )}
          </>
        )}

        {jetzt.id === "geld" && (
          <>
            {report.konten ? (
              <Konten konten={report.konten} fluesse={report.fluesse ?? []} />
            ) : (
              <p className="dialog__muted">Für diesen Monat sind nur deine privaten Zahlen gespeichert: {eur(report.playerCash)} auf dem Konto.</p>
            )}
            {incomeRows.length > 0 && (
              <Mehr offen titel="Privatkonto: Einnahmen und Ausgaben" zahl={`${sEur(inSum)} / ${sEur(outSum)}`}>
                <div className="abs-einaus">
                  {[incomeRows.filter(([, v]) => v > 0), incomeRows.filter(([, v]) => v < 0)].map((liste, i) => (
                    <dl key={i} className="report__income">
                      {liste
                        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                        .map(([label, v]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd className={v >= 0 ? "pos" : "neg"}>{eur(v)}</dd>
                          </div>
                        ))}
                    </dl>
                  ))}
                </div>
                <Link className="mbd-more" href="/finanzen" onClick={onClose}>
                  Zu deinen Privatfinanzen
                </Link>
              </Mehr>
            )}
            {outlook?.fund && outlook.fund.deals.length > 0 && kommt && (
              <Mehr titel={`Dein Fonds im ${monthName(report.month)}`} zahl={`frei ${eur(outlook.fund.free)}`}>
                <ul className="mbd-list">
                  {outlook.fund.deals.map((d, i) => (
                    <li key={i}>
                      <span className="tag">{d.kind}</span>
                      <Link href="/fonds" onClick={onClose}>
                        <b>{d.name}</b>
                        <small>
                          {d.fund}: {eur(d.amount)}
                        </small>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Mehr>
            )}
          </>
        )}

        {jetzt.id === "ziele" && report.ziele && (
          <ul className="abs-ziele">
            {report.ziele.map((z, i) => (
              <li key={i} className={z.gut ? "is-gut" : "is-offen"}>
                <Link href={z.href} onClick={onClose}>
                  {z.firma}
                </Link>
                <small>{z.was}</small>
                <span>
                  <em>Ziel</em> {z.soll}
                </span>
                <span>
                  <em>Heute</em> <b>{z.ist}</b>
                </span>
                <strong>{z.gut ? "Erreicht" : "Verfehlt"}</strong>
              </li>
            ))}
          </ul>
        )}

        {jetzt.id === "jahr" && report.jahr && (
          <>
            <section className="abs-summe" aria-label="Vermögen am Anfang und Ende des Jahres">
              <div>
                <small>{report.jahr.monate === 12 ? "Am 1. Januar" : `Vor ${report.jahr.monate} Monaten`}</small>
                <b>{eur(report.jahr.von)}</b>
              </div>
              <div className="abs-summe__jetzt">
                <small>Ende Dezember</small>
                <b>{eur(report.jahr.bis)}</b>
              </div>
              <div>
                <small>Unterschied</small>
                <b className={`mbd__d--${tone(report.jahr.bis - report.jahr.von)}`}>{sEur(report.jahr.bis - report.jahr.von)}</b>
              </div>
            </section>
            <Bruecke von={report.jahr.von} bis={report.jahr.bis} gruende={report.jahr.gruende} onNavigate={onClose} />
          </>
        )}

        {jetzt.id === "kommt" && (
          <>
            {kommt && (
              <div className="abs-kommt">
                <section aria-label="Deine Entscheidungen">
                  <h3 className="abs-titel">{drei.length === 0 ? "Nichts wartet auf dich" : drei.length === 1 ? "Eine Sache wartet auf dich" : `${drei.length === 2 ? "Zwei" : "Drei"} Sachen warten auf dich`}</h3>
                  {drei.length === 0 ? (
                    <p className="dialog__muted">Dein Team führt die laufenden Geschäfte weiter.</p>
                  ) : (
                    <ol className="abs-drei">
                      {drei.map((t, i) => (
                        <li key={i}>
                          <Link href={t.href} onClick={onClose} className={t.tone === "urgent" ? "is-eilig" : undefined}>
                            <span>{t.text}</span>
                            {t.tone === "urgent" && <em>eilt</em>}
                          </Link>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
                <section aria-label={`Unterwegs im ${next}`}>
                  <h3 className="abs-titel">Unterwegs im {next}</h3>
                  {kommt.wege.length === 0 ? (
                    <p className="dialog__muted">Kein Termin vor Ort.</p>
                  ) : (
                    <ol className="abs-wege">
                      {kommt.wege.slice(0, 5).map((w) => (
                        <li key={w.id}>
                          <Link href={w.href} onClick={onClose}>
                            {w.titel}
                          </Link>
                          <small>{w.wo}</small>
                        </li>
                      ))}
                    </ol>
                  )}
                  {kommt.dates.length > 0 && (
                    <ul className="mbd-list">
                      {kommt.dates.map((d, i) => (
                        <li key={i}>
                          <span className="tag">{d.when}</span>
                          <Link href="/kalender" onClick={onClose}>
                            <b>{d.text}</b>
                            <small>{d.note}</small>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
            {spaeter.length > 0 && (
              <Mehr titel="Das kann warten" zahl={spaeter.length}>
                <ul className="mbd-list">
                  {spaeter.map((t, i) => (
                    <li key={i}>
                      <Link href={t.href} onClick={onClose}>
                        {t.text}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Mehr>
            )}
            {report.moments && report.moments.length > 0 && (
              <Mehr titel="Deine Momente im Monat" zahl={report.moments.length}>
                <ul className="report__notes">
                  {report.moments.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </Mehr>
            )}
            {report.notes.length > 0 && (
              <Mehr titel="Was sonst noch passiert ist" zahl={report.notes.length}>
                <ul className="report__notes">
                  {report.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </Mehr>
            )}
            {kommt && kommt.unread > 0 && (
              <Link className="mbd-more" href="/post" onClick={onClose}>
                {kommt.unread === 1 ? "Eine ungelesene Nachricht" : `${kommt.unread} ungelesene Nachrichten`} in der Post
              </Link>
            )}
          </>
        )}
      </div>
      <footer className="mbd__foot">
        {schritt > 0 ? (
          <button type="button" className="btn btn--ghost" onClick={() => geh(schritt - 1)}>
            Zurück
          </button>
        ) : (
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Überspringen
          </button>
        )}
        <button key={letzter ? "ende" : "weiter"} type="button" className="btn btn--primary" onClick={letzter ? onClose : () => geh(schritt + 1)} autoFocus>
          {letzter ? `Weiter in den ${next}` : `Weiter: ${schritte[schritt + 1]!.kurz}`}
        </button>
      </footer>
    </div>
  );
}
