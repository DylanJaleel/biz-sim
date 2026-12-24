import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { eur } from "@/components/game/format";
import type { KarteView } from "@/lib/karte-view";

/** Fernreisen: wohin man dich einlädt, wie weit es ist und was der Flug kostet. */
export function Welt({ view, frei, umschalter }: { view: KarteView; frei: number; umschalter: React.ReactNode }) {
  const ruft = view.fern.find((f) => f.auftrag);
  const [wahl, setWahl] = useState<string | null>(ruft?.id ?? null);
  const feld = useRef<HTMLDivElement>(null);
  // Passt die Karte nicht ganz in die Höhe, stehen zuerst die Flugrouten im Bild.
  useLayoutEffect(() => {
    const f = feld.current;
    if (f) f.scrollTop = (f.scrollHeight - f.clientHeight) * 0.12;
  }, []);
  const ort = view.fern.find((f) => f.id === wahl);
  const besucht = view.fern.filter((f) => f.warDa).length;
  return (
    <div className="karte">
      <div className="karte__rahmen" data-abend={view.abend || undefined}>
        <div className="karte__feld" ref={feld}>
          <div className="karte__blatt karte__blatt--welt">
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
              {view.fern.map((f) => (
                <polyline key={f.id} points={f.weg} className="karte__saum" vectorEffect="non-scaling-stroke" />
              ))}
              {view.fern.map((f) => (
                <polyline key={f.id} points={f.weg} className={`karte__bogen${f.id === wahl ? " ist-an" : f.auftrag ? "" : " ist-plan"}`} vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            <span className="nadel nadel--haus ist-zuhause" style={{ left: `${view.heim.x}%`, top: `${view.heim.y}%` }}>
              <i>⌂</i>
              <span>{view.heim.ort}</span>
            </span>
            {view.fern.map((f) => (
              <button key={f.id} type="button" className={`nadel nadel--fern${f.auftrag ? " ist-ruf" : f.warDa ? " ist-da" : ""}${f.id === wahl ? " ist-an" : ""}${f.x < 10 ? " ist-links" : f.x > 90 ? " ist-rechts" : ""}`} style={{ left: `${f.x}%`, top: `${f.y}%` }} aria-pressed={f.id === wahl} onClick={() => setWahl(f.id)}>
                <i>{f.auftrag ? "!" : f.warDa ? "✓" : ""}</i>
                <span>{f.name}</span>
              </button>
            ))}
          </div>
        </div>
        {umschalter}
      </div>
      <aside className="karte__tafel">
        {ort ? (
          <article className="ort">
            <header>
              <h2>{ort.name}</h2>
              <p>
                {ort.km.toLocaleString("de-DE")} km, rund {ort.stunden} Stunden
              </p>
            </header>
            {ort.auftrag ? (
              <div className="ort__anlass">
                <b>{ort.auftrag.kunde} lädt dich ein</b>
                <p>
                  {ort.auftrag.titel}, {eur(ort.auftrag.honorar)} Honorar. Das Angebot gilt nur in diesem Monat.
                </p>
                <div className="ort__tun">
                  <Link className="btn btn--primary" href={`/auftrag/${ort.auftrag.id}`}>
                    <span>{ort.auftrag.gebucht ? "Weiter zum Termin" : "Reise planen"}</span>
                    {!ort.auftrag.gebucht && <span className="btn__days">{frei > 0 ? `${ort.auftrag.tage} ${ort.auftrag.tage === 1 ? "Tag" : "Tage"}` : "keine Tage frei"}</span>}
                  </Link>
                </div>
              </div>
            ) : (
              <p className="ort__hinweis">{view.fernFehlt ?? `Zurzeit lädt dich niemand dorthin ein. Etwa alle drei Monate meldet sich ein Kontinent, hier wäre es ${ort.gastgeber}.`}</p>
            )}
            <dl>
              <div>
                <dt>Flug</dt>
                <dd>{view.flugzeug?.name ?? "Linienflug"}</dd>
              </div>
              <div>
                <dt>Reisezeit</dt>
                <dd>{view.flugzeug?.nonstop ? "Kein Tag, du schläfst an Bord" : "Kostet einen Arbeitstag"}</dd>
              </div>
              <div>
                <dt>Schon dort gewesen</dt>
                <dd>{ort.warDa ? "Ja" : "Noch nicht"}</dd>
              </div>
            </dl>
          </article>
        ) : (
          <article className="ort">
            <header>
              <h2>Fernreisen</h2>
              <p>{view.fernFehlt ?? "Vier Städte, in denen man dich kennt. Etwa alle drei Monate kommt eine Einladung."}</p>
            </header>
          </article>
        )}
        <section className="orte" aria-label="Ziele">
          <h3>
            Ziele <small>{besucht} von 4 besucht</small>
          </h3>
          <ul>
            {[...view.fern]
              .sort((a, b) => a.km - b.km)
              .map((f) => (
                <li key={f.id}>
                  <button type="button" aria-pressed={f.id === wahl} onClick={() => setWahl(f.id)}>
                    <i data-art="firma" data-licht={f.auftrag ? "red" : f.warDa ? "green" : "bau"} aria-hidden="true" />
                    <span>
                      <b>{f.name}</b>
                      <small>{f.auftrag ? "Einladung wartet" : `${f.km.toLocaleString("de-DE")} km`}</small>
                    </span>
                    <em>{f.stunden} Std.</em>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
