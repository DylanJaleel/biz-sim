"use client";

import { useEffect, useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { Mensch } from "@/components/welt/Mensch";
import { Szene } from "@/components/welt/Szene";
import { Vollbild } from "@/components/welt/Vollbild";
import type { GrossreiseAction } from "@/lib/game/grossreise";
import type { UnterwegsView } from "@/lib/grossreise-view";

function Stand({ name, wert, marke, warn }: { name: string; wert: number; marke?: number; warn?: boolean }) {
  return (
    <span className={warn ? "aufreise__stand is-warn" : "aufreise__stand"}>
      <small>
        {name} {wert}
      </small>
      <i role="img" aria-label={`${name} ${wert} von 100`}>
        <u style={{ width: `${wert}%` }} />
        {marke !== undefined && <s style={{ left: `${marke}%` }} />}
      </i>
    </span>
  );
}

/** Die Reise im Vollbild: Kabine, Zwischenfall, drei Treffen, Abschluss. */
export function AufReise({ v, revision }: { v: UnterwegsView; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const [zu, setZu] = useState(false);
  const [oben, setOben] = useState(v.start === null);
  const [gelandet, setGelandet] = useState(false);
  const landung = gelandet ? null : v.ankunft;
  const film = !oben && v.start ? "start" : landung ? "landung" : null;
  useEffect(() => {
    if (!film) return;
    const t = setTimeout(() => (film === "start" ? setOben(true) : setGelandet(true)), film === "start" ? 3400 : 7000);
    return () => clearTimeout(t);
  }, [film]);
  const zug = (a: GrossreiseAction) => play(a);
  const knopf = (key: string, titel: string, text: string | null, a: GrossreiseAction, sperre = false) => (
    <button key={key} type="button" disabled={pending || sperre} onClick={() => zug(a)}>
      <b>{titel}</b>
      {text && <span>{text}</span>}
    </button>
  );
  if (zu)
    return (
      <p className="toern__weiter">
        <button type="button" className="btn btn--primary" onClick={() => setZu(false)}>
          Zurück zur Reise
        </button>
      </p>
    );
  if (!oben && v.start)
    return (
      <Vollbild label={`Abflug nach ${v.ziel}`} onEscape={() => setOben(true)}>
        <Szene key="start" bild={v.start} />
        <div className="reise__leiste">
          <b>Abflug nach {v.ziel}</b>
          <button type="button" className="gbtn" onClick={() => setOben(true)} autoFocus>
            Überspringen
          </button>
        </div>
      </Vollbild>
    );
  if (landung)
    return (
      <Vollbild label={`Landeanflug auf ${v.ziel}`} onEscape={() => setGelandet(true)}>
        <Szene key="landung" bild={landung.bild} />
        <div className="reise__leiste">
          <b>
            Landeanflug auf {v.ziel}, Ortszeit {landung.zeit} Uhr
          </b>
          <button type="button" className="gbtn" onClick={() => setGelandet(true)} autoFocus>
            Weiter
          </button>
        </div>
      </Vollbild>
    );
  const t = v.treffen;
  return (
    <Vollbild label={`Große Reise nach ${v.ziel}`} onEscape={() => setZu(true)}>
      <Szene key={v.bild.img} bild={v.bild} fahrt={false} flug={{ text: `nach ${v.ziel}`, km: v.km }} />
      {t && <Mensch id={t.figur} laune={v.zuletzt && v.zuletzt.plus < 0 ? -1 : v.vertrauen >= 60 ? 1 : 0} />}
      {/* Links sitzt deine Begleitung oder dein Gegenüber: Das Feld steht rechts. */}
      <section className={v.bild.sitz ? "deckbuch aufreise aufreise--rechts aufreise--sitz" : t ? "deckbuch aufreise aufreise--rechts" : "deckbuch aufreise"} aria-live="polite">
        <header>
          <b>{v.schritt}</b>
        </header>
        <div className="aufreise__staende">
          <Stand name="Kraft" wert={v.kraft} warn={v.muede} />
          <Stand name="Vertrauen" wert={v.vertrauen} marke={v.angebotAb} />
        </div>
        {v.zuletzt && (
          <p className="aufreise__zuletzt">
            {v.zuletzt.text}
            {v.zuletzt.plus !== 0 && <b className={v.zuletzt.plus > 0 ? "is-gut" : "is-schlecht"}> Vertrauen {v.zuletzt.plus > 0 ? `+${v.zuletzt.plus}` : `−${-v.zuletzt.plus}`}</b>}
          </p>
        )}
        {v.bord && (
          <>
            <h2>{v.bord.rest === 1 ? "Zeit für eine letzte Sache" : `Du hast Zeit für ${v.bord.rest} Dinge`}</h2>
            <div className="tischrede__wahl">{v.bord.wahl.map((w) => knopf(w.id, w.name, w.sperre ?? w.text, { type: "grossreise", move: "bord", was: w.id }, w.sperre !== null))}</div>
          </>
        )}
        {v.vorfall && (
          <>
            <h2>{v.vorfall.titel}</h2>
            <p>{v.vorfall.text}</p>
            <div className="tischrede__wahl">{v.vorfall.wege.map((w, i) => knopf(w.text, w.text, w.hinweis, { type: "grossreise", move: "vorfall", wahl: i }))}</div>
          </>
        )}
        {t && (
          <>
            <small>
              {t.name}, {t.rolle}
            </small>
            <p className="aufreise__lage">{t.lage}</p>
            <h2>{t.sagt}</h2>
            {t.tipp && <p className="aufreise__tipp">Aus dem Dossier: {t.tipp}</p>}
            {v.muede && <p className="is-warn">Du bist müde: Gute Sätze wirken schwächer, Fehler wiegen schwerer.</p>}
            <div className="tischrede__wahl">{t.wege.map((w, i) => knopf(w, w, null, { type: "grossreise", move: "treffen", wahl: i }))}</div>
          </>
        )}
        {v.abschluss &&
          (v.abschluss.angebot ? (
            <>
              <h2>{v.abschluss.angebot.kopf}</h2>
              {v.abschluss.angebot.zeilen.map((z) => (
                <p key={z}>{z}</p>
              ))}
              <div className="tischrede__wahl">
                {knopf("ja", "Unterschreiben", "Gilt sofort", { type: "grossreise", move: "abschluss", wahl: "ja" })}
                {!v.abschluss.verhandelt && knopf("v", "Mehr verlangen", `Klappt in etwa ${v.abschluss.chance} von 100 Fällen. Sonst wird das Angebot schlechter`, { type: "grossreise", move: "abschluss", wahl: "verhandeln" })}
                {knopf("nein", "Freundlich absagen", "Nichts passiert, die Kontakte bleiben", { type: "grossreise", move: "abschluss", wahl: "nein" })}
              </div>
            </>
          ) : (
            <>
              <h2>Man dankt dir für den weiten Weg.</h2>
              <p>Ein Angebot gibt es nicht, das Vertrauen reicht noch nicht. Ab {v.angebotAb} hätte man dir eines gemacht.</p>
              <div className="tischrede__wahl">{knopf("nein", "Nach Hause fliegen", null, { type: "grossreise", move: "abschluss", wahl: "nein" })}</div>
            </>
          ))}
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
