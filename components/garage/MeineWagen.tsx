"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { Aufstellung } from "@/components/welt/Aufstellung";
import { kulisse } from "@/lib/aufstellung";
import { LackWahl } from "./LackWahl";
import { inFarbe, type Lack } from "@/lib/game/lack";
import type { FuhrparkView } from "@/lib/fuhrpark-view";

type Wagen = FuhrparkView["wagen"][number];

/** Deine Halle: Du wischst durch die Wagen, rechts steht, was der vor dir kostet, kann und wo er steht. */
export function MeineWagen({ v, revision }: { v: FuhrparkView; revision: number }) {
  const start = Math.max(0, v.wagen.findIndex((w) => w.wahl));
  const [aktiv, setAktiv] = useState(start);
  // Die angetippte Farbe zeigt das große Bild sofort, noch bevor du bezahlst.
  const [probe, setProbe] = useState<Lack | null>(null);
  const band = useRef<HTMLUListElement>(null);
  // Das Bild muss zum Datenblatt passen: Beim Öffnen steht das Band auf dem Wagen, mit dem du fährst.
  useLayoutEffect(() => {
    if (band.current) band.current.scrollLeft = start * band.current.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Öffnen, danach blätterst du selbst
  }, []);
  const i = Math.min(aktiv, v.wagen.length - 1);
  const w = v.wagen[i]!;
  const zu = (n: number) => {
    const ziel = Math.max(0, Math.min(v.wagen.length - 1, n));
    band.current?.children[ziel]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    setAktiv(ziel);
    setProbe(null);
  };
  return (
    <section className="card fuhr" aria-label="Deine Wagen">
      <div className="fuhr__buehne">
        <ul
          ref={band}
          className="fuhr__band"
          tabIndex={0}
          aria-label="Wagen durchblättern"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              zu(i + (e.key === "ArrowRight" ? 1 : -1));
            }
          }}
          onScroll={(e) => {
            const b = e.currentTarget;
            const n = Math.round(b.scrollLeft / Math.max(1, b.clientWidth));
            if (n !== aktiv) {
              setAktiv(n);
              setProbe(null);
            }
          }}
        >
          {v.wagen.map((x) => (
            <li key={x.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
              <img src={`/boardroom/${x.id === w.id && probe ? inFarbe(x, probe) : x.bild}.webp`} alt={x.name} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
        {v.wagen.length > 1 && (
          <div className="fuhr__blaettern">
            <button type="button" onClick={() => zu(i - 1)} disabled={i === 0} aria-label="Voriger Wagen">
              ‹
            </button>
            <span>
              {i + 1} von {v.wagen.length}
            </span>
            <button type="button" onClick={() => zu(i + 1)} disabled={i === v.wagen.length - 1} aria-label="Nächster Wagen">
              ›
            </button>
          </div>
        )}
        {!w.team && <Standort key={w.id + w.ort} w={w} v={v} revision={revision} />}
        <div className="fuhr__fuss">
          <a href="#standorte">Wo deine Wagen stehen</a>
          <Link href="/schreibtisch?raum=garage">In die Garage gehen</Link>
        </div>
      </div>
      <Datenblatt key={w.id} w={w} v={v} revision={revision} onFarbe={setProbe} />
    </section>
  );
}

/** Umstellen in zwei Schritten: Ort wählen, Preis sehen, bringen lassen. */
function Standort({ w, v, revision }: { w: Wagen; v: FuhrparkView; revision: number }) {
  const id = useId();
  const [nach, setNach] = useState<string>(w.ort);
  const ort = v.orte.find((o) => o.id === nach);
  const kosten = w.wege.find((x) => x.id === nach)?.kosten ?? 0;
  return (
    <div className="fuhr__team fuhr__ort">
      <label htmlFor={id}>Standort</label>
      <select id={id} value={nach} onChange={(e) => setNach(e.target.value)}>
        {v.orte.map((o) => (
          <option key={o.id} value={o.id} disabled={o.frei !== null && o.frei <= 0 && o.id !== w.ort}>
            {o.name}, {o.ort}
            {o.frei !== null && o.frei <= 0 && o.id !== w.ort ? " (voll)" : ""}
          </option>
        ))}
      </select>
      {ort && nach !== w.ort && (
        <>
          <ActionButton action={{ type: "fuhrpark", move: "stellen", id: w.id, nach: ort.id }} revision={revision} size="sm" variant="primary" disabled={v.konto < kosten}>
            Dorthin bringen lassen{kosten > 0 ? `, ${eur(kosten)}` : ", kostenlos"}
          </ActionButton>
          <small className="muted">
            {v.konto < kosten ? `Auf deinem Privatkonto fehlen ${eur(kosten - v.konto)}.` : ort.id === "halle" ? `Die Halle kostet ${eur(v.halle)} im Monat.` : "Er steht sofort dort bereit."}
          </small>
        </>
      )}
    </div>
  );
}

/** Alle Orte auf einen Blick: Was steht wo, und mit einem Tippen kommt der Rest dazu. */
export function Standorte({ v, revision }: { v: FuhrparkView; revision: number }) {
  // Belegte Orte zuerst, dann leere mit Bild, dann der Rest: So stehen gleich hohe Karten nebeneinander.
  const rang = (o: (typeof v.orte)[number]) => (o.wagen.length > 0 ? 0 : kulisse(o.id) ? 1 : 2);
  const orte = [...v.orte].sort((a, b) => rang(a) - rang(b));
  return (
    <section id="standorte" className="fuhr-orte" aria-labelledby="standorte-titel">
      <h2 id="standorte-titel">Wo deine Wagen stehen</h2>
      <ul>
        {orte.map((o) => (
          <li key={o.id} className={o.wagen.length > 0 ? "card voll" : "card"}>
            <div className="fuhr-orte__kopf">
              <h3>{o.name}</h3>
              <span className="muted small">
                {o.ort}
                {o.hier ? ", hier wohnst du" : ""}
                {o.frei !== null ? `, ${o.frei === 1 ? "1 Platz" : `${o.frei} Plätze`} frei` : `, ${eur(v.halle)} je Wagen im Monat`}
              </span>
            </div>
            {kulisse(o.id) && <Aufstellung ort={o.id} wagen={o.wagen.map((w) => w.feld)} alt={`${o.name}: ${o.wagen.length === 0 ? "leer" : o.wagen.map((w) => w.name).join(", ")}`} />}
            {o.wagen.length > 0 && kulisse(o.id) ? (
              <p>{o.wagen.map((w) => w.name).join(", ")}</p>
            ) : o.wagen.length > 0 ? (
              <ul className="fuhr-orte__wagen">
                {o.wagen.map((w) => (
                  <li key={w.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
                    <img src={`/boardroom/${w.bild}.webp`} alt="" loading="lazy" decoding="async" />
                    <span>{w.name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Hier steht gerade keiner deiner Wagen.</p>
            )}
            {o.alle && (
              <div className="fuhr-orte__tun">
                <ActionButton action={{ type: "fuhrpark", move: "stellen", id: "alle", nach: o.id }} revision={revision} size="sm" disabled={o.alle.sperre !== null || v.konto < o.alle.kosten}>
                  Alle {o.alle.zahl} übrigen hierher{o.alle.kosten > 0 ? `, ${eur(o.alle.kosten)}` : ""}
                </ActionButton>
                {(o.alle.sperre ?? (v.konto < o.alle.kosten ? `Privat fehlen ${eur(o.alle.kosten - v.konto)}` : null)) && (
                  <small className="muted">{o.alle.sperre ?? `Privat fehlen ${eur(o.alle.kosten - v.konto)}`}</small>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Datenblatt({ w, v, revision, onFarbe }: { w: Wagen; v: FuhrparkView; revision: number; onFarbe: (lack: Lack) => void }) {
  const id = useId();
  const { play, pending, error } = usePlay(revision);
  const gewinn = w.jahr.summe < 0;
  return (
    <div className="fuhr__blatt">
      <div>
        <h2>{w.name}</h2>
        <p className="muted small">
          {w.wo} · {w.km.toLocaleString("de-DE")} km
        </p>
      </div>
      <dl className="fuhr__zahlen">
        <div>
          <dt>Heute wert</dt>
          <dd>{eur(w.wert)}</dd>
          <dd className={w.steigt ? "plus" : undefined}>{w.trend}</dd>
        </div>
        <div>
          <dt>{gewinn ? "Bringt dir im Jahr" : "Kostet dich im Jahr"}</dt>
          <dd>{eur(Math.abs(w.jahr.summe))}</dd>
          <dd>
            <span>Unterhalt {eur(w.jahr.unterhalt)}</span>
            <span>Service {eur(w.jahr.service)}</span>
            <span>
              {w.jahr.wert >= 0 ? "Wertzuwachs" : "Wertverlust"} {eur(Math.abs(w.jahr.wert))}
            </span>
          </dd>
        </div>
      </dl>
      <ul className="fuhr__passt">
        {w.gut.map((x) => (
          <li key={x} className="gut">
            Passt: {x}
          </li>
        ))}
        {w.schlecht.map((x) => (
          <li key={x} className="schlecht">
            Schadet: {x}
          </li>
        ))}
      </ul>
      <p className="muted small">
        {w.service.faellig
          ? `Der Service ist fällig und kostet ${eur(w.service.kosten)}. Ohne ihn verliert der Wagen schneller an Wert.`
          : w.service.naechster
            ? `Nächster Service im ${w.service.naechster}.${v.kuemmert ? ` ${v.kuemmert} kümmert sich darum.` : ""}`
            : ""}
      </p>
      <LackWahl id={w.id} lack={w.lack} lacke={w.lacke} kosten={w.lackKosten} revision={revision} onWahl={onFarbe} />
      <div className="fuhr__tun">
        {!w.team && w.wahl === null && (
          <ActionButton action={{ type: "chooseRide", vehicleId: w.id, driven: w.fond && v.fahrer }} revision={revision} size="sm" variant="primary">
            Immer damit fahren
          </ActionButton>
        )}
        {w.wahl !== null && (
          <>
            <span className="schip k-pos">{w.wahl === "fahrer" ? "Damit wirst du gefahren" : "Damit fährst du"}</span>
            <ActionButton action={{ type: "fuhrpark", move: "passend" }} revision={revision} size="sm">
              Lieber je nach Termin
            </ActionButton>
          </>
        )}
        {w.service.faellig && (
          <ActionButton action={{ type: "fuhrpark", move: "service", id: w.id }} revision={revision} size="sm">
            Zum Service, {eur(w.service.kosten)}
          </ActionButton>
        )}
        <ActionButton action={{ type: "sellVehicle", vehicleId: w.id }} revision={revision} size="sm" variant="ghost">
          Verkaufen für {eur(w.wert)}
        </ActionButton>
      </div>
      {v.team.length > 0 && (
        <div className="fuhr__team">
          <label htmlFor={id}>Als Dienstwagen für</label>
          <select id={id} value={w.team ?? ""} disabled={pending} onChange={(e) => play({ type: "fuhrpark", move: "team", id: w.id, wer: e.target.value || null })}>
            <option value="">niemanden, er gehört dir</option>
            {v.team.map((m) => (
              <option key={m.id} value={m.id} disabled={m.hat && m.id !== w.team}>
                {m.name}
                {m.hat && m.id !== w.team ? " (hat schon einen)" : ""}
              </option>
            ))}
          </select>
          <small className="muted">Bringt Vertrauen +10, danach wächst es weiter. Nimmst du ihn weg, sind es −18.</small>
          {error && (
            <span className="action__error" role="alert">
              {error}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
