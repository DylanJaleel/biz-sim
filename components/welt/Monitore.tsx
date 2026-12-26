"use client";

import Link from "next/link";
import { useState } from "react";
import type { Blatt, Schirm } from "@/lib/heim";
import type { Kurszeile, MonitorView } from "@/lib/monitor-view";

// Die Monitore auf dem Schreibtisch, mit echten Werten: links das Terminal, rechts Kalender und
// Postfach. Aus der Ferne liest du die Lage ab, ein Klick rückt dich heran, dann lässt sich alles bedienen.

const NAME: Record<Blatt, string> = { vermoegen: "Vermögen", boerse: "Börse", firmen: "Firmen", termine: "Kalender", post: "Post", immobilien: "Immobilien", ki: "KI" };
/** Helle Programme, wie im Büro üblich; das Terminal bleibt dunkel. */
const HELL: Blatt[] = ["termine", "post", "immobilien"];
const FARBEN = ["#4cc9c0", "#5b8def", "#f0b429", "#b98cf0", "#ff8f6b", "#8fd16a", "#9aa7b4"];

/** Kurze Zahl für die Achse; `schritt` bestimmt, wie viele Stellen nötig sind. */
const kompakt = (v: number, schritt: number) => {
  const a = Math.abs(v);
  const [t, e] = a >= 1e6 ? [1e6, " Mio."] : a >= 1e4 ? [1e3, " Tsd."] : [1, ""];
  const stellen = Math.min(2, Math.max(0, Math.ceil(-Math.log10(schritt / t) - 0.001)));
  return (v / t).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen }) + e;
};

/** Runde Marken für die Achse, etwa fünf. */
function marken(lo: number, hi: number): number[] {
  const roh = (hi - lo) / 5 || 1;
  const zehner = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 2.5, 5, 10].map((f) => f * zehner).find((s) => s >= roh)!;
  const m: number[] = [];
  for (let x = Math.ceil(lo / schritt) * schritt; x <= hi; x += schritt) m.push(x);
  return m;
}

/** Großer Verlauf mit Gitter, Achsen und Preisschild; darunter Balken für Geld rein und raus. */
function Verlauf({ werte, monate, balken, b, h, kerzen = false }: { werte: number[]; monate: string[]; balken?: { ein: number; aus: number }[]; b: number; h: number; kerzen?: boolean }) {
  if (werte.length < 2) return <p className="mo-leer">Der Verlauf beginnt nach deinem ersten Monatsabschluss.</p>;
  const rechts = 118;
  const fuss = 40;
  const unten = balken?.length ? 110 : 0;
  const oben = h - fuss - unten - (unten ? 24 : 0);
  const lo0 = Math.min(...werte);
  const hi0 = Math.max(...werte);
  const luft = (hi0 - lo0 || Math.abs(hi0) || 1) * 0.1;
  const [lo, hi] = [lo0 - luft, hi0 + luft];
  const n = werte.length;
  const feld = (b - rechts) / n;
  const x = (i: number) => feld * (i + 0.5);
  const y = (v: number) => 10 + (1 - (v - lo) / (hi - lo)) * (oben - 20);
  const linie = werte.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const letzter = werte.at(-1)!;
  const spitze = Math.max(1, ...(balken ?? []).flatMap((k) => [k.ein, -k.aus]));
  const mitte = oben + 24 + unten / 2;
  const jede = Math.ceil(n / 12);
  const achse = marken(lo, hi);
  const schritt = achse.length > 1 ? achse[1]! - achse[0]! : hi - lo;
  const dicke = Math.min(feld * 0.64, 46);
  return (
    <svg className="mo-chart" width={b} height={h} viewBox={`0 0 ${b} ${h}`} aria-hidden="true">
      {achse.map((v) => (
        <g key={v}>
          <line className="gitter" x1={0} x2={b - rechts} y1={y(v)} y2={y(v)} />
          {Math.abs(y(v) - y(letzter)) > 30 && (
            <text x={b - rechts + 14} y={y(v) + 7}>
              {kompakt(v, schritt)}
            </text>
          )}
        </g>
      ))}
      {monate.map((t, i) =>
        (n - 1 - i) % jede === 0 ? (
          <g key={i}>
            <line className="gitter" x1={x(i)} x2={x(i)} y1={0} y2={h - fuss} />
            <text x={x(i)} y={h - 10} textAnchor="middle">
              {t}
            </text>
          </g>
        ) : null,
      )}
      {kerzen ? (
        werte.slice(1).map((v, i) => {
          const vor = werte[i]!;
          return <rect key={i} className={v >= vor ? "auf" : "ab"} x={x(i + 1) - dicke / 2} width={dicke} y={Math.min(y(v), y(vor))} height={Math.max(3, Math.abs(y(v) - y(vor)))} />;
        })
      ) : (
        <>
          <polygon points={`${x(0)},${oben} ${linie.join(" ")} ${x(n - 1)},${oben}`} />
          <polyline points={linie.join(" ")} />
          <circle cx={x(n - 1)} cy={y(letzter)} r={7} />
        </>
      )}
      <line className="stand" x1={0} x2={b - rechts} y1={y(letzter)} y2={y(letzter)} />
      <rect className="schild" x={b - rechts + 4} y={y(letzter) - 18} width={rechts - 4} height={36} rx={5} />
      <text className="schild" x={b - rechts + 14} y={y(letzter) + 8}>
        {kompakt(letzter, schritt / 2)}
      </text>
      {balken?.map((k, i) => {
        const p = i + (n - 1 - balken.length);
        if (p < 0) return null;
        return (
          <g key={i}>
            <rect className="auf" x={x(p) - dicke / 2} width={dicke} y={mitte - (k.ein / spitze) * (unten / 2)} height={(k.ein / spitze) * (unten / 2)} />
            <rect className="ab" x={x(p) - dicke / 2} width={dicke} y={mitte} height={(-k.aus / spitze) * (unten / 2)} />
          </g>
        );
      })}
      {unten > 0 && <line className="gitter" x1={0} x2={b - rechts} y1={mitte} y2={mitte} />}
    </svg>
  );
}

