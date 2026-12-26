"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import type { HausView } from "@/lib/game/hotel-view";
import { Person } from "./Uebersicht";

const vz = (n: number) => `${n >= 0 ? "+" : "−"}${eur(Math.abs(n))}`;
const komma = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("de-DE", { minimumFractionDigits: 1 })}`;

export function Haus({ v, revision, tage }: { v: HausView; revision: number; tage: number }) {
  return (
    <div className="hot__haus">
      <section className="hot__buehne" aria-label="Das Haus">
        <div className="hot__blick">
          <Image src={`/boardroom/${v.bilder.halle}.webp`} alt={`Die Halle: ${v.name}`} fill priority sizes="(max-width: 1100px) 100vw, 1100px" />
        </div>
        <dl className="hot__leiste">
          <div>
            <dt>Bewertung</dt>
            <dd>
              {v.ruf} <small>von 10</small>
            </dd>
          </div>
          <div>
            <dt>{v.letzter ? "Belegt, letzter Monat" : "Belegt, erwartet"}</dt>
            <dd>{v.letzter ? Math.round(v.letzter.belegt * 100) : v.saison[0]!.belegt} %</dd>
          </div>
          <div>
            <dt>Zimmerpreis</dt>
            <dd>{eur(v.letzter?.preis ?? v.prognose.preis)}</dd>
          </div>
          <div>
            <dt>{v.jahr.monate === 0 ? "Ein normales Jahr" : v.jahr.monate >= 12 ? "Letzte 12 Monate" : `Seit ${v.jahr.monate} ${v.jahr.monate === 1 ? "Monat" : "Monaten"}`}</dt>
            <dd>
              {eur(v.jahr.monate === 0 ? v.prognose.ergebnis : v.jahr.ergebnis)}
              {v.jahr.monate > 0 && <small className={v.jahr.ergebnis >= v.jahr.pacht ? "pos" : "neg"}> {vz(v.jahr.ergebnis - v.jahr.pacht)} gegen Pacht</small>}
            </dd>
          </div>
          <div>
            <dt>Wert des Hauses</dt>
            <dd>{eur(v.wert)}</dd>
          </div>
        </dl>
        {v.lage.length > 0 && (
          <ul className="hot__lage">
            {v.lage.map((l) => (
              <li key={l.text} className={l.gut ? "is-gut" : undefined}>
                {l.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      {v.fall && (
        <section className="panel hot__fall" aria-labelledby="hot-fall">
          <h2 id="hot-fall" className="panel__title">
            {v.fall.titel}
          </h2>
          <p>
            {v.fall.text} {v.fall.grund}
          </p>
          <div className="hot__drei">
            {v.fall.wahl.map((w, i) => (
              <div key={w.label}>
                <b>{w.label}</b>
                <p>{w.text}</p>
                <small>{w.geld === 0 ? "Kostet nichts" : w.geld > 0 ? `Bringt ${eur(w.geld)}` : `Kostet ${eur(-w.geld)}`}</small>
                <ActionButton action={{ type: "hotel", move: "fall", id: v.id, wahl: i as 0 | 1 | 2 }} revision={revision} variant={i === 0 ? "primary" : undefined}>
                  So machen wir es
                </ActionButton>
              </div>
            ))}
          </div>
          <p className="muted">Bis {v.fall.bis}. Danach entscheidet die Direktion. Das Geld läuft über das Monatsergebnis des Hauses.</p>
        </section>
      )}

      {!v.chef && (
        <section className="panel" aria-labelledby="hot-neu-chef">
          <h2 id="hot-neu-chef" className="panel__title">
            Das Haus braucht eine Direktion
          </h2>
          <p>Bis dahin sinkt die Bewertung, und die Kosten laufen davon.</p>
          <Einstellen v={v} revision={revision} />
        </section>
      )}

      <Preise key={`${v.preis.hoch}|${v.preis.ruhig}|${v.service}`} v={v} revision={revision} />

      <div className="hot__zwei">
        <section className="panel" aria-labelledby="hot-gaeste">
          <h2 id="hot-gaeste" className="panel__title">
            Was die Gäste sagen
          </h2>
          <ul className="hot__stimmen">
            {v.stimmen.map((s) => (
              <li key={s.text} className={s.gut ? undefined : "is-schlecht"}>
                {s.text}
              </li>
            ))}
          </ul>
          <Suche v={v} revision={revision} tage={tage} />
        </section>
        <section className="panel" aria-labelledby="hot-ruf">
          <h2 id="hot-ruf" className="panel__title">
            Bewertung {v.ruf}, auf dem Weg zu {v.rufZiel}
          </h2>
          <ul className="hot__zeilen hot__zeilen--eng">
            {v.rufTeile.map((t, i) => (
              <li key={t.label}>
                <span>{t.label}</span>
                <b className={i === 0 ? undefined : t.wert >= 0 ? "pos" : "neg"}>{i === 0 ? t.wert.toLocaleString("de-DE", { minimumFractionDigits: 1 }) : komma(t.wert)}</b>
              </li>
            ))}
          </ul>
          {v.chef && (
            <div className="hot__chef">
              <Gesicht figur={v.chef.figur as Parameters<typeof Gesicht>[0]["figur"]} gross={64} />
              <div>
                <b>{v.chef.name}</b>
                <small>
                  {v.chef.art}, seit {v.chef.seit}
                </small>
                <p>{v.chef.macke}</p>
                <span className="hot__treue" role="img" aria-label={`Bindung ${v.chef.treue} von 100`}>
                  <i style={{ width: `${v.chef.treue}%` }} data-stand={v.chef.treue < 35 ? "schlecht" : v.chef.treue < 55 ? "mittel" : "gut"} />
                </span>
                <small>{v.chef.treue < 35 ? "Denkt ans Gehen" : v.chef.treue < 55 ? "Bleibt vorerst" : "Fühlt sich wohl"}. Dein Besuch und Rückhalt in schwierigen Momenten binden.</small>
              </div>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="hot-ausbau">
        <h2 id="hot-ausbau" className="hot__h hot__h--dunkel">
          Ausbauen
        </h2>
        <p className="muted">
          Deine Gäste: {v.gaeste.map((g) => `${g.teil} % ${g.name}`).join(", ")}. Was zu ihnen passt, zahlt sich aus. {v.wem} zahlt, dort liegen {eur(v.kasse)}.
        </p>
        <ul className="hot__ausbau">
          {v.ausbau.map((a) => (
            <li key={a.id} className={a.stand === "offen" ? "is-offen" : undefined}>
              <div className="hot__bild">
                <Image src={`/boardroom/${a.bild}.webp`} alt="" fill sizes="(max-width: 700px) 100vw, 360px" />
                {a.stand && <b className="hot__stand">{a.stand}</b>}
              </div>
              <div>
                <h3>{a.name}</h3>
                <p>{a.text}</p>
                {!a.stand && (
                  <>
                    <dl className="hot__zahlen">
                      <div>
                        <dt>Kosten, {a.monate} Monate</dt>
                        <dd>{eur(a.kosten)}</dd>
                      </div>
                      <div>
                        <dt>Bringt im Jahr</dt>
                        <dd className={a.mehr >= 0 ? "pos" : "neg"}>
                          {vz(a.mehr)} <small>{a.rendite.toLocaleString("de-DE")} %</small>
                        </dd>
                      </div>
                    </dl>
                    {a.abRuf && <p className="muted">Wirkt erst ab einer Bewertung von {a.abRuf} ganz.</p>}
                    <ActionButton action={{ type: "hotel", move: "ausbau", id: v.id, ausbau: a.id }} revision={revision} days={1} disabled={v.baut || tage < 1 || v.kasse < a.kosten}>
                      Bauen
                    </ActionButton>
                    {(v.baut || v.kasse < a.kosten) && <small className="muted">{v.baut ? "Erst muss der laufende Umbau fertig sein." : `Es fehlen ${eur(a.kosten - v.kasse)} bei ${v.wem}.`}</small>}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel" aria-labelledby="hot-name">
        <h2 id="hot-name" className="panel__title">
          Name über der Tür
        </h2>
        <ul className="hot__namen">
          {v.namen.map((n) => (
            <li key={n.id} className={n.an ? "is-an" : undefined}>
              <div>
                <b>{n.name}</b>
                <p>{n.text}</p>
                <small>
                  {n.gebuehr > 0 && `${(n.gebuehr * 100).toLocaleString("de-DE")} % vom Umsatz, ${n.jahre} Jahre fest`}
                  {n.sperre && `${n.gebuehr > 0 ? ". " : ""}${n.sperre}`}
                </small>
              </div>
              {n.an ? (
                <b className="hot__haengt">hängt dort</b>
              ) : (
                <div className="hot__rechts">
                  <span className={n.mehr >= 0 ? "pos" : "neg"}>{vz(n.mehr)} im Jahr</span>
                  {!n.sperre && (
                    <ActionButton action={{ type: "hotel", move: "name", id: v.id, name: n.id }} revision={revision} size="sm">
                      {n.kosten > 0 ? `Wechseln für ${eur(n.kosten)}` : "Wechseln"}
                    </ActionButton>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {v.log.length > 0 && (
        <section className="panel" aria-labelledby="hot-log">
          <h2 id="hot-log" className="panel__title">
            Was im Haus passiert ist
          </h2>
          <Log eintraege={v.log} />
        </section>
      )}

      <section className="panel hot__ende" aria-labelledby="hot-ende">
        <h2 id="hot-ende" className="panel__title">
          Nicht mehr selbst führen
        </h2>
        <p>
          Verpachten bringt heute etwa {eur(v.pacht)} im Jahr, bei guten Ergebnissen mehr. Verkaufen kannst du das Haus samt Betrieb unter{" "}
          <Link href="/immobilien">Immobilien</Link>, Käufer zahlen für das, was es verdient.
        </p>
        <ActionButton action={{ type: "hotel", move: "verpachten", id: v.id }} revision={revision} days={1} disabled={tage < 1}>
          Verpachten
        </ActionButton>
      </section>
    </div>
  );
}

function Einstellen({ v, revision }: { v: HausView; revision: number }) {
  const [wer, setWer] = useState(v.bewerber[0]?.id ?? "");
  if (v.bewerber.length === 0) return <p className="muted">Gerade ist niemand frei. Zum Monatsende melden sich neue Leute.</p>;
  return (
    <>
      <fieldset className="hot__wahl">
        <legend>Diese drei haben sich gemeldet</legend>
        {v.bewerber.map((b) => (
          <Person key={b.id} b={b} name="chef" an={wer === b.id} waehle={() => setWer(b.id)} />
        ))}
      </fieldset>
      <ActionButton action={{ type: "hotel", move: "direktion", id: v.id, direktion: wer }} revision={revision} variant="primary">
        Einstellen
      </ActionButton>
    </>
  );
}

function Preise({ v, revision }: { v: HausView; revision: number }) {
  const [hoch, setHoch] = useState(v.preis.hoch);
  const [ruhig, setRuhig] = useState(v.preis.ruhig);
  const [service, setService] = useState(v.service);
  const jetzt = v.stufen[`${v.service}|${v.preis.hoch}|${v.preis.ruhig}`]!;
  const neu = v.stufen[`${service}|${hoch}|${ruhig}`]!;
  const anders = hoch !== v.preis.hoch || ruhig !== v.preis.ruhig || service !== v.service;
  const stufe = (n: number) => (n === 0 ? "üblich" : `${n > 0 ? "+" : "−"}${Math.abs(n)} %`);
  return (
    <section className="panel hot__preise" aria-labelledby="hot-preise">
      <div>
        <h2 id="hot-preise" className="panel__title">
          Preise und Service
        </h2>
        <p className="muted">{v.text}</p>
        <Reihe titel="In vollen Monaten" art="hoch" wert={hoch} setze={setHoch} stufen={v.preise} stufe={stufe} />
        <Reihe titel="In ruhigen Monaten" art="ruhig" wert={ruhig} setze={setRuhig} stufen={v.preise} stufe={stufe} />
        <div className="hot__services" role="radiogroup" aria-label="Service">
          {v.services.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={service === s.id} disabled={Boolean(s.sperre)} onClick={() => setService(s.id)}>
              <b>{s.name}</b>
              <small>{s.sperre ?? s.text}</small>
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3>Die nächsten zwölf Monate, wie es jetzt läuft</h3>
        <ol className="hot__jahr">
          {v.saison.map((m) => (
            <li key={m.name} data-art={m.art}>
              <span>{m.belegt} %</span>
              <i style={{ height: `${m.belegt * 1.25}px` }} />
              <small>{m.name}</small>
            </li>
          ))}
        </ol>
        <p className="hot__legende">
          <span data-art="hoch">voll</span>
          <span data-art="mittel">normal</span>
          <span data-art="ruhig">ruhig</span>
        </p>
        <dl className="hot__zahlen">
          <div>
            <dt>Ergebnis im Jahr</dt>
            <dd>
              {eur(neu.ergebnis)} {anders && <small className={neu.ergebnis >= jetzt.ergebnis ? "pos" : "neg"}>{vz(neu.ergebnis - jetzt.ergebnis)}</small>}
            </dd>
          </div>
          <div>
            <dt>Belegt</dt>
            <dd>{neu.belegt} %</dd>
          </div>
          <div>
            <dt>Zimmerpreis im Schnitt</dt>
            <dd>{eur(neu.preis)}</dd>
          </div>
          <div>
            <dt>Bewertung danach</dt>
            <dd>{neu.ruf}</dd>
          </div>
        </dl>
        <ActionButton action={{ type: "hotel", move: "fuehren", id: v.id, hoch, ruhig, service }} revision={revision} variant="primary" disabled={!anders}>
          {anders ? "So führen" : "So läuft es gerade"}
        </ActionButton>
      </div>
    </section>
  );
}

function Reihe({ titel, art, wert, setze, stufen, stufe }: { titel: string; art: string; wert: number; setze: (n: number) => void; stufen: readonly number[]; stufe: (n: number) => string }) {
  return (
    <div className="hot__reihe" data-art={art}>
      <b>{titel}</b>
      <div role="radiogroup" aria-label={`Zimmerpreis ${titel.toLowerCase()}`}>
        {stufen.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={wert === n} onClick={() => setze(n)}>
            {stufe(n)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Suche({ v, revision, tage }: { v: HausView; revision: number; tage: number }) {
  return (
    <>
      {v.mangel ? (
        <div className="hot__mangel">
          <b>{v.mangel.titel}</b>
          <p>{v.mangel.text}</p>
          <ActionButton action={{ type: "hotel", move: "beheben", id: v.id }} revision={revision} variant="primary" disabled={v.kasse < v.mangel.kosten}>
            Beheben für {eur(v.mangel.kosten)}
          </ActionButton>
        </div>
      ) : (
        <>
          <h3>Klingt etwas komisch? Dann lass nachsehen.</h3>
          <div className="hot__knoepfe">
        {v.orte.map((o) => (
          <ActionButton key={o.id} action={{ type: "hotel", move: "suchen", id: v.id, wo: o.id }} revision={revision} size="sm" disabled={v.gesucht}>
            {o.name}
          </ActionButton>
        ))}
          </div>
          <p className="muted">{v.gesucht ? "Diesen Monat wurde schon gesucht." : "Einmal im Monat, an einer Stelle."}</p>
        </>
      )}
      <h3>Schlaf selbst eine Nacht dort</h3>
      <p className="muted">{v.besuch.sperre ?? `Du siehst alles, was nicht stimmt, und das Team sieht dich. ${v.besuch.kosten > 0 ? `Anreise ${v.besuch.km.toLocaleString("de-DE")} km, ${eur(v.besuch.kosten)}.` : "Es ist gleich um die Ecke."}`}</p>
      {!v.besuch.sperre && (
        <ActionButton action={{ type: "hotel", move: "besuchen", id: v.id }} revision={revision} days={v.besuch.tage} disabled={tage < v.besuch.tage}>
          Hinfahren
        </ActionButton>
      )}
    </>
  );
}

function Log({ eintraege }: { eintraege: HausView["log"] }) {
  const [alle, setAlle] = useState(false);
  const l = alle ? eintraege : eintraege.slice(0, 5);
  return (
    <>
      <ul className="hot__log">
        {l.map((e, i) => (
          <li key={`${e.wann}-${i}`} className={e.gut ? undefined : "is-schlecht"}>
            <small>{e.wann}</small>
            <span>{e.text}</span>
          </li>
        ))}
      </ul>
      {eintraege.length > 5 && (
        <button type="button" className="btn btn--sm" onClick={() => setAlle(!alle)}>
          {alle ? "Weniger" : `Alle ${eintraege.length}`}
        </button>
      )}
    </>
  );
}
