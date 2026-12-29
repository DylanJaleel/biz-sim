"use client";

import Link from "next/link";
import { FirmenZeichen } from "@/components/marke/FirmenZeichen";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  COCKPIT_RULES,
  DEFAULT_SORT,
  GROUP_LABEL,
  GROUP_ORDER,
  SORT_KEYS,
  SORT_LABEL,
  isSortKey,
  reasonLine,
  sortRows,
  summarize,
  urgentRows,
  whenText,
  type CockpitGroup,
  type CockpitRow,
  type Light,
  type SortKey,
} from "@/lib/game/cockpit-view";
import { flaechenkarte } from "@/lib/treemap";
import { annualGrowth, eur, eurShort, pct, runwayText, signed } from "@/components/game/format";
import { PACE_LABEL } from "./labels";

// Das Portfolio auf einen Blick: Größe = Wert deines Anteils, Farbe = Ampel. Oben steht,
// welche Firmen heute Zeit brauchen, daneben die gewählte Firma mit genau einem nächsten Schritt.

type Ansicht = "karte" | "liste";
const SORT_STORE = "boardroom:portfolio-sort";
const VIEW_STORE = "boardroom:portfolio-ansicht";
const CHANGE_EVENT = "boardroom:portfolio-change";
/** Seitenverhältnis der Karte; die Felder liegen in Prozent darin. */
const KARTE = { w: 150, h: 100 };
const MAX_URGENT = 3;

const LIGHT_LABEL: Record<Light, string> = { green: "Grün", yellow: "Gelb", red: "Rot" };

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** Eine Einstellung, die im Browser bleibt; auf dem Server gilt der Standard. */
function useMerker<T extends string>(key: string, valid: (v: unknown) => v is T, standard: T): [T, (v: T) => void] {
  const read = () => {
    try {
      const v = window.localStorage.getItem(key);
      return valid(v) ? v : standard;
    } catch {
      return standard;
    }
  };
  const value = useSyncExternalStore(subscribe, read, () => standard);
  const set = useCallback(
    (v: T) => {
      try {
        window.localStorage.setItem(key, v);
      } catch {
        /* Speicher gesperrt: es bleibt beim Standard. */
      }
      window.dispatchEvent(new Event(CHANGE_EVENT));
    },
    [key],
  );
  return [value, set];
}

const isAnsicht = (v: unknown): v is Ansicht => v === "karte" || v === "liste";
const changeText = (c: number | null) => (c === null ? "–" : signed(Math.round(c * 1000) / 10, " %"));
const worthText = (r: CockpitRow, f = eur) => (r.kind === "corporate" ? "ohne Anteil" : f(r.value));

