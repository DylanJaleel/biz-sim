"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { eurShort, pct } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { Vollbild } from "@/components/welt/Vollbild";
import type { FirmaKarte, Laufend, NachtView } from "@/lib/nacht-view";
import { Kursbild } from "./Kursbild";

// Die Nachtbörse: ein Terminal auf dem großen Monitor im dunklen Arbeitszimmer. Regeln in lib/game/nachtboerse.ts.

/** Ein Kursstand je Takt; ein Abschnitt dauert damit gut zwanzig Sekunden. */
const TAKT = 430;
const plus = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${eurShort(Math.abs(n))} €`;
const plusPct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${pct(Math.abs(n))}`;
const dollar = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const ton = (n: number) => (n > 0 ? "is-hoch" : n < 0 ? "is-tief" : undefined);
const HEIM = "/schreibtisch?raum=arbeiten";

export function Nachtboerse({ view, revision }: { view: NachtView; revision: number }) {
  const router = useRouter();
  const n = view.nacht;
  const schirm = useRef<HTMLDivElement>(null);
  useEffect(() => schirm.current?.focus(), []);
  return (
    <Vollbild label="Nachtbörse" onEscape={() => router.push(HEIM)}>
      <div className="nacht">
        <div className="nacht__raum" style={{ backgroundImage: `url(${view.bild})` }} aria-hidden="true" />
        <div ref={schirm} className="nacht__schirm" tabIndex={-1}>
          <header className="nacht__kopf">
            <b>Nachtbörse</b>
            <span>{n ? `${n.name} · ${n.kuerzel}` : "New York, nach Börsenschluss"}</span>
            <Link href={HEIM} className="nacht__zu">
              {n && n.schritt < 4 ? "Kurz aufstehen" : "Zurück ins Arbeitszimmer"}
            </Link>
          </header>
          {!n ? <Auswahl view={view} revision={revision} /> : n.schritt === 4 ? <Ergebnis view={view} n={n} /> : <Handel key={n.schritt} view={view} n={n} revision={revision} />}
        </div>
      </div>
    </Vollbild>
  );
}

function Hinweise({ f }: { f: FirmaKarte }) {
  return (
    <>
      <ul className="nacht__hinweise">
        {f.hinweise.map((h, i) => (
          <li key={h.text} className={`${ton(h.ton)}${f.ki?.hinweis === i ? " is-verdacht" : ""}`}>
            {h.text}
          </li>
        ))}
        <li>{f.erwartung}</li>
      </ul>
      {f.ki && (
        <p className="nacht__ki">
          <b>{f.ki.name}</b>: {f.ki.hinweis === undefined ? "Alle Hinweise passen zusammen" : "Der durchgestrichene Hinweis stimmt nicht"}, {f.ki.sicher} % sicher.
        </p>
      )}
    </>
  );
}

