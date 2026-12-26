"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { eur } from "@/components/game/format";
import { useFreiePlaetze } from "./freie-plaetze";
import { SKYLINE } from "@/lib/stadt-skyline";
import { STADT_BILD } from "@/lib/stadt-orte";
import type { StadtPin, StadtTermin, StadtView } from "@/lib/stadt-view";

const ZEICHEN: Record<StadtPin["art"], string> = { firma: "", standort: "", immobilie: "€", hotel: "H", haus: "⌂", bau: "▲", fertig: "★", termin: "!" };

/** Nadeln, die beim aktuellen Zoom übereinanderlägen, werden zu einem Punkt. */
function buendeln(pins: StadtPin[], breite: number): StadtPin[][] {
  const hoehe = (breite * STADT_BILD.h) / STADT_BILD.b;
  const g: StadtPin[][] = [];
  for (const p of pins) {
    const nah = g.find(([q]) => Math.hypot(((q!.x - p.x) * breite) / 100, ((q!.y - p.y) * hoehe) / 100) < 46);
    if (nah) nah.push(p);
    else g.push([p]);
  }
  return g;
}

function Termin({ t, frei }: { t: StadtTermin; frei: number }) {
  const zuWenig = t.tage > frei;
  return (
    <div className="ort__anlass" data-ruhig={!t.dringend || undefined}>
      <b>{t.titel}</b>
      <p>{t.bringt}</p>
      <div className="ort__tun">
        <Link className="btn btn--primary" href={t.href}>
          <span>Ansehen</span>
          {t.tage > 0 && <span className="btn__days">{t.tage === 1 ? "1 Tag" : `${t.tage} Tage`}</span>}
        </Link>
        <Link className="btn" href="/kalender">
          In die Route
        </Link>
      </div>
      {(zuWenig || t.ohne) && <small className="ort__grund">{zuWenig ? `Dafür fehlen dir diesen Monat ${t.tage - frei} Tage.${t.ohne ? ` Ohne Reise: ${t.ohne}` : ""}` : `Ohne Reise: ${t.ohne}`}</small>}
    </div>
  );
}

function Tafel({ pins, view, zurueck }: { pins: StadtPin[]; view: StadtView; zurueck: () => void }) {
  return (
    <article className="ort">
      <button type="button" className="ort__leise stadt__alle" onClick={zurueck}>
        ‹ Alles in {view.name}
      </button>
      {pins.map((p) => (
        <div key={p.id} className="ort__eintrag stadt__eintrag">
          <header>
            <h2>{p.name}</h2>
            <p>
              {p.adresse}
              {p.rand ? ", außerhalb des Bildes" : ""}. {p.was}
            </p>
          </header>
          {p.zahlen.length > 0 && (
            <dl>
              {p.zahlen.map(([a, b]) => (
                <div key={a}>
                  <dt>{a}</dt>
                  <dd>{b}</dd>
                </div>
              ))}
            </dl>
          )}
          {p.termine.map((t) => (
            <Termin key={t.id} t={t} frei={view.frei} />
          ))}
          {p.art !== "termin" && (
            <Link className={p.termine.length > 0 ? "btn" : "btn btn--primary"} href={p.href}>
              {p.knopf}
            </Link>
          )}
        </div>
      ))}
    </article>
  );
}

