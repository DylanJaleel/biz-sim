"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { LackWahl } from "./LackWahl";
import type { FuhrparkView } from "@/lib/fuhrpark-view";

type Wagen = FuhrparkView["wagen"][number];

/** Deine Halle: Du wischst durch die Wagen, rechts steht, was der vor dir kostet, kann und wo er steht. */
export function MeineWagen({ v, revision }: { v: FuhrparkView; revision: number }) {
  const start = Math.max(0, v.wagen.findIndex((w) => w.wahl));
  const [aktiv, setAktiv] = useState(start);
  const band = useRef<HTMLUListElement>(null);
  const i = Math.min(aktiv, v.wagen.length - 1);
  const w = v.wagen[i]!;
  const zu = (n: number) => {
    const ziel = Math.max(0, Math.min(v.wagen.length - 1, n));
    band.current?.children[ziel]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    setAktiv(ziel);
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
            if (n !== aktiv) setAktiv(n);
          }}
        >
          {v.wagen.map((x) => (
            <li key={x.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
              <img src={`/boardroom/${x.bild}.webp`} alt={x.name} decoding="async" />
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
        <div className="fuhr__fuss">
          <span>
            {v.platz.name}: {v.platz.frei > 0 ? `${v.platz.frei} von ${v.platz.zahl} Plätzen frei` : "voll belegt"}
          </span>
          <Link href="/schreibtisch?raum=garage">In die Garage gehen</Link>
        </div>
      </div>
      <Datenblatt key={w.id} w={w} v={v} revision={revision} />
    </section>
  );
}

function Datenblatt({ w, v, revision }: { w: Wagen; v: FuhrparkView; revision: number }) {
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
      <LackWahl id={w.id} lack={w.lack} lacke={w.lacke} kosten={w.lackKosten} revision={revision} />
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
        {!w.team && !w.hier && (
          <ActionButton action={{ type: "fuhrpark", move: "holen", id: w.id }} revision={revision} size="sm" disabled={v.platz.frei <= 0}>
            Hierher holen{w.bringen > 0 ? `, ${eur(w.bringen)}` : ""}
          </ActionButton>
        )}
        {!w.team && !w.inHalle && (
          <ActionButton action={{ type: "fuhrpark", move: "halle", id: w.id }} revision={revision} size="sm" variant="ghost">
            In die Halle, {eur(v.halle)} im Monat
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
