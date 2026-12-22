"use client";

import Link from "next/link";
import { useState } from "react";
import type { HandleChoice } from "@/lib/game/press";
import type { StoryView } from "@/lib/game/press-views";
import { usePlay } from "@/components/game/usePlay";

// Eine laufende Geschichte: was sie behaupten, was in deinen Akten steht, und
// eine Entscheidung je Phase.

export function StoryCard({ s, revision }: { s: StoryView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [ask, setAsk] = useState<HandleChoice | null>(null);
  const send = (choice: HandleChoice, to?: string) => play({ type: "press", move: "handle", storyId: s.id, choice, ...(to ? { to } : {}) }, () => setAsk(null));
  const targets = ask === "exklusiv" ? s.journalists.map((j) => ({ id: j.id, label: j.name, hint: `${j.house}, ${j.attitude}` })) : ask === "gegen" ? s.facts.map((f) => ({ id: f.id, label: f.text, hint: "" })) : [];
  return (
    <article className="card story" aria-labelledby={`story-${s.id}`}>
      <header className="story__head">
        <div>
          <p className="eyebrow">
            {s.house} · {s.lead}, {s.attitude}
          </p>
          <h3 id={`story-${s.id}`}>{s.title}</h3>
        </div>
        <span className="story__heat">
          <meter min={0} max={100} value={s.heat} aria-label={`Aufmerksamkeit ${s.heat} von 100`} />
          <small>{s.heatLabel}</small>
        </span>
      </header>
      <ol className="story__phases" aria-label={`Phase: ${s.phaseLabel}`}>
        {s.phases.map((p, i) => (
          <li key={p} className={i < s.phase ? "is-past" : i === s.phase ? "is-now" : ""} aria-current={i === s.phase ? "step" : undefined}>
            {p}
          </li>
        ))}
      </ol>
      <dl className="story__facts">
        <div>
          <dt>Was sie schreiben wollen</dt>
          <dd>{s.claim}</dd>
        </div>
        <div>
          <dt>Was in deinen Akten steht</dt>
          <dd>{s.truth}</dd>
        </div>
      </dl>
      {s.scrumOpen && (
        <Link href={`/pulk/${s.id}`} className="btn btn--primary">
          Vor die Tür gehen
        </Link>
      )}
      {s.choices ? (
        ask ? (
          <div className="story__choices" role="group" aria-label={ask === "exklusiv" ? "Welchem Haus?" : "Welcher Fakt?"}>
            {targets.map((t) => (
              <button key={t.id} type="button" className="story__choice" disabled={pending} onClick={() => send(ask, t.id)}>
                <b>{t.label}</b>
                {t.hint && <small>{t.hint}</small>}
              </button>
            ))}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAsk(null)}>
              Zurück
            </button>
          </div>
        ) : (
          <div className="story__choices" role="group" aria-label="Wie gehst du damit um?">
            {s.choices.map((c) => (
              <button key={c.id} type="button" className="story__choice" disabled={pending} onClick={() => (c.id === "exklusiv" || c.id === "gegen" ? setAsk(c.id) : send(c.id))}>
                <b>{c.label}</b>
                <small>{c.hint}</small>
              </button>
            ))}
          </div>
        )
      ) : null}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
      <p className="muted small">{s.next}</p>
      <details className="story__log">
        <summary>Bisher passiert</summary>
        <ul>
          {s.log.map((l, i) => (
            <li key={i}>
              <small>{l.month}</small> {l.text}
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
