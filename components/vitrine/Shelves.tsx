"use client";

import { useState } from "react";
import { trophyOf, type TrophyShelf } from "@/lib/game/trophies";
import { Tomb } from "@/components/glass/Tomb";

interface ShelfView {
  shelf: TrophyShelf;
  title: string;
  items: { id: string; earned: boolean; when: string; month: number; detail?: string; progress?: { text: string; share: number } }[];
}

/** The cabinet, one cupboard at a time, and the piece you look at closer. */
export function Shelves({ shelves }: { shelves: ShelfView[] }) {
  const [selected, setSelected] = useState(() => {
    const all = shelves.flatMap((s) => s.items);
    return all.filter((i) => i.earned).sort((a, b) => b.month - a.month)[0]?.id ?? all[0]!.id;
  });
  const open = shelves.find((s) => s.items.some((i) => i.id === selected))!;
  const pick = open.items.find((i) => i.id === selected)!;
  const def = trophyOf(pick.id)!;
  return (
    <div className="cabinet">
      <div className="cabinet__main">
        <div className="cabinet__tabs" role="group" aria-label="Schränke">
          {shelves.map((s) => (
            <button
              key={s.shelf}
              type="button"
              className="gchip"
              aria-pressed={s === open}
              onClick={() => setSelected((s.items.findLast((i) => i.earned) ?? s.items[0]!).id)}
            >
              {s.title}{" "}
              <span>
                {s.items.filter((i) => i.earned).length}/{s.items.length}
              </span>
            </button>
          ))}
        </div>
        <div className="schrank">
          {open.items.map((i) => (
            <button key={i.id} type="button" className="piece" onClick={() => setSelected(i.id)} aria-pressed={i.id === selected}>
              <Tomb id={i.id} locked={!i.earned} />
              {!i.earned && (
                <span className="piece__offen">
                  {i.progress ? (
                    <>
                      {i.progress.text}
                      <span className="goals__bar" aria-hidden="true">
                        <i style={{ width: `${i.progress.share * 100}%` }} />
                      </span>
                    </>
                  ) : (
                    "Noch offen"
                  )}
                </span>
              )}
              <span className="piece__cap">{trophyOf(i.id)!.title}</span>
            </button>
          ))}
          {/* Was in der letzten Reihe übrig bleibt, sind geschlossene Türen; das Raster blendet überzählige aus. */}
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className="piece piece--tuer" aria-hidden="true">
              <Tomb id="tuer" />
              <span className="piece__cap" />
            </span>
          ))}
        </div>
      </div>
      <aside className="gwin cabinet__detail" aria-live="polite">
        <Tomb id={def.id} locked={!pick.earned} eager />
        <h2>{def.title}</h2>
        {pick.detail && <b>{pick.detail}</b>}
        <div className="glbl">{pick.earned ? `Verliehen: ${pick.when}` : `Bedingung: ${def.requirement}`}</div>
        {pick.progress && (
          <div className="goals__one">
            <span>{pick.progress.text}</span>
            <span className="goals__bar" aria-hidden="true">
              <i style={{ width: `${pick.progress.share * 100}%` }} />
            </span>
          </div>
        )}
        <p>{pick.earned ? def.story : "Dieses Fach ist noch leer. Sobald du das Stück verdient hast, steht es hier im Licht."}</p>
      </aside>
    </div>
  );
}
