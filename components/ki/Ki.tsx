"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { eurShort } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { Vollbild } from "@/components/welt/Vollbild";
import type { AntwortKarte, KiView } from "@/lib/ki-view";

// Die eigene KI auf dem großen Monitor im Arbeitszimmer. Regeln in lib/game/ki.ts.

const HEIM = "/schreibtisch?raum=arbeiten";
/** So lange steht jede Quelle auf dem Schirm, während sie liest. */
const LESEN = 750;
type Da = NonNullable<KiView["ki"]>;
type Frage = Da["fragen"][number];

export function Ki({ view, revision }: { view: KiView; revision: number }) {
  const router = useRouter();
  const schirm = useRef<HTMLDivElement>(null);
  useEffect(() => schirm.current?.focus(), []);
  return (
    <Vollbild label="Deine KI" onEscape={() => router.push(HEIM)}>
      <div className="nacht ki">
        <div className="nacht__raum" style={{ backgroundImage: `url(${view.bild})` }} aria-hidden="true" />
        <div ref={schirm} className="nacht__schirm" tabIndex={-1}>
          <header className="nacht__kopf">
            <b>{view.ki?.name ?? "Deine KI"}</b>
            {view.ki && <span>{view.ki.stufe.name}</span>}
            <Link href={HEIM} className="nacht__zu">
              Zurück ins Arbeitszimmer
            </Link>
          </header>
          {view.ki ? <Zentrale view={view} ki={view.ki} revision={revision} /> : <Bauen view={view} revision={revision} />}
        </div>
      </div>
    </Vollbild>
  );
}

function Konto({ konten, wert, onWahl }: { konten: KiView["konten"]; wert: string; onWahl: (id: string) => void }) {
  return (
    <label className="ki__feld">
      Bezahlt von
      <select value={wert} onChange={(e) => onWahl(e.target.value)}>
        {konten.map((k) => (
          <option key={k.id} value={k.id}>
            {k.name}, {eurShort(k.cash)} €
          </option>
        ))}
      </select>
    </label>
  );
}

function Fehler({ text }: { text: string | null }) {
  return text ? (
    <p className="action__error" role="alert">
      {text}
    </p>
  ) : null;
}

