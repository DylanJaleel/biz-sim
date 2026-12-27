"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import type { GalaView } from "@/lib/game/press-views";
import { usePlay } from "@/components/game/usePlay";
import { IntroScene, SceneError, SceneFrame, SceneOptions, useIntro } from "./Scene";

// Großer Auftritt: wen du über den Teppich mitnimmst, ist die Nachricht. Drinnen
// reicht die Pause für zwei Gespräche.

export function GalaRoom({ view, revision, free }: { view: GalaView; revision: number; free: number }) {
  const { play, pending, error } = usePlay(revision);
  const intro = useIntro(null);
  const [photo, setPhoto] = useState(false);
  const { start } = intro;
  const walk = useCallback(
    (id: string) =>
      play({ type: "press", move: "gala", choice: id }, () => {
        setPhoto(true);
        start([{ img: "presse-gang", ms: 5200, text: id === "allein" ? "„Ganz allein heute? Hierher! Einmal nach links!“" : "„Hierher! Wer ist das neben Ihnen? Einmal nach links!“" }]);
      }),
    [play, start],
  );
  const talk = useCallback((id: string) => play({ type: "press", move: "talk", choice: id }), [play]);
  if (intro.step) return <IntroScene step={intro.step} skip={intro.skip} />;
  if (view.status === "invited" || photo) {
    const taken = photo && view.photo;
    return (
      <SceneFrame
        img={taken ? "presse-ziel" : "presse-teppich"}
        eyebrow="Großer Auftritt"
        title={view.name}
        panelKey={String(photo)}
        panel={
          taken ? (
            <>
              <h2>Das Foto des Abends</h2>
              <ul className="clippings">
                <li>
                  <small>Blitz am Morgen</small>
                  <b>{view.photo}</b>
                  <span>{view.effect}</span>
                </li>
              </ul>
              <div className="scene__foot">
                <button
                  type="button"
                  className="btn btn--primary"
                  autoFocus
                  onClick={() => {
                    setPhoto(false);
                    intro.start([{ img: "presse-oper", text: "Kein Platz ist frei. Jemand in der Loge dreht das Opernglas zu dir." }]);
                  }}
                >
                  Hineingehen
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>Mit wem gehst du über den Teppich?</h2>
              <SceneOptions options={view.companions.map((c) => ({ id: c.id, label: c.id === "allein" ? "Allein" : `${c.name}, ${c.role}`, hint: c.hint, ...(free < 1 ? { blocked: "Dafür fehlt dir diesen Monat ein Tag." } : {}) }))} pending={pending} onPick={walk} />
              <div className="scene__foot">
                <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => play({ type: "press", move: "galaLeave" })}>
                  Absagen
                </button>
              </div>
              <SceneError error={error} />
            </>
          )
        }
      >
        <div className="flashes" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </SceneFrame>
    );
  }
  const last = view.had[view.had.length - 1];
  return (
    <SceneFrame
      img="presse-foyer"
      eyebrow={view.status === "inside" ? "Pause im Foyer" : "Großer Auftritt"}
      title={view.name}
      panelKey={`${view.status}-${view.had.length}`}
      subtitle={last && view.status === "inside" ? <p role="status">{last}</p> : undefined}
      panel={
        view.status === "inside" ? (
          <>
            <h2>{view.had.length === 0 ? "Zwanzig Minuten Pause, zwei Gespräche" : "Ein Gespräch noch"}</h2>
            <SceneOptions options={view.talks.map((t) => ({ id: t.id, label: `${t.name}, ${t.role}`, hint: t.hint }))} pending={pending} onPick={talk} />
            <div className="scene__foot">
              <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => play({ type: "press", move: "galaLeave" })}>
                Zurück auf den Platz
              </button>
            </div>
            <SceneError error={error} />
          </>
        ) : (
          <>
            <h2>{view.status === "missed" ? "Dein Platz blieb leer" : "Der Vorhang fällt"}</h2>
            <ul className="scene__list scene__list--text">
              {view.effect && <li>{view.effect}</li>}
              {view.had.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
              {view.status === "missed" && <li>Du hast abgesagt. Niemand hat dich fotografiert, niemand hat gefragt.</li>}
            </ul>
            <div className="scene__foot">
              <Link href="/presse" className="btn btn--primary">
                Zur Presse
              </Link>
            </div>
          </>
        )
      }
    />
  );
}
