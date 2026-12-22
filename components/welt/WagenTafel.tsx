"use client";

import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { PayerBuy } from "@/components/holding/HoldingControls";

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

export function WagenTafel({ wagen: w, hatFahrer, revision }: { wagen: WagenView; hatFahrer: boolean; revision: number }) {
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
