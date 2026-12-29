"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import type { GalaView } from "@/lib/game/press-views";
import { usePlay } from "@/components/game/usePlay";
import { Logowand } from "./Logowand";
import { IntroScene, SceneError, SceneFrame, SceneOptions, useIntro } from "./Scene";

// Großer Auftritt: wen du über den Teppich mitnimmst, ist die Nachricht. Drinnen
// reicht die Pause für zwei Gespräche. Dazwischen steht die Wand mit deinen Logos.

export function GalaRoom({ view, revision, free }: { view: GalaView; revision: number; free: number }) {
  const { play, pending, error } = usePlay(revision);
  const intro = useIntro(null);
  const [photo, setPhoto] = useState(false);
  const { start } = intro;
  const walk = useCallback(
    (id: string) =>
      play({ type: "press", move: "gala", choice: id }, () => {
        start([{ img: "presse-gang", ms: 4600, text: id === "allein" ? "„Ganz allein heute? Hierher! Einmal nach links!“" : "„Hierher! Wer ist das neben Ihnen? Einmal nach links!“" }]);
      }),
    [play, start],
  );
  const talk = useCallback((id: string) => play({ type: "press", move: "talk", choice: id }), [play]);
  if (intro.step) return <IntroScene step={intro.step} skip={intro.skip} />;
  const hinein = () => {
    setPhoto(false);
    intro.start([{ img: "presse-oper", ms: 4200, oben: true, text: "Du sitzt in Loge 7. Kein Platz ist frei, und gegenüber dreht jemand das Opernglas zu dir." }]);
  };
  // Am Ende des Teppichs: die Wand. Erst wählst du dein Logo, dann steht da, was morgen in der Zeitung steht.
  if (view.wand.offen || photo) {
    const e = view.wand.ergebnis;
    return (
      <SceneFrame
        img="presse-wand"
        eyebrow="Großer Auftritt"
        title={view.name}
        panelKey={String(Boolean(e))}
        panel={
          e ? (
            <>
              <h2>Die Fotos des Abends</h2>
              <ul className="clippings">
                <li>
                  <small>Blitz am Morgen, an der Wand</small>
                  <b>{e.foto}</b>
                  <span>{e.wirkung}</span>
                </li>
                {view.photo && (
                  <li>
                    <small>Blitz am Morgen, auf dem Teppich</small>
                    <b>{view.photo}</b>
                    <span>{view.effect}</span>
                  </li>
                )}
              </ul>
              <div className="scene__foot">
                <button type="button" className="btn btn--primary" autoFocus onClick={hinein}>
                  Hineingehen
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>Vor welchem Logo bleibst du stehen?</h2>
              <SceneOptions options={view.wand.wahl} pending={pending} onPick={(id) => play({ type: "press", move: "wand", choice: id }, () => setPhoto(true))} />
              <SceneError error={error} />
            </>
          )
        }
      >
        <Logowand wand={view.wand} />
      </SceneFrame>
    );
  }
  if (view.status === "invited") {
    return (
      <SceneFrame
        img="presse-teppich"
        eyebrow="Großer Auftritt"
        title={view.name}
        panel={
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
        }
      />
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
