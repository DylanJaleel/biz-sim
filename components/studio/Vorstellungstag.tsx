"use client";

import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { ScoutView } from "@/lib/game/scout-view";

const ENTSCHIEDEN = { halten: "Du hältst deinen Anteil.", nach: "Du hast nachgelegt.", viel: "Du hast kräftig nachgelegt.", raus: "Du hast verkauft." } as const;
const mal = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

/** Zweimal im Jahr: Die besten jungen Firmen zeigen sich, du verteilst das Geld. */
export function Vorstellungstag({ tag, revision, daysLeft, days }: { tag: NonNullable<ScoutView["tag"]>; revision: number; daysLeft: number; days: number }) {
  return (
    <section className="panel" aria-labelledby="tag-title">
      <p className="eyebrow">Vorstellungstag · Antwort bis {monthLabel(tag.bis)}</p>
      <h2 id="tag-title" className="panel__title">
        Wer bekommt mehr Geld?
      </h2>
      <p className="muted">
        Gute Zeichen sprechen für eine Firma, sicher sind sie nicht. Nachlegen kauft neue Anteile zum heutigen Preis und gibt der Firma mehr Zeit. Verkaufst du, zahlt der Käufer weniger als den heutigen
        Wert, dafür sofort.
      </p>
      <div className="tag__besuch">
        {tag.besucht ? (
          <p className="small">Du warst dort und hast mit allen gesprochen. Dein Eindruck steht bei jeder Firma.</p>
        ) : (
          <>
            <ActionButton action={{ type: "scout", move: "besuch" }} revision={revision} days={days} disabled={daysLeft < days}>
              Selbst hinfahren
            </ActionButton>
            <span className="muted small">Im Gespräch merkst du mehr als aus den Unterlagen.</span>
          </>
        )}
      </div>
      <ul className="tag__firmen">
        {tag.firmen.map((f) => (
          <li key={f.id}>
            <h3>{f.name}</h3>
            <p className="muted small">
              {f.tagline} · dabei seit {monthLabel(f.seit)}
            </p>
            <ul className="tag__zeichen">
              {f.zeichen.map((z) => (
                <li key={z.id} className={z.gut ? "is-gut" : "is-schlecht"}>
                  <b>{z.label}</b>
                  <span>{z.text}</span>
                </li>
              ))}
            </ul>
            <dl className="zuk__werte">
              <div>
                <dt>Eingesetzt</dt>
                <dd>{eur(f.eingesetzt)}</dd>
              </div>
              <div>
                <dt>Heute wert</dt>
                <dd>
                  {eur(f.wert)} <small>Preis {mal(f.preis)}× wie zu Beginn</small>
                </dd>
              </div>
              <div>
                <dt>Anteil</dt>
                <dd>{pct(f.pct / 100, 1)}</dd>
              </div>
            </dl>
            {f.wahl ? (
              <p className="notice">{ENTSCHIEDEN[f.wahl]}</p>
            ) : (
              <>
                <div className="tag__wahl">
                  {(["nach", "viel"] as const).map((w) => (
                    <ActionButton
                      key={w}
                      action={{ type: "scout", move: "wahl", id: f.id, wahl: w }}
                      revision={revision}
                      size="sm"
                      variant={w === "nach" ? "primary" : undefined}
                      disabled={f.kasse.cash < f[w]}
                    >
                      {eur(f[w])} nachlegen
                    </ActionButton>
                  ))}
                  <ActionButton action={{ type: "scout", move: "wahl", id: f.id, wahl: "raus" }} revision={revision} size="sm">
                    Für {eur(f.raus)} verkaufen
                  </ActionButton>
                  <ActionButton action={{ type: "scout", move: "wahl", id: f.id, wahl: "halten" }} revision={revision} size="sm" variant="ghost">
                    Halten
                  </ActionButton>
                </div>
                <p className="muted small">
                  {f.kasse.cash < f.nach ? `Zum Nachlegen fehlt dort Geld. ` : "Bezahlt wird vom selben Konto wie der erste Anteil. "}
                  {f.kasse.name}: {eur(f.kasse.cash)}
                </p>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
