"use client";

import { useState } from "react";
import type { KreisAction } from "@/lib/game/kreise";
import type { KreiseView } from "@/lib/kreise-view";
import { WELT } from "@/lib/welt";
import { usePlay } from "@/components/game/usePlay";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";
import { KREIS_BILD } from "./kreis-bild";

const miene = (n: number) => (n >= 45 ? 1 : n < 12 ? -1 : 0);

/** Der Abend selbst: wenige Gespräche, mehr Leute. Zuhören, bitten oder zwei miteinander bekannt machen. */
export function KreisAbend({ abend, revision }: { abend: NonNullable<KreiseView["abend"]>; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [wen, setWen] = useState<string | null>(null);
  const [mit, setMit] = useState(false);
  const zug = (a: KreisAction) => play(a, () => setMit(false));
  const g = abend.gaeste.find((x) => x.id === wen);
  const vorbei = abend.zeit <= 0;
  const waehle = (id: string) => {
    if (mit && g && id !== g.id) {
      if (!g.mit.find((m) => m.id === id)?.sperre) zug({ type: "kreis", move: "vorstellen", a: g.id, b: id });
      return;
    }
    setMit(false);
    setWen(wen === id ? null : id);
  };
  return (
    <Vollbild label={abend.titel} onEscape={() => (wen ? setWen(null) : zug({ type: "kreis", move: "gehen" }))}>
      <Szene bild={WELT[KREIS_BILD[abend.kreis]]} fahrt={false} />
      <ul className="crew" data-n={abend.gaeste.length}>
        {abend.gaeste.map((x) => (
          <li key={x.id} className={wen === x.id ? "is-an" : wen && !mit ? "is-aus" : undefined}>
            <button type="button" disabled={pending} aria-pressed={wen === x.id} onClick={() => waehle(x.id)}>
              <Mensch id={x.figur} laune={miene(x.naehe)} className="crew__mensch" privat={abend.kreis === "berlin"} />
              <span className="crew__schild">
                <b>{x.name}</b>
                <i role="img" aria-label={`Nähe ${x.naehe} von 100`}>
                  <u style={{ width: `${x.naehe}%` }} />
                </i>
                <small>{x.sucht ? `Sucht ${x.sucht}` : `Hat ${x.hat}`}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <section className="deckbuch" aria-live="polite">
        <header>
          <b>{abend.titel}</b>
          <span role="img" aria-label={`Noch ${abend.zeit} von ${abend.zeiten} Gesprächen`}>
            {Array.from({ length: abend.zeiten }, (_, i) => (
              <i key={i} className={i < abend.zeiten - abend.zeit ? undefined : "is-frei"} />
            ))}
          </span>
        </header>
        <p>{abend.log.at(-1)}</p>
        {vorbei ? (
          <h2>Es ist spät geworden. Die Ersten holen ihre Mäntel.</h2>
        ) : g ? (
          <>
            <small>
              {g.rolle}. Hat {g.hat}
              {g.sucht ? `, sucht ${g.sucht}` : ""}.
            </small>
            {mit ? (
              <>
                <h2>Wem stellst du {g.name} vor?</h2>
                <div className="tischrede__wahl">
                  {g.mit.map((m) => (
                    <button key={m.id} type="button" disabled={pending || !!m.sperre} onClick={() => waehle(m.id)}>
                      <b>{m.name}</b>
                      <span>{m.sperre ?? (abend.gaeste.find((x) => x.id === m.id)!.sucht ? `Sucht ${abend.gaeste.find((x) => x.id === m.id)!.sucht}` : "Du weißt noch nicht, was sie oder er sucht")}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="tischrede__wahl">
                <button type="button" disabled={pending} onClick={() => zug({ type: "kreis", move: "hoeren", person: g.id })}>
                  <b>Zuhören</b>
                  <span>{g.sucht ? "Ihr kommt euch näher" : "Du erfährst, was die Person sucht"}</span>
                </button>
                <button type="button" disabled={pending || !!g.bitte} onClick={() => zug({ type: "kreis", move: "bitten", person: g.id })}>
                  <b>Um etwas bitten</b>
                  <span>{g.bitte ?? (g.naehe >= 60 ? abend.bringt : "Noch etwas früh, kann schiefgehen")}</span>
                </button>
                <button type="button" disabled={pending || g.mit.length === 0} onClick={() => setMit(true)}>
                  <b>Jemandem vorstellen</b>
                  <span>Hier kostet es keinen Tag</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <h2>Mit wem redest du?</h2>
        )}
        <button type="button" className={vorbei ? "btn btn--primary" : "btn btn--sm"} disabled={pending} onClick={() => zug({ type: "kreis", move: "gehen" })}>
          {vorbei ? "Nach Hause" : "Früher gehen"}
        </button>
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </section>
    </Vollbild>
  );
}
