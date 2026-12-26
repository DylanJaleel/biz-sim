"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import type { KarteStandort, KarteView, KarteVorschlag } from "@/lib/karte-view";
import { ordne } from "@/lib/karte-ordnung";
import { Entscheidung } from "./Entscheidung";
import { Sitz } from "./Sitz";
import { Welt } from "./Welt";

type Art = "yacht" | "sitz" | "haus" | "firma" | "standort" | "vorschlag";
interface Punkt {
  id: string;
  art: Art;
  name: string;
  x: number;
  y: number;
}
const ZOOM = [1, 1.9, 3.4];
const ANLASS = { eroeffnung: "Die Eröffnung", krise: "Eine Krise", wechsel: "Ein Führungswechsel" } as const;

/** Was bei dieser Entfernung sinnvoll ist. */
const reise = (km: number) => (km === 0 ? "Hier wohnst du" : `${km.toLocaleString("de-DE")} km, ${km < 40 ? "mit dem Wagen" : km <= 300 ? "Wagen oder Helikopter" : km <= 1100 ? "am besten mit dem Jet" : "nur mit dem Jet ohne zwei Reisetage"}`);

/** Häuser und Firmen, die beim aktuellen Zoom übereinanderlägen, werden zu einem Punkt. */
function gruppen(punkte: Punkt[], abstand: number): Punkt[][] {
  const g: Punkt[][] = [];
  for (const p of punkte) {
    const nah = g.find(([q]) => Math.hypot(q!.x - p.x, (q!.y - p.y) / 1.3) < abstand);
    if (nah) nah.push(p);
    else g.push([p]);
  }
  return g;
}

