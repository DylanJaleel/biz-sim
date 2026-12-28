"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { Spark } from "@/components/market/Spark";
import { Gesicht } from "@/components/runde/Gesicht";
import { monthLabel } from "@/lib/game/config";
import type { KolonnenGroesse } from "@/lib/game/kolonne";
import type { GipfelView } from "@/lib/game/gipfel";
import { KolonnenFilm } from "@/components/welt/KolonnenFilm";
import { Zahler } from "./Zahler";

const mrd = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mrd. €` : eur(v));

export function Gipfel({ v, revision, tage }: { v: GipfelView; revision: number; tage: number }) {
  const leute = v.liste.filter((x) => !x.du);
  const { play, pending, error } = usePlay(revision);
  const [zug, setZug] = useState<KolonnenGroesse | undefined>();
  const [film, setFilm] = useState<KolonnenGroesse | undefined>();
  const [wahl, setWahl] = useState<string>(v.vorfall?.wer.id ?? leute[0]!.id);
  const p = leute.find((x) => x.id === wahl) ?? leute[0]!;
  if (p.du) return null;
  const log = v.log.filter((l) => l.wer === p.name);
  return (
    <>
      {v.vorfall && <Vorfall key={`${v.vorfall.art}-${v.vorfall.bis}`} v={v} f={v.vorfall} revision={revision} tage={tage} />}
      <div className="tal__raum">
        <div className="tal__links">
          <ol className="tal__liste" aria-label="Die Reichsten">
            {v.liste.map((x, i) =>
              x.du ? (
                <li key="du" className="gip__du">
                  <span>
                    <b>Du</b>
                    <small>{i === 0 ? "Niemand hat mehr." : `Bis zu ${v.liste[i - 1]!.name} fehlen ${mrd(v.liste[i - 1]!.geld - x.geld)}`}</small>
                  </span>
                  <span className="tal__zahl">
                    <b>{mrd(x.geld)}</b>
                  </span>
                </li>
              ) : (
                <li key={x.id}>
                  <button type="button" aria-pressed={x.id === p.id} onClick={() => setWahl(x.id)}>
                    <Gesicht figur={x.figur} gross={48} />
                    <span>
                      <b>{x.name}</b>
                      <small>
                        {x.ort}, {x.naehe}
                      </small>
                    </span>
                    <span className="tal__zahl">
                      <b>{mrd(x.geld)}</b>
                    </span>
                  </button>
                </li>
              ),
            )}
          </ol>
          {v.posten.length > 0 && (
            <section className="panel" aria-labelledby="gip-offen">
              <h2 id="gip-offen" className="panel__title">
                Läuft noch
              </h2>
              <ul className="tal__fertig">
                {v.posten.map((x) => (
                  <li key={x.id}>
                    <b>{x.was}</b>
                    <small>
                      mit {x.wer}, bis {monthLabel(x.bis)}
                      {x.stand && `, ${x.stand}`}
                    </small>
                    <span>{eur(x.betrag)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <section className="panel tal__person" aria-label={p.name} key={p.id}>
          <header>
            <Gesicht figur={p.figur} gross={96} />
            <div>
              <h2>
                {p.name}, {p.alter}
              </h2>
              <p>Reich durch {p.wovon}.</p>
              <p className="muted">{p.art}</p>
            </div>
          </header>
          <div className="tal__kurve">
            <Spark values={p.verlauf.length > 1 ? p.verlauf : [p.geld, p.geld]} label={`Vermögen von ${p.name}`} />
            <dl>
              <div>
                <dt>Vermögen</dt>
                <dd>{mrd(p.geld)}</dd>
              </div>
              <div>
                <dt>Verhältnis zu dir</dt>
                <dd>{p.naehe}</dd>
              </div>
            </dl>
          </div>
          <h3>Warum {p.vorname} sich meldet</h3>
          <p className={p.hat ? "is-gut" : undefined}>{p.hat ? p.will : p.fehlt}</p>
          {v.kolonnen.length > 0 && !p.sperre && (
            <fieldset className="gip__vorfahrt">
              <legend>Wie fährst du vor?</legend>
              <label>
                <input type="radio" name="vorfahrt" checked={!zug} onChange={() => setZug(undefined)} /> Allein
              </label>
              {v.kolonnen.map((k) => (
                <label key={k.n}>
                  <input type="radio" name="vorfahrt" checked={zug === k.n} disabled={!k.reicht} onChange={() => setZug(k.n)} /> {k.n} Escalades, {eur(k.kosten)}
                </label>
              ))}
            </fieldset>
          )}
          <div className="gip__treffen">
            <button type="button" className="btn btn--primary" disabled={pending || Boolean(p.sperre) || tage < 1} onClick={() => play({ type: "gipfel", move: "treffen", wer: p.id, ...(zug && !p.sperre ? { kolonne: zug } : {}) }, () => setFilm(zug))}>
              <span>{p.vorname} treffen</span>
              <span className="btn__days">1 Tag</span>
            </button>
            {film && <KolonnenFilm n={film} ort={`Bei ${p.name}, ${p.ort}`} onEnde={() => { setFilm(undefined); setZug(undefined); }} />}
            <p className="muted">{p.sperre ?? "Ihr lernt euch besser kennen, und die nächste Idee kommt zuerst zu dir. Wer dir vertraut, sagt dir vor einem Kauf die Wahrheit."}</p>
            {error && (
              <p className="action__error" role="alert">
                {error}
              </p>
            )}
          </div>
          {log.length > 0 && (
            <>
              <h3>Zwischen euch</h3>
              <ul className="gip__log">
                {log.slice(0, 5).map((l, i) => (
                  <li key={i} className={l.gut ? undefined : "is-schlecht"}>
                    <small>{monthLabel(l.month)}</small>
                    {l.text}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function Vorfall({ v, f, revision, tage }: { v: GipfelView; f: NonNullable<GipfelView["vorfall"]>; revision: number; tage: number }) {
  const [payer, setPayer] = useState(() => [...v.zahler].sort((a, b) => b.cash - a.cash)[0]?.id ?? "p");
  const max = Math.max(...f.wahl.map((w) => w.betrag));
  const da = v.zahler.find((z) => z.id === payer)?.cash ?? 0;
  return (
    <section className="panel gip__vorfall" aria-labelledby="gip-vorfall">
      <header>
        <Gesicht figur={f.wer.figur} gross={72} />
        <div>
          <p className="eyebrow">Antwort bis {monthLabel(f.bis)}</p>
          <h2 id="gip-vorfall" className="panel__title">
            {f.titel}
          </h2>
          <p>{f.text}</p>
          <p className="muted">{f.herkunft}</p>
        </div>
      </header>
      {f.frage && (
        <div className="gip__frage">
          {f.antwort ? (
            <p role="status">{f.antwort}</p>
          ) : (
            <ActionButton action={{ type: "gipfel", move: "fragen" }} revision={revision}>
              {f.frage}
            </ActionButton>
          )}
        </div>
      )}
      {max > 0 && <Zahler id="gip-zahler" zahler={v.zahler} payer={payer} setPayer={setPayer} betrag={max} />}
      <ul className="gip__wahl">
        {f.wahl.map((w, i) => (
          <li key={w.label}>
            <div>
              <b>{w.label}</b>
              <p>{w.text}</p>
              {w.sperre && <small className="is-schlecht">{w.sperre}</small>}
            </div>
            <ActionButton action={{ type: "gipfel", move: "antwort", wahl: i as 0 | 1 | 2, payer }} revision={revision} days={w.tage} disabled={Boolean(w.sperre) || w.betrag > da || (w.tage ?? 0) > tage}>
              {w.betrag > 0 ? `${eur(w.betrag)} einsetzen` : "So machen"}
            </ActionButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
