"use client";

import { useState } from "react";
import { usePlay } from "@/components/game/usePlay";
import { eur } from "@/components/game/format";
import { GEHALT_MAX, GEHALT_SCHRITT, gehaltRechnung } from "@/lib/game/privat-regeln";

interface GehaltProps {
  revision: number;
  jetzt: { holding: string; betrag: number }[];
  kosten: number;
  satzAusschuettung: number;
  holdings: { id: string; name: string; geld: number; satz: number; steuer: number }[];
}

/** Gehalt festlegen: Beim Schieben siehst du sofort Lohnsteuer, netto und den Vergleich mit einer Ausschüttung. */
export function Gehalt({ revision, jetzt, kosten, satzAusschuettung, holdings }: GehaltProps) {
  const { play, pending, error } = usePlay(revision);
  const reichste = holdings.reduce((a, b) => (b.geld > a.geld ? b : a));
  const zahlt = (id: string) => jetzt.find((g) => g.holding === id)?.betrag ?? 0;
  const [wer, setWer] = useState(holdings.find((h) => zahlt(h.id) > 0)?.id ?? reichste.id);
  const [betrag, setBetrag] = useState(zahlt(wer));
  const h = holdings.find((x) => x.id === wer)!;
  // Jede Holding darf dir ein Gehalt zahlen; dein Steuersatz richtet sich nach allen zusammen.
  const andere = jetzt.reduce((n, g) => n + (g.holding === wer || !holdings.some((x) => x.id === g.holding) ? 0 : g.betrag), 0);
  const gesamt = betrag + andere;
  const roh = gehaltRechnung(gesamt, h.satz, satzAusschuettung, h.steuer);
  const teil = gesamt > 0 ? betrag / gesamt : 0;
  const steuer = Math.round(roh.steuer * teil);
  const r = { ...gehaltRechnung(betrag, h.satz, satzAusschuettung, h.steuer), steuer, netto: betrag - steuer };
  const gleich = betrag === zahlt(wer);
  const besser = r.netto + r.spart >= r.alsAusschuettung;
  return (
    <div className="fin-gehalt__zwei">
      <div className="fin-gehalt__wahl">
        {holdings.length > 1 && (
          <label>
            Wer zahlt
            <select value={wer} onChange={(e) => {
                setWer(e.target.value);
                setBetrag(zahlt(e.target.value));
              }}>
              {holdings.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}{zahlt(x.id) > 0 ? `, zahlt dir ${eur(zahlt(x.id))}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="fin-gehalt__regler">
          <span>
            Im Monat, brutto <b>{eur(betrag)}</b>
          </span>
          <input type="range" min={0} max={GEHALT_MAX - andere} step={GEHALT_SCHRITT} value={betrag} onChange={(e) => setBetrag(Number(e.target.value))} />
        </label>
        <button type="button" className="btn btn--primary" disabled={gleich || pending} onClick={() => play({ type: "privat", move: "gehalt", holdingId: wer, betrag })}>
          {betrag === 0 ? "Kein Gehalt mehr zahlen" : zahlt(wer) > 0 ? "Gehalt ändern" : "Gehalt zahlen lassen"}
        </button>
        {andere > 0 && <p className="muted small">Deine anderen Holdings zahlen dir schon {eur(andere)}. Zusammen gehen höchstens {eur(GEHALT_MAX)} im Monat.</p>}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="fin-gehalt__rechnung" aria-live="polite">
        {betrag === 0 ? (
          <p className="muted">Schieb den Regler, dann siehst du, was nach Steuer bei dir ankommt. Mehr als {eur(GEHALT_MAX)} im Monat sieht das Finanzamt als versteckte Ausschüttung.</p>
        ) : (
          <>
            <div className="fin-gehalt__balken" aria-hidden="true">
              <i style={{ flexGrow: r.netto }} />
              <i style={{ flexGrow: r.steuer }} />
            </div>
            <dl>
              <div>
                <dt>Bei dir kommt an</dt>
                <dd>{eur(r.netto)}</dd>
              </div>
              <div>
                <dt>Lohnsteuer</dt>
                <dd>{eur(r.steuer)}</dd>
              </div>
              <div>
                <dt>Die Holding spart Steuer</dt>
                <dd>{r.spart > 0 ? eur(r.spart) : "nichts"}</dd>
              </div>
              <div>
                <dt>Als Ausschüttung kämen an</dt>
                <dd>{eur(r.alsAusschuettung)}</dd>
              </div>
            </dl>
            <p>
              {besser
                ? r.spart > 0
                  ? "Das Gehalt ist günstiger: Was die Holding an Steuer spart, gleicht deine Lohnsteuer aus."
                  : "Das Gehalt ist günstiger, weil kleine Einkommen niedrig besteuert werden."
                : r.spart > 0
                  ? "Hier wäre eine Ausschüttung günstiger, weil dein Steuersatz mit dem Gehalt steigt."
                  : "Eine Ausschüttung wäre günstiger: Die Holding hat dieses Jahr keinen steuerpflichtigen Gewinn, den das Gehalt senken könnte."}{" "}
              {roh.netto >= kosten ? "Es deckt deine laufenden Kosten." : `Zu deinen laufenden Kosten fehlen noch ${eur(kosten - roh.netto)}.`}
              {h.geld < betrag * 12 && ` Auf dem Konto der ${h.name} liegt Geld für ${Math.floor(h.geld / betrag)} Monate.`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