/** Alle Häuser, Firmen und Standorte, die nächsten zuerst. */
function Orte({ view, wahl, onOrt }: { view: KarteView; wahl: string[]; onOrt: (id: string, p: { x: number; y: number }) => void }) {
  const zeilen = [
    ...view.haeuser.map((h) => ({ ...h, art: "haus", punkt: "", zeile: h.wohnt ? `${h.ort}, hier wohnst du` : `${h.ort}, ${h.km.toLocaleString("de-DE")} km`, wert: "" })),
    ...view.firmen.map((f) => ({ ...f, art: "firma", punkt: f.licht, zeile: `${f.ort}, ${f.km === 0 ? "vor der Tür" : `${f.km.toLocaleString("de-DE")} km`}`, wert: f.wert > 0 ? eur(f.wert) : "–" })),
    ...view.standorte.map((s) => ({ ...s, name: `${s.firma} ${s.land}`, art: "standort", punkt: s.status === "aufbau" ? "bau" : { gut: "green", mittel: "yellow", schlecht: "red" }[s.stufe], zeile: `${s.ort}, ${s.km.toLocaleString("de-DE")} km`, wert: s.status === "aufbau" ? `${s.fort} % fertig` : `${eur(s.umsatz)}/Monat` })),
    ...view.sitze.map((s) => ({ ...s, art: "sitz", punkt: s.substanz ? { gut: "green", mittel: "yellow", schlecht: "red" }[s.stufe] : "red", zeile: `${s.ort}, ${s.km.toLocaleString("de-DE")} km`, wert: s.depot > 0 ? eur(s.depot) : "–" })),
    ...(view.yacht ? [{ id: "yacht", name: view.yacht.name, x: view.yacht.x, y: view.yacht.y, km: Infinity, art: "yacht", punkt: "", zeile: view.yacht.ort, wert: "" }] : []),
  ].sort((a, b) => a.km - b.km);
  return (
    <section className="orte" aria-label="Deine Orte">
      <h3>
        Deine Orte <small>{zeilen.length}, die nächsten zuerst</small>
      </h3>
      <ul>
        {zeilen.map((z) => (
          <li key={z.id}>
            <button type="button" aria-pressed={wahl.includes(z.id)} onClick={() => onOrt(z.id, z)}>
              <i data-art={z.art} data-licht={z.punkt} aria-hidden="true">
                {z.art === "haus" ? "⌂" : z.art === "sitz" ? "H" : z.art === "yacht" ? "⚓" : ""}
              </i>
              <span>
                <b>{z.name}</b>
                <small>{z.zeile}</small>
              </span>
              <em>{z.wert}</em>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StandortKarte({ s, revision, team, frei }: { s: KarteStandort; revision: number; team: boolean; frei: number }) {
  const [sicher, setSicher] = useState(false);
  return (
    <article className="ort">
      <header>
        <h2>{s.ort}</h2>
        <p>
          {s.firma}, geleitet von {s.chef}
        </p>
      </header>
      {s.anlass && (
        <div className="ort__anlass">
          <b>{ANLASS[s.anlass.art]} braucht dich</b>
          <p>Nur in diesem Monat. Was du dort herausfindest, entscheidet mit, ob sich der Standort trägt.</p>
          <div className="ort__tun">
            <Link className="btn btn--primary" href={`/auftrag/${s.anlass.gigId}`}>
              <span>Hinreisen</span>
              <span className="btn__days">{frei > 0 ? "1 Tag" : "keine Tage frei"}</span>
            </Link>
            {team && (
              <ActionButton action={{ type: "standort", move: "schicken", id: s.id }} revision={revision}>
                Team schicken
              </ActionButton>
            )}
          </div>
        </div>
      )}
      {s.status === "aufbau" ? (
        <div className="ort__bau">
          <p>
            <b>{s.fort} % aufgebaut</b> <span>Eröffnung in etwa {s.monate === 1 ? "einem Monat" : `${s.monate} Monaten`}</span>
          </p>
          <progress max={100} value={s.fort} aria-label="Aufbau" />
        </div>
      ) : (
        <div className="ort__bau">
          <p>
            <b>{eur(s.umsatz)}</b> <span>Umsatz im Monat, geplant sind {eur(s.ziel)}</span>
          </p>
          <progress max={s.ziel} value={s.umsatz} aria-label="Umsatz gegen Plan" />
        </div>
      )}
      <dl>
        <div>
          <dt>Lage</dt>
          <dd className={`ist-${s.stufe}`}>{s.guete}</dd>
        </div>
        <div>
          <dt>Bisher gekostet</dt>
          <dd>{eur(s.bezahlt)}</dd>
        </div>
        <div>
          <dt>Weg dorthin</dt>
          <dd>{reise(s.km)}</dd>
        </div>
      </dl>
      <ol className="ort__log">
        {s.log.map((l, i) => (
          <li key={i}>
            <small>{l.wann}</small> {l.text}
          </li>
        ))}
      </ol>
      {sicher ? (
        <div className="ort__tun">
          <ActionButton action={{ type: "standort", move: "schliessen", id: s.id }} revision={revision} variant="danger">
            Wirklich schließen
          </ActionButton>
          <button type="button" className="btn" onClick={() => setSicher(false)}>
            Behalten
          </button>
        </div>
      ) : (
        <button type="button" className="ort__leise" onClick={() => setSicher(true)}>
          Standort schließen
        </button>
      )}
    </article>
  );
}

export function Karte({ view, revision, frei, start }: { view: KarteView; revision: number; frei: number; start?: string }) {
  const erste = view.vorschlaege.find((v) => v.id === start || v.firmaId === start);
  const [wahl, setWahl] = useState<string[]>(start && [...view.standorte, ...view.firmen, ...view.haeuser, ...view.sitze].some((p) => p.id === start) ? [start] : []);
  const [offen, setOffen] = useState<string | null>(erste?.id ?? null);
  const [stadt, setStadt] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0);
  const [welt, setWelt] = useState(start === "welt");
  const ziel = useRef<{ x: number; y: number }>({ x: 44, y: 30 });
  const feld = useRef<HTMLDivElement>(null);
  const tafel = useRef<HTMLElement>(null);
  const zug = useRef<{ x: number; y: number; l: number; t: number } | null>(null);
  const z = ZOOM[zoom]!;
  useLayoutEffect(() => {
    const f = feld.current;
    if (!f) return;
    f.scrollLeft = (ziel.current.x / 100) * f.scrollWidth - f.clientWidth / 2;
    f.scrollTop = (ziel.current.y / 100) * f.scrollHeight - f.clientHeight / 2;
  }, [zoom, welt]);
  // Ein Schild braucht gut 55 Pixel Platz, egal wie breit die Karte gerade ist.
  const [breite, setBreite] = useState(1000);
  useEffect(() => {
    const f = feld.current;
    if (!f) return;
    const ro = new ResizeObserver(() => setBreite(f.clientWidth || 1000));
    ro.observe(f);
    return () => ro.disconnect();
  }, [welt]);
  const zu = (stufe: number, p?: { x: number; y: number }) => {
    const f = feld.current;
    if (p) ziel.current = p;
    else if (f) ziel.current = { x: ((f.scrollLeft + f.clientWidth / 2) / f.scrollWidth) * 100, y: ((f.scrollTop + f.clientHeight / 2) / f.scrollHeight) * 100 };
    setZoom(Math.min(ZOOM.length - 1, Math.max(0, stufe)));
  };

  /** Auf einen Ort aus der Liste springen. */
  const hin = (id: string, p: { x: number; y: number }) => {
    setWahl([id]);
    setOffen(null);
    if (zoom === 0) return zu(1, p);
    const f = feld.current;
    f?.scrollTo({ left: (p.x / 100) * f.scrollWidth - f.clientWidth / 2, top: (p.y / 100) * f.scrollHeight - f.clientHeight / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const waehleYacht = () => {
    setWahl(["yacht"]);
    setOffen(null);
  };
  const abstand = 5600 / (breite * z);
  // Jede Nadel und jedes Schild sucht sich einen freien Platz. Städte zuerst, sie bleiben genau an ihrem Ort.
  useLayoutEffect(() => {
    const f = feld.current;
    const r = f?.parentElement;
    if (!f || !r) return;
    const o = f.getBoundingClientRect();
    const relativ = (e: Element) => {
      const q = e.getBoundingClientRect();
      return [q.left - o.left, q.top - o.top, q.right - o.left, q.bottom - o.top] as const;
    };
    const alle = [...f.querySelectorAll<HTMLElement>(".stadttor, .nadel")].sort((a, b) => Number(b.matches(".stadttor")) - Number(a.matches(".stadttor")));
    alle.forEach((e) => (e.style.margin = "0"));
    const platz = ordne(
      alle.map((e) => {
        const q = relativ(e);
        const t = e.querySelector("span");
        return { x: (q[0] + q[2]) / 2, y: (q[1] + q[3]) / 2, d: e.querySelector("i")?.offsetWidth ?? 20, b: t?.offsetWidth ?? 0, h: t?.offsetHeight ?? 0 };
      }),
      [4, 4, f.clientWidth - 4, f.clientHeight - 4],
      [...r.querySelectorAll(".karte__wahl, .karte__zoom")].map(relativ),
    );
    alle.forEach((e, i) => {
      e.style.margin = `${platz[i]!.dy}px 0 0 ${platz[i]!.dx}px`;
      e.dataset.seite = platz[i]!.seite;
    });
  });
  const vorschlag: KarteVorschlag | undefined = view.vorschlaege.find((v) => v.id === offen);
  // Was in einer modellierten Stadt liegt, steckt hinter ihrer Nadel. Nur was du gerade ausgewählt hast, steht noch einzeln da.
  const inStadt = new Set(view.staedte.map((c) => c.name));
  const feste: Punkt[] = [...view.haeuser.map((h) => ({ ...h, art: "haus" as const })), ...view.firmen.map((f) => ({ ...f, art: "firma" as const }))].filter((p) => !inStadt.has(p.ort));
  const gewaehlt = (id: string) => wahl.includes(id);
  const standort = view.standorte.find((s) => gewaehlt(s.id));
  const sitz = view.sitze.find((s) => gewaehlt(s.id));
  const rufe = view.standorte.filter((s) => s.anlass);
  const luxRufe = view.sitze.filter((s) => s.anlass || !s.substanz);
  const liste = wahl.length > 0 ? wahl : [];

  const umschalter = (
    <div className="karte__wahl" role="group" aria-label="Ausschnitt">
      <button type="button" aria-pressed={!welt} onClick={() => setWelt(false)}>
        Europa
      </button>
      <button type="button" aria-pressed={welt} onClick={() => setWelt(true)}>
        Welt{!welt && view.fern.some((f) => f.auftrag) && <i aria-label="Einladung wartet" />}
      </button>
    </div>
  );
  if (welt) return <Welt view={view} frei={frei} umschalter={umschalter} />;

  return (
    <>
      <div className="karte">
        <div className="karte__rahmen" data-abend={view.abend || undefined}>
          <div
            className="karte__feld"
            ref={feld}
            onPointerDown={(e) => {
              if (e.pointerType !== "mouse" || (e.target as Element).closest("button")) return;
              zug.current = { x: e.clientX, y: e.clientY, l: e.currentTarget.scrollLeft, t: e.currentTarget.scrollTop };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = zug.current;
              if (!d) return;
              e.currentTarget.scrollLeft = d.l - (e.clientX - d.x);
              e.currentTarget.scrollTop = d.t - (e.clientY - d.y);
            }}
            onPointerUp={() => (zug.current = null)}
            onPointerCancel={() => (zug.current = null)}
          >
            <div className="karte__blatt" style={{ width: `${z * 100}%` }}>
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
                <polygon points={view.region} className="karte__region" />
                {view.standorte.map((s) => (
                  <Bogen key={s.id} von={s.von} nach={s} aktiv={gewaehlt(s.id)} />
                ))}
                {gewaehlt("yacht") && view.yacht?.ziele.map((o) => <Bogen key={o.ort} von={view.yacht!} nach={o} plan see />)}
                {vorschlag?.staedte.map((c) => (
                  <Bogen key={c.id} von={vorschlag.firma} nach={c} aktiv={stadt === c.id} plan />
                ))}
              </svg>
              {gruppen(feste, abstand).map((g) => {
                const p = g[0]!;
                const viele = g.length > 1;
                const haus = g.find((q) => q.art === "haus");
                const wohnt = view.haeuser.some((h) => h.wohnt && g.some((q) => q.id === h.id));
                const an = g.some((q) => gewaehlt(q.id));
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`nadel nadel--${haus ? "haus" : "firma"}${wohnt ? " ist-zuhause" : ""}${an ? " ist-an" : ""}`}
                    style={{ left: `${p.x}%`, top: `${p.y}%` }}
                    aria-pressed={an}
                    aria-label={viele ? `${g.length} Orte` : undefined}
                    onClick={() => {
                      setWahl(g.map((q) => q.id));
                      setOffen(null);
                    }}
                  >
                    <i>{viele ? g.length : haus ? "⌂" : ""}</i>
                    {/* Die Zahl steht schon im Kreis, ein zweites Schild läge nur über den Nachbarn. */}
                    {(!viele || wohnt) && <span>{viele ? "Zuhause" : p.name}</span>}
                  </button>
                );
              })}
              {view.staedte.map((c) => (
                <Link
                  key={c.id}
                  href={`/karte?stadt=${c.id}`}
                  className={`stadttor stadttor--${c.id}${c.ruf ? " ist-ruf" : ""}${c.zahl > 0 ? " ist-voll" : ""}${c.wohnt ? " ist-zuhause" : ""}`}
                  style={{ left: `${c.x}%`, top: `${c.y}%` }}
                  aria-label={`${c.name} von oben ansehen${c.zahl > 0 ? `, ${c.zahl} ${c.zahl === 1 ? "Ort" : "Orte"}` : ""}${c.ruf ? ", hier wirst du gebraucht" : ""}`}
                >
                  <i>{c.ruf ? "!" : c.zahl > 0 ? c.zahl : ""}</i>
                  {(c.zahl > 0 || c.ruf || zoom > 0) && <span>{c.name}</span>}
                </Link>
              ))}
              {view.standorte.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`nadel nadel--standort ist-${s.status === "aufbau" ? "bau" : s.stufe}${s.anlass ? " ist-ruf" : ""}${gewaehlt(s.id) ? " ist-an" : ""}`}
                  style={{ left: `${s.x}%`, top: `${s.y}%` }}
                  aria-pressed={gewaehlt(s.id)}
                  onClick={() => {
                    setWahl([s.id]);
                    setOffen(null);
                  }}
                >
                  <i>{s.anlass ? "!" : ""}</i>
                  <span>{s.ort}</span>
                </button>
              ))}
              {view.sitze.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`nadel nadel--sitz${s.anlass ? " ist-ruf" : ""}${gewaehlt(s.id) ? " ist-an" : ""}`}
                  style={{ left: `${s.x}%`, top: `${s.y}%` }}
                  aria-pressed={gewaehlt(s.id)}
                  onClick={() => {
                    setWahl([s.id]);
                    setOffen(null);
                  }}
                >
                  <i>{s.anlass ? "!" : "H"}</i>
                  <span>{s.ort}</span>
                </button>
              ))}
              {view.bauten.map((b, i) => (
                <Link key={b.id} href={`/bauen/${b.id}`} className={`nadel nadel--bau${b.offen ? " ist-ruf" : ""}`} style={{ left: `${b.x + 1.2 + i * 0.8}%`, top: `${b.y - 1.5}%` }} aria-label={`${b.name}: ${b.text}`}>
                  <i>{b.offen ? "!" : "▲"}</i>
                  <span>Baustelle</span>
                </Link>
              ))}
              {view.yacht && (
                <button type="button" className={`nadel nadel--yacht${gewaehlt("yacht") ? " ist-an" : ""}`} style={{ left: `${view.yacht.x}%`, top: `${view.yacht.y}%` }} aria-pressed={gewaehlt("yacht")} onClick={() => waehleYacht()}>
                  <i>⚓</i>
                  <span>Yacht</span>
                </button>
              )}
              {vorschlag?.staedte.map((c) => (
                <button key={c.id} type="button" className={`nadel nadel--plan${stadt === c.id ? " ist-an" : ""}`} style={{ left: `${c.x}%`, top: `${c.y}%` }} aria-pressed={stadt === c.id} onClick={() => setStadt(c.id)}>
                  <i />
                  <span>{c.ort}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="karte__zoom" role="group" aria-label="Karte vergrößern">
            <button type="button" onClick={() => zu(zoom + 1)} disabled={zoom === ZOOM.length - 1} aria-label="Näher">
              +
            </button>
            <button type="button" onClick={() => (zoom === 0 ? setWelt(true) : zu(zoom - 1))} aria-label={zoom === 0 ? "Zur Weltkarte" : "Weiter weg"}>
              −
            </button>
          </div>
          {umschalter}
        </div>

        <aside className="karte__tafel" ref={tafel}>
          {standort ? (
            <StandortKarte key={standort.id} s={standort} revision={revision} team={view.team} frei={frei} />
          ) : sitz ? (
            <Sitz key={sitz.id} s={sitz} revision={revision} frei={frei} />
          ) : view.yacht && gewaehlt("yacht") ? (
            <article className="ort">
              <header>
                <h2>{view.yacht.name}</h2>
                <p>{view.yacht.ort}</p>
              </header>
              <p>{view.yacht.sperre ?? "Bereit zum Auslaufen. Du kannst um Mallorca bleiben oder nach Sardinien und Monaco fahren."}</p>
              <div className="ort__tun">
                <Link className={view.yacht.sperre ? "btn" : "btn btn--primary"} href="/toern">
                  Wochenende an Bord
                </Link>
              </div>
            </article>
          ) : liste.length > 0 ? (
            <Auswahl ids={liste} view={view} revision={revision} zeige={(p) => zu(ZOOM.length - 1, p)} oeffne={setOffen} />
          ) : (
            <article className="ort">
              <header>
                <h2>{rufe.length + luxRufe.length + view.vorschlaege.length > 0 ? "Hier wirst du gebraucht" : "Alles ruhig"}</h2>
                <p>Im hellen Kreis kostet ein Termin keinen Reisetag: {view.regionKm} km um dein Zuhause.</p>
              </header>
              <ul className="ort__liste">
                {rufe.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => setWahl([s.id])}>
                      <b>
                        {ANLASS[s.anlass!.art]} in {s.ort}
                      </b>
                      <small>{s.firma}, nur in diesem Monat</small>
                    </button>
                  </li>
                ))}
                {luxRufe.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => setWahl([s.id])}>
                      <b>{s.anlass ? (s.anlass.art === "pruefung" ? "Steuerprüfung in Luxemburg" : "Versammlung in Luxemburg") : "Luxemburg ist nur ein Briefkasten"}</b>
                      <small>{s.anlass ? `${s.name}, nur in diesem Monat` : `${s.name} spart so keine Steuern`}</small>
                    </button>
                  </li>
                ))}
                {view.vorschlaege.map((v) => (
                  <li key={v.id}>
                    <button type="button" aria-pressed={offen === v.id} onClick={() => setOffen(v.id)}>
                      <b>{v.firma.name} will ins Ausland</b>
                      <small>Du entscheidest, der Vorschlag gilt noch {v.noch === 1 ? "diesen Monat" : `${v.noch} Monate`}</small>
                    </button>
                  </li>
                ))}
              </ul>
              {view.standorte.length + view.vorschlaege.length === 0 && (
                <p className="ort__hinweis">
                  Ab {eur(view.schwelle)} Umsatz im Monat kann eine deiner Firmen in ein anderes Land gehen. Sie fragt dich dann von selbst, oder du tippst sie an und gibst eine Prüfung in Auftrag.
                </p>
              )}
            </article>
          )}
          <Orte
            view={view}
            wahl={wahl}
            onOrt={(id, p) => {
              hin(id, p);
              tafel.current?.scrollTo({ top: 0 });
            }}
          />
        </aside>
      </div>
      {vorschlag && (
        <Entscheidung
          key={vorschlag.id}
          v={vorschlag}
          stadt={stadt && vorschlag.staedte.some((c) => c.id === stadt) ? stadt : null}
          onStadt={setStadt}
          revision={revision}
          onFertig={() => {
            setOffen(null);
            setWahl([]);
          }}
        />
      )}
    </>
  );
}

