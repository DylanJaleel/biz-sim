"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import type { RuhmView } from "@/lib/ruhm-view";

/** Vier Wege, Einfluss auszugeben. Jeder sagt vorher, was er bringt und wann man es sieht. */
export function Einfluss({ v, revision }: { v: RuhmView; revision: number }) {
  const [firma, setFirma] = useState((v.empfehlen.liste.find((x) => !x.sperre) ?? v.empfehlen.liste[0])?.id ?? "");
  const [thema, setThema] = useState(v.themen[0]!.id);
  const [aktie, setAktie] = useState(v.aktien.liste[0]?.id ?? "");
  const f = v.empfehlen.liste.find((x) => x.id === firma);
  const t = v.themen.find((x) => x.id === thema)!;
  const g = v.bremsen[0];
  const warum = (s: string | null | undefined) => (s ? <small className="is-warn">{s}</small> : null);
  return (
    <section className="panel" aria-labelledby="einfluss-title">
      <h2 id="einfluss-title" className="panel__title">
        Einfluss nutzen
      </h2>
      <p className="muted">Du hast {v.einfluss.hat}. Ausgegeben ist ausgegeben, ob es klappt, siehst du Monate später.</p>
      <ul className="teil__wahl ruhm__karten">
        <li>
          <strong>Eine Firma empfehlen</strong>
          <span>{v.kosten.empfehlen} Einfluss</span>
          <small>Klappt es, kommen nach drei Monaten neue Kunden. Hält das Produkt nicht, was du sagst, kostet es Ruf.</small>
          {f && (
            <label className="ruhm__wahl">
              Welche
              <select value={firma} onChange={(e) => setFirma(e.target.value)}>
                {v.empfehlen.liste.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {f && <small>{f.hinweis}</small>}
          {warum(v.empfehlen.sperre ?? f?.sperre)}
          <ActionButton action={{ type: "ruhm", move: "einsatz", was: { art: "empfehlen", startupId: firma } }} revision={revision} size="sm" days={1} disabled={!f || f.sperre !== null}>
            Empfehlen
          </ActionButton>
        </li>
        <li>
          <strong>Ein Thema setzen</strong>
          <span>{v.kosten.thema} Einfluss</span>
          <label className="ruhm__wahl">
            Wofür du kämpfst
            <select value={thema} onChange={(e) => setThema(e.target.value as typeof thema)}>
              {v.themen.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <small>
            {t.hinweis} {t.folge} Das dauert sechs Monate. Geht es schief, kostet es Ruf.
          </small>
          {warum(t.sperre)}
          <ActionButton action={{ type: "ruhm", move: "einsatz", was: { art: "thema", thema } }} revision={revision} size="sm" days={2} disabled={t.sperre !== null}>
            Dafür kämpfen
          </ActionButton>
        </li>
        <li>
          <strong>Eine Geschichte bremsen</strong>
          <span>{v.kosten.bremsen} Einfluss</span>
          <small>{g ? `„${g.name}“. ${g.hinweis}` : "Gerade läuft keine schlechte Geschichte über dich. Kommt eine, kannst du hier in der Redaktion anrufen."}</small>
          {warum(g?.sperre)}
          {g && (
            <ActionButton action={{ type: "ruhm", move: "einsatz", was: { art: "bremsen", storyId: g.id } }} revision={revision} size="sm" disabled={g.sperre !== null}>
              Anrufen
            </ActionButton>
          )}
        </li>
        <li>
          <strong>Über eine Aktie reden</strong>
          <span>{v.kosten.aktie} Einfluss</span>
          <small>Der Kurs springt sofort um 7 % und kommt in drei Monaten großteils zurück. Handelst du in dieser Zeit gegen dein eigenes Wort, gibt es ein hohes Bußgeld.</small>
          {v.aktien.sperre === null && (
            <label className="ruhm__wahl">
              Welche
              <select value={aktie} onChange={(e) => setAktie(e.target.value)}>
                {v.aktien.liste.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {warum(v.aktien.sperre)}
          {v.aktien.sperre === null && (
            <span className="ruhm__knoepfe">
              <ActionButton action={{ type: "ruhm", move: "einsatz", was: { art: "aktie", id: aktie, hoch: true } }} revision={revision} size="sm">
                Loben
              </ActionButton>
              <ActionButton action={{ type: "ruhm", move: "einsatz", was: { art: "aktie", id: aktie, hoch: false } }} revision={revision} size="sm">
                Warnen
              </ActionButton>
            </span>
          )}
        </li>
      </ul>
    </section>
  );
}
