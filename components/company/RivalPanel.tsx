"use client";

import { useState } from "react";
import type { RivalView } from "@/lib/game/rivalen";
import type { Buyers } from "@/lib/game/holdco";
import type { RivalPay } from "@/lib/game/types";
import { monthLabel } from "@/lib/game/config";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { BuyerSelect, buyerFunds } from "@/components/mna/BuyerSelect";
import { Disclosure } from "@/components/ui/Disclosure";

// Dein Startup kauft einen Konkurrenten: erst wen, dann womit.
const prozent = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export function RivalPanel({ view: v, startupId, name, stake, buyers, revision, daysLeft, days, zeigt }: { view: RivalView; startupId: string; name: string; stake: number; buyers: Buyers; revision: number; daysLeft: number; days: number; zeigt: number }) {
  const [wahl, setWahl] = useState(v.liste[0]?.id ?? "");
  const [pay, setPay] = useState<RivalPay>("anteile");
  const [payer, setPayer] = useState(buyers.start);
  const k = v.liste.find((x) => x.id === wahl) ?? v.liste[0];
  const offen = v.gekauft.filter((x) => x.offen);
  const fehlt = k && pay === "du" ? k.preis - buyerFunds(buyers, payer) : 0;
  const womit = k && [
    { id: "kasse" as const, label: "Aus der Kasse", text: k.kasse ? `Dein Anteil bleibt bei ${prozent(stake)}, aber die Kasse schrumpft` : `Zu wenig Geld: Danach reicht die Kasse keine sechs Monate`, aus: !k.kasse },
    { id: "anteile" as const, label: "Mit Anteilen", text: `${k.chef} bekommt ${prozent(k.anteil)}. Du: ${prozent(stake)} → ${prozent(k.stakeTausch)}`, aus: false },
    { id: "du" as const, label: "Mit deinem Geld", text: `Du gibst ${eur(k.preis)}. Du: ${prozent(stake)} → ${prozent(k.stakeGeld)}`, aus: false },
  ];
  return (
    <section className="panel" aria-labelledby="rivalen-title" data-pane="zukaeufe">
      <Disclosure as="h2" headingId="rivalen-title" headingClass="panel__title" title="Einen Konkurrenten kaufen" hint={offen.length > 0 ? "läuft" : undefined}>
        {offen.map((x) => (
          <p key={x.name}>
            {x.name} wird gerade eingegliedert. Ob der Kauf gepasst hat, zeigt sich im {monthLabel(x.month + zeigt)}.
          </p>
        ))}
        {v.blocker ? (
          <p className="muted">{v.blocker}</p>
        ) : (
          k &&
          womit && (
            <div className="mna-form">
              <p className="muted small">Wer gerade zu haben ist, wechselt jedes Halbjahr. {name} übernimmt Umsatz, Leute und Kosten sofort.</p>
              <fieldset className="mna-field">
                <legend>Wen?</legend>
                <div className="mna-options">
                  {v.liste.map((x) => (
                    <label key={x.id} className={x.id === k.id ? "is-on" : undefined}>
                      <input type="radio" name={`rivale-${startupId}`} checked={x.id === k.id} onChange={() => setWahl(x.id)} />
                      <b>
                        {x.name}: {x.label} · {eur(x.preis)}
                      </b>
                      <span>
                        {eur(x.umsatz)} Umsatz im Monat, {x.team} Leute, {eur(x.opex)} Kosten
                      </span>
                      <span>{x.vorteil}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="mna-field">
                <legend>Womit bezahlt ihr?</legend>
                <div className="mna-options">
                  {womit.map((w) => (
                    <label key={w.id} className={pay === w.id ? "is-on" : undefined}>
                      <input type="radio" name={`rivale-pay-${startupId}`} checked={pay === w.id} disabled={w.aus} onChange={() => setPay(w.id)} />
                      <b>{w.label}</b>
                      <span>{w.text}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {pay === "anteile" && stake > 50 && k.stakeTausch <= 50 && <p className="notice notice--warn">Damit verlierst du die Mehrheit an {name}.</p>}
              {pay === "du" && <BuyerSelect revision={revision} buyers={buyers} value={payer} onChange={setPayer} amount={k.preis} moves />}
              {fehlt > 0 && <p className="notice notice--warn">Dafür fehlen {eur(fehlt)}.</p>}
              <p>
                Chance, dass es passt: <b>{pct(k.chance, 0)}</b>. <span className="muted">{k.risiko}</span>
                {k.reichweite !== null && <span className="muted"> Nach dem Kauf macht {name} jeden Monat Verlust, die heutige Kasse reicht dann {k.reichweite} Monate (ohne den Kaufpreis).</span>}
              </p>
              <ActionButton
                action={{ type: "rivale", startupId, rivalId: k.id, pay, ...(pay === "du" ? { payer } : {}) }}
                revision={revision}
                days={days}
                variant="primary"
                disabled={daysLeft < days || fehlt > 0 || (pay === "kasse" && !k.kasse)}
              >
                {`${k.name} kaufen`}
              </ActionButton>
            </div>
          )
        )}
      </Disclosure>
    </section>
  );
}
