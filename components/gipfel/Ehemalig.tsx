"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Gesicht } from "@/components/runde/Gesicht";
import { monthLabel } from "@/lib/game/config";
import type { EhemaligView } from "@/lib/game/ehemalige";
import { Zahler } from "./Zahler";

export function Ehemalig({ v, revision }: { v: EhemaligView; revision: number }) {
  const [payer, setPayer] = useState(() => (v.zahler.find((z) => z.reicht) ?? v.zahler[0])?.id ?? "p");
  const da = v.zahler.find((z) => z.id === payer)?.cash ?? 0;
  return (
    <section className="panel gip__vorfall" aria-labelledby="ehemalig-t">
      <header>
        <Gesicht figur={v.figur} gross={72} />
        <div>
          <p className="eyebrow">Aus deinem Team, Antwort bis {monthLabel(v.bis)}</p>
          <h2 id="ehemalig-t" className="panel__title">
            {v.name} will selbst gründen
          </h2>
          <p>Seit {v.dabei} dabei, kennt deine Firmen und hat jetzt eine eigene Idee. Wer geht, steht danach hier auf der Liste.</p>
        </div>
      </header>
      <Zahler id="ehemalig-z" zahler={v.zahler} payer={payer} setPayer={setPayer} betrag={v.wahl[0]!.betrag} />
      <ul className="gip__wahl">
        {v.wahl.map((w, i) => (
          <li key={w.label}>
            <div>
              <b>{w.label}</b>
              <p>{w.text}</p>
            </div>
            <ActionButton action={{ type: "ehemalig", wahl: i as 0 | 1 | 2, payer }} revision={revision} disabled={w.betrag > da}>
              {w.betrag > 0 ? `${eur(w.betrag)} einsetzen` : "So machen"}
            </ActionButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
