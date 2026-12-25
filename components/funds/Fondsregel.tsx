"use client";

import { useState } from "react";
import { FONDSREGEL, type Fondsregel as Regel } from "@/lib/game/funds";
import { ActionButton } from "@/components/game/ActionButton";

// Einmal festlegen, wo der Fonds immer mitzieht. Bei jedem Kauf kannst du davon abweichen.
export function Fondsregel({ regel, revision }: { regel: Regel; revision: number }) {
  const [familie, setFamilie] = useState(regel.familie);
  const [startup, setStartup] = useState(regel.startup);
  const chips = (werte: readonly { wert: number; label: string }[], jetzt: number, setzen: (n: number) => void) => (
    <div className="mna-chips">
      {werte.map((w) => (
        <button key={w.wert} type="button" aria-pressed={w.wert === jetzt} onClick={() => setzen(w.wert)}>
          {w.label}
        </button>
      ))}
    </div>
  );
  return (
    <section className="panel" aria-labelledby="fondsregel-t" id="regel">
      <h2 id="fondsregel-t" className="panel__title">
        Wo dein Fonds immer mitzieht
      </h2>
      <p className="muted">Gilt ab jetzt für jeden Kauf. Beim einzelnen Kauf kannst du den Betrag trotzdem ändern.</p>
      <div className="mna-form">
        <fieldset className="mna-field">
          <legend>Familienfirmen: Anteil an deinem Eigenkapital</legend>
          {chips(FONDSREGEL.familie, familie, setFamilie)}
          {familie > 0.5 && <p className="muted small">Der Fonds kauft die Firma dann selbst, du führst sie und verdienst über den Carry.</p>}
        </fieldset>
        <fieldset className="mna-field">
          <legend>Startups: im Verhältnis zu deinem Einstieg</legend>
          {chips(FONDSREGEL.startup, startup, setStartup)}
        </fieldset>
        <ActionButton action={{ type: "fondsregel", familie, startup }} revision={revision} variant="primary" disabled={familie === regel.familie && startup === regel.startup}>
          Regel speichern
        </ActionButton>
      </div>
    </section>
  );
}
