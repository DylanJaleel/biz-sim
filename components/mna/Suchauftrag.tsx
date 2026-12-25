"use client";

import { useState } from "react";
import type { AuftragGroesse, AuftragTempo, AuftragView } from "@/lib/game/suchauftrag";
import { monthLabel } from "@/lib/game/config";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";

const STARTUP_TEXT: Record<AuftragTempo, string> = {
  schnell: "Viele Treffen, aber nur ein Handschlag. Prüfen musst du selbst.",
  normal: "Dein Team klärt gleich, ob das Wachstum echt ist.",
  tief: "Dein Team klärt Wachstum, Kasse und wer zuerst bezahlt wird. Dafür trifft es seltener jemanden.",
};

// Dein Suchauftrag: Branche, Größe, Gründlichkeit und wer losgeht.
export function Suchauftrag({ view: v, branchen, revision, daysLeft }: { view: AuftragView; branchen: string[]; revision: number; daysLeft: number }) {
  const l = v.laeuft;
  const [offen, setOffen] = useState(!l);
  const [wer, setWer] = useState(l?.wer ?? v.leute[0]?.id ?? "");
  const [art, setArt] = useState<"familie" | "startup">(l?.art ?? "familie");
  const startup = art === "startup";
  const [branche, setBranche] = useState(l?.branche ?? "");
  const [groesse, setGroesse] = useState<AuftragGroesse>(l?.groesse ?? [...v.groessen].reverse().find((g) => !g.sperre)?.id ?? "klein");
  const [tempo, setTempo] = useState<AuftragTempo>(l?.tempo ?? "normal");
  const [zahlt, setZahlt] = useState(l?.zahlt ?? v.zahler[1]?.id ?? "p");
  const g = v.groessen.find((x) => x.id === groesse)!;
  const t = v.tempi.find((x) => x.id === tempo)!;
  const sperre = startup ? v.startupSperre : g.sperre;
  if (v.sperre) return <p className="notice">{v.sperre}</p>;
  return (
    <>
      {l && (
        <div className="auftrag">
          <p className="auftrag__satz">
            {l.art === "startup" ? `${l.name} trifft die Spitzen großer Startups` : <>{l.name} sucht {l.branche ? `in der Branche ${l.branche}` : "in allen Branchen"}, {v.groessen.find((x) => x.id === l.groesse)!.label.replace("Bis", "bis")}</>}. Vorgehen: {v.tempi.find((x) => x.id === l.tempo)!.label.toLowerCase()}.
          </p>
          <dl>
            <div>
              <dt>Seit</dt>
              <dd>{monthLabel(l.seit)}</dd>
            </div>
            <div>
              <dt>Angesehen</dt>
              <dd>{l.gesehen}</dd>
            </div>
            <div>
              <dt>Vorgestellt</dt>
              <dd>{l.gebracht}</dd>
            </div>
            <div>
              <dt>Ausgegeben</dt>
              <dd>{eur(l.kosten)}</dd>
            </div>
          </dl>
          <div className="auftrag__knoepfe">
            <button type="button" className="btn btn--sm" aria-expanded={offen} onClick={() => setOffen(!offen)}>
              {offen ? "Zuklappen" : "Auftrag ändern"}
            </button>
            <ActionButton action={{ type: "suchauftrag", move: "stop" }} revision={revision} variant="ghost" size="sm">
              Suche beenden
            </ActionButton>
          </div>
        </div>
      )}
      {offen && (
        <div className="mna-form auftrag__form">
          <fieldset className="mna-field">
            <legend>Was soll dein Team suchen?</legend>
            <div className="mna-chips">
              <button type="button" aria-pressed={!startup} onClick={() => setArt("familie")}>
                Familienfirmen zum Kaufen
              </button>
              <button type="button" aria-pressed={startup} onClick={() => setArt("startup")}>
                Große Startups
              </button>
            </div>
            {startup && <p className="muted">Dein Team trifft die Leute an der Spitze. Danach denkt man bei der nächsten Runde an dich, und du weißt schon, wie es der Firma geht.</p>}
            {startup && v.startupSperre && <p className="notice notice--warn">{v.startupSperre}</p>}
          </fieldset>
          <div className="auftrag__felder">
            {!startup && <label>
              <span>Branche</span>
              <select id="auftrag-branche" value={branche} onChange={(e) => setBranche(e.target.value)}>
                <option value="">Alle Branchen</option>
                {branchen.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>}
            <label>
              <span>Wer geht los?</span>
              <select id="auftrag-wer" value={wer} onChange={(e) => setWer(e.target.value)}>
                {v.leute.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {startup ? `Startups ${p.startup}` : `Mittelstand ${p.staerke}`} von 100
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Wer zahlt die Berater?</span>
              <select id="auftrag-zahlt" value={zahlt} onChange={(e) => setZahlt(e.target.value)}>
                {v.zahler.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} · {eur(z.cash)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!startup && <fieldset className="mna-field">
            <legend>Wie groß darf die Firma sein?</legend>
            <div className="mna-chips">
              {v.groessen.map((x) => (
                <button key={x.id} type="button" aria-pressed={x.id === groesse} onClick={() => setGroesse(x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
            {g.sperre && <p className="notice notice--warn">{g.sperre}</p>}
          </fieldset>}
          <fieldset className="mna-field">
            <legend>Wie gründlich?</legend>
            <div className="mna-options">
              {v.tempi.map((x) => (
                <label key={x.id} className={x.id === tempo ? "is-on" : undefined}>
                  <input type="radio" name="auftrag-tempo" checked={x.id === tempo} onChange={() => setTempo(x.id)} />
                  <b>
                    {x.label} · {eur(x.kosten)} im Monat
                  </b>
                  <span>{startup ? STARTUP_TEXT[x.id] : x.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mna-bar">
            <ActionButton
              action={{ type: "suchauftrag", move: "start", ...(startup ? { art: "startup" as const } : {}), wer, branche: branche || null, groesse, tempo, zahlt }}
              revision={revision}
              days={l ? undefined : 1}
              variant="primary"
              disabled={Boolean(sperre) || !wer || (!l && daysLeft < 1)}
            >
              {l ? "Auftrag ändern" : "Losschicken"}
            </ActionButton>
            <span className="muted small">{eur(t.kosten)} im Monat, bis du die Suche beendest.</span>
          </div>
        </div>
      )}
    </>
  );
}
