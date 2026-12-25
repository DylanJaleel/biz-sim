"use client";

import { useState } from "react";
import { GUT } from "@/lib/game/kreise-texte";
import { passung, type Mensch } from "@/lib/game/kreis-passung";
import type { KreiseView } from "@/lib/kreise-view";
import { ActionButton } from "@/components/game/ActionButton";

/** Zwei Leute vorstellen: Wer hat, was der andere sucht? Das Ergebnis kommt Monate später. */
export function Verbinden({ view, revision }: { view: KreiseView; revision: number }) {
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const von = view.menschen.find((m) => m.id === a);
  const zu = view.menschen.find((m) => m.id === b);
  const p = von && zu ? passung(von, zu) : null;
  const sperre = von && zu ? view.sperren[[von.id, zu.id].sort().join("~")] : undefined;
  const tippe = (id: string) => {
    if (id === a) {
      setA(b);
      setB(null);
    } else if (id === b) setB(null);
    else if (!a) setA(id);
    else setB(id);
  };
  // Ist eine Person gewählt, stehen die passenden zuerst.
  const rang = (m: Mensch) => (!von || m.id === von.id ? -1 : { gut: 0, offen: 1, schlecht: 2 }[passung(von, m).ton]);
  const liste = [...view.menschen].sort((x, y) => rang(x) - rang(y));

  return (
    <section className="verbinden panel" aria-labelledby="verbinden-title">
      <h3 id="verbinden-title">Zwei Leute zusammenbringen</h3>
      <p className="muted small">Hat der eine, was der andere sucht, wird daraus ein Geschäft: Honorar für dich und etwas für eine deiner Firmen. Passt es nicht, gibt es manchmal Streit.</p>
      {view.menschen.length < 2 ? (
        <p className="notice">Dafür musst du mindestens zwei Leute gut genug kennen. Kontakte aus dem Netzwerk zählen ab Wärme 25, Leute aus den Kreisen ab dem ersten Abend.</p>
      ) : (
        <div className="verbinden__raster">
          <ul className="verbinden__leute">
            {liste.map((m) => (
              <li key={m.id}>
                <button type="button" aria-pressed={m.id === a || m.id === b} onClick={() => tippe(m.id)}>
                  <b>{m.name}</b>
                  <small>{m.rolle}</small>
                  <span>
                    Hat <em>{GUT[m.hat]}</em>
                  </span>
                  <span>{m.sucht ? <>Sucht <em>{GUT[m.sucht]}</em></> : "Sucht: noch unbekannt"}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="verbinden__paar" aria-live="polite">
            {von && zu && p ? (
              <>
                <h4>
                  {von.name} und {zu.name}
                </h4>
                <p className={`verbinden__wort is-${p.ton}`}>{p.wort}</p>
                <p>{p.grund}</p>
                <ActionButton action={{ type: "kreis", move: "verbinden", a: von.id, b: zu.id }} revision={revision} days={1} variant="primary" size="sm" disabled={!!sperre}>
                  Vorstellen
                </ActionButton>
                <p className="muted small">{sperre ? `${sperre}.` : "Was daraus wird, erfährst du in zwei bis vier Monaten."}</p>
              </>
            ) : (
              <p className="muted">{von ? `Mit wem soll ${von.name} reden? Wer passt, steht jetzt vorn.` : "Tipp zuerst eine Person an."}</p>
            )}
            {view.verbindungen.length > 0 && (
              <div className="verbinden__bisher">
                <h4>Bisher{view.verdient && <small> {view.verdient} Honorar</small>}</h4>
                <ul>
                  {view.verbindungen.map((v) => (
                    <li key={v.id} className={`is-${v.ton}`}>
                      <b>{v.paar}</b>
                      <small>{v.text}</small>
                    </li>
                  ))}
                </ul>
                {view.mehr > 0 && <small className="muted">und {view.mehr} ältere</small>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
