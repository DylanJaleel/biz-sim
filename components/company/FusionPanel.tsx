"use client";

import { useState } from "react";
import type { FusionView } from "@/lib/game/fusion";
import type { FusionLeitung, FusionModus } from "@/lib/game/types";
import { monthLabel } from "@/lib/game/config";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { Disclosure } from "@/components/ui/Disclosure";

// Eine kleinere eigene Firma aufnehmen: welche, wie eng, und wer die gemeinsame Firma führt.
const prozent = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export function FusionPanel({ view: v, startupId, name, stake, revision, daysLeft, days }: { view: FusionView; startupId: string; name: string; stake: number; revision: number; daysLeft: number; days: number }) {
  const [mit, setMit] = useState(v.partner.find((p) => !p.blocker)?.id ?? v.partner[0]?.id ?? "");
  const [modus, setModus] = useState<FusionModus>("voll");
  const [leitung, setLeitung] = useState<FusionLeitung>("a");
  const p = v.partner.find((x) => x.id === mit) ?? v.partner[0];
  const m = p?.modi.find((x) => x.id === modus);
  const chef = p?.chefs.find((x) => x.id === leitung);
  return (
    <section className="panel" aria-labelledby="fusion-title" data-pane="zukaeufe">
      <Disclosure as="h2" headingId="fusion-title" headingClass="panel__title" title="Mit einer deiner Firmen zusammenlegen" hint={v.laeuft ? "läuft" : undefined} defaultOpen={Boolean(v.laeuft)}>
        {v.laeuft ? (
          <p>
            {name} und {v.laeuft.name} wachsen gerade zusammen ({v.laeuft.label}). Ob die {eur(v.laeuft.spart * 12)} Ersparnis im Jahr kommen, zeigt sich im {monthLabel(v.laeuft.due)}.
          </p>
        ) : (
          p &&
          m &&
          chef && (
            <div className="mna-form">
              <fieldset className="mna-field">
                <legend>Wen nimmt {name} auf?</legend>
                <div className="mna-options">
                  {v.partner.map((x) => (
                    <label key={x.id} className={x.id === p.id ? "is-on" : undefined}>
                      <input type="radio" name={`fusion-mit-${startupId}`} checked={x.id === p.id} onChange={() => setMit(x.id)} />
                      <b>{x.name}</b>
                      <span>{x.same ? "Gleiche Branche: spart etwa doppelt so viel" : "Andere Branche: spart weniger"}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {p.blocker ? (
                <p className="notice notice--warn">{p.blocker}</p>
              ) : (
                <>
                  <fieldset className="mna-field">
                    <legend>Wie eng?</legend>
                    <div className="mna-options">
                      {p.modi.map((x) => (
                        <label key={x.id} className={x.id === modus ? "is-on" : undefined}>
                          <input type="radio" name={`fusion-modus-${startupId}`} checked={x.id === modus} onChange={() => setModus(x.id)} />
                          <b>{x.label}</b>
                          <span>{x.text}</span>
                          <span>
                            Kostet {eur(x.cost)}, spart bis {eur(x.spart)} im Jahr, dauert {x.months} Monate
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset className="mna-field">
                    <legend>Wer führt danach?</legend>
                    <div className="mna-options">
                      {p.chefs.map((x) => (
                        <label key={x.id} className={x.id === leitung ? "is-on" : undefined}>
                          <input type="radio" name={`fusion-chef-${startupId}`} checked={x.id === leitung} onChange={() => setLeitung(x.id)} />
                          <b>{x.name}</b>
                          <span>
                            {x.firma} · Führung {x.fuehrung} von 100
                          </span>
                          <span>
                            {pct(x.chance, 0)} Chance, dass es klappt. Stimmung {x.morale}, Vertrauen {x.trust}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="kpis kpis--compact">
                    <span>
                      <small>Umsatz im Jahr danach</small>
                      <b>{eur(p.umsatz)}</b>
                    </span>
                    <span>
                      <small>Wert der gemeinsamen Firma</small>
                      <b>{eur(p.wert)}</b>
                    </span>
                    <span>
                      <small>Dein Anteil</small>
                      <b>
                        {prozent(stake)} → {prozent(p.anteil)}
                      </b>
                    </span>
                  </div>
                  <p className="muted small">
                    {p.name} gibt es danach nicht mehr als eigene Firma. Schulden, Leute und Verträge gehen auf {name} über. Verkauft wird nichts, deshalb fällt heute keine Steuer an.
                  </p>
                  <ActionButton action={{ type: "fusion", startupId, mit: p.id, modus, leitung }} revision={revision} days={days} variant="primary" disabled={daysLeft < days}>
                    {`${p.name} aufnehmen`}
                  </ActionButton>
                </>
              )}
            </div>
          )
        )}
      </Disclosure>
    </section>
  );
}
