"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import type { HaltView, RoutePunkt, RouteView } from "@/lib/route-view";

// Der Monat als Reise: links die Karte mit der Runde, rechts die Termine, die du darauf legst.

const tage = (n: number) => (n === 0 ? "kein Tag" : n === 1 ? "1 Tag" : `${n} Tage`);
const reisetage = (n: number) => (n === 0 ? "ohne Reisetag" : n === 1 ? "1 Reisetag" : `${n} Reisetage`);
const km = (n: number) => `${n.toLocaleString("de-DE")} km`;

/** Ausschnitt der Karte, der alle Punkte mit Rand zeigt. */
function ausschnitt(punkte: RoutePunkt[]) {
  const xs = punkte.map((p) => p.x);
  const ys = punkte.map((p) => p.y);
  const seite = Math.min(100, Math.max(26, (Math.max(...xs) - Math.min(...xs)) * 1.45, (Math.max(...ys) - Math.min(...ys)) * 1.5));
  const start = (min: number, max: number) => Math.min(100 - seite, Math.max(0, (min + max) / 2 - seite / 2));
  return { x: start(Math.min(...xs), Math.max(...xs)), y: start(Math.min(...ys), Math.max(...ys)), s: 100 / seite };
}

type Seite = "unten" | "oben" | "rechts" | "links";
type Kasten = { l: number; r: number; o: number; u: number };

/** Setzt jedes Schild dorthin, wo es weder ein anderes noch einen Punkt verdeckt. Findet sich kein Platz, bleibt nur der Punkt. */
function schilder(lagen: (RoutePunkt & { x: number; y: number })[], breite: number): Map<string, Seite> {
  const hoehe = breite / 1.3;
  const belegt: Kasten[] = lagen.map((p) => {
    const r = p.nr === null ? 9 : 15;
    const x = (p.x / 100) * breite;
    const y = (p.y / 100) * hoehe;
    return { l: x - r, r: x + r, o: y - r, u: y + r };
  });
  const aus = new Map<string, Seite>();
  const reihe = [...lagen].sort((p, q) => Number(p.nr === null) - Number(q.nr === null) || (p.nr ?? 0) - (q.nr ?? 0));
  for (const p of reihe) {
    const x = (p.x / 100) * breite;
    const y = (p.y / 100) * hoehe;
    const w = p.ort.length * 7.6 + 20;
    const ab = p.nr === null ? 12 : 18;
    const eigen = belegt[lagen.indexOf(p)]!;
    const kasten: Record<Seite, Kasten> = {
      unten: { l: x - w / 2, r: x + w / 2, o: y + ab, u: y + ab + 24 },
      oben: { l: x - w / 2, r: x + w / 2, o: y - ab - 24, u: y - ab },
      rechts: { l: x + ab, r: x + ab + w, o: y - 12, u: y + 12 },
      links: { l: x - ab - w, r: x - ab, o: y - 12, u: y + 12 },
    };
    const frei = (["unten", "oben", "rechts", "links"] as const).find((s) => {
      const k = kasten[s];
      return k.l > 2 && k.r < breite - 2 && k.o > 2 && k.u < hoehe - 2 && !belegt.some((q) => q !== eigen && k.l < q.r && k.r > q.l && k.o < q.u && k.u > q.o);
    });
    if (!frei) continue;
    aus.set(p.ort, frei);
    belegt.push(kasten[frei]);
  }
  return aus;
}

