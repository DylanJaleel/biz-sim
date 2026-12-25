"use client";

import { useState } from "react";
import { VorOrt } from "@/components/game/VorOrt";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import type { AnreiseView } from "@/lib/anreise-view";
import { ACTION_DAYS } from "@/lib/game/config";
import type { ExitView } from "@/lib/game/views";
import { fmtPct, initialsOf } from "./holders";

// Das Gespräch mit den Käufern: links die Käufer mit Grund und Bedingungen,
// darunter, was du noch fordern kannst, und was die Prüfung finden würde.

const SCHRITTE = [
  { id: "gespraech", titel: "Gespräch" },
  { id: "pruefung", titel: "Prüfung" },
  { id: "vertrag", titel: "Vertrag" },
] as const;

export function Schritte({ view }: { view: ExitView }) {
  const stand = view.offer.status !== "open" ? 3 : view.offer.phase === "vertrag" ? 2 : 0;
  return (
    <ol className="kauf-schritte" aria-label="Ablauf">
      {SCHRITTE.map((s, i) => (
        <li key={s.id} className={i < stand ? "is-fertig" : i === stand ? "is-jetzt" : undefined} aria-current={i === stand ? "step" : undefined}>
          <i>{i < stand ? "✓" : i + 1}</i>
          {s.titel}
        </li>
      ))}
    </ol>
  );
}

const geduldText = (g: number, start: number) => (g === 0 ? "Letztes Wort: Die nächste Forderung kann ihn vertreiben" : g >= start ? "Geduldig" : g === 1 ? "Wird ungeduldig" : "Hört noch zu");

