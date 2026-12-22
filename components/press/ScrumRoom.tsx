"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ScrumView } from "@/lib/game/press-views";
import type { ShoutAnswer } from "@/lib/game/press-texts";
import { Clock } from "@/components/moments/MomentRoom";
import { usePlay } from "@/components/game/usePlay";
import { SceneError, SceneFrame, SceneOptions } from "./Scene";

// Der Pulk vor der Tür: alle rufen zugleich, drei Antworten passen in den Weg
// zum Wagen. Was liegen bleibt, schreiben die Häuser selbst zu Ende.

/** A few points of light in the crowd, never more than two a second, never full screen. */
function Flashes() {
  return (
    <div className="flashes" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}

const ANSWERS: { id: ShoutAnswer; label: string; hint: (topic: string, cred: number) => string }[] = [
  {
    id: "fakt",
    label: "Mit einer Zahl antworten",
    hint: (t) =>
      t === "Kaufpreis"
        ? "Beruhigt die Geschichte. Der Verkäufer liest mit und will mehr."
        : t === "Vorwürfe"
          ? "Du räumst offene Fragen ein. Ehrlich, und es steht in der Akte."
          : "Wirkt dort, wo es um das Thema geht. Ein Haus, das dich nicht mag, druckt nur die Hälfte.",
  },
  { id: "knapp", label: "Ein Satz ohne Inhalt", hint: () => "Kaum Risiko, kaum Wirkung. Die Frage ist wenigstens weg." },
  { id: "konter", label: "Kontern", hint: (_t, cred) => (cred >= 58 ? "Man glaubt dir genug, dass es sitzt. Dieses Haus merkt es sich." : `Trägt erst, wenn man dir glaubt. Glaubwürdigkeit gerade ${cred}.`) },
];

function useCountdown(running: boolean, elapsed: number | null, seconds: number): number | null {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!running || elapsed === null) return;
    const start = Date.now();
    const tick = () => setLeft(Math.max(0, Math.ceil(seconds - (elapsed + Date.now() - start) / 1000)));
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [running, elapsed, seconds]);
  return running && elapsed !== null ? (left ?? Math.max(0, Math.ceil(seconds - elapsed / 1000))) : null;
}

export function ScrumRoom({ view, revision, elapsed }: { view: ScrumView; revision: number; elapsed: number | null }) {
  const { play, pending, error } = usePlay(revision);
  const [picked, setPicked] = useState<number | null>(null);
  const open = view.status === "open";
  const left = useCountdown(open && !view.relaxed && view.shown !== undefined, elapsed, view.seconds);
  const sent = useRef(false);
  const opened = useRef(false);
  const id = view.storyId;
  useEffect(() => {
    if (!open || view.shown !== undefined || view.relaxed || opened.current) return;
    opened.current = true;
    play({ type: "press", move: "scrumOpen", storyId: id });
  }, [open, view.shown, view.relaxed, id, play]);
  useEffect(() => {
    if (left !== 0 || sent.current) return;
    sent.current = true;
    play({ type: "press", move: "scrumLeave", storyId: id });
  }, [left, id, play]);
  const free = view.shouts.filter((q) => !q.answered);
  const q = picked === null ? undefined : view.shouts.find((x) => x.index === picked && !x.answered);
  const pick = useCallback((i: string) => setPicked(Number(i)), []);
  const answer = useCallback(
    (a: string) => {
      if (picked === null) return;
      play({ type: "press", move: "shout", storyId: id, index: picked, answer: a as ShoutAnswer }, () => setPicked(null));
    },
    [picked, id, play],
  );
  const printed = view.shouts.filter((x) => x.print);
  return (
    <SceneFrame
      img="presse-pulk"
      eyebrow="Vor der Tür"
      title={view.title}
      panelKey={`${view.status}-${picked}-${view.answered}`}
      chips={
        open ? (
          <>
            <span className="scene__chip">
              <small>Bis zum Wagen</small>
              <b>
                {view.answered} von {view.max}
              </b>
              <i>Antworten</i>
            </span>
            {left !== null && <Clock left={left} total={view.seconds} />}
          </>
        ) : undefined
      }
      subtitle={
        q ? (
          <>
            <small>
              {q.who}, {q.house}
            </small>
            <p>„{q.text}“</p>
          </>
        ) : undefined
      }
      panel={
        open ? (
          q ? (
            <>
              <p className="scene__kicker">
                {q.house} · {q.topic}
              </p>
              <SceneOptions options={ANSWERS.map((a) => ({ id: a.id, label: a.label, hint: a.hint(q.topic, view.cred) }))} pending={pending} onPick={answer} />
              <div className="scene__foot">
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPicked(null)}>
                  Andere Frage
                </button>
              </div>
              <SceneError error={error} />
            </>
          ) : (
            <>
              <h2>Wem antwortest du?</h2>
              <SceneOptions options={free.map((x) => ({ id: String(x.index), label: x.text, hint: `${x.house} · ${x.topic}` }))} pending={pending} onPick={pick} />
              <div className="scene__foot">
                <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => play({ type: "press", move: "scrumLeave", storyId: id })}>
                  Durchgehen, kein Wort
                </button>
                {view.shown === undefined || left !== null ? (
                  <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => play({ type: "moment", move: "relax", on: true })}>
                    Zeitdruck aus
                  </button>
                ) : null}
              </div>
              <SceneError error={error} />
            </>
          )
        ) : (
          <>
            <h2>Am nächsten Morgen</h2>
            <ul className="clippings">
              {printed.map((x) => (
                <li key={x.index}>
                  <small>
                    {x.house}
                    {x.answered ? (x.fair ? " · dein Satz" : " · gekürzt") : " · ohne dich"}
                  </small>
                  <b>{x.print}</b>
                  {x.effect && <span>{x.effect}</span>}
                </li>
              ))}
            </ul>
            <div className="scene__foot">
              <Link href="/presse" className="btn btn--primary">
                Ganze Zeitung
              </Link>
            </div>
          </>
        )
      }
    >
      {open && (
        <>
          <Flashes />
          {!q && (
            <div className="shouts" aria-hidden="true">
              {free.map((x, i) => (
                <span key={x.index} style={{ "--i": i } as React.CSSProperties}>
                  {x.text}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </SceneFrame>
  );
}
