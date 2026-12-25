"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import { monthLabel } from "@/lib/game/config";
import type { MondView } from "@/lib/game/mond";
import { Zahler } from "./Zahler";

const pct = (v: number) => `${Math.round(v * 100)} %`;
const mrd = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mrd. €` : eur(v));

export function Mond({ v, revision, tage }: { v: MondView; revision: number; tage: number }) {
  return (
    <>
      {v.erfolg && <Erfolg e={v.erfolg} revision={revision} tage={tage} />}
      {v.lauf ? <Lauf l={v.lauf} revision={revision} /> : <Start v={v} revision={revision} tage={tage} />}
      {(v.log.length > 0 || v.fertig.length > 0) && (
        <section className="panel" aria-labelledby="mond-log">
          <h2 id="mond-log" className="panel__title">
            Was bisher geschah
          </h2>
          {v.fertig.map((x, i) => (
            <p key={i} className={x.gut ? "is-gut" : "is-schlecht"}>
              {x.name}: {eur(x.gezahlt)} eingesetzt, {x.gut ? `wert ${mrd(x.erloes)}` : `${eur(x.erloes)} zurück, gescheitert in Etappe ${Math.min(4, x.etappe + 1)}`}.
            </p>
          ))}
          <ul className="gip__log">
            {v.log.map((l, i) => (
              <li key={i} className={l.gut ? undefined : "is-schlecht"}>
                <small>{monthLabel(l.month)}</small>
                {l.text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Start({ v, revision, tage }: { v: MondView; revision: number; tage: number }) {
  const [id, setId] = useState(v.projekte[0]!.id);
  const [chef, setChef] = useState(v.chefs[0]!.id);
  const [payer, setPayer] = useState(() => [...v.zahler].sort((a, b) => b.cash - a.cash)[0]?.id ?? "p");
  const p = v.projekte.find((x) => x.id === id)!;
  const c = v.chefs.find((x) => x.id === chef)!;
  const erste = p.erste.find((x) => x.chef === chef)!.betrag;
  return (
    <section className="panel mond__start" aria-labelledby="mond-start">
      <h2 id="mond-start" className="panel__title">
        Welches Vorhaben?
      </h2>
      <div className="mond__karten" role="radiogroup" aria-label="Vorhaben">
        {v.projekte.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === id} onClick={() => setId(x.id)}>
            <b>{x.name}</b>
            <span>{x.ziel}</span>
            <small>
              Rund {eur(x.kosten)} über acht Jahre. Gelingt es: {mrd(x.wert[0])} bis {mrd(x.wert[1])}.
            </small>
          </button>
        ))}
      </div>
      <h3>Wer leitet es?</h3>
      <div className="mond__karten" role="radiogroup" aria-label="Leitung">
        {v.chefs.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === chef} onClick={() => setChef(x.id)}>
            <Gesicht figur={x.figur} gross={56} />
            <b>{x.name}</b>
            <span>{x.art}</span>
            <small>{x.stark}</small>
          </button>
        ))}
      </div>
      <p>
        Mit {c.name} gelingt es bei gründlicher Arbeit in etwa <b>{pct(c.chance)}</b> der Fälle, wenn du jeden Test notfalls einmal wiederholst. Danach ist Schluss.
      </p>
      <Zahler id="mond-zahler" zahler={v.zahler} payer={payer} setPayer={setPayer} betrag={erste} />
      <ActionButton action={{ type: "mond", move: "starten", id, chef, payer }} revision={revision} days={2} variant="primary" disabled={Boolean(v.sperre) || tage < 2}>
        {p.firma} gründen
      </ActionButton>
      <p className="muted">{v.sperre ?? `Die erste Etappe kostet ab ${eur(erste)}. Gezahlt wird erst, wenn du ihren Weg wählst. Aufhören kannst du nach jeder Etappe.`}</p>
    </section>
  );
}

function Lauf({ l, revision }: { l: NonNullable<MondView["lauf"]>; revision: number }) {
  return (
    <section className="panel mond__lauf" aria-labelledby="mond-lauf">
      <header>
        <Gesicht figur={l.chef.figur} gross={72} />
        <div>
          <p className="eyebrow">{l.def.name}</p>
          <h2 id="mond-lauf" className="panel__title">
            {l.def.firma}
          </h2>
          <p className="muted">
            {l.chef.name} leitet. Dir gehören {Math.round(l.anteil)} %, bezahlt hast du {eur(l.gezahlt)} aus: {l.konto} (dort liegen {eur(l.kasse)}).
          </p>
        </div>
      </header>
      <ol className="mond__etappen">
        {l.def.etappen.map((e, i) => (
          <li key={e} className={i < l.etappe ? "is-fertig" : i === l.etappe ? "is-jetzt" : undefined} aria-current={i === l.etappe ? "step" : undefined}>
            <b>{e}</b>
            <small>{i < l.etappe ? "bestanden" : l.def.tests[i]}</small>
          </li>
        ))}
      </ol>
      {l.wege && (
        <>
          <h3>Wie gehen wir „{l.def.etappen[l.etappe]}“ an?</h3>
          <ul className="gip__wahl">
            {l.wege.map((w) => (
              <li key={w.id}>
                <div>
                  <b>{w.label}</b>
                  <p>{w.text}</p>
                  <small>Chance beim Test: {pct(w.chance)}</small>
                </div>
                <ActionButton action={{ type: "mond", move: "weg", weg: w.id }} revision={revision} disabled={w.kosten > l.kasse}>
                  {eur(w.kosten)} freigeben
                </ActionButton>
                {w.kosten > l.kasse && <small className="is-schlecht">Es fehlen {eur(w.kosten - l.kasse)}. Überweise das Geld auf dieses Konto.</small>}
              </li>
            ))}
          </ul>
        </>
      )}
      {l.frage && (
        <>
          <h3>{l.frage.text}</h3>
          <ul className="gip__wahl">
            {l.frage.wahl.map((w, i) => (
              <li key={w.label}>
                <div>
                  <b>{w.label}</b>
                  <p>{w.text}</p>
                  <small>
                    Chance {w.chance >= 0 ? "+" : "−"}
                    {Math.abs(Math.round(w.chance * 100))} Punkte{w.monate !== 0 && `, Test ${Math.abs(w.monate)} ${Math.abs(w.monate) === 1 ? "Monat" : "Monate"} ${w.monate > 0 ? "später" : "früher"}`}
                    {w.anteil ? `, dein Anteil sinkt um ${w.anteil} Punkte` : ""}
                  </small>
                </div>
                <ActionButton action={{ type: "mond", move: "antwort", wahl: i as 0 | 1 | 2 }} revision={revision} disabled={w.betrag > l.kasse}>
                  {w.betrag > 0 ? `${eur(w.betrag)} zahlen` : w.betrag < 0 ? `${eur(-w.betrag)} annehmen` : "So machen"}
                </ActionButton>
              </li>
            ))}
          </ul>
          <p className="muted">Antworte bis {monthLabel(l.frage.bis)}, sonst entscheidet das Team.</p>
        </>
      )}
      {l.rueckschlag && (
        <>
          <h3>{l.def.tests[l.etappe]} Nein. Und jetzt?</h3>
          <ul className="gip__wahl">
            <li>
              <div>
                <b>Noch ein Versuch</b>
                <p>Ein Jahr Arbeit, dann der letzte Test in dieser Etappe.</p>
                <small>Chance: {pct(l.rueckschlag.chance)}</small>
              </div>
              <ActionButton action={{ type: "mond", move: "nochmal" }} revision={revision} disabled={l.rueckschlag.kosten > l.kasse}>
                {eur(l.rueckschlag.kosten)} freigeben
              </ActionButton>
            </li>
            <li>
              <div>
                <b>Aufhören</b>
                <p>Patente und Geräte bringen {eur(l.rueckschlag.zurueck)} zurück.</p>
              </div>
              <ActionButton action={{ type: "mond", move: "aufhoeren" }} revision={revision} variant="danger">
                Projekt beenden
              </ActionButton>
            </li>
          </ul>
        </>
      )}
      {l.wege && l.etappe > 0 && (
        <ActionButton action={{ type: "mond", move: "aufhoeren" }} revision={revision} variant="danger" size="sm">
          Hier aufhören
        </ActionButton>
      )}
      {!l.wege && !l.frage && !l.rueckschlag && l.test !== undefined && (
        <p>
          Der Test „{l.def.tests[l.etappe]}“ kommt im {monthLabel(l.test)}. Chance: <b>{pct(l.chance ?? 0)}</b>
          {l.zweiter && ". Es ist der letzte Versuch"}.
        </p>
      )}
    </section>
  );
}

function Erfolg({ e, revision, tage }: { e: NonNullable<MondView["erfolg"]>; revision: number; tage: number }) {
  return (
    <section className="panel mond__erfolg" aria-labelledby="mond-erfolg">
      <p className="eyebrow">Gelungen</p>
      <h2 id="mond-erfolg" className="panel__title">
        {e.def.firma} ist {mrd(e.wert)} wert
      </h2>
      <p>{e.def.erfolg}</p>
      <p>
        Dir gehören {Math.round(e.anteil)} %, das sind <b>{mrd(e.mein)}</b>. Jedes Quartal kommt eine Ausschüttung.
      </p>
      <div className="gip__treffen">
        {([25, 50, 100] as const).map((t) => (
          <ActionButton key={t} action={{ type: "mond", move: "verkaufen", teil: t }} revision={revision} days={1} disabled={tage < 1}>
            {t === 100 ? "Alles verkaufen" : `${t} % davon verkaufen`}, {mrd((e.mein * t) / 100)}
          </ActionButton>
        ))}
      </div>
    </section>
  );
}