function Karte({ v }: { v: RouteView }) {
  const feld = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(560);
  useEffect(() => {
    const f = feld.current;
    if (!f) return;
    const ro = new ResizeObserver(() => setBreite(f.clientWidth || 560));
    ro.observe(f);
    return () => ro.disconnect();
  }, []);
  const a = ausschnitt(v.punkte);
  const px = (p: { x: number; y: number }) => ({ x: (p.x - a.x) * a.s, y: (p.y - a.y) * a.s });
  const lagen = v.punkte.map((p) => ({ ...p, ...px(p) }));
  const seiten = schilder(lagen, breite);
  return (
    <div className="route__karte" ref={feld}>
      <div className="route__blatt" style={{ width: `${a.s * 100}%`, left: `${-a.x * a.s}%`, top: `${-a.y * a.s}%` }} aria-hidden="true" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline
          points={v.linie
            .map(px)
            .map((p) => `${p.x},${p.y}`)
            .join(" ")}
        />
      </svg>
      {lagen.map((p) => (
        <span
          key={p.nr === 0 ? "heim" : p.ort}
          title={p.ort}
          className={`route__punkt${p.nr === 0 ? " ist-heim" : p.nr === null ? " ist-frei" : ""}${p.war && p.nr ? " war-da" : ""}`}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
        >
          <i>{p.nr === 0 ? "⌂" : (p.nr ?? "")}</i>
          {seiten.has(p.ort) && <b className={`ist-${seiten.get(p.ort)}`}>{p.ort}</b>}
        </span>
      ))}
    </div>
  );
}

function Zeile({ h, v, revision, legen, pending }: { h: HaltView; v: RouteView; revision: number; legen: (h: HaltView) => void; pending: boolean }) {
  return (
    <li className={h.geplant ? "halt ist-geplant" : "halt"}>
      <div className="halt__kopf">
        <b>{h.titel}</b>
        <span>
          {h.ort}, {km(h.km)}
        </span>
      </div>
      <p>
        {h.wer} · {h.tage === 0 ? "am selben Tag" : tage(h.tage)} ·{" "}
        {h.strecke ? <strong>Ab {h.strecke.von} {eur(h.strecke.kosten)}</strong> : `Hin und zurück ${eur(h.allein.kosten)}${h.allein.tage > 0 ? `, ${reisetage(h.allein.tage)}` : ""}`}
      </p>
      <p className="halt__bringt">{h.bringt}</p>
      <div className="halt__tun">
        <button type="button" className={h.geplant ? "btn btn--sm btn--primary" : "btn btn--sm"} aria-pressed={h.geplant} disabled={pending} onClick={() => legen(h)}>
          {h.geplant ? "Auf der Route" : "Auf die Route"}
        </button>
        <Link className="btn btn--sm btn--ghost" href={h.href}>
          {h.geplant ? "Los geht’s" : "Ansehen"}
        </Link>
        {h.video ? (
          <ActionButton action={{ type: "gig", gigId: h.video.gigId, travel: "video" }} revision={revision} size="sm" variant="ghost" disabled={v.frei < h.tage}>
            Per Video, {eur(h.video.honorar)}
          </ActionButton>
        ) : (
          <span className="halt__ohne">{h.ohne ? `Ohne Reise: ${h.ohne}` : "Geht nur vor Ort"}</span>
        )}
      </div>
    </li>
  );
}

