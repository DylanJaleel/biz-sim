"use client";

import { useState } from "react";
import type { AddonArt, AddonSize } from "@/lib/game/types";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";

interface Choice<T> {
  id: T;
  label: string;
  text: string;
}

// Eigene Zielsuche: Art und Größe wählen, der Berater bringt zwei Kandidaten.
export function TargetSearch({
  id,
  revision,
  blocker,
  arten,
  groessen,
  cash,
  company,
}: {
  id: string;
  revision: number;
  blocker: string | null;
  arten: Choice<AddonArt>[];
  groessen: (Choice<AddonSize> & { cost: number; price: string })[];
  cash: number;
  company: string;
}) {
  const [art, setArt] = useState<AddonArt>("wettbewerber");
  const [groesse, setGroesse] = useState<AddonSize>("mittel");
  const size = groessen.find((g) => g.id === groesse)!;
  const short = cash < size.cost;
  return (
    <div className="mna-form">
      <fieldset className="mna-field">
        <legend>Was suchst du?</legend>
        <div className="mna-options">
          {arten.map((a) => (
            <label key={a.id} className={art === a.id ? "is-on" : undefined}>
              <input type="radio" name={`suche-art-${id}`} checked={art === a.id} onChange={() => setArt(a.id)} />
              <b>{a.label}</b>
              <span>{a.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mna-field">
        <legend>Wie groß?</legend>
        <div className="mna-options">
          {groessen.map((g) => (
            <label key={g.id} className={groesse === g.id ? "is-on" : undefined}>
              <input type="radio" name={`suche-groesse-${id}`} checked={groesse === g.id} onChange={() => setGroesse(g.id)} />
              <b>{g.label}</b>
              <span>
                {g.text}, Kaufpreis etwa {g.price}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mna-bar">
        <ActionButton action={{ type: "zielsuche", startupId: id, art, groesse }} revision={revision} days={1} variant="primary" disabled={Boolean(blocker) || short}>
          {`Suche starten (${eur(size.cost)})`}
        </ActionButton>
        <span className="muted small">{blocker ?? (short ? `In der Kasse von ${company} liegen nur ${eur(cash)}.` : `Bezahlt ${company}. Nach zwei Monaten liegen zwei Kandidaten vor.`)}</span>
      </div>
    </div>
  );
}
