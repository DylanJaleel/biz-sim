"use client";

import { WAND } from "@/lib/heim";
import type { Fach } from "@/lib/wand-view";

// Die Tasten zur Vitrine: Zu sehen ist sie im Raumbild selbst (wandbild.ts), hier liegt nur, was du antippen kannst.

export function Wand({ faecher, nah, wahl, onNah, waehle, ref }: { faecher: Fach[]; nah: boolean; wahl: number | null; onNah: () => void; waehle: (i: number) => void; ref: (el: HTMLDivElement | null) => void }) {
  return (
    <div ref={ref} className={nah ? "wand is-nah" : "wand"} style={{ width: WAND.w, height: WAND.h }}>
      <ul className="wand__faecher" inert={!nah}>
        {faecher.map((f, i) => (
          <li key={f.id} className={f.neu ? "is-neu" : undefined}>
            <button type="button" disabled={f.art === "tuer"} aria-pressed={wahl === i} aria-label={f.gravur ? `${f.name}, ${f.gravur.art} für ${f.gravur.summe}` : f.art === "leer" ? `Nächstes Ziel: ${f.name}` : f.name} onClick={() => waehle(i)}>
            </button>
          </li>
        ))}
      </ul>
      {!nah && <button type="button" className="wand__ran" onClick={onNah} aria-label="Deine Vitrine heranholen" />}
    </div>
  );
}

/** Was das gewählte Fach erzählt. */
export function FachTafel({ fach }: { fach: Fach }) {
  return (
    <>
      <small>{fach.art === "deal" ? "Abgeschlossen" : fach.art === "leer" ? "Nächstes Ziel" : "Auszeichnung"}{fach.neu && " · neu"}</small>
      <h2>{fach.name}</h2>
      {fach.text && <p>{fach.text}</p>}
      {fach.werte && (
        <dl className="wand__werte">
          {fach.werte.map((w) => (
            <div key={w.name}>
              <dt>{w.name}</dt>
              <dd className={w.ton}>{w.wert}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
