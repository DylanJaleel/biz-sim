"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { VorOrt } from "@/components/game/VorOrt";
import type { AnreiseView } from "@/lib/anreise-view";
import { BrandMark } from "@/components/brand/BrandMark";
import { usePlay } from "@/components/game/usePlay";
import { Szene } from "@/components/welt/Szene";
import type { RundePerson, Sitzungssaal, TafelSeite } from "@/lib/runde-view";
import { WELT } from "@/lib/welt";
import { Gesicht } from "./Gesicht";

// Die Quartalsrunde im Sitzungssaal: Auf dem Bildschirm an der Wand stehen die echten
// Zahlen, unten spricht jemand, und du fragst, entscheidest und setzt das Ziel.

const prozent = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const STUFEN = ["Vorsichtig", "Machbar", "Ehrgeizig"] as const;
const STUFEN_TEXT = ["Nimmt Druck heraus, bremst aber etwas", "Das, womit auch die Buchhaltung rechnet", "Treibt an und kostet Kraft. Verfehlen wiegt schwerer"] as const;

function Tafel({ kopf, seite, titel }: { kopf: string; seite?: TafelSeite; titel: string }) {
  const z = seite?.zahl;
  const max = Math.max(1, ...(z?.balken.map((b) => Math.abs(b.wert)) ?? []));
  return (
    <div className="tafel">
      <div className="tafel__kopf">
        <BrandMark size={26} />
        <b>{kopf}</b>
        {seite && <span>{seite.name}</span>}
      </div>
      {!seite && <strong className="tafel__titel">{titel}</strong>}
      {seite?.zeilen && (
        <ul className="tafel__liste">
          {seite.zeilen.map((x) => (
            <li key={x.name}>
              <b>{x.name}</b>
              <span>{x.wert}</span>
              <i className={x.aenderung !== null && x.aenderung < 0 ? "is-minus" : undefined}>{x.aenderung === null ? "" : prozent(x.aenderung)}</i>
            </li>
          ))}
        </ul>
      )}
      {z && (
        <>
          <div className="tafel__zahl">
            <strong>{z.wert}</strong>
            <span>
              {z.vergleich.map((x) => (
                <span key={x.zu}>
                  <b>{x.um}</b> {x.zu}
                </span>
              ))}
            </span>
          </div>
          {z.hinweis ? (
            <p className="tafel__hinweis">{z.hinweis}</p>
          ) : (
            <div className="tafel__balken" role="img" aria-label={z.balken.map((b) => `${b.label}: ${b.text}`).join(", ")}>
              {z.balken.map((b, i) => (
                <div key={i} className={b.wert < 0 ? "is-minus" : undefined}>
                  <i style={{ height: `${Math.max(3, (Math.abs(b.wert) / max) * 100)}%` }} />
                  <span>{b.label}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Links neben dem großen Bildschirm: wer dran ist und worum es geht. */
function Ablauf({ view, wer }: { view: Sitzungssaal; wer: string | null }) {
  // Bei vielen Leuten wandert die Liste mit, damit der Sprecher zu sehen bleibt.
  const jetzt = Math.max(0, view.leute.findIndex((x) => x.wer === wer));
  const ab = Math.max(0, Math.min(jetzt - 2, view.leute.length - 6));
  return (
    <div className="tafel-seite">
      <b>Heute</b>
      <ul>
        {view.leute.slice(ab, ab + 6).map((x) => (
          <li key={x.wer} className={view.begonnen && x.wer === wer ? "is-dran" : x.antwort ? "is-fertig" : undefined}>
            <span>{x.firma ?? x.name}</span>
            <small>{x.antwort ? "besprochen" : x.titel}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Rechts daneben: die übrigen Zahlen der Firma, sonst was heute schon beschlossen ist. */
function Nebenzahlen({ view, p, seite }: { view: Sitzungssaal; p?: RundePerson; seite?: string }) {
  const zahlen = view.begonnen ? (p?.tafel.flatMap((t) => (t.zahl && t.id !== seite ? [{ name: t.name, wert: t.zahl.wert, dazu: t.zahl.vergleich[0] ? `${t.zahl.vergleich[0].um} ${t.zahl.vergleich[0].zu}` : "" }] : [])) ?? []) : [];
  const beschluesse = view.leute.flatMap((x) => {
    const w = x.wahl.find((y) => y.id === x.antwort?.id);
    return w ? [{ name: x.firma ?? x.name, wert: w.text, dazu: w.ziele && x.antwort?.ziel !== undefined ? `${x.zielName}: ${w.ziele[x.antwort.ziel]}` : "" }] : [];
  });
  const liste = zahlen.length > 0 ? zahlen : beschluesse;
  return (
    <div className="tafel-seite">
      <b>{zahlen.length > 0 ? p!.firma : "Beschlossen"}</b>
      {liste.length === 0 && <p>Noch nichts</p>}
      <ul className={zahlen.length > 0 ? "is-zahlen" : undefined}>
        {liste.slice(zahlen.length > 0 ? 0 : -4).map((x) => (
          <li key={x.name}>
            <span>{zahlen.length > 0 ? x.wert : x.name}</span>
            <small>{zahlen.length > 0 ? `${x.name}${x.dazu ? `, ${x.dazu}` : ""}` : x.wert}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Vortrag({ p, revision, onWeiter, letzter }: { p: RundePerson; revision: number; onWeiter: () => void; letzter: boolean }) {
  const { play, pending, error } = usePlay(revision);
  const [wahl, setWahl] = useState<string | null>(null);
  const offen = p.wahl.find((w) => w.id === wahl);
  const fertig = p.wahl.find((w) => w.id === p.antwort?.id);
  const heikel = p.fragen.length;
  const antworten = (id: string, ziel?: 0 | 1 | 2) => play({ type: "runde", move: "antworten", wer: p.wer, wahl: id, ...(ziel !== undefined ? { ziel } : {}) });
  return (
    <>
      <div className="runde__rede">
        <div className="runde__wer">
          <Gesicht figur={p.figur} gross={52} />
          <span>
            <b>{p.name}</b>
            <small>
              {p.rolle}
              {p.vertrauen !== undefined && <> · Vertrauen {Math.round(p.vertrauen)}</>}
            </small>
          </span>
        </div>
        {p.rueckblick && (
          <p className={`runde__rueck ${p.rueckblick.gut ? "is-gut" : "is-schlecht"}`}>
            <b>Vom letzten Mal: </b>
            {p.rueckblick.text}
          </p>
        )}
        <p className="runde__sagt">{p.sagt}</p>
        {p.gefragt.map((i) => (
          <div key={i} className="runde__antwort" role="status">
            <small>{i === heikel ? "Was zeigst du mir nicht?" : p.fragen[i]!.frage}</small>
            <p>{i === heikel ? (p.verschwiegen ? `„Erwischt. ${p.verschwiegen} Ich wollte es erst selbst lösen.“` : "„Nichts. Wenn es etwas gäbe, wärst du der Erste, der es erfährt.“") : p.fragen[i]!.antwort}</p>
          </div>
        ))}
        {!fertig && !offen && (
          <div className="runde__fragen">
            {p.fragen.map((f, i) =>
              p.gefragt.includes(i) ? null : (
                <button key={i} type="button" disabled={pending} onClick={() => play({ type: "runde", move: "fragen", wer: p.wer, frage: i })}>
                  {f.frage}
                </button>
              ),
            )}
            {p.startupId && !p.gefragt.includes(heikel) && (
              <button type="button" disabled={pending} onClick={() => play({ type: "runde", move: "fragen", wer: p.wer, frage: heikel })}>
                Was zeigst du mir nicht?
              </button>
            )}
          </div>
        )}
      </div>
      <div className="runde__wahl">
        {fertig ? (
          <>
            <h2>{fertig.text}</h2>
            <dl className="runde__folgen">
              <div>
                <dt>Sofort</dt>
                <dd>{fertig.sofort}</dd>
              </div>
              <div>
                <dt>Dann</dt>
                <dd>{fertig.dann}</dd>
              </div>
              <div>
                <dt>Außerdem</dt>
                <dd>{fertig.merkt}</dd>
              </div>
              {p.antwort?.ziel !== undefined && fertig.ziele && (
                <div>
                  <dt>Ziel</dt>
                  <dd>
                    {p.zielName}: {fertig.ziele[p.antwort.ziel]}. Abgerechnet wird in der nächsten Runde.
                  </dd>
                </div>
              )}
            </dl>
            <button type="button" className="btn btn--primary" onClick={onWeiter}>
              {letzter ? "Zum Abschluss" : "Weiter"}
            </button>
          </>
        ) : offen ? (
          <>
            <h2>Was soll in drei Monaten stehen?</h2>
            <p className="runde__klein">
              {p.zielName}, wenn du „{offen.text}“ beschließt
            </p>
            <div className="runde__ziele">
              {offen.ziele!.map((z, i) => (
                <button key={i} type="button" disabled={pending} onClick={() => antworten(offen.id, i as 0 | 1 | 2)}>
                  <small>{STUFEN[i]}</small>
                  <b>{z}</b>
                  <span>{STUFEN_TEXT[i]}</span>
                </button>
              ))}
            </div>
            <button type="button" className="runde__zurueck" onClick={() => setWahl(null)}>
              Doch anders entscheiden
            </button>
          </>
        ) : (
          <>
            <h2>{p.titel}</h2>
            <div className="runde__optionen">
              {p.wahl.map((w) => (
                <button key={w.id} type="button" disabled={pending || Boolean(w.sperre)} onClick={() => (w.ziele ? setWahl(w.id) : antworten(w.id))}>
                  <b>{w.text}</b>
                  <small>{w.sperre ?? w.preis}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {error && (
          <p className="scene__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  );
}

export function Quartalsrunde({ view, revision, anreise }: { view: Sitzungssaal; revision: number; anreise: AnreiseView }) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [wer, setWer] = useState<string | null>(() => view.leute.find((p) => !p.antwort)?.wer ?? null);
  const [seite, setSeite] = useState<string | null>(null);
  const [nah, setNah] = useState(false);
  const [hin, setHin] = useState(anreise.sperre === null && anreise.geplant);
  const tisch = useRef<HTMLElement>(null);
  const p = view.leute.find((x) => x.wer === wer);
  const i = p ? view.leute.indexOf(p) : -1;
  // Wer eine Firma bespricht, zeigt zuerst ihre Zahlen.
  const s = p && (p.tafel.find((t) => t.id === seite) ?? p.tafel.find((t) => t.id === "umsatz"));
  useLayoutEffect(() => {
    document.documentElement.dataset.szene = "";
    return () => {
      delete document.documentElement.dataset.szene;
    };
  }, []);
  useEffect(() => {
    if (tisch.current) tisch.current.scrollTop = 0;
  }, [wer]);
  const zeige = (id: string | null) => {
    setWer(id);
    setSeite(null);
  };
  const weiter = () => zeige(view.leute.find((x) => !x.antwort && x.wer !== wer)?.wer ?? null);
  const kopf = !view.begonnen || !p ? `Quartalsrunde ${view.nr}` : s?.id === "alle" ? p.name : (p.firma ?? p.name);
  const titel = !view.begonnen ? view.monat : p ? p.titel : "Danke, das war alles.";
  return (
    <div className={`scene runde${nah ? " is-nah" : ""}`}>
      <div className="scene__bg">
        <Szene bild={WELT.quartal} fahrt={false} seiten={[<Ablauf key="ablauf" view={view} wer={wer} />, <Nebenzahlen key="zahlen" view={view} p={p} seite={s?.id} />]} wand={<Tafel kopf={kopf} titel={titel} seite={view.begonnen && p && (s?.id !== "alle" || p.tafel.length > 0) ? s : undefined} />} />
      </div>
      <header className="scene__head">
        <Link href="/schreibtisch" className="btn btn--sm scene__back">
          <span aria-hidden="true">‹</span> Raus
        </Link>
      </header>
      {view.begonnen && p && p.tafel.length > 0 && (
        <nav className="runde__blatt" aria-label="Seite auf dem Bildschirm">
          {p.tafel.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === s?.id} onClick={() => setSeite(t.id)}>
              {t.name}
            </button>
          ))}
          <button type="button" aria-pressed={nah} onClick={() => setNah(!nah)}>
            {nah ? "Zurück in den Raum" : "Heranholen"}
          </button>
        </nav>
      )}
      <section className="runde__tisch" ref={tisch} aria-label="Quartalsrunde" key={wer ?? "ende"}>
        {!view.begonnen ? (
          <>
            <div className="runde__rede">
              <h1>Alle sitzen am Tisch</h1>
              <ul className="runde__leute">
                {view.leute.map((x) => (
                  <li key={x.wer}>
                    <Gesicht figur={x.figur} />
                    <span>
                      <b>{x.name}</b>
                      <small>
                        {x.firma ? `${x.firma}: ` : ""}
                        {x.titel}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="runde__wahl">
              <p>Jeder zeigt dir seine Zahlen und bringt eine Sache mit. Du fragst nach, entscheidest und setzt das Ziel fürs nächste Quartal.</p>
              {!anreise.nah && <VorOrt revision={revision} v={anreise} frage={`Der Sitzungssaal ist in ${anreise.ort}. Wer fährt?`} value={hin} onChange={setHin} />}
              <button type="button" className="btn btn--primary" disabled={pending || view.frei < view.tage} onClick={() => play({ type: "runde", move: "beginnen", ...(anreise.nah ? {} : { wie: hin ? "hin" : "her" }) })}>
                <span>Runde beginnen</span>
                <span className="btn__days">{1 + (hin ? anreise.tage : 0) === 1 ? "1 Tag" : `${1 + anreise.tage} Tage`}</span>
              </button>
              {view.chef && (
                <button type="button" className="btn" disabled={pending} onClick={() => play({ type: "runde", move: "leiten" }, () => router.push("/post"))}>
                  {view.chef} leiten lassen
                </button>
              )}
              <p className="runde__klein">{view.frei < view.tage ? "Diesen Monat hast du keinen Tag mehr frei." : "Kommst du bis Monatsende nicht, warten alle umsonst und merken sich das."}</p>
              {error && (
                <p className="scene__error" role="alert">
                  {error}
                </p>
              )}
            </div>
          </>
        ) : p ? (
          <Vortrag p={p} revision={revision} onWeiter={weiter} letzter={!view.leute.some((x) => !x.antwort && x.wer !== wer)} />
        ) : (
          <>
            <div className="runde__rede">
              <h1>Das nehmen alle mit</h1>
              <ul className="runde__leute">
                {view.leute.map((x) => {
                  const w = x.wahl.find((y) => y.id === x.antwort?.id);
                  return (
                    <li key={x.wer}>
                      <Gesicht figur={x.figur} />
                      <span>
                        <b>{w?.text}</b>
                        <small>
                          {x.name}
                          {x.firma ? `, ${x.firma}` : ""}
                          {w?.ziele && x.antwort?.ziel !== undefined ? ` · ${x.zielName} ${w.ziele[x.antwort.ziel]}` : ""}
                        </small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="runde__wahl">
              {view.notizen.map((n) => (
                <p key={n}>{n}</p>
              ))}
              <p>In drei Monaten sitzt ihr wieder hier. Dann steht am Anfang, was daraus geworden ist.</p>
              <button type="button" className="btn btn--primary" disabled={pending} onClick={() => play({ type: "runde", move: "ende" }, () => router.push("/schreibtisch"))}>
                Runde beenden
              </button>
              {error && (
                <p className="scene__error" role="alert">
                  {error}
                </p>
              )}
            </div>
          </>
        )}
      </section>
      {view.begonnen && view.leute.length > 1 && (
        <nav className="runde__reihe" aria-label="Wer spricht">
          {view.leute.map((x) => (
            <button key={x.wer} type="button" aria-pressed={x.wer === wer} onClick={() => zeige(x.wer)} title={x.name}>
              <Gesicht figur={x.figur} gross={36} />
              <span>
                {x.name.replace(/^Dr\. /, "").split(" ")[0]}
                {x.antwort ? " ✓" : ""}
              </span>
            </button>
          ))}
        </nav>
      )}
      <p className="sr-only" role="status">
        {i >= 0 ? `Es spricht ${p!.name}, ${i + 1} von ${view.leute.length}` : ""}
      </p>
    </div>
  );
}
