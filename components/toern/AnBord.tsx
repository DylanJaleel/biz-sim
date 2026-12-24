"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ToernAction } from "@/lib/game/toern";
import type { AnBordView } from "@/lib/toern-view";
import { WELT } from "@/lib/welt";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";

const miene = (laune: number) => (laune >= 65 ? 1 : laune < 38 ? -1 : 0);

/** Das Achterdeck: Gäste antippen, zuhören, die Richtigen zusammenbringen. */
export function AnBord({ view, revision }: { view: AnBordView; revision: number }) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [wen, setWen] = useState<string | null>(null);
  const [zu, setZu] = useState(false);
  const zug = (a: ToernAction) => play(a);
  const g = view.gaeste.find((x) => x.id === wen);
  const wahlen = (frage: string, wahl: { label: string; text: string }[], a: (i: number) => ToernAction) => (
    <>
      <h2>{frage}</h2>
      <div className="tischrede__wahl">
        {wahl.map((w, i) => (
          <button key={w.label} type="button" disabled={pending} onClick={() => zug(a(i))}>
            <b>{w.label}</b>
            <span>{w.text}</span>
          </button>
        ))}
      </div>
    </>
  );
  if (zu)
    return (
      <p className="toern__weiter">
        <button type="button" className="btn btn--primary" onClick={() => setZu(false)}>
          Zurück an Deck
        </button>
      </p>
    );
  return (
    <Vollbild label={`An Bord, ${view.route}`} onEscape={() => (wen ? setWen(null) : setZu(true))}>
      <Szene bild={WELT.deck} fahrt={false} />
      <ul className="crew" data-n={view.gaeste.length}>
        {view.gaeste.map((x) => (
          <li key={x.id} className={wen === x.id ? "is-an" : wen ? "is-aus" : undefined}>
            <button type="button" disabled={pending || !!view.presse} aria-pressed={wen === x.id} onClick={() => setWen(wen === x.id ? null : x.id)}>
              <Mensch id={x.figur} laune={miene(x.laune)} className="crew__mensch" privat />
              <span className="crew__schild">
                <b>{x.name}</b>
                <i role="img" aria-label={`Laune ${x.laune} von 100`}>
                  <u style={{ width: `${x.laune}%` }} />
                </i>
                <small>{x.anliegen ? (x.anliegen.fertig ? "Erledigt" : "Hat ein Anliegen") : x.bereit ? "Wirkt gesprächig" : "Noch zurückhaltend"}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <section className="deckbuch" aria-live="polite">
        <header>
          <b>{view.wann}</b>
          <span role="img" aria-label={`${view.momente - view.moment} von ${view.momente} Momenten übrig`}>
            {Array.from({ length: view.momente }, (_, i) => (
              <i key={i} className={i < view.moment ? undefined : "is-frei"} />
            ))}
          </span>
        </header>
        <p>{view.log.at(-1)}</p>
        {view.presse ? (
          wahlen(view.presse.frage, view.presse.wahl, (i) => ({ type: "toern", move: "presse", wahl: i }))
        ) : g ? (
          <>
            <small>
              {g.rolle}, {g.art}
            </small>
            {g.anliegen ? (
              <>
                {g.anliegen.fertig ? (
                  <h2>Mit {g.name} ist alles besprochen.</h2>
                ) : g.anliegen.wahl.length > 0 ? (
                  wahlen(g.anliegen.text, g.anliegen.wahl, (i) => ({ type: "toern", move: "anliegen", id: g.id, wahl: i }))
                ) : (
                  <>
                    <h2>{g.anliegen.text}</h2>
                    <p>Vielleicht ist die richtige Person dafür schon an Bord.</p>
                  </>
                )}
              </>
            ) : (
              !view.zuEnde && (
                <div className="tischrede__wahl">
                  <button type="button" disabled={pending} onClick={() => zug({ type: "toern", move: "reden", id: g.id })}>
                    <b>Unter vier Augen reden</b>
                    <span>{g.bereit ? "Du erfährst, was die Person wirklich beschäftigt. 1 Moment" : "Noch zu früh für Offenheit, aber es bricht das Eis: Laune +12. 1 Moment"}</span>
                  </button>
                </div>
              )
            )}
            {!view.zuEnde && (
              <div className="deckbuch__zusammen">
                <span>Zusammenbringen mit</span>
                {view.gaeste
                  .filter((x) => x.id !== g.id)
                  .map((x) => (
                    <button key={x.id} type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "toern", move: "zusammen", a: g.id, b: x.id }, () => setWen(null))}>
                      {x.name}
                      {g.gegen.includes(x.name) && " (verstehen sich schlecht)"}
                    </button>
                  ))}
              </div>
            )}
          </>
        ) : view.zuEnde ? (
          <>
            <h2>Die Yacht liegt wieder im Hafen.</h2>
            <p>Offene Anliegen kannst du noch besprechen. Danach gehen alle von Bord.</p>
            <button type="button" className="btn btn--primary" disabled={pending} onClick={() => play({ type: "toern", move: "ende" }, () => router.refresh())}>
              Alle verabschieden
            </button>
          </>
        ) : view.streit ? (
          wahlen(view.streit.frage, view.streit.wahl, (i) => ({ type: "toern", move: "schlichten", wahl: i }))
        ) : (
          <>
            <p>{view.honorar ? `Du kennst zwei Anliegen, die zusammenpassen. Bring die beiden zusammen: ${eur(view.honorar)} Honorar.` : "Tipp jemanden an, oder unternehmt etwas zusammen."}</p>
            <div className="tischrede__wahl">
              {view.gemeinsam.map((m) => (
                <button key={m.id} type="button" disabled={pending || m.sperre} onClick={() => zug({ type: "toern", move: "alle", was: m.id })}>
                  <b>{m.name}</b>
                  <span>{m.text}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {g && (
          <button type="button" className="btn btn--sm" onClick={() => setWen(null)}>
            Zurück zu allen
          </button>
        )}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </section>
      <button type="button" className="gbtn deck__zu" onClick={() => setZu(true)}>
        Verlassen
      </button>
    </Vollbild>
  );
}