function Bauen({ view, revision }: { view: KiView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const s = view.start!;
  const [name, setName] = useState("Ada");
  const [payer, setPayer] = useState(() => (view.konten.find((k) => k.cash >= s.preis) ?? view.konten[0]!).id);
  const fehlt = s.preis - (view.konten.find((k) => k.id === payer)?.cash ?? 0);
  return (
    <div className="ki__start">
      <div className="ki__wort">
        <h1>Eine KI, die nur für dich arbeitet</h1>
        <p>Sie liest, was in deinem Spiel wirklich passiert: Bilanzen, Kaufverträge, Kassenbücher, die Hinweise vor einer Zahlennacht. Einmal im Monat beantwortet sie dir eine Frage.</p>
        <ul>
          <li>Welche Aktie ist zu billig?</li>
          <li>Was stimmt an dieser Firma nicht, bevor ich sie kaufe?</li>
          <li>Welche meiner Firmen bekommt als Nächstes ein Problem?</li>
          <li>Welcher Hinweis der Nachtbörse ist eine falsche Spur?</li>
        </ul>
        <p>Am Anfang liegt sie in etwa {s.quote} % der Fälle richtig. Ausbau und geklärte Fälle machen sie besser.</p>
      </div>
      <form
        className="ki__form"
        onSubmit={(e) => {
          e.preventDefault();
          play({ type: "ki", move: "bauen", name: name.trim(), payer });
        }}
      >
        <label className="ki__feld">
          Wie soll sie heißen?
          <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
        </label>
        <Konto konten={view.konten} wert={payer} onWahl={setPayer} />
        <p>
          Einmal {eurShort(s.preis)} €, danach {eurShort(s.monat)} € im Monat.
        </p>
        {s.sperre ? <p>{s.sperre}</p> : fehlt > 0 && <p>Auf diesem Konto fehlen {eurShort(fehlt)} €. Nimm ein anderes Konto.</p>}
        <button type="submit" className="nacht__knopf" disabled={pending || !!s.sperre || fehlt > 0 || name.trim().length < 2}>
          KI bauen lassen
        </button>
        <Fehler text={error} />
      </form>
    </div>
  );
}

function Zentrale({ view, ki, revision }: { view: KiView; ki: Da; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [liest, setLiest] = useState<{ frage: Frage; ab?: string } | null>(null);
  const [zeile, setZeile] = useState(0);
  const [seite, setSeite] = useState<"frage" | "ausbau" | "akten">("frage");
  const neueste = ki.akten[0];
  // Die Antwort ist da, sobald der Server sie hat; gezeigt wird sie, wenn sie fertig gelesen hat.
  const fertig = !liest || (zeile >= liest.frage.liest.length && neueste?.id !== liest.ab);
  useEffect(() => {
    if (!liest || zeile >= liest.frage.liest.length) return;
    const t = setTimeout(() => setZeile((z) => z + 1), LESEN);
    return () => clearTimeout(t);
  }, [liest, zeile]);
  const stelle = (frage: Frage, ziel?: string) => {
    setZeile(0);
    setLiest({ frage, ab: neueste?.id });
    play({ type: "ki", move: "frage", gebiet: frage.id, ...(ziel ? { ziel } : {}) });
  };
  if (liest && !fertig && !error)
    return (
      <div className="ki__liest" role="status">
        <h1>{ki.name} liest</h1>
        <ul>
          {liest.frage.liest.map((q, i) => (
            <li key={q} className={i < zeile ? "is-da" : i === zeile ? "is-jetzt" : undefined}>
              {q}
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <>
      <nav className="ki__reiter" aria-label="Bereiche">
        {(
          [
            ["frage", "Fragen"],
            ["akten", ki.akten.length ? `Antworten (${ki.akten.length})` : "Antworten"],
            ["ausbau", "Ausbau"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={seite === id} onClick={() => setSeite(id)}>
            {label}
          </button>
        ))}
        {ki.urteile > 0 && (
          <span>
            {ki.treffer} von {ki.urteile} geklärten Antworten richtig
          </span>
        )}
      </nav>
      <div className="ki__blatt">
        <Fehler text={error} />
        {seite === "frage" && <Fragen ki={ki} pending={pending} onFrage={stelle} />}
        {seite === "akten" && <Akten ki={ki} />}
        {seite === "ausbau" && <Ausbau view={view} ki={ki} pending={pending} play={play} />}
      </div>
    </>
  );
}

function Fragen({ ki, pending, onFrage }: { ki: Da; pending: boolean; onFrage: (f: Frage, ziel?: string) => void }) {
  const a = ki.akten[0];
  return (
    <>
      {!ki.frei && a && <Antwort a={a} gross />}
      {!ki.frei && <p className="ki__still">{ki.pause ? `${ki.name} pausiert. Unter Ausbau weckst du sie wieder auf.` : "Ein Auftrag im Monat. Im nächsten Monat kannst du wieder fragen."}</p>}
      {ki.frei && (
        <>
          <h1>Was willst du diesen Monat wissen?</h1>
          <ul className="ki__fragen">
            {ki.fragen.map((f) => (
              <FrageKarte key={f.id} f={f} pending={pending} onFrage={onFrage} />
            ))}
          </ul>
          {a && !a.urteil && <Antwort a={a} />}
        </>
      )}
    </>
  );
}

function FrageKarte({ f, pending, onFrage }: { f: Frage; pending: boolean; onFrage: (f: Frage, ziel?: string) => void }) {
  const [ziel, setZiel] = useState(f.ziele[0]?.id);
  return (
    <li>
      <div>
        <small>{f.bereich}</small>
        <h2>{f.frage}</h2>
      </div>
      <p>
        Liegt hier in etwa <b>{f.quote} %</b> der Fälle richtig.{f.faelle > 0 && ` Gelernt aus ${f.faelle === 1 ? "einem Fall" : `${f.faelle} Fällen`}.`}
      </p>
      {f.sperre ? (
        <p className="ki__still">{f.sperre}</p>
      ) : (
        <>
          {f.ziele.length > 0 && (
            <label className="ki__feld">
              Um wen geht es?
              <select value={ziel} onChange={(e) => setZiel(e.target.value)}>
                {f.ziele.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" className="nacht__knopf" disabled={pending} onClick={() => onFrage(f, f.ziele.length ? ziel : undefined)} aria-label={`Fragen: ${f.frage}`}>
            Fragen
          </button>
        </>
      )}
    </li>
  );
}

function Antwort({ a, gross }: { a: AntwortKarte; gross?: boolean }) {
  const u = a.urteil;
  return (
    <article className={`ki__antwort${gross ? " is-gross" : ""}`}>
      <div>
        <small>
          {a.bereich}, {a.monat}
        </small>
        {gross ? <h1>{a.titel}</h1> : <h2>{a.titel}</h2>}
        <p>{a.text}</p>
        <div className="ki__sicher">
          <span aria-hidden="true">
            <i style={{ width: `${a.sicher}%` }} />
          </span>
          <b>{a.sicher} % sicher</b>
        </div>
        {u ? (
          <p>
            <b className={u.richtig === null ? undefined : u.richtig ? "is-hoch" : "is-tief"}>{u.richtig === null ? "Ungeklärt" : u.richtig ? "Hatte recht" : "Lag falsch"}</b> {u.text}
          </p>
        ) : (
          <p className="ki__still">{a.offen}</p>
        )}
        {a.link && !u && (
          <Link href={a.link.href} className="nacht__knopf">
            {a.link.label}
          </Link>
        )}
      </div>
      {gross && a.belege.length > 0 && (
        <dl aria-label="Worauf sie sich stützt">
          {a.belege.map((b) => (
            <div key={b.wert + b.name} className={b.zweifel ? "is-zweifel" : undefined}>
              <dt>{b.name}</dt>
              <dd>{b.wert}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

function Akten({ ki }: { ki: Da }) {
  const [alle, setAlle] = useState(false);
  if (ki.akten.length === 0) return <p className="ki__still">Noch keine Antwort. Stell ihr die erste Frage.</p>;
  return (
    <>
      <Antwort a={ki.akten[0]!} gross />
      <div className="ki__akten" hidden={ki.akten.length < 2}>
        {ki.akten.slice(1, alle ? undefined : 7).map((a) => (
          <Antwort key={a.id} a={a} />
        ))}
      </div>
      {ki.akten.length > 7 && (
        <button type="button" className="nacht__weiter ki__mehr" onClick={() => setAlle(!alle)}>
          {alle ? "Weniger zeigen" : `Ältere zeigen (${ki.akten.length - 7})`}
        </button>
      )}
    </>
  );
}

function Ausbau({ view, ki, pending, play }: { view: KiView; ki: Da; pending: boolean; play: ReturnType<typeof usePlay>["play"] }) {
  const [name, setName] = useState(`${ki.name} Technologies`);
  const x = ki.ausbau;
  const f = ki.firma;
  const cash = view.konten.find((k) => k.id === ki.konto)?.cash ?? 0;
  return (
    <>
      <ol className="ki__leiter" aria-label="Ausbaustufen">
        {ki.leiter.map((l, i) => (
          <li key={l.name} className={i < ki.stufe.nr ? "is-da" : undefined}>
            <b>{l.quote} %</b>
            <span>{l.name}</span>
          </li>
        ))}
      </ol>
      <p className="ki__still">So oft liegt sie je Stufe richtig, an der Börse etwas seltener. Geklärte Fälle bringen in ihrem Gebiet bis zu 9 Punkte dazu.</p>
      <div className="ki__ausbau">
        <section>
          <small>Stufe {ki.stufe.nr} von 5</small>
          <h2>{ki.stufe.name}</h2>
          <p>{ki.stufe.text}</p>
          {f.id ? (
            <p>Den Betrieb bezahlt jetzt {f.name}.</p>
          ) : (
            <>
              <p>
                Betrieb: <b>{eurShort(ki.kosten)} € im Monat</b>
                {ki.rechenzentrum ? ", ein Drittel billiger durch dein Rechenzentrum." : ". Mit einem eigenen Rechenzentrum wird alles ein Drittel billiger."}
              </p>
              <Konto konten={view.konten} wert={ki.konto} onWahl={(payer) => play({ type: "ki", move: "konto", payer })} />
              <button type="button" className="nacht__weiter" disabled={pending} onClick={() => play({ type: "ki", move: "pause" })}>
                {ki.pause ? "Wieder aufwecken" : "Pausieren, kostet dann ein Zehntel"}
              </button>
            </>
          )}
        </section>
        {(x || ki.laeuft) && (
          <section>
            <small>{ki.laeuft ? "Im Bau" : "Nächste Stufe"}</small>
            <h2>{ki.laeuft?.name ?? x!.name}</h2>
            {ki.laeuft ? (
              <p>Fertig in {ki.laeuft.monate === 1 ? "einem Monat" : `${ki.laeuft.monate} Monaten`}. Bis dahin arbeitet sie wie bisher.</p>
            ) : (
              <>
                <p>{x!.text}</p>
                <p>
                  {eurShort(x!.preis)} € einmalig, danach {eurShort(x!.monat)} € im Monat. Dauert {x!.dauer} Monate. Sie liegt dann in jedem Gebiet öfter richtig.
                </p>
                {!x!.reicht && <p>Auf dem Konto fehlen {eurShort(x!.preis - cash)} €. Wähle links ein anderes Konto.</p>}
                <button type="button" className="nacht__knopf" disabled={pending || !x!.reicht} onClick={() => play({ type: "ki", move: "ausbau" })}>
                  Für {eurShort(x!.preis)} € ausbauen
                </button>
              </>
            )}
          </section>
        )}
        <section>
          <small>Eigene Firma</small>
          <h2>{f.name ?? "Andere sollen sie auch nutzen"}</h2>
          {f.id ? (
            <>
              <p>
                Sie sucht Kunden, holt Investoren und kann an die Börse wie jede deiner Firmen. Für dich liegt sie höchstens noch in {f.quote} % der Fälle richtig, denn andere wissen jetzt dasselbe.
              </p>
              <Link href={`/firma/${f.id}`} className="nacht__knopf">
                Zur Firma
              </Link>
            </>
          ) : (
            <>
              <p>
                Du gründest sie mit {eurShort(f.startgeld)} € aus und hältst {f.anteil} %. Dafür ist dein Vorsprung weg: Sie liegt für dich höchstens noch in {f.quote} % der Fälle richtig.
              </p>
              {f.sperre ? (
                <p className="ki__still">{f.sperre}</p>
              ) : (
                <>
                  <label className="ki__feld">
                    Name der Firma
                    <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
                  </label>
                  {cash < f.startgeld && <p>Auf dem Konto fehlen {eurShort(f.startgeld - cash)} €.</p>}
                  <button
                    type="button"
                    className="nacht__knopf"
                    disabled={pending || cash < f.startgeld || name.trim().length < 3}
                    onClick={() => play({ type: "ki", move: "gruenden", name: name.trim() })}
                  >
                    Firma gründen
                  </button>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