function Verlauf({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(1, Math.max(...values) - min);
  const d = values.map((v, i) => `${i === 0 ? "M" : "L"}${((i / (values.length - 1)) * 300).toFixed(1)} ${(82 - ((v - min) / span) * 66).toFixed(1)}`).join("");
  return (
    <figure className="pf-verlauf">
      <svg viewBox="0 0 300 96" preserveAspectRatio="none" aria-hidden="true">
        <path d={`${d}L300 96L0 96Z`} fill="var(--accent-soft)" />
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption>Wert der letzten {values.length} Monate</figcaption>
    </figure>
  );
}

interface Fact {
  label: string;
  value: string;
  sub?: string;
  tone?: Light;
}

function factsOf(r: CockpitRow): Fact[] {
  const f = r.facts;
  const t = r.tones;
  if (r.kind === "startup") {
    return [
      { label: "Runway", value: f.runway === null ? "verdient Geld" : runwayText(f.runway), sub: `Kasse ${eur(f.cash)}`, tone: t.runway },
      { label: "Umsatz/Monat", value: eur(f.revenue), sub: `${pct(annualGrowth(f.growth))} Wachstum im Jahr`, tone: t.growth },
    ];
  }
  if (r.kind === "corporate") {
    return [
      { label: "Umsatz/Monat", value: eur(f.revenue), sub: `${pct(annualGrowth(f.growth))} Wachstum im Jahr`, tone: t.growth },
      {
        label: "EBITDA-Marge",
        value: pct(f.margin),
        sub:
          f.leverage === null
            ? "keine Schulden"
            : Number.isFinite(f.leverage)
              ? `Schulden ${f.leverage.toLocaleString("de-DE", { maximumFractionDigits: 1 })}× EBITDA`
              : "Schulden ohne EBITDA",
        tone: t.margin,
      },
      { label: "Vergütung", value: `${eur(r.fee ?? 0)} / Monat` },
    ];
  }
  const x = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })}×`;
  const out: Fact[] = [{ label: "EBITDA/Jahr", value: eur(f.ebitda), sub: `Marge ${pct(f.margin)}`, tone: t.margin }];
  out.push({
    label: "Verschuldung",
    value: f.leverage === null || f.leverage < 0.05 ? "keine" : Number.isFinite(f.leverage) ? `${x(f.leverage)} EBITDA` : "ohne EBITDA",
    sub: f.limit === null ? undefined : `Grenze ${x(f.limit)}`,
    tone: t.leverage,
  });
  if (f.cover !== null) out.push({ label: "Zinsdeckung", value: f.cover > 99 ? "über 99×" : x(f.cover), tone: t.cover });
  return out;
}

function Detail({ r }: { r: CockpitRow }) {
  // Der erste Grund steht schon als Satz da, außer etwas anderes wartet dringender.
  const weitere = r.light === "green" ? [] : r.reasons.slice(r.actions.length > 0 ? 0 : 1);
  return (
    <>
      <h2 className="pf-name">
        <FirmenZeichen name={r.name} sector={r.sector} eigen={r.eigen} className="firmenzeichen" />
        {r.name}
      </h2>
      <p className="muted pf-tags">
        <span className="pill">{r.tag}</span>
        {r.pace && <span className={`pill pill--pace-${r.pace}`}>{PACE_LABEL[r.pace]}</span>}
        {r.lead && (
          <span className={`cockpit-lead cockpit-lead--${r.lead.fit}`} style={{ ["--member" as string]: r.lead.color }}>
            <i aria-hidden="true">{r.lead.initials}</i>
            <span className="sr-only">Zuständig: </span>
            {r.lead.name}
          </span>
        )}
        <span>{r.tagline}</span>
      </p>
      <p className="pf-wert">{r.kind === "corporate" ? eur(r.companyValue) : eur(r.value)}</p>
      <p className="pf-unter">
        {r.change !== null && <b className={r.change >= 0 ? "is-up" : "is-down"}>{changeText(r.change)} zum Vormonat</b>}
        <span className="muted">
          {r.kind === "corporate" ? "Firmenwert, du hältst keinen Anteil" : `Dein Anteil ${r.stake.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`}
          {r.fundPct > 0 && ` · Fonds ${r.fundPct.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`}
          {r.paper ? ` · Papierwert ${eur(r.paper)}` : ""}
        </span>
      </p>
      <Verlauf values={r.trend} />
      <div className={`pf-warum pf--${r.light}`}>
        <b>{reasonLine(r)}</b>
        {weitere.length > 0 && <span>{weitere.join(" · ")}</span>}
      </div>
      <dl className="pf-zahlen">
        {factsOf(r).map((f) => (
          <div key={f.label} className={f.tone && f.tone !== "green" ? `is-${f.tone}` : undefined}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
            {f.sub && <dd className="muted">{f.sub}</dd>}
          </div>
        ))}
      </dl>
      {r.next && (
        <p className="muted pf-next">
          Nächster Termin: {r.next.text}, {whenText(r.next)}
        </p>
      )}
      <div className="row">
        {r.step && (
          <Link href={`/firma/${r.id}#${r.step.hash}`} className="btn btn--primary">
            {r.step.label}
          </Link>
        )}
        <Link href={`/firma/${r.id}`} className={r.step ? "btn" : "btn btn--primary"}>
          Firma öffnen
        </Link>
      </div>
    </>
  );
}

