"use client";

import { useState } from "react";
import type { RouteId } from "@/lib/game/toern";
import type { ToernView } from "@/lib/toern-view";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";

/** Strecke und Gäste. Wer sich nicht verträgt, steht dabei, bevor du ablegst. */
export function Planen({ view, revision }: { view: ToernView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [route, setRoute] = useState<RouteId>(view.routen[0]!.id);
  const [wer, setWer] = useState<string[]>([]);
  const kosten = view.routen.find((r) => r.id === route)!.kosten;
  const krach = view.leute.filter((l) => wer.includes(l.id)).flatMap((l) => l.gegen.filter((g) => wer.includes(g) && l.id < g).map((g) => `${l.name} und ${view.leute.find((x) => x.id === g)!.name}`));
  const waehl = (id: string) => setWer((w) => (w.includes(id) ? w.filter((x) => x !== id) : w.length < view.plaetze ? [...w, id] : w));
  return (
    <section className="toern" aria-label="Wochenende planen">
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
      <img className="toern__yacht" src={`/boardroom/yacht-${view.yacht!.id}.webp`} alt={view.yacht!.name} width={888} height={528} />
      <fieldset disabled={pending || view.sperre !== null}>
        <legend>Wohin?</legend>
        <div className="toern__routen">
          {view.routen.map((r) => (
            <button key={r.id} type="button" aria-pressed={route === r.id} onClick={() => setRoute(r.id)}>
              <b>{r.name}</b>
              <small>{r.weg}</small>
              <span>{r.text}</span>
              <small>
                {eur(r.kosten)}, {r.presse}
              </small>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={pending || view.sperre !== null}>
        <legend>
          Wer kommt mit? <small>{view.plaetze === 3 ? "Drei Gäste" : `Drei bis ${view.plaetze} Gäste`}, {wer.length} gewählt</small>
        </legend>
        <div className="toern__leute">
          {view.leute.map((l) => (
            <button key={l.id} type="button" aria-pressed={wer.includes(l.id)} disabled={l.sperre !== null || (wer.length >= view.plaetze && !wer.includes(l.id))} onClick={() => waehl(l.id)}>
              <b>{l.name}</b>
              <small>
                {l.rolle}, {l.art}
              </small>
              <small>{l.sperre ?? `Wärme ${l.waerme}`}</small>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="toern__los">
        {krach.length > 0 && <p className="toern__krach">{krach.join(", ")}: Die beiden vertragen sich schlecht. Spätestens am zweiten Tag kracht es.</p>}
        <button type="button" className="btn btn--primary" disabled={pending || view.sperre !== null || wer.length < 3} onClick={() => play({ type: "toern", move: "los", route, gaeste: wer }, () => setWer([]))}>
          <span>Leinen los, {eur(kosten)}</span>
          <span className="btn__days">{view.tage} Tage</span>
        </button>
        {view.sperre && <p className="muted">{view.sperre}</p>}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
