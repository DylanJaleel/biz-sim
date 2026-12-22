"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { PayerBuy } from "@/components/holding/HoldingControls";
import type { Fahrt, FahrtWeg } from "@/lib/schreibtisch";

// Was am Stellplatz steht: dein Wagen mit „selbst fahren“ und „fahren lassen“, sonst das Angebot vom Autohaus.

export interface WagenView {
  id: string;
  name: string;
  text: string;
  bild: string;
  preis: number;
  erloes: number;
  unterhalt: number;
  fahrt: number;
  schnell: boolean;
  eindruck: number;
  /** Hinten sitzt man gut, der Fahrer kann dich fahren. */
  fond: boolean;
  deins: boolean;
  /** Gerade gewählt, und wer am Steuer sitzt. */
  wahl: "selbst" | "fahrer" | null;
  sperre: string | null;
  zahler: { id: string; name: string; cash: number; blocker: string | null; note: string; missing?: number }[] | null;
}

const EINDRUCK = ["unauffällig", "solide", "stark", "der große Auftritt"];

/** Mit diesem Wagen zum Termin: ans Steuer oder nach hinten, bei weiten Zielen über den Flughafen. */
function Losfahren({ wagen: w, hatFahrer, revision, fahrt }: { wagen: WagenView; hatFahrer: boolean; revision: number; fahrt: Fahrt }) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const jet = fahrt.wege.find((x) => x.mode === "jet" && x.sperre === null);
  const [flug, setFlug] = useState(jet !== undefined);
  const selbst = fahrt.wege.find((x) => x.id === w.id);
  const gefahren = w.fond && hatFahrer ? fahrt.wege.find((x) => x.mode === "chauffeur") : undefined;
  const id = useId();
  const los = (weg: FahrtWeg, driven: boolean) =>
    play({ type: "chooseRide", vehicleId: w.id, driven }, () => router.push(`/auftrag/${fahrt.id}?weg=${flug && jet ? jet.id : weg.id}&zu=${driven ? "fahrer" : "selbst"}`));
  const zeile = (weg: FahrtWeg) => (flug && jet ? "bis zum Jet" : `${eur(weg.kosten)}${weg.reisetag ? ", 1 Reisetag" : ""}`);
  return (
    <div className="wagen__los">
      <h3>
        {fahrt.titel}, {fahrt.stadt}
      </h3>
      {jet && (
        <label htmlFor={id} className="wagen__flug">
          <input id={id} type="checkbox" checked={flug} onChange={(e) => setFlug(e.target.checked)} />
          <span>
            <b>Ab Köln/Bonn mit dem Jet</b>
            Flug {eur(jet.kosten)}, kein Reisetag
          </span>
        </label>
      )}
      <div className="welt-tafel__tun">
        {gefahren && (
          <button type="button" className="btn btn--primary" disabled={pending || (!flug && gefahren.sperre !== null)} onClick={() => los(gefahren, true)}>
            Fahren lassen <small>{zeile(gefahren)}</small>
          </button>
        )}
        {selbst && (
          <button type="button" className={gefahren ? "btn" : "btn btn--primary"} disabled={pending || (!flug && selbst.sperre !== null)} onClick={() => los(selbst, false)}>
            Selbst fahren <small>{zeile(selbst)}</small>
          </button>
        )}
      </div>
      {!flug && selbst?.sperre && <p>{selbst.sperre}</p>}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function WagenTafel({ wagen: w, hatFahrer, revision, fahrt }: { wagen: WagenView; hatFahrer: boolean; revision: number; /** Der Termin, zu dem du aufbrichst. */ fahrt?: Fahrt }) {
  if (w.deins && fahrt)
    return (
      <>
        <small>Dein Wagen</small>
        <h2>{w.name}</h2>
        <Losfahren wagen={w} hatFahrer={hatFahrer} revision={revision} fahrt={fahrt} />
      </>
    );
  return (
    <>
      <small>{w.deins ? "Dein Wagen" : "Freier Stellplatz"}</small>
      <h2>{w.name}</h2>
      {!w.deins && (
        // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
        <img className="wagen__bild" src={`/boardroom/${w.bild}.webp`} alt="" />
      )}
      <p>{w.text}</p>
      <dl className="wagen__daten">
        <div>
          <dt>Tempo</dt>
          <dd>{w.schnell ? "spart den Reisetag" : "ein Reisetag"}</dd>
        </div>
        <div>
          <dt>Eindruck</dt>
          <dd>{EINDRUCK[w.eindruck]}</dd>
        </div>
        <div>
          <dt>Im Monat</dt>
          <dd>{eur(w.unterhalt)}</dd>
        </div>
        <div>
          <dt>Pro Fahrt</dt>
          <dd>{eur(w.fahrt)}</dd>
        </div>
      </dl>
      {w.deins ? (
        <>
          <p>
            {w.wahl === "selbst"
              ? "Mit diesem Wagen bist du gerade unterwegs, du fährst selbst."
              : w.wahl === "fahrer"
                ? "Mit diesem Wagen bist du gerade unterwegs, dein Fahrer sitzt am Steuer."
                : "Nimmst du ihn, reist du damit zu deinen Terminen."}
            {w.fond && !hatFahrer && " Fahren lassen kannst du dich, sobald du einen Fahrer hast."}
          </p>
          <div className="welt-tafel__tun">
            {w.wahl !== "selbst" && (
              <ActionButton action={{ type: "chooseRide", vehicleId: w.id, driven: false }} revision={revision} variant={w.fond && hatFahrer ? undefined : "primary"}>
                Selbst fahren
              </ActionButton>
            )}
            {w.fond && hatFahrer && w.wahl !== "fahrer" && (
              <ActionButton action={{ type: "chooseRide", vehicleId: w.id, driven: true }} revision={revision} variant="primary">
                Fahren lassen
              </ActionButton>
            )}
            <ActionButton action={{ type: "sellVehicle", vehicleId: w.id }} revision={revision} variant="ghost">
              Verkaufen für {eur(w.erloes)}
            </ActionButton>
          </div>
        </>
      ) : (
        <>
          <p>
            <b>{eur(w.preis)}</b>
            {w.sperre && ` · ${w.sperre}`}
          </p>
          {w.zahler ? (
            <PayerBuy action={{ type: "buyVehicle", vehicleId: w.id }} payers={w.zahler} revision={revision} label="Kaufen" />
          ) : (
            <div className="welt-tafel__tun">
              <ActionButton action={{ type: "buyVehicle", vehicleId: w.id }} revision={revision} variant="primary" disabled={w.sperre !== null}>
                Kaufen
              </ActionButton>
            </div>
          )}
        </>
      )}
    </>
  );
}
