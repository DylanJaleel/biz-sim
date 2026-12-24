"use client";

import { useState } from "react";
import Link from "next/link";
import type { ScoutBudget, ScoutView } from "@/lib/game/scout";
import { monthLabel } from "@/lib/game/config";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";

// Das Frühprogramm: Dein Team investiert klein und früh, du siehst die Bilanz und die Treffer.
const STATUS = { laeuft: "läuft", angebot: "wartet auf dich", dabei: "du bist dabei", verkauft: "verkauft", tot: "aufgegeben" } as const;
const SHOWN = 6;

export function ScoutPanel({ view: v, revision, daysLeft, days }: { view: ScoutView; revision: number; daysLeft: number; days: number }) {
  const [wer, setWer] = useState(v.wer ?? v.leute[0]?.id ?? "");
  const [budget, setBudget] = useState<ScoutBudget>(v.budget);
  const [zahlt, setZahlt] = useState(v.zahlt);
  const person = v.leute.find((l) => l.id === wer) ?? v.leute[0];
  const b = v.budgets.find((x) => x.id === budget)!;
  const geld = v.zahler.find((z) => z.id === zahlt) ?? v.zahler[0]!;
  const gleich = v.an && person?.id === v.wer && budget === v.budget && zahlt === v.zahlt;
  const s = v.summe;
  const zeilen = [...v.angebote, ...v.laufend, ...v.fertig];
  const zeile = (x: ScoutView["laufend"][number]) => (
    <li key={x.id} className="list__row">
      <b>
        {x.name} <small className="muted">· {STATUS[x.status]}</small>
      </b>
      <span className="muted">
        {x.tagline} · {eur(x.ticket)} seit {monthLabel(x.month)}
        {x.status === "verkauft" && ` · brachte ${eur(x.erloes ?? 0)}`}
      </span>
    </li>
  );
  return (
    <section className="panel" aria-labelledby="scout-title">
      <p className="eyebrow">Frühprogramm{v.an ? " · läuft" : ""}</p>
      <h2 id="scout-title" className="panel__title">
        Dein Team investiert ganz früh für dich
      </h2>
      <p className="muted">
        Erste Runden sind für dich allein zu klein und zu viel Arbeit. Ein Operating Partner steckt für dich jedes Quartal kleine Beträge in Gründungen. Die meisten scheitern. Wer es schafft, kommt zuerst zu dir: 20 % billiger, und der frühe Anteil zählt mit.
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
        <div className="kpis kpis--compact scout__bilanz">
          <span>
            <small>Laufende Beteiligungen</small>
            <b>
              {s.laufen} von {s.n}
            </b>
          </span>
          <span>
            <small>Eingesetzt</small>
            <b>{eur(s.einsatz)}</b>
          </span>
          <span>
            <small>Zurückgekommen</small>
            <b>{eur(s.erloes)}</b>
          </span>
          <span>
            <small>Treffer und Ausfälle</small>
            <b>
              {s.treffer} zu {s.tot}
            </b>
          </span>
        </div>
      )}
      {v.blocker ? (
        <p className="notice">{v.blocker}</p>
      ) : (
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
          <fieldset className="mna-field">
            <legend>Wie viel?</legend>
            <div className="mna-options">
              {v.budgets.map((x) => (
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
          </fieldset>
          {v.zahler.length > 1 && (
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
          )}
          {geld.cash < b.jahr / 4 && <p className="notice notice--warn">Für das erste Quartal liegt dort zu wenig Geld. Ihr startet, sobald es reicht.</p>}
          <div className="scout__knoepfe">
            {person && !gleich && (
              <ActionButton action={{ type: "scout", move: "start", wer: person.id, budget, zahlt: geld.id }} revision={revision} days={v.an ? undefined : days} variant="primary" disabled={!v.an && daysLeft < days}>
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
      )}
      {zeilen.length > 0 && (
        <>
          <ul className="list scout__liste">{zeilen.slice(0, SHOWN).map(zeile)}</ul>
          {zeilen.length > SHOWN && (
            <details className="more-past">
              <summary>{zeilen.length - SHOWN} weitere</summary>
              <ul className="list">{zeilen.slice(SHOWN).map(zeile)}</ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
