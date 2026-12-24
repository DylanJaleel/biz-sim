"use client";

import { usePlay } from "@/components/game/usePlay";
import { eur } from "@/components/game/format";
import type { StelleView } from "@/lib/game/team";

/** Eine Führungsstelle: wer sie hat, was sie bewirkt, und wer sie bekommen könnte. */
export function OpStelle({ s, entzug, revision }: { s: StelleView; entzug: number; revision: number }) {
  const { play, pending, error } = usePlay(revision);
  const moeglich = s.leute.filter((l) => !l.sperre);
  const naechste = moeglich.length === 0 ? s.leute[0] : undefined;
  return (
    <li className="op-stelle">
      <small>{s.name}</small>
      <b>{s.wer?.name ?? "Noch frei"}</b>
      <p className="muted small">{s.wirkt}</p>
      {moeglich.length > 0 ? (
        <select
          className="select"
          aria-label={`${s.name} besetzen`}
          value=""
          disabled={pending}
          onChange={(e) => e.target.value && play({ type: "stelle", memberId: e.target.value, stelle: s.stelle })}
        >
          <option value="">{s.wer ? "Jemand anderem geben …" : "Besetzen mit …"}</option>
          {s.leute.map((l) => (
            <option key={l.id} value={l.id} disabled={Boolean(l.sperre)}>
              {l.name} · {l.sperre ?? (l.mehr > 0 ? `${eur(l.mehr)} mehr Gehalt im Monat` : "gleiches Gehalt")}
            </option>
          ))}
        </select>
      ) : (
        naechste && (
          <p className="small">
            Am nächsten dran ist {naechste.name}. {naechste.sperre}
          </p>
        )
      )}
      {s.wer && (
        <button type="button" className="btn btn--sm btn--ghost" disabled={pending} onClick={() => play({ type: "stelle", memberId: s.wer!.id, stelle: null })}>
          Stelle entziehen, kostet {entzug} Vertrauen
        </button>
      )}
      {error && (
        <span className="action__error" role="alert">
          {error}
        </span>
      )}
    </li>
  );
}