/** Eine Stadt von oben, gebaut aus echten Kartendaten. Was dir gehört, leuchtet an seiner Adresse. */
export function Stadt({ view }: { view: StadtView }) {
  const [wahl, setWahl] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [breite, setBreite] = useState(1100);
  const feld = useRef<HTMLDivElement>(null);
  const tafel = useRef<HTMLElement>(null);
  // Der erste Blick geht dorthin, wo dir etwas gehört.
  const im = view.pins.filter((p) => !p.rand);
  const mitte = useRef(im.length > 0 ? { x: im.reduce((n, p) => n + p.x, 0) / im.length, y: im.reduce((n, p) => n + p.y, 0) / im.length } : { x: 50, y: 52 });
  const oben = useRef(im.length > 0 ? Math.min(...im.map((p) => p.y)) : 100);
  const zug = useRef<{ x: number; y: number; l: number; t: number } | null>(null);

  const ausrichten = () => {
    const f = feld.current;
    if (!f) return;
    f.scrollLeft = (mitte.current.x / 100) * f.scrollWidth - f.clientWidth / 2;
    const t = (mitte.current.y / 100) * f.scrollHeight - f.clientHeight / 2;
    // Auf dem Handy ist das Bild höher als das Feld: Die oberste Nadel samt Schild bleibt zu sehen.
    f.scrollTop = zoom === 1 ? Math.min(t, (oben.current / 100) * f.scrollHeight - 84) : t;
  };
  useLayoutEffect(ausrichten, [zoom, breite]);
  useLayoutEffect(() => {
    const f = feld.current;
    if (!f) return;
    // Das Bild füllt den Rahmen immer ganz, auch wenn er höher ist als breit.
    const messen = () => setBreite(Math.max(f.clientWidth, (f.clientHeight * STADT_BILD.b) / STADT_BILD.h));
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(f);
    return () => ro.disconnect();
  }, []);

  useFreiePlaetze(feld);
  const zu = (z: number, p?: { x: number; y: number }) => {
    const f = feld.current;
    if (p) mitte.current = p;
    else if (f) mitte.current = { x: ((f.scrollLeft + f.clientWidth / 2) / f.scrollWidth) * 100, y: ((f.scrollTop + f.clientHeight / 2) / f.scrollHeight) * 100 };
    if (z === zoom) ausrichten();
    else setZoom(z);
  };
  const waehle = (pins: StadtPin[]) => {
    setWahl(pins.map((p) => p.id));
    tafel.current?.scrollTo({ top: 0 });
  };
  const bau = view.skyline ? SKYLINE[view.id]?.[view.skyline] : undefined;
  const gewaehlt = view.pins.filter((p) => wahl.includes(p.id));
  const rufe = view.pins.filter((p) => p.termine.some((t) => t.dringend) || (p.art === "bau" && p.licht === "red"));
  const rest = view.pins.filter((p) => !rufe.includes(p)).sort((a, b) => b.wert - a.wert);

  return (
    <div className="karte stadt">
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
          <div className="stadt__blatt" style={{ width: breite * zoom, aspectRatio: `${STADT_BILD.b} / ${STADT_BILD.h}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- das Bild ist schon passend gerechnet und wird beim Zoomen in voller Schärfe gebraucht */}
            <img src={`/welt/stadt/${view.id}${view.abend ? "-abend" : ""}.webp`} alt={`${view.name} von oben: ${view.text}`} draggable={false} />
            {bau && (
              // eslint-disable-next-line @next/next/no-img-element -- Ausschnitt desselben Bilds, liegt genau darüber
              <img className="stadt__bau" src={`/welt/stadt/${view.id}-${view.skyline}${view.abend ? "-abend" : ""}.webp`} alt={view.skyline === "baustelle" ? "Deine Baustelle" : "Dein eigener Bau"} style={{ left: `${bau[0]}%`, top: `${bau[1]}%`, width: `${bau[2]}%`, height: `${bau[3]}%` }} draggable={false} />
            )}
            {buendeln(view.pins, breite * zoom).map((g) => {
              const p = g[0]!;
              const viele = g.length > 1;
              const ruf = g.some((q) => rufe.includes(q));
              const an = g.some((q) => wahl.includes(q.id));
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`nadel nadel--ort${ruf ? " ist-ruf" : ""}${an ? " ist-an" : ""}`}
                  data-art={viele ? "viele" : p.art}
                  data-licht={viele ? undefined : p.licht || undefined}
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                  aria-pressed={an}
                  aria-label={viele ? `${g.length} Orte: ${g.map((q) => q.name).join(", ")}` : p.name}
                  onClick={() => waehle(g)}
                >
                  <i>{ruf ? "!" : viele ? g.length : ZEICHEN[p.art]}</i>
                  <span>{viele ? `${g.length} Orte` : p.name}</span>
                </button>
              );
            })}
          </div>
        </div>
        <Link className="stadt__zurueck" href="/karte">
          ‹ Europa
        </Link>
        <div className="karte__zoom" role="group" aria-label="Stadt vergrößern">
          <button type="button" onClick={() => zu(Math.min(2.4, zoom + 0.7))} disabled={zoom >= 2.4} aria-label="Näher">
            +
          </button>
          {zoom > 1 ? (
            <button type="button" onClick={() => zu(Math.max(1, zoom - 0.7))} aria-label="Weiter weg">
              −
            </button>
          ) : (
            <Link href="/karte" aria-label="Zurück zur Karte">
              −
            </Link>
          )}
        </div>
      </div>

      <aside className="karte__tafel" ref={tafel}>
        {gewaehlt.length > 0 ? (
          <Tafel pins={gewaehlt} view={view} zurueck={() => setWahl([])} />
        ) : (
          <article className="ort">
            <header>
              <h2>{view.pins.length === 0 ? "Hier gehört dir noch nichts" : view.wert > 0 ? `${eur(view.wert)} in ${view.name}` : `${view.pins.length} ${view.pins.length === 1 ? "Ort" : "Orte"} in ${view.name}`}</h2>
              <p>
                {view.km === 0 ? "Hier wohnst du." : `${view.km.toLocaleString("de-DE")} km von zuhause.`}
                {view.pins.length === 0 ? " Kaufst du hier eine Firma oder ein Haus, siehst du es an seiner Adresse." : ""}
              </p>
            </header>
            {rufe.length > 0 && (
              <section className="orte stadt__rufe">
                <h3>Hier wirst du gebraucht</h3>
                <Liste pins={rufe} onWahl={(p) => (waehle([p]), zu(zoom, p))} />
              </section>
            )}
            {rest.length > 0 && (
              <section className="orte">
                <h3>
                  Deine Orte <small>{rest.length}</small>
                </h3>
                <Liste pins={rest} onWahl={(p) => (waehle([p]), zu(zoom, p))} />
              </section>
            )}
          </article>
        )}
        {view.nah.length > 0 && (
          <section className="orte">
            <h3>Passt auf dieselbe Reise</h3>
            <ul>
              {view.nah.map((n) => (
                <li key={n.ort + n.titel}>
                  <Link className="stadt__nah" href={n.href}>
                    <span>
                      <b>{n.titel}</b>
                      <small>
                        {n.ort}, {n.km.toLocaleString("de-DE")} km weiter
                      </small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link className="btn btn--sm" href="/kalender">
              Route planen
            </Link>
          </section>
        )}
        <section className="orte">
          <h3>Andere Städte</h3>
          <div className="stadt__andere">
            {view.andere.map((a) => (
              <Link key={a.id} href={`/karte?stadt=${a.id}`}>
                {a.name}
                {a.zahl > 0 && <small>{a.zahl}</small>}
              </Link>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}

function Liste({ pins, onWahl }: { pins: StadtPin[]; onWahl: (p: StadtPin) => void }) {
  return (
    <ul>
      {pins.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onWahl(p)}>
            <i data-art={p.art} data-licht={p.licht || undefined} aria-hidden="true">
              {ZEICHEN[p.art]}
            </i>
            <span>
              <b>{p.name}</b>
              <small>
                {p.adresse}, {p.was}
              </small>
            </span>
            <em>{p.wert > 0 ? eur(p.wert) : ""}</em>
          </button>
        </li>
      ))}
    </ul>
  );
}
