"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { HelpView } from "@/lib/game/konzernhilfe";

// Hilfe aus deinen anderen Firmen: erst die Firma wählen, dann die Art.
export function GroupHelpPanel({ view: v, startupId, name, revision, daysLeft }: { view: HelpView; startupId: string; name: string; revision: number; daysLeft: number }) {
  const [von, setVon] = useState(v.firmen[0]?.id ?? "");
  const f = v.firmen.find((x) => x.id === von) ?? v.firmen[0];
  return (
    <div className="venture__levers">
      <h3 className="venture__sub">Hilfe aus deinen Firmen</h3>
      {v.running ? (
        <p>
          {v.running.von} hilft gerade ({v.running.label}). Was daraus wird, zeigt sich im {monthLabel(v.running.due)}.
        </p>
      ) : (
        f && (
          <>
            <label className="hilfe__wahl">
              <span className="small muted">Wer hilft {name}?</span>
              <select id={`hilfe-${startupId}`} value={f.id} onChange={(e) => setVon(e.target.value)}>
                {v.firmen.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                    {x.same ? " (gleiche Branche)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <ul className="mna-cards">
              {v.arten.map((a) => (
                <li key={a.art} className="mna-card">
                  <b>{a.label}</b>
                  <span className="muted">{a.text}</span>
                  <small>
                    {a.art === "kunde" ? `Test: ${f.name} zahlt ${eur(f.cost)}. Danach ${eur(f.umsatz)} Umsatz im Monat.` : `${f.name} fehlen solange zwei gute Leute.`}
                  </small>
                  <small>Chance, dass es klappt: {pct(f.chance[a.art], 0)}</small>
                  {a.blocker && <small className="muted">{a.blocker}</small>}
                  {a.art === "kunde" && !f.canPay && <small className="neg">{f.name} hat dafür zu wenig in der Kasse.</small>}
                  <ActionButton
                    action={{ type: "konzernhilfe", startupId, art: a.art, von: f.id }}
                    revision={revision}
                    days={1}
                    size="sm"
                    disabled={Boolean(a.blocker) || daysLeft < 1 || (a.art === "kunde" && !f.canPay)}
                  >
                    {a.art === "kunde" ? "Test vereinbaren" : "Leute schicken"}
                  </ActionButton>
                </li>
              ))}
            </ul>
          </>
        )
      )}
    </div>
  );
}
