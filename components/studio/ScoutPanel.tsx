"use client";

import { useState } from "react";
import Link from "next/link";
import type { ScoutBudget } from "@/lib/game/scout";
import type { ScoutView } from "@/lib/game/scout-view";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { Jahrgaenge } from "./Jahrgaenge";

/** Das Frühprogramm: erst die Bilanz je Jahrgang, dann der Auftrag an dein Team. */
export function ScoutPanel({ view: v, revision, daysLeft, days }: { view: ScoutView; revision: number; daysLeft: number; days: number }) {
  const [wer, setWer] = useState(v.wer ?? v.leute[0]?.id ?? "");
  const [budget, setBudget] = useState<ScoutBudget>(v.budget);
  const [zahlt, setZahlt] = useState(v.zahlt);
  const person = v.leute.find((l) => l.id === wer) ?? v.leute[0];
  const geld = v.zahler.find((z) => z.id === zahlt) ?? v.zahler[0]!;
  const b = geld.budgets.find((x) => x.id === budget)!;
  const gleich = v.an && person?.id === v.wer && budget === v.budget && geld.id === v.zahlt;
  const s = v.summe;
  const laeuft = v.zahler.find((z) => z.id === v.zahlt)!;
  const jetzt = laeuft.budgets.find((x) => x.id === v.budget)!;

  const auftrag = (
    <div className="mna-form scout__wahl">
      <fieldset className="mna-field">
        <legend>Wer sucht aus?</legend>
        <div className="mna-options">
          {v.leute.map((l) => (
            <label key={l.id} className={l.id === person?.id ? "is-on" : undefined}>
              <input type="radio" name="scout-wer" checked={l.id === person?.id} onChange={() => setWer(l.id)} />
              <b>{l.name}</b>
              <span>
                Erfahrung mit Startups {l.staerke} von 100 · etwa {pct(l.chance, 0)} Treffer
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="tko-slider">
        <span className="tko-slider__head">
          <b>Wer zahlt</b>
        </span>
        <select id="scout-zahlt" value={geld.id} onChange={(e) => setZahlt(e.target.value)}>
          {v.zahler.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name} · {eur(z.cash)}
            </option>
          ))}
        </select>
      </label>
      {geld.id === "fonds" && <p className="muted small">Zahlt der Fonds, gelten die Beträge als investiert. Erlöse und die Anteile an Treffern gehören dem Fonds, höchstens 10 % seiner Größe fließen im Jahr ins Programm.</p>}
      <fieldset className="mna-field">
        <legend>Wie viel?</legend>
        <div className="mna-options">
          {geld.budgets.map((x) => (
            <label key={x.id} className={x.id === budget ? "is-on" : undefined}>
              <input type="radio" name="scout-budget" checked={x.id === budget} onChange={() => setBudget(x.id)} />
              <b>
                {x.label} · {eur(x.jahr)} im Jahr
              </b>
              <span>
                {x.tickets === 1 ? "Eine Gründung" : `${x.tickets} Gründungen`} im Quartal zu {x.tickets === 1 ? "" : "je "}
                {eur(x.ticket)}
              </span>
            </label>
          ))}
        </div>
        <p className="muted small">Die Beträge richten sich nach deinem Vermögen und wachsen mit.</p>
      </fieldset>
      {geld.cash < b.jahr / 4 && <p className="notice notice--warn">Für das erste Quartal liegt dort zu wenig Geld. Ihr startet, sobald es reicht.</p>}
      <div className="scout__knoepfe">
        {person && !gleich && (
          <ActionButton
            action={{ type: "scout", move: "start", wer: person.id, budget, zahlt: geld.id }}
            revision={revision}
            days={v.an ? undefined : days}
            variant="primary"
            disabled={!v.an && daysLeft < days}
          >
            {v.an ? "Änderung übernehmen" : "Programm starten"}
          </ActionButton>
        )}
        {v.an && (
          <ActionButton action={{ type: "scout", move: "stop" }} revision={revision} variant="ghost" size="sm">
            Keine neuen Beteiligungen mehr
          </ActionButton>
        )}
      </div>
    </div>
  );

  return (
    <section className="panel" aria-labelledby="scout-title">
      <p className="eyebrow">Frühprogramm{v.an ? " · läuft" : ""}</p>
      <h2 id="scout-title" className="panel__title">
        Dein Team investiert ganz früh für dich
      </h2>
      <p className="muted">
        Jedes Quartal steckt dein Team kleine Beträge in Gründungen. Die meisten scheitern. Wer es schafft, kommt zuerst zu dir, mit Preisnachlass. Zweimal im Jahr stellen sich die besten Firmen vor, und du
        entscheidest, wer mehr Geld bekommt.
      </p>
      {v.angebote.length > 0 && (
        <Link href="/post" className="banner">
          <span>
            <b>{v.angebote.map((x) => x.name).join(" und ")}</b> {v.angebote.length === 1 ? "hat" : "haben"} es geschafft. Steigst du ein, oder soll dein Team den frühen Anteil verkaufen?
          </span>
          <span className="banner__cta">Zur Post</span>
        </Link>
      )}
      {s.n > 0 && (
        <>
          <div className="kpis kpis--compact scout__bilanz">
            <span>
              <small>Eingesetzt</small>
              <b>{eur(s.einsatz)}</b>
            </span>
            <span>
              <small>Zurückgekommen</small>
              <b>{eur(s.erloes)}</b>
            </span>
            <span>
              <small>Heute wert</small>
              <b>{eur(s.gebunden)}</b>
            </span>
            <span>
              <small>Treffer und Ausfälle</small>
              <b>
                {s.treffer} zu {s.tot}
              </b>
            </span>
          </div>
          <Jahrgaenge view={v} />
        </>
      )}
      {v.blocker ? (
        <p className="notice">{v.blocker}</p>
      ) : v.an ? (
        <details className="more-past scout__auftrag">
          <summary>
            {v.leute.find((l) => l.id === v.wer)?.name ?? "Dein Team"} investiert {eur(jetzt.jahr)} im Jahr. Auftrag ändern
          </summary>
          {auftrag}
        </details>
      ) : (
        auftrag
      )}
    </section>
  );
}