/** Verbindung zwischen Zentrale und Standort, leicht gebogen. */
function Bogen({ von, nach, aktiv, plan, see }: { von: { x: number; y: number }; nach: { x: number; y: number }; aktiv?: boolean; plan?: boolean; see?: boolean }) {
  const [a, b, c, d] = [von.x * 10, von.y * 10, nach.x * 10, nach.y * 10];
  const hoch = Math.hypot(c - a, d - b) * 0.22;
  return <path d={`M${a} ${b}Q${(a + c) / 2} ${(b + d) / 2 - hoch} ${c} ${d}`} className={`karte__bogen${aktiv ? " ist-an" : ""}${plan ? " ist-plan" : ""}${see ? " ist-see" : ""}`} vectorEffect="non-scaling-stroke" />;
}

function Auswahl({ ids, view, revision, zeige, oeffne }: { ids: string[]; view: KarteView; revision: number; zeige: (p: { x: number; y: number }) => void; oeffne: (id: string) => void }) {
  const haeuser = view.haeuser.filter((h) => ids.includes(h.id));
  const firmen = view.firmen.filter((f) => ids.includes(f.id));
  const eins = firmen.length + haeuser.length === 1;
  const erster = haeuser[0] ?? firmen[0];
  if (!erster) return null;
  return (
    <article className="ort">
      <header>
        <h2>{eins ? erster.name : `${firmen.length + haeuser.length} Orte nah beieinander`}</h2>
        {eins ? (
          <p>
            {erster.ort}, {reise(erster.km)}
          </p>
        ) : (
          <button type="button" className="ort__leise" onClick={() => zeige(erster)}>
            Näher heran
          </button>
        )}
      </header>
      {haeuser.map((h) => (
        <div key={h.id} className="ort__eintrag">
          {!eins && <b>{h.name}</b>}
          <p>{h.wohnt ? `Hier wohnst du. Termine im Umkreis von ${view.regionKm} km kosten keinen Reisetag.` : `${eins ? "" : `${h.ort}, ${reise(h.km)}. `}Ziehst du hierher um, liegen Termine in dieser Gegend vor der Tür.`}</p>
          <Link className="btn btn--sm" href="/wohnen">
            {h.wohnt ? "Zu deinen Häusern" : "Umziehen"}
          </Link>
        </div>
      ))}
      {firmen.map((f) => {
        const v = view.vorschlaege.find((x) => x.firmaId === f.id);
        return (
          <div key={f.id} className="ort__eintrag">
            {!eins && <b>{f.name}</b>}
            <p>
              {!eins && `${f.ort}, ${reise(f.km)}. `}
              {eur(f.umsatz)} Umsatz im Monat, du hältst {f.anteil.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %.
            </p>
            <div className="ort__tun">
              {v ? (
                <button type="button" className="btn btn--sm btn--primary" onClick={() => oeffne(v.id)}>
                  Vorschlag ansehen
                </button>
              ) : (
                !f.blocker && (
                  <ActionButton action={{ type: "standort", move: "pruefen", startupId: f.id }} revision={revision} days={1} size="sm" variant="primary">
                    Ausland prüfen lassen
                  </ActionButton>
                )
              )}
              <Link className="btn btn--sm" href={`/firma/${f.id}`}>
                Zur Firma
              </Link>
            </div>
            {f.blocker && !v && <small className="ort__grund">Ausland: {f.blocker}</small>}
          </div>
        );
      })}
    </article>
  );
}