function Kurz({ titel, halte }: { titel: string; halte: HaltView[] }) {
  if (halte.length === 0) return null;
  return (
    <div className="route__kurz">
      <h3>{titel}</h3>
      <ul>
        {halte.map((h) => (
          <li key={h.id}>
            <Link href={h.href}>
              <b>{h.titel}</b>
              <span>
                {h.ort} · {h.tage === 0 ? "am selben Tag" : tage(h.tage)}
                {h.allein.tage > 0 ? ` · ${reisetage(h.allein.tage)}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Route({ v, revision, children }: { v: RouteView; revision: number; /** Steht unter der Karte. */ children?: React.ReactNode }) {
  const { play, pending, error } = usePlay(revision);
  const geplant = v.weit.filter((h) => h.geplant).map((h) => h.id);
  const legen = (h: HaltView) => play({ type: "route", move: "plan", ids: h.geplant ? geplant.filter((x) => x !== h.id) : [...geplant, h.id] });
  const wichtig = v.weit.filter((h) => h.dringend || h.geplant || h.art === "auftrag");
  const moeglich = v.weit.filter((h) => !wichtig.includes(h));
  const r = v.reise;
  const zeile = (h: HaltView) => <Zeile key={h.id} h={h} v={v} revision={revision} legen={legen} pending={pending} />;
  return (
    <section className="route" aria-labelledby="route-h">
      <div className="route__spalte">
        <div className="route__links">
          <Karte v={v} />
          <div className="route__summe" role="status">
            {r ? (
              <>
                <h2 id="route-h">{[v.heim, ...r.orte, "zurück"].join(" › ")}</h2>
                <dl>
                  <div>
                    <dt>Strecke</dt>
                    <dd>{km(r.km)}</dd>
                  </div>
                  <div>
                    <dt>Reisetage</dt>
                    <dd>
                      {r.tage}
                      {r.allein.tage > r.tage && <small> statt {r.allein.tage}</small>}
                    </dd>
                  </div>
                  <div>
                    <dt>Mit Heimweg</dt>
                    <dd>
                      {eur(r.kosten)}
                      {r.allein.kosten > r.kosten && <small> statt {eur(r.allein.kosten)}</small>}
                    </dd>
                  </div>
                </dl>
                <p>
                  {r.unterwegs
                    ? `Du bist in ${v.hier}. Von dort geht es weiter, der Heimweg kostet am Ende ${eur(r.heimweg)}. Lässt du einen Halt aus, zahlst du das Hotel.`
                    : `Jede Strecke zahlst du einzeln: von zuhause zum ersten Halt, dann weiter von Ort zu Ort, am Ende ${eur(r.heimweg)} nach Hause.`}
                </p>
              </>
            ) : (
              <>
                <h2 id="route-h">{v.hier ? `Du bist in ${v.hier}` : v.weit.length === 0 ? "Diesen Monat musst du nicht weg" : "Noch keine Reise geplant"}</h2>
                <p>
                  {v.hier
                    ? "Von hier geht es weiter oder nach Hause. Bleibst du bis zum Monatsende, bringt dich der Heimweg von selbst zurück."
                    : v.weit.length === 0
                    ? "Alles, was ansteht, liegt in deiner Nähe oder geht am Schreibtisch."
                    : `Leg Termine auf eine Route, dann geht es von Ort zu Ort statt jedes Mal nach Hause. ${v.assistenz ? `Bis zu ${v.max} Orte passen auf eine Reise.` : `Allein bekommst du ${v.max} Orte unter einen Hut, mit einer Assistenz sechs.`}`}
                </p>
              </>
            )}
            {v.hier && (
              <Link className="btn btn--sm btn--primary" href="/schreibtisch">
                Weiter oder nach Hause
              </Link>
            )}
            {v.assistenz && v.weit.length > 1 && (
              <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "route", move: "vorschlag" })}>
                Assistenz planen lassen
              </button>
            )}
            {error && (
              <p className="action__error" role="alert">
                {error}
              </p>
            )}
            {v.gefahren.length > 0 && (
              <ul className="route__war">
                {v.gefahren.map((f) => (
                  <li key={f.titel + f.ort}>
                    <span>
                      {f.ort}: {f.titel}
                    </span>
                    <b>{eur(f.kosten)}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {children}
        <Kurz titel="In deiner Nähe, ohne Reisetag" halte={v.nah} />
        <Kurz titel="Eigene Flugreise" halte={v.fern} />
      </div>
      <div className="route__rechts">
        {wichtig.length > 0 && <ul className="halte">{wichtig.map(zeile)}</ul>}
        {moeglich.length > 0 && (
          <details className="route__mehr" open={wichtig.length === 0}>
            <summary>
              Könntest du mitnehmen <span>{moeglich.length}</span>
            </summary>
            <ul className="halte">{moeglich.map(zeile)}</ul>
          </details>
        )}
        {v.weit.length + v.nah.length + v.fern.length === 0 && <p className="muted">Kein offener Termin mehr. Zeit für die Dinge am Schreibtisch.</p>}
      </div>
    </section>
  );
}