function Karte({ rows, chosen, onChoose }: { rows: CockpitRow[]; chosen: string; onChoose: (id: string) => void }) {
  const felder = useMemo(() => flaechenkarte(rows, (r) => r.value, KARTE.w, KARTE.h, 0.09), [rows]);
  return (
    <div className="pf-karte">
      {felder.map(({ item: r, x, y, w, h }) => (
        <button
          key={r.id}
          type="button"
          className={`pf-feld pf--${r.light}`}
          aria-pressed={r.id === chosen}
          aria-label={`${r.name}, ${worthText(r)}, Ampel ${LIGHT_LABEL[r.light]}: ${reasonLine(r)}`}
          title={`${r.name}: ${reasonLine(r)}`}
          style={{ left: `${(x / KARTE.w) * 100}%`, top: `${(y / KARTE.h) * 100}%`, width: `${(w / KARTE.w) * 100}%`, height: `${(h / KARTE.h) * 100}%` }}
          onClick={() => onChoose(r.id)}
        >
          <FirmenZeichen name={r.name} sector={r.sector} eigen={r.eigen} art="blass" className="pf-feld__logo" />
          <span className="pf-feld__in">
            <b>{r.name}</b>
            <span className="pf-feld__wert">
              {worthText(r, (v) => `${eurShort(v)} €`)}
              {r.change !== null && <i> · {changeText(r.change)}</i>}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Liste({ rows, chosen, onChoose }: { rows: CockpitRow[]; chosen: string; onChoose: (id: string) => void }) {
  return (
    <div className="pf-tabelle">
      <table>
        <thead>
          <tr>
            <th scope="col">Firma</th>
            <th scope="col">Stufe</th>
            <th scope="col">Wert</th>
            <th scope="col">Zum Vormonat</th>
            <th scope="col" className="pf-weit">
              Wichtigste Zahl
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const f = factsOf(r)[0]!;
            return (
              <tr key={r.id} className={r.id === chosen ? "is-on" : undefined}>
                <th scope="row">
                  <button type="button" aria-pressed={r.id === chosen} onClick={() => onChoose(r.id)}>
                    <i className={`pf-punkt pf--${r.light}`} aria-hidden="true" />
                    <span className="sr-only">Ampel {LIGHT_LABEL[r.light]}: </span>
                    {r.name}
                  </button>
                </th>
                <td>{r.tag}</td>
                <td>{worthText(r)}</td>
                <td className={r.change === null ? undefined : r.change >= 0 ? "is-up" : "is-down"}>{changeText(r.change)}</td>
                <td className="pf-weit">
                  {f.label} {f.value}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PortfolioCockpit({ rows }: { rows: CockpitRow[] }) {
  const [sort, setSort] = useMerker(SORT_STORE, isSortKey, DEFAULT_SORT);
  const [view, setView] = useMerker<Ansicht>(VIEW_STORE, isAnsicht, "karte");
  const [suche, setSuche] = useState("");
  const [art, setArt] = useState<CockpitGroup | "">("");
  const urgent = useMemo(() => urgentRows(rows), [rows]);
  const [wahl, setWahl] = useState<string | null>(null);
  const detail = useRef<HTMLElement>(null);
  const sum = summarize(rows);
  const groups = GROUP_ORDER.filter((g) => rows.some((r) => r.group === g));
  const chosen = rows.find((r) => r.id === wahl) ?? urgent[0] ?? sortRows(rows, "value")[0]!;
  const shown = useMemo(() => {
    const t = suche.trim().toLocaleLowerCase("de");
    return sortRows(
      rows.filter((r) => (!art || r.group === art) && (!t || r.name.toLocaleLowerCase("de").includes(t))),
      sort,
    );
  }, [rows, art, suche, sort]);
  const choose = (id: string) => {
    setWahl(id);
    // Untereinander (schmaler Schirm) liegt das Detail unter der Karte: dorthin rollen.
    const el = detail.current;
    if (el && el.getBoundingClientRect().top > window.innerHeight * 0.75) el.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const R = COCKPIT_RULES;
  const m = (v: number) => `${Math.round(v * 100)} %`;
  return (
    <div className="pf">
      <dl className="pf-summe">
        <div>
          <dt>Wert deiner Anteile</dt>
          <dd>{eur(sum.value)}</dd>
          {sum.change !== null && <dd className="pf-summe__sub">{changeText(sum.change)} zum Vormonat</dd>}
        </div>
        <div>
          <dt>Firmen</dt>
          <dd>{sum.count}</dd>
        </div>
        <div>
          <dt>Läuft gut</dt>
          <dd>{sum.green}</dd>
        </div>
        <div>
          <dt>Im Blick behalten</dt>
          <dd>{sum.yellow}</dd>
        </div>
        <div>
          <dt>Kritisch</dt>
          <dd>{sum.red}</dd>
        </div>
      </dl>

      <section className="card pf-heute" aria-labelledby="pf-heute">
        <h2 id="pf-heute">{urgent.length === 0 ? "Heute braucht dich keine Firma" : "Hier brauchst du heute Zeit"}</h2>
        {urgent.length > 0 && (
          <ul>
            {urgent.slice(0, MAX_URGENT).map((r) => (
              <li key={r.id}>
                <div>
                  <b>{r.name}</b>
                  <p>{reasonLine(r)}</p>
                </div>
                <button type="button" className="btn" onClick={() => choose(r.id)}>
                  Ansehen<span className="sr-only">: {r.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {urgent.length > MAX_URGENT && <p className="muted pf-mehr">Dazu {urgent.length - MAX_URGENT === 1 ? "eine weitere Firma" : `${urgent.length - MAX_URGENT} weitere Firmen`}, gelb oder rot in der Karte.</p>}
      </section>

      <div className="pf-zwei">
        <section className="card" aria-labelledby="pf-alle">
          <div className="pf-leiste">
            <h2 id="pf-alle">Alle Firmen</h2>
            {rows.length > 6 && <input id="pf-suche" type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Firma suchen" aria-label="Firma suchen" />}
            {groups.length > 1 && (
              <select id="pf-art" value={art} onChange={(e) => setArt(groups.find((g) => g === e.target.value) ?? "")} aria-label="Art der Beteiligung">
                <option value="">Alle Arten</option>
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {GROUP_LABEL[g]}
                  </option>
                ))}
              </select>
            )}
            {view === "liste" && (
              <select id="pf-sort" value={sort} onChange={(e) => isSortKey(e.target.value) && setSort(e.target.value as SortKey)} aria-label="Sortieren nach">
                {SORT_KEYS.map((k) => (
                  <option key={k} value={k}>
                    Nach {SORT_LABEL[k]}
                  </option>
                ))}
              </select>
            )}
            <div className="pf-seg" role="group" aria-label="Ansicht">
              <button type="button" aria-pressed={view === "karte"} onClick={() => setView("karte")}>
                Karte
              </button>
              <button type="button" aria-pressed={view === "liste"} onClick={() => setView("liste")}>
                Liste
              </button>
            </div>
          </div>
          {shown.length === 0 ? (
            <p className="muted">Keine Firma passt zu deiner Suche.</p>
          ) : view === "karte" ? (
            <Karte rows={shown} chosen={chosen.id} onChoose={choose} />
          ) : (
            <Liste rows={shown} chosen={chosen.id} onChoose={choose} />
          )}
          {view === "karte" && shown.length > 0 && <p className="muted pf-mehr">Größe: Wert deines Anteils. Grün läuft, Gelb im Blick behalten, Rot braucht dich jetzt.</p>}
        </section>
        <aside ref={detail} className="card pf-detail" aria-live="polite" aria-label={`Ausgewählt: ${chosen.name}`}>
          <Detail r={chosen} />
        </aside>
      </div>

      <details className="cockpit-legend">
        <summary>So liest du die Ampel</summary>
        <p>Jede Firmenart hat eigene Schwellen. Die schlechteste Prüfung bestimmt die Farbe.</p>
        <dl>
          <dt>Startups</dt>
          <dd>
            Rot bei Runway unter {R.startup.runwayRed} Monaten (so lange reicht die Kasse bei heutigem Verlust) oder Kasse im Minus, gelb unter {R.startup.runwayYellow} Monaten.
            Gelb auch bei schrumpfendem Umsatz, einem Kunden mit über {m(R.startup.topCustomerYellow)} Umsatzanteil oder schlechter Stimmung im Team.
          </dd>
          <dt>Familienbetriebe und Plattformen</dt>
          <dd>
            EBITDA-Marge (Gewinn vor Zinsen und Steuern im Verhältnis zum Umsatz): rot unter {m(R.buyout.marginRed)}, gelb unter {m(R.buyout.marginYellow)}. Verschuldung: rot über
            der Covenant-Grenze der Bank, gelb im letzten Zehntel davor oder nach einem Bruch. Zinsdeckung (EBITDA geteilt durch die Jahreszinsen): rot unter{" "}
            {R.buyout.coverRed.toLocaleString("de-DE")}×, gelb unter {R.buyout.coverYellow.toLocaleString("de-DE")}×. Rot auch, wenn die Bank frisches Eigenkapital verlangt.
          </dd>
          <dt>Aufsichtsrat im Konzern</dt>
          <dd>
            Die Kasse ist groß, entscheidend sind Marge (rot unter {m(R.corporate.marginRed)}, gelb unter {m(R.corporate.marginYellow)}), Schulden (rot ab {R.corporate.leverageRed}
            × EBITDA, gelb ab {R.corporate.leverageYellow}×), Umsatzentwicklung und die Stimmung der Belegschaft.
          </dd>
        </dl>
      </details>
    </div>
  );
}
