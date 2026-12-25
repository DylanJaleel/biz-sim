"use client";

import { eur } from "@/components/game/format";
import { WomitWahl } from "@/components/game/WomitWahl";
import type { AnreiseView } from "@/lib/anreise-view";
import Link from "next/link";
import { useState } from "react";
import type { EveningView, ResultsDayView, StageView } from "@/lib/game/press-views";
import type { Answer, Topic } from "@/lib/game/results-texts";
import { usePlay } from "@/components/game/usePlay";
import { deltaClass, deltaText, IntroScene, SceneError, SceneFrame, SceneOptions, useIntro } from "./Scene";

// Zahlentag: der Abend davor am Laptop, die Bühne aus der Sicht des Pults, das
// Ergebnis. Und einmal im Jahr der Wirtschaftsprüfer statt der Bühne.

const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

function Figures({ rows }: { rows: { label: string; value: string; warn?: boolean }[] }) {
  return (
    <dl className="scene__figures">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd className={r.warn ? "is-warn" : ""}>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const STEPS = ["Zahlen", "Vorbereitung", "Prognose", "Schwäche"] as const;

function Evening({ view, e, revision, onStage, anreise }: { view: ResultsDayView; e: EveningView; revision: number; onStage: () => void; anreise: AnreiseView }) {
  const { play, pending, error } = usePlay(revision);
  const [step, setStep] = useState(0);
  const [value, setValue] = useState(e.range.start);
  const [named, setNamed] = useState<Topic | "">("");
  const reaction = e.reactions[value.toFixed(3)] ?? 0;
  const diff = value - e.consensus;
  const last = step === STEPS.length - 1;
  return (
    <SceneFrame
      img={view.garten ? "laptop-abend-garten" : "laptop-abend"}
      eyebrow={`Der Abend davor · ${view.month}`}
      title={`Zahlentag ${view.company}`}
      panelKey={String(step)}
      chips={<Cred value={view.cred} label={view.credLabel} />}
      panel={
        <>
          <ol className="scene__steps" aria-label="Schritte">
            {STEPS.map((s, i) => (
              <li key={s}>
                <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}>
                  {s}
                </button>
              </li>
            ))}
          </ol>
          {step === 0 && (
            <>
              <h2>
                Umsatz {e.actual}, {e.own ? "angekündigt" : "erwartet"} {e.expected}
              </h2>
              <p>{e.own ? (e.met ? "Du hast geliefert, was du im letzten Quartal gesagt hast. Damit fängst du morgen an." : "Du hast mehr versprochen, als die Firma geschafft hat. Morgen wird das jemand vorlesen.") : "Eine eigene Prognose gab es nicht. Der Markt hat sich seine Zahl selbst gemacht."}</p>
              <Figures rows={e.figures} />
              <p className="small muted">{e.warum}</p>
              {e.andere.length > 0 && (
                <details className="zahlen-wechsel">
                  <summary>Lieber für eine andere Firma sprechen</summary>
                  <ul>
                    {e.andere.map((a) => (
                      <li key={a.id}>
                        <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "results", move: "wechsel", id: a.id })}>
                          {a.name}
                        </button>
                        <span className="muted small">{a.seit}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="muted small">Für {view.company} spricht dann der CFO.</p>
                </details>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <h2>Wie gut willst du vorbereitet sein?</h2>
              <div className="scene__prep" role="group" aria-label="Vorbereitung">
                {[1, 2].map((d) => (
                  <button key={d} type="button" className="scene__option" aria-pressed={e.prep.days >= d} disabled={pending || e.prep.days >= d || e.prep.free < d - e.prep.days} onClick={() => play({ type: "results", move: "prepare", days: d as 1 | 2 })}>
                    <span>
                      <b>{d === 1 ? "Einen Tag mit dem CFO" : "Zwei Tage, mit Generalprobe"}</b>
                      <small>{e.prep.days >= d ? "Erledigt." : d === 1 ? "Du weißt, welche Fragen kommen." : "Du weißt auch, was der Saal schon ahnt und was der CFO wirklich rechnet."}</small>
                    </span>
                  </button>
                ))}
              </div>
              {e.prep.topics ? (
                <>
                  <h3>Diese Fragen kommen</h3>
                  <ul className="scene__list">
                    {e.prep.topics.map((t, i) => (
                      <li key={i}>
                        {t.label}
                        {t.known !== null && <small>{t.known ? "ahnen sie schon" : "weiß noch keiner"}</small>}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="scene__muted">Noch {e.prep.free} freie Tage in diesem Monat. Ohne Vorbereitung gehst du mit dem raus, was du im Kopf hast.</p>
              )}
              {e.prep.outlook && (
                <p>
                  Der CFO rechnet intern mit <b>{e.prep.outlook}</b> Umsatz im nächsten Quartal, wenn nichts dazwischenkommt.
                </p>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <h2>
                <label htmlFor="forecast">Was kündigst du für das nächste Quartal an?</label>
              </h2>
              <output className="scene__big" htmlFor="forecast">
                {pct(value)} Umsatz
              </output>
              <input
                id="forecast"
                type="range"
                className="scene__slider"
                min={e.range.min}
                max={e.range.max}
                step={e.range.step}
                value={value}
                aria-valuetext={`${pct(value)} Umsatz`}
                onChange={(ev) => setValue(Math.round(Number(ev.target.value) * 1000) / 1000)}
              />
              <p className="scene__muted">
                Analysten: {pct(e.consensus)}
                {e.prep.outlook ? ` · CFO: ${e.prep.outlook}` : ""}
              </p>
              <p aria-live="polite">
                Wert morgen <b className={deltaClass(reaction)}>{deltaText(reaction)}</b>.{" "}
                {Math.abs(diff) < 0.003 ? "Keine Überraschung in beide Richtungen." : diff > 0 ? "In drei Monaten misst dich jeder daran. Verfehlst du sie, kostet es mehr, als sie heute bringt." : "Leicht zu halten. Aber wer immer tiefstapelt, dem glaubt man auch die Vorsicht nicht."}
              </p>
            </>
          )}
          {step === 3 && (
            <>
              <h2>Nennst du etwas von dir aus?</h2>
              <div className="scene__radios" role="radiogroup" aria-label="Schwäche nennen">
                {[{ topic: "" as const, label: "Nichts. Sollen sie fragen", figure: "Was keiner findet, bleibt dein Risiko." }, ...e.weaknesses].map((w) => (
                  <label key={w.topic || "nichts"} className={named === w.topic ? "is-on" : ""}>
                    <input type="radio" name="weakness" checked={named === w.topic} onChange={() => setNamed(w.topic)} />
                    <span>
                      <b>{w.label}</b>
                      <small>{w.figure}</small>
                    </span>
                  </label>
                ))}
              </div>
              <p className="scene__muted">Selbst genannt kostet es morgen etwas Wert, bringt Glaubwürdigkeit und nimmt die Frage vom Tisch.</p>
            </>
          )}
          {last && !anreise.nah && (
            <p>
              Der Saal steht in <b>{anreise.ort}</b>, {anreise.km.toLocaleString("de-DE")} km von hier. {anreise.sperre ?? `Mit ${anreise.womit}: ${eur(anreise.kosten)}, ${anreise.tage === 0 ? "ohne Reisetag" : "ein Reisetag"}${anreise.geplant ? ", liegt auf deiner Route" : ""}.`}
            </p>
          )}
          {last && anreise.auswahl && <WomitWahl v={anreise.auswahl} revision={revision} />}
          <div className="scene__foot">
            {last ? (
              <button type="button" className="btn btn--primary" disabled={pending || (!anreise.nah && anreise.sperre !== null)} onClick={() => play({ type: "results", move: "stage", vorOrt: true, forecast: value, ...(named ? { named } : {}) }, onStage)}>
                Ans Pult mit {pct(value)}
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={() => setStep(step + 1)}>
                Weiter
              </button>
            )}
            <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => play({ type: "results", move: "delegate" })}>
              CFO machen lassen
            </button>
          </div>
          <SceneError error={error} />
        </>
      }
    />
  );
}

function Cred({ value, label }: { value: number; label: string }) {
  return (
    <span className="scene__chip" title="Wie sehr man dir glaubt: Prognosen halten hebt sie, gebrochene Zusagen senken sie.">
      <small>Glaubwürdigkeit</small>
      <b>{value}</b>
      <i>{label}</i>
    </span>
  );
}

/** Company value during the day, one point per answer. */
function Curve({ points }: { points: number[] }) {
  const w = 74;
  const h = 26;
  const span = Math.max(0.03, ...points.map((p) => Math.abs(p)));
  const xy = points.map((p, i) => [points.length > 1 ? (i / (points.length - 1)) * (w - 6) + 3 : 3, h / 2 - (p / span) * (h / 2 - 4)] as const);
  const last = xy[xy.length - 1]!;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" className="scene__curve">
      <line x1="0" x2={w} y1={h / 2} y2={h / 2} />
      <polyline points={xy.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")} />
      <circle cx={last[0]} cy={last[1]} r="3" />
    </svg>
  );
}

function StageChips({ view, s, upto }: { view: ResultsDayView; s: StageView; upto: number }) {
  const curve = s.curve.slice(0, upto + 2);
  const moved = curve[curve.length - 1] ?? 0;
  const mood = s.hall >= 65 ? "Der Saal geht mit" : s.hall >= 40 ? "Der Saal hört zu" : s.hall >= 22 ? "Unruhe in den Reihen" : "Die Ersten gehen";
  return (
    <>
      <span className="scene__chip">
        <small>Wert {view.company}</small>
        <b>{s.value}</b>
        <Curve points={curve} />
        <b className={deltaClass(moved)}>{deltaText(moved)}</b>
      </span>
      <span className="scene__chip">
        <small>Stimmung</small>
        <meter min={0} max={100} low={35} high={60} optimum={100} value={s.hall} aria-label={`Stimmung im Saal: ${s.hall} von 100`} />
        <i>{mood}</i>
      </span>
    </>
  );
}

function Stage({ view, s, revision }: { view: ResultsDayView; s: StageView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const answered = s.asked.filter((q) => q.answer).length;
  // The opening is read once; after each answer the hall reacts before the next hand goes up.
  const [seen, setSeen] = useState(view.status === "done" ? s.asked.length : answered > 0 ? answered : -1);
  const total = s.asked.length;
  const reacting = seen >= 0 && answered > seen;
  const over = view.status === "done" && !reacting && seen >= 0;
  const tone = s.hall < 35 ? ("cold" as const) : undefined;
  const shown = reacting ? s.asked[answered - 1]! : s.asked[s.index];

  let subtitle: React.ReactNode = null;
  let panel: React.ReactNode;
  if (seen < 0) {
    subtitle = <p>{view.delegated ? "Der CFO steht am Pult. Du sitzt in der dritten Reihe." : "Du trittst ans Pult. Es wird still."}</p>;
    panel = (
      <>
        <h2>Deine ersten Sätze</h2>
        <ul className="scene__list scene__list--text">
          {s.opening.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
        <div className="scene__foot">
          <button type="button" className="btn btn--primary" onClick={() => setSeen(0)}>
            {total > 0 && !view.delegated ? "Fragen zulassen" : "Weiter"}
          </button>
        </div>
      </>
    );
  } else if (over) {
    panel = (
      <>
        <h2>{view.delegated ? "Der CFO hat übernommen" : "Der Saal leert sich"}</h2>
        <p className={`scene__big ${deltaClass(s.moved)}`}>{deltaText(s.moved)}</p>
        <ul className="scene__list scene__list--text">
          {view.lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
        <div className="scene__foot">
          <Link href="/presse" className="btn btn--primary">
            Zur Presse von morgen
          </Link>
          <Link href="/" className="btn btn--ghost">
            Ins Büro
          </Link>
        </div>
      </>
    );
  } else if (shown) {
    subtitle = (
      <>
        <small>
          {reacting ? "Deine Antwort" : `${shown.who}, ${shown.house}${shown.by === "rival" ? " · Konkurrenz" : shown.by === "press" ? " · Presse" : ""}`}
        </small>
        <p>{reacting ? (shown.quote ?? shown.answer) : `„${shown.text}“`}</p>
      </>
    );
    panel = reacting ? (
      <div role="status">
        <p className="scene__kicker">{shown.answer}</p>
        <p className={`scene__big ${deltaClass(shown.effect ?? 0)}`}>{deltaText(shown.effect ?? 0)}</p>
        <p>{shown.reason}</p>
        <div className="scene__foot">
          <button type="button" className="btn btn--primary" autoFocus onClick={() => setSeen(answered)}>
            {answered >= total ? "Danke, das war's" : "Nächste Frage"}
          </button>
        </div>
      </div>
    ) : (
      <>
        <p className="scene__kicker">
          Frage {s.index + 1} von {total} · {shown.topic}
        </p>
        <SceneOptions options={s.options} pending={pending} onPick={(id) => play({ type: "results", move: "answer", index: s.index, choice: id as Answer })} />
        <div className="scene__foot">
          <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => play({ type: "results", move: "delegate" }, () => setSeen(total))}>
            Gehen, der CFO macht weiter
          </button>
        </div>
      </>
    );
  }
  return (
    <SceneFrame
      img="buehne-pult"
      eyebrow={`Zahlentag · ${view.month}`}
      title={view.company}
      tone={tone}
      panelKey={`${seen}-${answered}`}
      chips={<StageChips view={view} s={s} upto={reacting ? answered : Math.max(0, answered)} />}
      subtitle={subtitle}
      panel={
        <>
          {panel}
          <SceneError error={error} />
        </>
      }
    />
  );
}

function Audit({ view, revision }: { view: ResultsDayView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const a = view.audit!;
  const done = view.status === "done";
  return (
    <SceneFrame
      img="pruefer"
      eyebrow={`Jahresabschluss · ${view.month}`}
      title={view.company}
      panelKey={`${view.status}-${a.found.length}`}
      chips={<Cred value={view.cred} label={view.credLabel} />}
      subtitle={
        done ? undefined : (
          <>
            <small>Dr. Ulrike Hellwig, Wirtschaftsprüferin</small>
            <p>„{a.text}“</p>
          </>
        )
      }
      panel={
        <>
          <h2>{done ? "Unterschrieben" : a.title}</h2>
          {a.found.length > 0 && !done && (
            <p className="scene__found" role="status">
              {a.found[a.found.length - 1]}
            </p>
          )}
          {done ? (
            <>
              <ul className="scene__list scene__list--text">
                {view.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
              <div className="scene__foot">
                <Link href="/presse" className="btn btn--primary">
                  Weiter
                </Link>
              </div>
            </>
          ) : (
            <>
              <Figures rows={a.figures} />
              <SceneOptions options={a.options} pending={pending} onPick={(id) => play({ type: "results", move: "audit", choice: id as "correct" | "explain" | "dig" })} />
              <div className="scene__foot">
                <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => play({ type: "results", move: "delegate" })}>
                  Der CFO soll es klären
                </button>
              </div>
            </>
          )}
          <SceneError error={error} />
        </>
      }
    />
  );
}

export function ResultsRoom({ view, revision, anreise }: { view: ResultsDayView; revision: number; anreise: AnreiseView }) {
  const intro = useIntro(null);
  if (intro.step) return <IntroScene step={intro.step} skip={intro.skip} />;
  if (view.audit) return <Audit view={view} revision={revision} />;
  if (view.evening)
    return (
      <Evening
        view={view}
        e={view.evening}
        anreise={anreise}
        revision={revision}
        onStage={() =>
          intro.start([
            { img: "buehne-saal", text: "Am nächsten Morgen. Jede Reihe besetzt, an der Seite stehen sie noch." },
            { img: "buehne-pult", text: "Zwölf Schritte bis zum Pult." },
          ])
        }
      />
    );
  return <Stage view={view} s={view.stage!} revision={revision} />;
}
