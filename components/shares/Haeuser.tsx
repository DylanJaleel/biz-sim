import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { HaeuserView } from "@/lib/game/haeuser";
import { fmtPct } from "./holders";

// Die großen Häuser: wer dabei ist, wer hinschaut und warum, und was sie von dir hören wollen.

export function HausZeichen({ kurz, farbe }: { kurz: string; farbe: string }) {
  return (
    <span className="hs__zeichen" style={{ background: farbe }} aria-hidden="true">
      {kurz}
    </span>
  );
}

export function Haeuser({ view: v, startupId, name, revision, daysLeft }: { view: HaeuserView; startupId: string; name: string; revision: number; daysLeft: number }) {
  const f = v.frage;
  return (
    <section className="panel hs" aria-labelledby="hs-titel" data-pane="anteile">
      <h2 id="hs-titel" className="panel__title">
        {v.fonds.length > 0 ? `Wer die Aktien von ${name} hält` : "Die großen Häuser"}
      </h2>

      {v.yc && (
        <div className="hs__frage">
          <h3>
            <HausZeichen kurz="Y" farbe="#d9480f" /> Einladung von Y Combinator
          </h3>
          <p>
            {eur(v.yc.geld)} für {fmtPct(v.yc.pct)} der Firma, drei Monate San Francisco und am Ende zwei Minuten vor hundert Investoren. Dir bleiben {fmtPct(v.yc.bleibt)}. Der Platz ist bis Ende{" "}
            {monthLabel(v.yc.bis)} frei.
          </p>
          <div className="hs__knoepfe">
            <ActionButton action={{ type: "haus", startupId, move: "yc", ja: true }} revision={revision} days={1} variant="primary" disabled={daysLeft < 1}>
              Annehmen
            </ActionButton>
            <ActionButton action={{ type: "haus", startupId, move: "yc", ja: false }} revision={revision} variant="ghost">
              Absagen
            </ActionButton>
          </div>
        </div>
      )}
      {v.demo !== undefined && <p>Das Team ist gerade bei Y Combinator in San Francisco. Die Vorstellung vor den Investoren ist im {monthLabel(v.demo)}.</p>}

      {f && (
        <div className="hs__frage">
          <h3>
            <HausZeichen kurz={f.kurz} farbe={f.farbe} /> {f.titel}
          </h3>
          <p>
            {f.text} Antworte bis Ende {monthLabel(f.bis)}.
          </p>
          <ul className="hs__karten">
            {f.options.map((o) => (
              <li key={o.id}>
                <b>{o.label}</b>
                <span>{o.text}</span>
                {o.sperre && <small className="is-warn">{o.sperre}</small>}
                <ActionButton action={{ type: "haus", startupId, move: "antwort", wahl: o.id }} revision={revision} days={1} size="sm" disabled={daysLeft < 1 || Boolean(o.sperre)}>
                  So machen
                </ActionButton>
              </li>
            ))}
          </ul>
        </div>
      )}

      {v.drin.length > 0 && (
        <ul className="hs__drin">
          {v.drin.map((d) => (
            <li key={d.id}>
              <HausZeichen kurz={d.kurz} farbe={d.farbe} />
              <div>
                <b>{d.name}</b>
                <span>{d.stil}</span>
                <small className={d.gut ? "is-gut" : "is-warn"}>Erwartet {d.erwartet}.</small>
              </div>
              <div className="hs__zahl">
                <b>{eur(d.wert)}</b>
                <small>
                  {fmtPct(d.pct)}, dabei seit {monthLabel(d.seit)}
                </small>
                <small>{d.geht ?? (d.wartet ? "Wartet auf deine Antwort" : `Nächstes Gespräch: ${monthLabel(d.pruef)}`)}</small>
              </div>
            </li>
          ))}
        </ul>
      )}

      {v.fonds.length > 0 && (
        <>
          {v.bank && (
            <p className="hs__bank">
              <HausZeichen kurz={v.bank.kurz} farbe={v.bank.farbe} /> {v.bank.name} hat die Firma an die Börse gebracht.
            </p>
          )}
          <ul className="hs__fonds">
            {v.fonds.map((x) => (
              <li key={x.id}>
                <HausZeichen kurz={x.kurz} farbe={x.farbe} />
                <div>
                  <b>{x.name}</b>
                  <span>{x.stil}</span>
                </div>
                <b>{fmtPct(x.pct)}</b>
              </li>
            ))}
          </ul>
          <p className="muted small">Wird die Firma größer, kaufen sich weitere Fonds ein. Vertrauen sie der Führung, stimmen sie bei Streit mit dir.</p>
        </>
      )}

      {v.schauen.length > 0 && (
        <>
          <h3>Wer gerade hinschaut</h3>
          <p className="muted small">Ab {v.ab} Punkten bieten sie in der nächsten Finanzierungsrunde mit.</p>
          <ul className="hs__karten">
            {v.schauen.map((x) => (
              <li key={x.id}>
                <div className="hs__kopf">
                  <HausZeichen kurz={x.kurz} farbe={x.farbe} />
                  <b>{x.name}</b>
                  <small>{x.ort}</small>
                </div>
                <span>{x.stil}</span>
                {x.sperre ? (
                  <small className="is-warn">{x.sperre}</small>
                ) : (
                  <>
                    <div className="hs__balken" role="meter" aria-label={`Interesse von ${x.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={x.punkte}>
                      <i style={{ width: `${x.punkte}%` }} className={x.punkte >= v.ab ? "is-da" : undefined} />
                      <u style={{ left: `${v.ab}%` }} />
                    </div>
                    <b className={x.punkte >= v.ab ? "is-gut" : undefined}>{x.punkte >= v.ab ? `${x.punkte} Punkte: Sie wollen mitbieten` : `${x.punkte} von ${v.ab} Punkten`}</b>
                    <ul className="hs__gruende">
                      {x.gruende.map((g) => (
                        <li key={g.text}>
                          <b className={g.plus > 0 ? "is-gut" : "is-schlecht"}>{g.plus > 0 ? `+${g.plus}` : `−${-g.plus}`}</b>
                          <span>{g.text}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <p className="hs__tausch">
                  <b>Bringt:</b> {x.bringt} <b>Will:</b> {x.verlangt}
                </p>
                <ActionButton action={{ type: "haus", startupId, move: "einladen", haus: x.id }} revision={revision} days={1} size="sm" disabled={daysLeft < 1 || x.einladen !== null}>
                  {x.einladen ?? "Zum Gespräch einladen, +12"}
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