function Auswahl({ view, revision }: { view: NachtView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const max = view.einsaetze[2]!;
  if (view.sperre)
    return (
      <div className="nacht__leer">
        <h1>Heute bleibt der Schirm dunkel</h1>
        <p>{view.sperre}</p>
        <p>Die nächsten Zahlen kommen im {view.wieder}.</p>
        <Bilanz b={view.bilanz} />
      </div>
    );
  return (
    <div className="nacht__auswahl">
      <div className="nacht__vor">
        <h1>
          In einer starken Nacht: {eurShort(view.moeglich)} € Gewinn
        </h1>
        <p>Drei Firmen legen gleich ihre Zahlen vor. Du wählst eine, setzt bis zu {eurShort(max)} € und siehst den Kurs live. Mehr als deinen Einsatz verlierst du nie, aber den kann es ganz erwischen. Es kostet dich einen Abend.</p>
      </div>
      <ul className="nacht__firmen">
        {view.firmen.map((f) => (
          <li key={f.id}>
            <div>
              <h2>{f.name}</h2>
              <small>{f.branche}</small>
              <strong>± {pct(f.spanne, 0)}</strong>
              <small>so viel Bewegung erwartet der Markt</small>
            </div>
            <Hinweise f={f} />
            <button type="button" className="nacht__knopf" disabled={pending} onClick={() => play({ type: "nacht", move: "start", firma: f.id })}>
              {f.name} handeln
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
      <Bilanz b={view.bilanz} />
    </div>
  );
}

function Bilanz({ b }: { b: NachtView["bilanz"] }) {
  if (b.naechte === 0) return null;
  return (
    <p className="nacht__bilanz">
      {b.gewonnen} von {b.naechte} {b.naechte === 1 ? "Nacht" : "Nächten"} gewonnen, zusammen <b className={ton(b.summe)}>{plus(b.summe)}</b>
      {b.beste > 0 && <>, beste Nacht {plus(b.beste)}</>}
    </p>
  );
}

const WEITER = ["Die Zahlen kommen", "Zum Ausblick", "Zu den Fragen der Analysten", "Nacht beenden"];

function Handel({ view, n, revision }: { view: NachtView; n: Laufend; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const letzter = n.jetzt.length - 1;
  // Vor den Zahlen steht der Markt fast still, danach läuft jeder Abschnitt einmal durch.
  const [takt, setTakt] = useState(n.schritt === 0 ? letzter : Math.min(letzter, n.position?.ab[0] === n.schritt ? n.position.ab[1] : 0));
  const [stufe, setStufe] = useState<0 | 1 | 2>(1);
  const [hebel, setHebel] = useState<1 | 4 | 10>(4);
  const [owner, setOwner] = useState(() => (view.konten.find((k) => k.sicher >= view.einsaetze[1]!) ?? view.konten[0]!).id);
  useEffect(() => {
    if (takt >= letzter) return;
    const t = setTimeout(() => setTakt((x) => x + 1), TAKT);
    return () => clearTimeout(t);
  }, [takt, letzter]);

  const p = n.position;
  const kurs = n.jetzt[takt]!;
  const stand = p ? Math.max(-p.einsatz, p.einsatz * p.hebel * (p.richtung * (kurs / p.einKurs - 1) - 2 * view.kosten)) : 0;
  // Ist der Einsatz aufgebraucht, schließt die Bank von selbst.
  const zu = useRef(false);
  useEffect(() => {
    if (!p || stand > -p.einsatz || zu.current) return;
    zu.current = true;
    play({ type: "nacht", move: "raus", takt });
  }, [p, stand, takt, play]);

  const einsatz = view.einsaetze[stufe]!;
  const konto = view.konten.find((k) => k.id === owner)!;
  const reicht = konto.sicher >= einsatz;
  const fertig = takt >= letzter;
  const rein = (richtung: 1 | -1) => play({ type: "nacht", move: "rein", takt, richtung, einsatz: stufe, hebel, owner });
  const meldung = n.meldungen.at(-1);
  const heute = n.handel.reduce((a, h) => a + h.gewinn, 0);

  return (
    <div className="nacht__handel">
      <section className="nacht__markt" aria-label={`Kurs von ${n.name}`}>
        <div className="nacht__preis">
          <strong>{dollar(kurs)}</strong>
          <span className={ton(Math.round((kurs / n.kurs - 1) * 1000))}>{plusPct(kurs / n.kurs - 1)}</span>
          {!fertig && <em>läuft</em>}
        </div>
        <Kursbild vorher={n.vorher} jetzt={n.jetzt.slice(0, takt + 1)} laenge={n.vorher.length + n.jetzt.length} start={n.kurs} ein={p?.einKurs} richtung={p?.richtung} spanne={n.spanne} />
        {meldung ? (
          <div className="nacht__meldung" role="status">
            <small>{meldung.wann}</small>
            <h2 className={ton(meldung.ton)}>{meldung.titel}</h2>
            {meldung.zeilen.map((z) => (
              <p key={z}>{z}</p>
            ))}
          </div>
        ) : (
          <div className="nacht__meldung">
            <small>21:58</small>
            <h2>Gleich kommen die Zahlen</h2>
            <Hinweise f={n} />
          </div>
        )}
      </section>

      <section className="nacht__zettel" aria-label="Dein Geschäft">
        {p ? (
          <>
            <small>
              {p.richtung === 1 ? "Du setzt auf steigende Kurse" : "Du setzt auf fallende Kurse"}, {p.konto}
            </small>
            <strong className={`nacht__stand ${ton(Math.round(stand)) ?? ""}`}>{plus(stand)}</strong>
            <p>
              Einsatz {eurShort(p.einsatz)} €, Hebel {p.hebel}. Du bewegst {eurShort(p.einsatz * p.hebel)} €.
            </p>
            <button type="button" className="nacht__knopf" disabled={pending || (p.ab[0] === n.schritt && takt < p.ab[1])} onClick={() => play({ type: "nacht", move: "raus", takt })}>
              Aussteigen
            </button>
          </>
        ) : (
          <>
            {n.handel.length > 0 && (
              <p>
                Heute Nacht bisher <b className={ton(heute)}>{plus(heute)}</b>
                {n.handel.at(-1)!.aus && ". Der Einsatz war aufgebraucht, die Bank hat geschlossen."}
              </p>
            )}
            {view.konten.length > 1 && (
              <label>
                Konto
                <select value={owner} onChange={(e) => setOwner(e.target.value)}>
                  {view.konten.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <fieldset>
              <legend>Einsatz</legend>
              {view.einsaetze.map((e, i) => (
                <button key={e} type="button" aria-pressed={stufe === i} onClick={() => setStufe(i as 0 | 1 | 2)}>
                  {eurShort(e)} €
                </button>
              ))}
            </fieldset>
            <fieldset>
              <legend>Hebel</legend>
              {view.hebel.map((h) => (
                <button key={h} type="button" aria-pressed={hebel === h} onClick={() => setHebel(h as 1 | 4 | 10)}>
                  {h === 1 ? "ohne" : `${h}-fach`}
                </button>
              ))}
            </fieldset>
            <p>
              {reicht
                ? `Bei ${pct(n.spanne, 0)} in deine Richtung: ${plus(einsatz * hebel * (n.spanne - 2 * view.kosten))}. Höchstens weg: ${eurShort(einsatz)} €.`
                : `Als Sicherheit zählen hier Konto und Depot mit ${eurShort(konto.sicher)} €. Nimm weniger Einsatz oder ein anderes Konto.`}
            </p>
            <div className="nacht__richtung">
              <button type="button" className="nacht__knopf is-hoch" disabled={pending || !reicht || n.handel.length >= 4} onClick={() => rein(1)}>
                Steigt
              </button>
              <button type="button" className="nacht__knopf is-tief" disabled={pending || !reicht || n.handel.length >= 4} onClick={() => rein(-1)}>
                Fällt
              </button>
            </div>
          </>
        )}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="nacht__weiter" disabled={pending || !fertig} onClick={() => play({ type: "nacht", move: n.schritt === 3 ? "ende" : "weiter" })}>
          {WEITER[n.schritt]}
        </button>
      </section>
    </div>
  );
}

function Ergebnis({ view, n }: { view: NachtView; n: Laufend }) {
  const e = n.ende!;
  return (
    <div className="nacht__handel">
      <section className="nacht__markt">
        <div className="nacht__preis">
          <strong className={ton(e.summe)}>{n.handel.length ? plus(e.summe) : "Zugesehen"}</strong>
          <span className={ton(e.bewegung)}>
            {n.name} {plusPct(e.bewegung)}
          </span>
        </div>
        <Kursbild vorher={n.vorher} jetzt={n.jetzt} laenge={n.vorher.length + n.jetzt.length} start={n.kurs} spanne={n.spanne} />
        {n.handel.length > 0 && (
          <ul className="nacht__geschaefte">
            {n.handel.map((h, i) => (
              <li key={i}>
                <span>
                  {h.richtung === 1 ? "Steigt" : "Fällt"}, {eurShort(h.einsatz)} € {h.hebel > 1 && `mal ${h.hebel}`}, {h.konto}
                </span>
                <span>
                  {dollar(h.ein)} bis {dollar(h.raus)}
                </span>
                <b className={ton(h.gewinn)}>{plus(h.gewinn)}</b>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="nacht__zettel">
        <h2>Was die Hinweise wert waren</h2>
        <ul className="nacht__pruefung">
          {e.pruefung.map((x) => (
            <li key={x.text}>
              <b className={x.stimmt === null ? undefined : x.stimmt ? "is-hoch" : "is-tief"}>{x.stimmt === null ? "Ohne Folge" : x.stimmt ? "Stimmte" : "Falsche Spur"}</b>
              {x.text}
            </li>
          ))}
        </ul>
        {e.europa.length > 0 && (
          <>
            <h2>Am Morgen in Europa</h2>
            <ul className="nacht__europa">
              {e.europa.map((x) => (
                <li key={x.name}>
                  {x.name} <b className={ton(x.pct)}>{plusPct(x.pct)}</b>
                </li>
              ))}
            </ul>
          </>
        )}
        {n.handel.some((h) => h.gewinn > 0) && <p>Steuern auf den Gewinn sind verbucht wie bei Aktien.</p>}
        <Bilanz b={view.bilanz} />
        <Link href="/boerse" className="nacht__knopf">
          Zur Börse
        </Link>
      </section>
    </div>
  );
}