function Funke({ werte, b = 130, h = 34 }: { werte: number[]; b?: number; h?: number }) {
  if (werte.length < 2) return <svg width={b} height={h} aria-hidden="true" />;
  const lo = Math.min(...werte);
  const weite = Math.max(...werte) - lo || 1;
  return (
    <svg className={`mo-funke ${werte.at(-1)! >= werte[0]! ? "pos" : "neg"}`} width={b} height={h} aria-hidden="true">
      <polyline points={werte.map((v, i) => `${((i / (werte.length - 1)) * b).toFixed(1)},${(h - 4 - ((v - lo) / weite) * (h - 8)).toFixed(1)}`).join(" ")} />
    </svg>
  );
}

function Ring({ teile, mitte }: { teile: { name: string; anteil: number }[]; mitte: string }) {
  const r = 92;
  const u = 2 * Math.PI * r;
  const lage = teile.map((_, i) => teile.slice(0, i).reduce((s, t) => s + t.anteil, 0));
  return (
    <svg className="mo-ring" width={240} height={240} viewBox="0 0 240 240" aria-hidden="true">
      {teile.map((t, i) => (
        <circle key={t.name} cx={120} cy={120} r={r} stroke={FARBEN[i % FARBEN.length]} strokeDasharray={`${Math.max(1, (t.anteil / 100) * u - 3)} ${u}`} strokeDashoffset={(-lage[i]! / 100) * u} transform="rotate(-90 120 120)" />
      ))}
      <text x={120} y={129} textAnchor="middle">
        {mitte}
      </text>
    </svg>
  );
}

export function Monitor({ nr, schirm, view, nah, onNah, ref }: { nr: number; schirm: Schirm; view: MonitorView; nah: boolean; onNah: (nr: number, nah: boolean) => void; ref: (el: HTMLDivElement | null) => void }) {
  const [blatt, setBlatt] = useState<Blatt>(schirm.blaetter[0]!);
  const S = SEITE[blatt];
  const blaetter = schirm.blaetter.filter((b) => b !== "ki" || view.ki);
  return (
    <div ref={ref} className={`monitor${nah ? " is-nah" : ""}${HELL.includes(blatt) ? " monitor--hell" : ""}`} style={{ width: schirm.w, height: schirm.h }}>
      <div className="monitor__kopf" role="group" aria-label="Ansicht" inert={!nah}>
        <i className="monitor__ampel" aria-hidden="true" />
        {blaetter.map((b) => (
          <button key={b} type="button" aria-pressed={blatt === b} onClick={() => setBlatt(b)}>
            {NAME[b]}
          </button>
        ))}
        <span className="monitor__zeit">{view.monat}</span>
        {nah && (
          <button type="button" className="monitor__zu" onClick={() => onNah(nr, false)}>
            Zurücklehnen
          </button>
        )}
      </div>
      <div className="monitor__blatt" inert={!nah}>
        <S view={view} />
      </div>
      {!HELL.includes(blatt) && (
        <div className="monitor__band" aria-hidden="true">
          <p>
            {[0, 1].map((k) => (
              <span key={k}>
                {view.markt.zeilen.map((z) => (
                  <span key={z.id}>
                    {z.name} <b>{z.kurs}</b> <em className={z.monat.ton}>{z.monat.wert}</em>
                  </span>
                ))}
              </span>
            ))}
          </p>
        </div>
      )}
      <div className="monitor__glas" aria-hidden="true" />
      {!nah && <button type="button" className="monitor__ran" onClick={() => onNah(nr, true)} aria-label={`Monitor ${blaetter.map((b) => NAME[b]).join(" und ")} heranholen`} />}
    </div>
  );
}

