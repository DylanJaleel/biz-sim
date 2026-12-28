"use client";

import { HAUS } from "@/lib/haus";
import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { fmtPct, initialsOf } from "@/components/shares/holders";
import type { BeiratView } from "@/lib/game/views";

/** Dein eigener Platz am Tisch: mit wie vielen Stimmen, und wer für dich sitzt. */
export function DeinPlatz({ v }: { v: BeiratView }) {
  return (
    <li className="member member--du" style={{ ["--member" as string]: "#11151c" }}>
      <span className="member__avatar">{initialsOf(HAUS)}</span>
      <span className="member__body">
        <span className="member__name">
          {HAUS} <small>{fmtPct(v.anteil)}</small>
        </span>
        <span className="member__title">
          {v.entscheidest ? "Dein Sitz. Mit deiner Mehrheit entscheidest du" : "Dein Sitz, eine Stimme wie jeder andere"}
          {v.vertreter && `. Bist du nicht da, stimmt ${v.vertreter} für dich`}
        </span>
      </span>
    </li>
  );
}

/** Fachleute aus dem eigenen Netzwerk in den Beirat holen. */
export function Berufen({ v, startupId, revision }: { v: BeiratView; startupId: string; revision: number }) {
  const frei = v.wahl.filter((w) => !w.sperre);
  const [id, setId] = useState(frei[0]?.id ?? "");
  if (v.sperre) return <p className="muted small">{v.sperre}</p>;
  const wer = frei.find((w) => w.id === id) ?? frei[0];
  return (
    <div className="eig-berufen">
      <b>Fachleute berufen</b>
      <p className="muted small">
        Sie sagen dir vor jeder Sitzung zu ihrem Thema, was sie tun würden. Das kostet die Firma {eur(v.kosten * 12)} im Jahr. Wer dreimal in Folge umsonst rät, geht.
      </p>
      {wer ? (
        <div className="eig-knopf">
          <select aria-label="Wen du berufst" value={wer.id} onChange={(e) => setId(e.target.value)}>
            {frei.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}: {w.was}
              </option>
            ))}
          </select>
          <ActionButton action={{ type: "beirat", startupId, move: "berufen", kontakt: wer.id }} revision={revision} days={1} size="sm">
            Berufen
          </ActionButton>
        </div>
      ) : (
        <p className="muted small">{v.wahl[0] ? `${v.wahl[0].name}: ${v.wahl[0].sperre}.` : "Du kennst noch niemanden mit passendem Fachgebiet."} Mehr Nähe entsteht unter Netzwerk.</p>
      )}
    </div>
  );
}
