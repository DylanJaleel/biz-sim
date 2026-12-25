"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { MACKE, STUDIO_TEAM, teamWerte } from "@/lib/game/studio-team";
import type { StudioIdea, StudioPerson } from "@/lib/game/types";

const RISIKO = { low: "geringes Risiko", mid: "mittleres Risiko", high: "hohes Risiko" } as const;
const WERTE = [
  ["verkauf", "Verkauf"],
  ["produkt", "Produkt"],
  ["fuehrung", "Führung"],
] as const;

function Balken({ label, wert }: { label: string; wert: number }) {
  return (
    <span className="gruender__wert">
      <small>{label}</small>
      <span className="meter" aria-hidden="true">
        <i style={{ width: `${wert}%` }} />
      </span>
      <b>{wert}</b>
    </span>
  );
}

export interface Groesse {
  mal: number;
  label: string;
  text: string;
  sperre: string | null;
}

/** Problem aussuchen, Team zusammenstellen, Geld geben. Alles auf einer Seite, die Folgen sofort sichtbar. */
export function Gruendung({
  ideen,
  leute,
  groessen,
  zahler,
  zahltStart,
  revision,
  days,
  daysLeft,
  esop,
  minTeam,
  ersteRate,
  voll,
}: {
  ideen: StudioIdea[];
  leute: StudioPerson[];
  groessen: Groesse[];
  zahler: { id: string; name: string; cash: number }[];
  zahltStart: string;
  revision: number;
  days: number;
  daysLeft: number;
  esop: number;
  minTeam: number;
  ersteRate: number;
  voll: string | null;
}) {
  const [ideeId, setIdee] = useState(ideen[0]?.id ?? "");
  const [team, setTeam] = useState<string[]>([]);
  const [keep, setKeep] = useState(70);
  const [umfang, setUmfang] = useState(1);
  const [zahlt, setZahlt] = useState(zahltStart);
  const idee = ideen.find((i) => i.id === ideeId) ?? ideen[0];
  if (!idee) return <p className="muted">Zurzeit liegt kein Problem auf dem Tisch.</p>;
  const gewaehlt = leute.filter((l) => team.includes(l.id));
  const w = teamWerte(gewaehlt);
  const kasse = zahler.find((z) => z.id === zahlt) ?? zahler[0]!;
  const bedarf = Math.round((idee.need * umfang * keep) / 70 / 10_000) * 10_000;
  const jetzt = Math.round((bedarf * ersteRate) / 1000) * 1000;
  const teamPct = 100 - keep - esop;
  const fehlt = w.will - teamPct;
  const genug = gewaehlt.length >= STUDIO_TEAM.min;
  const grund = voll ?? (!genug ? "Wähle zwei oder drei Leute." : kasse.cash < jetzt ? `Bei „${kasse.name}“ fehlen ${eur(jetzt - kasse.cash)}.` : daysLeft < days ? `Du brauchst ${days} freie Tage.` : null);
  const tippe = (id: string) => setTeam((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length < STUDIO_TEAM.max ? [...t, id] : t));

  return (
    <div className="gruendung">
      <fieldset>
        <legend>1. Welches Problem löst ihr?</legend>
        <div className="gruendung__ideen">
          {ideen.map((i) => (
            <label key={i.id} className={i.id === idee.id ? "is-on" : undefined}>
              <input type="radio" name="studio-idee" checked={i.id === idee.id} onChange={() => setIdee(i.id)} />
              <span className="gruendung__quelle">{i.problem ? i.problem.name : `Idee aus dem Markt · ${i.sector}`}</span>
              <span>{i.pitch}</span>
              <b>
                {i.name}: {i.tagline}
              </b>
              <small>
                {i.problem ? `Kostet dort heute ${eur(i.problem.kostet)} im Monat · ` : "Noch kein erster Kunde · "}
                Markt {i.market} von 100 · {RISIKO[i.risk]}
              </small>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>2. Wer gründet? Zwei oder drei Leute</legend>
        <div className="gruendung__leute">
          {leute.map((l) => (
            <label key={l.id} className={team.includes(l.id) ? "is-on" : undefined}>
              <input type="checkbox" checked={team.includes(l.id)} onChange={() => tippe(l.id)} disabled={!team.includes(l.id) && team.length >= STUDIO_TEAM.max} />
              <b>{l.name}</b>
              <small>{l.woher}</small>
              {WERTE.map(([k, label]) => (
                <Balken key={k} label={label} wert={l[k]} />
              ))}
              <span className="gruender__macke">
                <b>{MACKE[l.macke].label}</b> {MACKE[l.macke].text}
              </span>
              <small>Erwartet {l.will} % der Firma</small>
            </label>
          ))}
        </div>
        {gewaehlt.length > 0 && (
          <div className="gruendung__team" aria-live="polite">
            <b>Zusammen</b>
            {WERTE.map(([k, label]) => (
              <Balken key={k} label={label} wert={w[k]} />
            ))}
            {[...w.staerken.map((t) => ({ t, gut: true })), ...w.reibung.map((t) => ({ t, gut: false }))].map(({ t, gut }) => (
              <p key={t} className={gut ? "is-gut" : "is-schlecht"}>
                {t}
              </p>
            ))}
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend>3. Wie groß, und wem gehört sie?</legend>
        <div className="mna-options">
          {groessen.map((g) => (
            <label key={g.mal} className={g.mal === umfang ? "is-on" : undefined} aria-disabled={g.sperre ? true : undefined}>
              <input type="radio" name="studio-groesse" checked={g.mal === umfang} disabled={Boolean(g.sperre)} onChange={() => setUmfang(g.mal)} />
              <b>
                {g.label} · {eur(Math.round((idee.need * g.mal * keep) / 70 / 10_000) * 10_000)}
              </b>
              <span>{g.sperre ? `Geht ${g.sperre}.` : g.text}</span>
            </label>
          ))}
        </div>
        <div className="gruendung__zeile">
          <div>
            <span className="small muted">Dein Startanteil</span>
            <div className="segmented" role="group" aria-label="Dein Startanteil">
              {[60, 70, 80].map((k) => (
                <button key={k} type="button" aria-pressed={keep === k} onClick={() => setKeep(k)}>
                  {k} %
                </button>
              ))}
            </div>
          </div>
          <label>
            <span className="small muted">Wer zahlt</span>
            <select id="studio-zahlt" value={kasse.id} onChange={(e) => setZahlt(e.target.value)}>
              {zahler.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} · {eur(z.cash)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {genug && (
          <p className={fehlt > 0 ? (teamPct < minTeam ? "neg small" : "warn small") : "muted small"}>
            Das Gründerteam bekommt {teamPct} %, weitere {esop} % sind für spätere Leute.{" "}
            {fehlt > 0 ? `Erwartet hatten sie ${w.will} %. Die Stimmung startet niedriger${teamPct < minTeam ? ", und es wird unruhig" : ""}.` : "Damit sind alle zufrieden."}
          </p>
        )}
      </fieldset>

      <div className="gruendung__los">
        <ActionButton action={{ type: "studio", move: "found", ideaId: idee.id, leute: team, keep, umfang, zahlt: kasse.id }} revision={revision} variant="primary" days={days} disabled={Boolean(grund)}>
          {idee.name} gründen
        </ActionButton>
        <span className="muted small">{grund ?? `Jetzt ${eur(jetzt)}. Der Rest fließt, wenn der nächste Schritt erreicht ist, zusammen ${eur(bedarf)}.`}</span>
      </div>
    </div>
  );
}
