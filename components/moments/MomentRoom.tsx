"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MomentOptionView, MomentView, PitchView } from "@/lib/game/moments-views";
import { usePlay } from "@/components/game/usePlay";

// Ein Moment im Monat: Anruf oder Börse mit Countdown, Krise in Schritten,
// Pitch Day mit Fragen, ein Gespräch am Abend. Die Uhr läuft nur hier im
// Browser; der Server weiß, seit wann der Anruf angezeigt wird.

const SIGNAL = { plus: { label: "Stärke", cls: "is-plus" }, flag: { label: "Warnsignal", cls: "is-flag" }, neutral: { label: "neutral", cls: "" } } as const;

function initials(name: string): string {
  const p = name.split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.at(-1)?.[0] ?? "")).toUpperCase() || "?";
}

function useCountdown(view: MomentView, elapsed: number | null): number | null {
  const running = view.countdown && view.status === "open" && !view.relaxed && elapsed !== null;
  const start = useRef<number | null>(null);
  const [left, setLeft] = useState<number | null>(running ? Math.max(0, view.seconds - Math.floor((elapsed ?? 0) / 1000)) : null);
  useEffect(() => {
    if (!running) return;
    start.current = Date.now();
    const tick = () => setLeft(Math.max(0, Math.ceil(view.seconds - ((elapsed ?? 0) + Date.now() - start.current!) / 1000)));
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [running, elapsed, view.seconds]);
  return running ? left : null;
}

function Options({ options, onPick, pending, numbered }: { options: MomentOptionView[]; onPick: (id: string) => void; pending: boolean; numbered?: boolean }) {
  return (
    <ol className="mo-options" role="list">
      {options.map((o, i) => (
        <li key={o.id}>
          <button type="button" className={`mo-option${o.default ? " is-default" : ""}`} disabled={pending || Boolean(o.blocked)} onClick={() => onPick(o.id)}>
            {numbered && (
              <kbd className="mo-key" aria-hidden="true">
                {i + 1}
              </kbd>
            )}
            <span className="mo-option__text">
              <b>{o.label}</b>
              {(o.hint || o.blocked || o.default) && (
                <small>
                  {o.blocked ?? o.hint}
                  {o.default && <em>{o.hint || o.blocked ? " · " : ""}gilt, wenn du nicht antwortest</em>}
                </small>
              )}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function Clock({ left, total }: { left: number; total: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const share = Math.max(0, Math.min(1, left / total));
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div className={`mo-clock${left <= 10 ? " is-low" : ""}`} role="timer" aria-label={`Noch ${left} Sekunden`}>
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle cx="36" cy="36" r={r} className="mo-clock__track" />
        <circle cx="36" cy="36" r={r} className="mo-clock__bar" strokeDasharray={c} strokeDashoffset={c * (1 - share)} />
      </svg>
      <span aria-hidden="true">
        {mm}:{ss}
      </span>
    </div>
  );
}

function RelaxToggle({ view, revision }: { view: MomentView; revision: number }) {
  const { play, pending } = usePlay(revision);
  return (
    <button type="button" className="btn btn--ghost btn--sm" aria-pressed={view.relaxed} disabled={pending} onClick={() => play({ type: "moment", move: "relax", on: !view.relaxed })}>
      {view.relaxed ? "Zeitdruck ist aus" : "Zeitdruck aus"}
    </button>
  );
}

function CallBody({ view, revision, elapsed }: { view: MomentView; revision: number; elapsed: number | null }) {
  const { play, pending, error } = usePlay(revision);
  const left = useCountdown(view, elapsed);
  const sent = useRef(false);
  const fallback = view.options.find((o) => o.default)?.id;
  const answer = (choice: string) => {
    if (sent.current) return;
    sent.current = true;
    play({ type: "moment", move: "answer", momentId: view.id, choice });
  };
  // First time shown: the server notes the start of the clock.
  useEffect(() => {
    if (view.status === "open" && view.shown === undefined && !view.relaxed) play({ type: "moment", move: "open", momentId: view.id });
  }, [view.status, view.shown, view.relaxed, view.id, play]);
  useEffect(() => {
    if (left === 0 && fallback) answer(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, fallback]);
  // Number keys pick an answer.
  useEffect(() => {
    if (view.status !== "open") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      const o = view.options[Number(e.key) - 1];
      if (o && !o.blocked) answer(o.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.status, view.options]);
  return (
    <section className={`card mo-call${view.status === "open" ? " is-ringing" : ""}`} aria-labelledby="mo-title">
      <div className="mo-call__head">
        <span className="mo-avatar" aria-hidden="true">
          {view.kind === "market" ? "€" : initials(view.who ?? "?")}
        </span>
        <div>
          <p className="eyebrow">{view.kind === "market" ? "Börse" : `${view.role} am Telefon`}</p>
          <h2 id="mo-title">{view.title}</h2>
          {view.who && view.kind === "call" && <p className="muted small">{view.who}</p>}
        </div>
        {left !== null && <Clock left={left} total={view.seconds} />}
      </div>
      <p className="mo-bubble">{view.text}</p>
      {view.status === "open" ? (
        <>
          <Options options={view.options} onPick={answer} pending={pending} numbered />
          <div className="mo-foot">
            <p className="muted small">
              {view.relaxed ? "Zeitdruck ist aus: Du kannst in Ruhe überlegen, bis zum Monatsende." : `Du hast ${view.seconds} Sekunden. Läuft die Zeit ab, gilt die markierte Antwort. Tasten 1 bis ${view.options.length} wählen.`}
            </p>
            <RelaxToggle view={view} revision={revision} />
          </div>
          {left !== null && left <= 10 && left > 0 && (
            <p className="sr-only" aria-live="assertive">
              Noch {left} Sekunden.
            </p>
          )}
        </>
      ) : (
        <Result view={view} />
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function Result({ view }: { view: MomentView }) {
  return (
    <div className={`notice ${view.late ? "notice--warn" : "notice--good"} mo-result`} role="status">
      <p>{view.result ?? "Erledigt."}</p>
      <Link href="/" className="btn btn--sm">
        Zurück ins Büro
      </Link>
    </div>
  );
}

function CrisisBody({ view, revision }: { view: MomentView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const c = view.crisis!;
  return (
    <section className="card mo-crisis" aria-labelledby="mo-title">
      <p className="eyebrow">
        Krise bei {c.company} · {view.status === "open" ? `Schritt ${c.step + 1} von ${c.steps}` : "entschieden"}
      </p>
      <h2 id="mo-title">{view.title}</h2>
      <p className="mo-bubble mo-bubble--alarm">{view.text}</p>
      {c.history.length > 0 && (
        <ol className="mo-history">
          {c.history.map((h, i) => (
            <li key={i}>
              <small>{h.question}</small>
              <b>{h.answer}</b>
              <span>{h.reply}</span>
            </li>
          ))}
        </ol>
      )}
      {view.status === "open" && c.question ? (
        <>
          <h3 className="mo-question">{c.question}</h3>
          <Options options={view.options} onPick={(id) => play({ type: "moment", move: "answer", momentId: view.id, choice: id })} pending={pending} />
          <div className="mo-foot">
            <p className="muted small">
              {c.operatingPartner
                ? `Du kannst an ${c.operatingPartner} abgeben: ordentlich gelöst, aber nicht so gut wie mit den richtigen Antworten.`
                : "Ohne Antwort entscheidet die Geschäftsführung am Monatsende allein, meist mit Schrammen. Ein Operating Partner könnte übernehmen."}
            </p>
            {c.operatingPartner && (
              <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "moment", move: "delegate", momentId: view.id })}>
                An {c.operatingPartner} abgeben
              </button>
            )}
          </div>
        </>
      ) : (
        <Result view={view} />
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function PitchCard({ p, view, revision }: { p: PitchView; view: MomentView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const open = view.status === "open";
  const left = view.questionsPerPitch - p.asked.length;
  return (
    <article className="card mo-pitch" aria-labelledby={`pitch-${p.index}`}>
      <header>
        <span className="mo-avatar" aria-hidden="true">
          {initials(p.founder)}
        </span>
        <div>
          <p className="eyebrow">
            {p.stage} · {p.sector}
          </p>
          <h3 id={`pitch-${p.index}`}>{p.name}</h3>
          <p className="muted small">
            {p.founder}: {p.tagline}
          </p>
        </div>
        {p.quality && <span className={`schip mo-quality is-${p.quality}`}>{p.quality}</span>}
      </header>
      {p.asked.length > 0 && (
        <dl className="mo-answers">
          {p.asked.map((a) => (
            <div key={a.id}>
              <dt>{a.label}</dt>
              <dd>
                {a.answer} <span className={`mo-signal ${SIGNAL[a.signal].cls}`}>{SIGNAL[a.signal].label}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {open && (
        <div className="mo-questions" role="group" aria-label={`Fragen an ${p.founder}, noch ${left}`}>
          <p className="muted small">{left > 0 ? `Noch ${left} ${left === 1 ? "Frage" : "Fragen"}:` : "Alle Fragen gestellt."}</p>
          {left > 0 &&
            view.questions!
              .filter((q) => !p.asked.some((a) => a.id === q.id))
              .map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className="mo-chip"
                  disabled={pending || (view.daysLeft < view.pitchDays && view.pitches!.every((x) => x.asked.length === 0))}
                  onClick={() => play({ type: "moment", move: "ask", momentId: view.id, pitch: p.index, choice: q.id })}
                >
                  {q.label}
                </button>
              ))}
        </div>
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

function PitchBody({ view, revision }: { view: MomentView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  return (
    <>
      <section className="card mo-pitchday" aria-labelledby="mo-title">
        <p className="eyebrow">Pitch Day · einmal im Quartal{view.status === "open" ? ` · kostet ${view.pitchDays} Tag, sobald du fragst` : ""}</p>
        <h2 id="mo-title">{view.title}</h2>
        <p className="muted">{view.text}</p>
      </section>
      <div className="mo-pitches">
        {view.pitches!.map((p) => (
          <PitchCard key={p.index} p={p} view={view} revision={revision} />
        ))}
      </div>
      <section className="card" aria-label="Entscheidung">
        {view.status === "open" ? (
          <>
            <h3 className="mo-question">Wen lädst du ein?</h3>
            <Options options={view.options} onPick={(id) => play({ type: "moment", move: "answer", momentId: view.id, choice: id })} pending={pending} />
          </>
        ) : (
          <Result view={view} />
        )}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </section>
    </>
  );
}

function TalkBody({ view, revision }: { view: MomentView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  return (
    <section className="card" aria-labelledby="mo-title">
      <p className="eyebrow">Gespräch am Abend</p>
      <h2 id="mo-title">{view.title}</h2>
      <p className="mo-bubble">{view.text}</p>
      {view.status === "open" ? (
        <Options options={view.options} onPick={(id) => play({ type: "moment", move: "answer", momentId: view.id, choice: id })} pending={pending} numbered />
      ) : (
        <Result view={view} />
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function MomentRoom({ view, revision, elapsed }: { view: MomentView; revision: number; elapsed: number | null }) {
  return (
    <div className="page moment">
      <header className="page__head">
        <p className="eyebrow">
          <Link href="/">Büro</Link> › {view.label}
        </p>
        <h1 className="page__title">{view.kind === "call" ? "Das Telefon klingelt" : view.kind === "market" ? "An der Börse tut sich was" : view.kind === "crisis" ? "Krisenstab" : view.kind === "pitch" ? "Pitch Day" : "Am Rand der Veranstaltung"}</h1>
        <p className="page__lead">Alles hier ist freiwillig. Wer nichts tut, bekommt am Monatsende die Standardfolge.</p>
      </header>
      {view.kind === "call" || view.kind === "market" ? (
        <CallBody view={view} revision={revision} elapsed={elapsed} />
      ) : view.kind === "crisis" ? (
        <CrisisBody view={view} revision={revision} />
      ) : view.kind === "pitch" ? (
        <PitchBody view={view} revision={revision} />
      ) : (
        <TalkBody view={view} revision={revision} />
      )}
    </div>
  );
}