function Vermoegen({ view }: { view: MonitorView }) {
  const v = view.vermoegen;
  return (
    <div className="mo-zwei">
      <section>
        <header className="mo-gross">
          <b>{v.wert}</b>
          {v.delta.map((d) => (
            <span key={d.name}>
              {d.name} <em className={d.ton}>{d.wert}</em>
            </span>
          ))}
        </header>
        <Verlauf werte={v.kurve} monate={v.monate} balken={v.fluss} b={1140} h={690} />
      </section>
      <aside>
        <h3>Verteilung</h3>
        <div className="mo-teile">
          <Ring teile={v.teile} mitte={`${v.teile.length} Teile`} />
          <table>
            <tbody>
              {v.teile.map((t, i) => (
                <tr key={t.name}>
                  <th scope="row">
                    <i style={{ background: FARBEN[i % FARBEN.length] }} />
                    {t.name}
                  </th>
                  <td>{t.wert}</td>
                </tr>
              ))}
              {v.lasten && (
                <tr>
                  <th scope="row">
                    <i />
                    Schulden, Steuern
                  </th>
                  <td className="neg">{v.lasten}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <h3>Letzter Monat auf dem Konto</h3>
        <table>
          <tbody>
            {v.bewegungen.map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td className={p.ton}>{p.wert}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {v.bewegungen.length === 0 && <p className="mo-leer">Noch kein Monat abgeschlossen.</p>}
      </aside>
    </div>
  );
}

function Boerse({ view }: { view: MonitorView }) {
  const [id, setId] = useState(view.markt.zeilen[0]?.id);
  const z: Kurszeile = view.markt.zeilen.find((x) => x.id === id) ?? view.markt.zeilen[0]!;
  return (
    <div className="mo-zwei mo-zwei--breit">
      <section>
        <header className="mo-gross mo-gross--klein">
          <b>{z.name}</b>
          <strong>{z.kurs}</strong>
          <span>
            1 Monat <em className={z.monat.ton}>{z.monat.wert}</em>
          </span>
          <span>
            12 Monate <em className={z.jahr.ton}>{z.jahr.wert}</em>
          </span>
        </header>
        <Verlauf werte={z.kurve} monate={view.markt.monate} b={920} h={560} kerzen />
        <footer className="mo-handel">
          <p>
            <b>{view.markt.lage}</b>
            {view.markt.schlagzeile}
          </p>
          <Link href="/boerse">Kaufen oder verkaufen</Link>
        </footer>
      </section>
      <aside>
        <table className="mo-kurse">
          <thead>
            <tr>
              <th scope="col">Wert</th>
              <th scope="col">Verlauf</th>
              <th scope="col">Kurs</th>
              <th scope="col">1 M</th>
              <th scope="col">Bestand</th>
            </tr>
          </thead>
          <tbody>
            {view.markt.zeilen.map((x) => (
              <tr key={x.id} className={x.id === z.id ? "is-an" : undefined} onClick={() => setId(x.id)}>
                <th scope="row">
                  <button type="button" aria-pressed={x.id === z.id}>
                    {x.name}
                    <small>{x.art}</small>
                  </button>
                </th>
                <td>
                  <Funke werte={x.kurve} b={96} />
                </td>
                <td>{x.kurs}</td>
                <td className={x.monat.ton}>{x.monat.wert}</td>
                <td>{x.bestand}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </aside>
    </div>
  );
}

function Firmen({ view }: { view: MonitorView }) {
  const f = view.firmen;
  if (f.zeilen.length === 0) return <p className="mo-leer">Noch keine Firma im Portfolio.</p>;
  return (
    <>
      <dl className="mo-summe">
        {f.summe.map((s) => (
          <div key={s.name}>
            <dt>{s.name}</dt>
            <dd className={s.ton}>{s.wert}</dd>
          </div>
        ))}
      </dl>
      <table className="mo-firmen">
        <thead>
          <tr>
            <th scope="col">Firma</th>
            <th scope="col">Verlauf</th>
            <th scope="col">Umsatz</th>
            <th scope="col">Wachstum</th>
            <th scope="col">Marge</th>
            <th scope="col">Kasse</th>
            <th scope="col">Anteil</th>
            <th scope="col">Dein Wert</th>
          </tr>
        </thead>
        <tbody>
          {f.zeilen.map((z) => (
            <tr key={z.id}>
              <th scope="row">
                <Link href={z.href}>
                  <i data-licht={z.licht} />
                  <span>
                    {z.titel}
                    <small>{z.satz}</small>
                  </span>
                </Link>
              </th>
              <td>
                <Funke werte={z.trend} />
              </td>
              <td>{z.umsatz}</td>
              <td className={z.wachstum.ton}>{z.wachstum.wert}</td>
              <td className={z.marge.ton}>{z.marge.wert}</td>
              <td>{z.kasse}</td>
              <td>{z.anteil}</td>
              <td>{z.wert}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Kalender({ view }: { view: MonitorView }) {
  const { frei, gesamt } = view.tage;
  return (
    <div className="mo-kalender">
      <section>
        <h3>{view.monat}</h3>
        <p>
          Noch {frei} von {gesamt} Arbeitstagen frei
        </p>
        <ol aria-hidden="true">
          {Array.from({ length: gesamt }, (_, i) => (
            <li key={i} className={i < gesamt - frei ? "is-weg" : i === gesamt - frei ? "is-heute" : undefined}>
              {i + 1}
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h3>Steht an</h3>
        {view.termine.length === 0 && <p className="mo-leer">Diesen Monat steht nichts an.</p>}
        <ul>
          {view.termine.map((t) => (
            <li key={t.id}>
              <Link href={t.href} className={t.dringend ? "is-dringend" : undefined}>
                <b>{t.titel}</b>
                <span>{t.zeile}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Post({ view }: { view: MonitorView }) {
  const [id, setId] = useState(view.post[0]?.id);
  const auf = view.post.find((p) => p.id === id) ?? view.post[0];
  if (!auf) return <p className="mo-leer">Dein Postfach ist leer.</p>;
  return (
    <div className="mo-post">
      <ul>
        {view.post.map((p) => (
          <li key={p.id}>
            <button type="button" aria-pressed={p.id === auf.id} className={p.neu ? "is-neu" : undefined} onClick={() => setId(p.id)}>
              <span>
                <b>{p.von}</b>
                <small>{p.monat}</small>
              </span>
              {p.titel}
            </button>
          </li>
        ))}
      </ul>
      <article>
        <h3>{auf.titel}</h3>
        <p className="mo-post__von">
          <i aria-hidden="true">{auf.von.charAt(0)}</i>
          <span>
            <b>{auf.von}</b>
            an dich, {auf.monat}
          </span>
        </p>
        <p className="mo-post__text">{auf.text}</p>
        <Link href="/post">Im Postfach öffnen</Link>
      </article>
    </div>
  );
}

function Immobilien({ view }: { view: MonitorView }) {
  if (view.immobilien.length === 0) return <p className="mo-leer">Dir gehört noch keine Immobilie.</p>;
  return (
    <table className="mo-firmen">
      <thead>
        <tr>
          <th scope="col">Objekt</th>
          <th scope="col">Stadt</th>
          <th scope="col">Wert</th>
        </tr>
      </thead>
      <tbody>
        {view.immobilien.map((p) => (
          <tr key={p.id}>
            <th scope="row">
              <Link href={p.href}>{p.titel}</Link>
            </th>
            <td>{p.zeile}</td>
            <td>{p.wert}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Ki({ view }: { view: MonitorView }) {
  const k = view.ki;
  if (!k) return null;
  return (
    <div className="mo-ki">
      <header>
        <h3>{k.name}</h3>
        <span>{k.bilanz}</span>
        <Link href="/ki">{k.frei ? "Frage stellen" : "Öffnen"}</Link>
      </header>
      {k.antworten.length === 0 ? (
        <p className="mo-leer">Noch keine Antwort. Stell ihr die erste Frage.</p>
      ) : (
        <ul>
          {k.antworten.map((a) => (
            <li key={a.id}>
              <small>
                {a.bereich}, {a.monat}
              </small>
              <h4>{a.titel}</h4>
              <p>{a.text}</p>
              <dl>
                {a.belege.slice(0, 4).map((b) => (
                  <div key={b.name + b.wert}>
                    <dt>{b.name}</dt>
                    <dd>{b.wert}</dd>
                  </div>
                ))}
              </dl>
              <b className={a.urteil?.richtig === false ? "neg" : a.urteil?.richtig ? "pos" : undefined}>
                {a.urteil ? (a.urteil.richtig === null ? "Ungeklärt" : a.urteil.richtig ? "Hatte recht" : "Lag falsch") : `${a.sicher} % sicher`}
              </b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const SEITE: Record<Blatt, (p: { view: MonitorView }) => React.ReactNode> = { vermoegen: Vermoegen, boerse: Boerse, firmen: Firmen, termine: Kalender, post: Post, ki: Ki, immobilien: Immobilien };
