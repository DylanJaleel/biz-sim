"use client";

import { useState } from "react";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import type { PlanView } from "@/lib/grossreise-view";

/** Was nicht geht, zugeklappt mit Grund: Die Liste bleibt kurz, und nichts verschwindet still. */
function Gesperrt({ was, liste }: { was: [string, string]; liste: { id: string; name: string; sperre: string | null }[] }) {
  const zu = liste.filter((x) => x.sperre);
  if (zu.length === 0) return null;
  return (
    <details className="reisen__zu">
      <summary>
        {zu.length} {was[zu.length === 1 ? 0 : 1]}
      </summary>
      <ul>
        {zu.map((x) => (
          <li key={x.id}>
            <b>{x.name}</b> {x.sperre}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Wohin, für welche Firma, womit und mit wem. Alles auf einer Seite, jede Sperre mit Grund. */
export function Reiseplan({ v, revision }: { v: PlanView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const start = v.ziele.find((z) => z.eingeladen) ?? v.ziele.find((z) => !z.sperre) ?? v.ziele[0]!;
  const [zielId, setZiel] = useState(start.id);
  const ziel = v.ziele.find((z) => z.id === zielId)!;
  const [firmaWahl, setFirma] = useState(v.einladung?.startupId ?? "");
  const firma = ziel.firmen.find((f) => f.id === firmaWahl && !f.sperre) ?? ziel.firmen.find((f) => !f.sperre);
  const [wegWahl, setWeg] = useState("");
  const offen = ziel.wege.filter((w) => !w.sperre);
  const weg = offen.find((w) => w.id === wegWahl) ?? [...offen].sort((a, b) => a.tage - b.tage || a.kosten - b.kosten)[0]!;
  const [mit, setMit] = useState("");
  const kosten = weg.kosten + (ziel.eingeladen || ziel.eigenesHotel ? 0 : v.hotel);
  const [payerWahl, setPayer] = useState("");
  const payer = v.zahler.find((z) => z.id === payerWahl) ?? v.zahler.find((z) => z.id !== "p" && z.cash >= kosten) ?? v.zahler[0]!;
  const fehlt = kosten - payer.cash;
  const zu = v.sperre ?? ziel.sperre ?? (firma ? null : "Keine deiner Firmen passt gerade zu diesem Ziel. Die Gründe stehen in der Liste.");
  return (
    <section className="panel" aria-label="Reise planen">
      {v.einladung && <p className="reisen__einladung">{v.einladung.text}</p>}
      <div className="reisen__ziele" role="group" aria-label="Ziel">
        {v.ziele.map((z) => (
          <button key={z.id} type="button" aria-pressed={z.id === zielId} onClick={() => setZiel(z.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
            <img src={`/welt/ankunft-${z.id}-klein.webp`} alt="" width={640} height={300} />
            <b>{z.name}</b>
            <span>{z.grund}</span>
            <small>
              {z.km.toLocaleString("de-DE")} km, rund {z.stunden} Stunden
            </small>
            <small className={z.sperre ? "is-warn" : z.eingeladen ? "is-gut" : undefined}>{z.sperre ?? (z.eingeladen ? "Du bist eingeladen" : z.kennt)}</small>
          </button>
        ))}
      </div>
      <p className="reisen__bringt">{ziel.bringt}</p>
      <div className="reisen__wahl">
        <fieldset>
          <legend>Für welche Firma?</legend>
          <div className="reisen__liste">
            {ziel.firmen
              .filter((f) => !f.sperre)
              .map((f) => (
                <button key={f.id} type="button" aria-pressed={firma?.id === f.id} onClick={() => setFirma(f.id)}>
                  <b>{f.name}</b>
                  <small>{f.wert} wert</small>
                </button>
              ))}
            <Gesperrt was={["passt hier gerade nicht", "passen hier gerade nicht"]} liste={ziel.firmen} />
            {ziel.firmen.length === 0 && <p className="muted">Dafür brauchst du eine Beteiligung.</p>}
          </div>
          <label className="ruhm__wahl">
            Wer fliegt mit?
            <select value={mit} onChange={(e) => setMit(e.target.value)}>
              <option value="">Niemand</option>
              {v.leute.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}, {l.rolle}
                </option>
              ))}
            </select>
          </label>
          <label className="ruhm__wahl">
            Wer zahlt?
            <select value={payer.id} onChange={(e) => setPayer(e.target.value)}>
              {v.zahler.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}, {eur(z.cash)}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <fieldset>
          <legend>Womit?</legend>
          <div className="reisen__liste">
            {offen.map((w) => (
              <button key={w.id} type="button" aria-pressed={weg.id === w.id} onClick={() => setWeg(w.id)}>
                <b>{w.name}</b>
                <small>
                  {eur(w.kosten)}, {w.tage === 0 ? "kein Reisetag" : w.tage === 1 ? "1 Reisetag" : `${w.tage} Reisetage`}, Schlaf bringt {w.schlaf} Kraft
                </small>
              </button>
            ))}
            <Gesperrt was={["geht gerade nicht", "gehen gerade nicht"]} liste={ziel.wege} />
          </div>
        </fieldset>
      </div>
      <div className="reisen__los">
        <button
          type="button"
          className="btn btn--primary"
          disabled={pending || zu !== null || fehlt > 0}
          onClick={() => firma && play({ type: "grossreise", move: "los", ziel: ziel.id, startupId: firma.id, weg: weg.id, payer: payer.id, ...(mit ? { mit } : {}) })}
        >
          <span>Losfliegen, {eur(kosten)}</span>
          <span className="btn__days">{v.tage + weg.tage} Tage</span>
        </button>
      </div>
      <p className={zu || fehlt > 0 ? "is-warn" : "muted"}>{zu ?? (fehlt > 0 ? `Dort fehlen ${eur(fehlt)}. Wähle einen anderen Weg oder eine andere Kasse.` : ziel.eigenesHotel ? `Du wohnst im eigenen Haus, dem ${ziel.eigenesHotel}, und siehst nebenbei nach dem Rechten.` : ziel.eingeladen ? "Das Hotel zahlen die Gastgeber." : `Darin sind ${eur(v.hotel)} für Hotel und Begleitung vor Ort.`)}</p>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