export function Kaufgespraech({ view, revision, anreise }: { view: ExitView; revision: number; anreise: AnreiseView }) {
  const { offer } = view;
  const { play, pending, error } = usePlay(revision);
  const [offen, setOffen] = useState<string[]>([]);
  const [hin, setHin] = useState(anreise.sperre === null && (anreise.geplant || anreise.nah));
  const kaeufer = offer.kaeufer!;
  const k = kaeufer.find((x) => x.id === offer.wahl)!;
  const figur = view.figuren.find((f) => f.id === k.id)!;
  const pruefung = offer.phase === "gespraech";
  const begonnen = kaeufer.some((x) => x.zug.length > 0);
  const tage = begonnen ? 0 : ACTION_DAYS.negotiate + (hin ? anreise.tage : 0);
  const funde = offer.funde ?? [];

  return (
    <div className="kauf">
      <div className="kauf-leute" role="group" aria-label="Käufer">
        {kaeufer.filter((x) => pruefung || x.id === k.id).map((x) => (
          <button
            key={x.id}
            type="button"
            className={`kauf-karte${x.id === offer.wahl ? " is-an" : ""}${x.weg ? " is-weg" : ""}`}
            aria-pressed={x.id === offer.wahl}
            disabled={x.weg || pending || !pruefung}
            onClick={() => x.id !== offer.wahl && play({ type: "kauf", exitId: offer.id, move: "waehlen", kaeufer: x.id })}
          >
            <span className="kauf-kopf">
              <span className="gv__avatar">{initialsOf(x.name)}</span>
              <span>
                <b>{x.name}</b>
                <small>{x.vorher ?? view.figuren.find((f) => f.id === x.id)!.label}</small>
              </span>
            </span>
            <span className="kauf-grund">{x.weg ? x.sagt : `„${x.grund}“`}</span>
            <strong>{eur(x.preis)}</strong>
            <span className="kauf-zahlung">
              {x.sofort >= 1 ? "Alles sofort" : `${Math.round(x.sofort * 100)} % sofort, den Rest, ${x.ziel}`}
              {x.behalten > 0 && ` · du behältst ${x.behalten} %`}
              {x.jobs && " · Jobs drei Jahre sicher"}
            </span>
          </button>
        ))}
      </div>

      {pruefung && (
        <section className="panel" aria-labelledby="hebel-titel">
          <div className="kauf-zeile">
            <h2 id="hebel-titel" className="panel__title">
              Was forderst du von {k.name}?
            </h2>
            <span className={`kauf-geduld${k.geduld === 0 ? " is-leer" : ""}`}>
              <span aria-hidden="true">
                {Array.from({ length: k.start }, (_, i) => (
                  <i key={i} className={i < k.geduld ? "an" : undefined} />
                ))}
              </span>
              {geduldText(k.geduld, k.start)}
            </span>
          </div>
          {k.sagt && <p className="kauf-sagt">{k.sagt}</p>}
          {!begonnen && <VorOrt revision={revision} v={anreise} frage="Wie sprecht ihr?" value={hin} onChange={setHin} />}
          <ul className="kauf-hebel">
            {figur.hebel.map((h) => (
              <li key={h.id}>
                <button type="button" disabled={pending || h.sperre !== null || view.daysLeft < tage} onClick={() => play({ type: "kauf", exitId: offer.id, move: "hebel", hebel: h.id, ...(hin ? { vorOrt: true } : {}) })}>
                  <b>{h.titel}</b>
                  <span>{h.sperre ?? h.text}</span>
                  {!h.sperre && (
                    <small>
                      Kostet {h.kostet === 1 ? "etwas" : h.kostet === 2 ? "viel" : "sehr viel"} Geduld{h.kostet > k.geduld ? ", er könnte gehen" : ""}
                    </small>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {!begonnen && <p className="muted small">Das Gespräch kostet {tage === 1 ? "einen Tag" : `${tage} Tage`}. Danach forderst du am selben Tisch weiter.</p>}
        </section>
      )}

      {pruefung ? (
        <section className="panel" aria-labelledby="pruef-titel">
          <h2 id="pruef-titel" className="panel__title">
            Dann schauen sie in die Bücher
          </h2>
          {funde.length === 0 ? (
            <p className="muted">In der Firma ist nichts, was einen Käufer stören müsste.</p>
          ) : (
            <>
              <p className="muted">Das wissen sie noch nicht. Sagst du es selbst, kostet es weniger. Verschweigst du es und sie finden es, sinkt der Preis stärker. Finden sie es erst nach dem Kauf, haftest du.</p>
              <ul className="kauf-funde">
                {funde.map((f) => {
                  const an = offen.includes(f.id);
                  return (
                    <li key={f.id}>
                      <span>
                        <b>{f.titel}</b>
                        <small>{f.text}</small>
                      </span>
                      <span className="segmented" role="group" aria-label={f.titel}>
                        <button type="button" className={an ? "is-active" : undefined} aria-pressed={an} onClick={() => setOffen([...offen.filter((x) => x !== f.id), f.id])}>
                          Sagen · −{Math.round(f.abzug * 55)} %
                        </button>
                        <button type="button" className={an ? undefined : "is-active"} aria-pressed={!an} onClick={() => setOffen(offen.filter((x) => x !== f.id))}>
                          Verschweigen
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <div className="kauf-weiter">
            <button type="button" className="btn btn--primary btn--lg" disabled={pending || view.daysLeft < 1} onClick={() => play({ type: "kauf", exitId: offer.id, move: "pruefung", offen })}>
              Prüfung mit {k.name} starten <span className="btn__days">1 Tag</span>
            </button>
            <span className="muted small">Danach steht der Preis fest, und du unterschreibst oder lehnst ab.</span>
          </div>
          {view.daysLeft < 1 && <p className="notice notice--warn">Diesen Monat hast du keinen Tag mehr. Ohne Antwort zieht der Käufer weiter.</p>}
        </section>
      ) : (
        <section className="panel" aria-labelledby="ergebnis-titel">
          <h2 id="ergebnis-titel" className="panel__title">
            Das Ergebnis der Prüfung
          </h2>
          {k.sagt && <p className="kauf-sagt">{k.sagt}</p>}
          {funde.length > 0 && (
            <ul className="kauf-funde">
              {funde.map((f) => (
                <li key={f.id}>
                  <span>
                    <b>{f.titel}</b>
                  </span>
                  <span className={`tag tag--${f.stand === "offen" ? "go" : f.stand === "gefunden" ? "no" : "open"}`}>{f.stand === "offen" ? "offen gesagt" : f.stand === "gefunden" ? "selbst gefunden" : "nicht bemerkt"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Was von deinem Erlös heute kommt, was später und was in der Firma bleibt. */
export function DeinErloes({ view }: { view: ExitView }) {
  const { teile, offer, tax } = view;
  const k = offer.kaeufer?.find((x) => x.id === offer.wahl);
  return (
    <dl className="eig-rechnung">
      <div>
        <dt>Heute</dt>
        <dd>
          <b>{eur(teile.jetzt)}</b>
          <small>{tax ? `nach Steuer ${eur(tax.net)}${tax.holding ? `, in der ${tax.holding}` : ""}` : `für ${fmtPct(view.stake)}`}</small>
        </dd>
      </div>
      {teile.spaeter > 0 && (
        <div>
          <dt>In zwei Jahren</dt>
          <dd>
            <b>{eur(teile.spaeter)}</b>
            <small>
              {k?.ziel}. Chance etwa {Math.round((k?.chance ?? 0) * 100)} %
            </small>
          </dd>
        </div>
      )}
      {teile.rest > 0 && (
        <div>
          <dt>Bleibt in der Firma</dt>
          <dd>
            <b>{eur(teile.rest)}</b>
            <small>bis zum nächsten Verkauf in etwa drei Jahren</small>
          </dd>
        </div>
      )}
      {view.nachschlag.map((n) => (
        <div key={n.name}>
          <dt>Geht an {n.name}</dt>
          <dd>
            <b>{eur(n.betrag)}</b>
            <small>vereinbarte Beteiligung am Weiterverkauf, schon abgezogen</small>
          </dd>
        </div>
      ))}
    </dl>
  );
}
