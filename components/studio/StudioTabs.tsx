"use client";

import { useState, type ReactNode } from "react";

/** Zwei Wege zu jungen Firmen: selbst gründen oder dein Team früh investieren lassen. */
export function StudioTabs({ start, fragen, offen, gruenden, frueh }: { start: "gruenden" | "frueh"; fragen: number; offen: number; gruenden: ReactNode; frueh: ReactNode }) {
  const [aktiv, setAktiv] = useState(start);
  return (
    <>
      <div className="segmented studio__tabs" role="group" aria-label="Bereich">
        <button type="button" aria-pressed={aktiv === "gruenden"} onClick={() => setAktiv("gruenden")}>
          Selbst gründen
          {fragen > 0 ? <b className="ctabs__n">{fragen}</b> : null}
        </button>
        <button type="button" aria-pressed={aktiv === "frueh"} onClick={() => setAktiv("frueh")}>
          Frühprogramm
          {offen > 0 ? <b className="ctabs__n">{offen}</b> : null}
        </button>
      </div>
      {aktiv === "gruenden" ? gruenden : frueh}
    </>
  );
}
