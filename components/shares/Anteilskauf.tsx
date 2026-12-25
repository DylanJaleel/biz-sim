"use client";

import { useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { BuyerSelect, buyerFunds } from "@/components/mna/BuyerSelect";
import { anteilPreis } from "@/lib/anteil-preis";
import type { AnteilView, VerkaeuferView } from "@/lib/game/anteile";
import type { Buyers } from "@/lib/game/holdco";
import { fmtPct, initialsOf } from "./holders";

// Wer verkauft dir gerade Anteile? Eine Person, ihr Grund, ihre Bedingung, dein Betrag.

const SCHWELLEN = [
  { ab: 50, kurz: "Mehrheit", text: "Du entscheidest im Beirat und in der Versammlung." },
  { ab: 75, kurz: "Satzung", text: "Beim Verkauf nimmst du alle anderen mit." },
  { ab: 95, kurz: "Rest abfinden", text: "Du kaufst den Rest heraus, auch gegen deren Willen." },
  { ab: 100, kurz: "Allein", text: "Niemand redet mehr mit." },
];
const ueber = (anteil: number, ab: number) => (ab === 50 ? anteil > 50 : anteil >= ab - 0.005);

export function Anteilskauf({ view, startupId, buyers, revision }: { view: AnteilView; startupId: string; buyers: Buyers; revision: number }) {
  const willig = view.leute.filter((l) => l.grund);
  const andere = view.leute.filter((l) => !l.grund);
  const [offen, setOffen] = useState<string | null>(willig[0]?.id ?? null);
  const naechste = SCHWELLEN.find((s) => !ueber(view.meiner, s.ab));
  return (
    <div className="eig">
      <ol className="eig-stufen" aria-label="Was deine Anteile dir erlauben">
        {SCHWELLEN.map((s) => (
          <li key={s.ab} className={ueber(view.meiner, s.ab) ? "is-da" : s === naechste ? "is-next" : undefined}>
            <b>{s.ab === 50 ? "über 50 %" : `${s.ab} %`}</b>
            <span>{s.kurz}</span>
            <small>{s.text}</small>
          </li>
        ))}
      </ol>
      {(view.leute.length > 0 || view.abfinden) && <h3 className="eig-titel">Anteile dazukaufen</h3>}
      {view.leute.length > 0 && view.sperre && <p className="notice">{view.sperre}</p>}
      {!view.sperre && willig.length > 0 && (
        <ul className="eig-leute">
          {willig.map((l) => (
            <Angebot key={l.id} l={l} view={view} startupId={startupId} buyers={buyers} revision={revision} auf={offen === l.id} onAuf={() => setOffen(offen === l.id ? null : l.id)} />
          ))}
        </ul>
      )}
      {!view.sperre && willig.length === 0 && view.leute.length > 0 && <p className="muted">Gerade will niemand verkaufen. Gründe ändern sich alle paar Monate, dann bekommst du Post.</p>}
      {!view.sperre && andere.length > 0 && willig.length > 0 && (
        <p className="muted small">Gerade nicht: {andere.map((l) => `${l.name} (${fmtPct(l.pct)})`).join(", ")}.</p>
      )}
      {view.abfinden && <Abfinden a={view.abfinden} startupId={startupId} buyers={buyers} revision={revision} />}
      {(view.raten.length > 0 || view.nachschlag.length > 0 || view.klage) && (
        <ul className="eig-offen" aria-label="Was aus früheren Käufen noch offen ist">
          {view.raten.map((r) => (
            <li key={r.name + r.wann}>
              <span>Rate an {r.name}</span>
              <span className="muted">{r.wann}</span>
              <b>{eur(r.betrag)}</b>
            </li>
          ))}
          {view.nachschlag.map((n) => (
            <li key={n.name}>
              <span>{n.name} verdient mit, wenn du die Firma teurer verkaufst</span>
              <span className="muted">bis {n.bis}</span>
            </li>
          ))}
          {view.klage && (
            <li>
              <span>{view.klage}</span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function Angebot({ l, view, startupId, buyers, revision, auf, onAuf }: { l: VerkaeuferView; view: AnteilView; startupId: string; buyers: Buyers; revision: number; auf: boolean; onAuf: () => void }) {
  const max = Math.round(l.pct * 10) / 10;
  const [pct, setPct] = useState(max);
  const [raten, setRaten] = useState(false);
  const [payer, setPayer] = useState(buyers.start);
  const menge = pct >= max ? l.pct : pct;
  const p = anteilPreis({ wert: view.wert, hat: l.pct, pct: menge, faktor: l.faktor!, meiner: view.meiner, raten, wachstum: view.wachstum });
  const fehlt = p.jetzt - buyerFunds(buyers, payer);
  const nachher = view.meiner + menge;
  const neu = SCHWELLEN.filter((s) => !ueber(view.meiner, s.ab) && ueber(nachher, s.ab)).pop();
  return (
    <li className={auf ? "eig-person is-auf" : "eig-person"}>
      <button type="button" className="eig-kopf" aria-expanded={auf} onClick={onAuf}>
        <span className="gv__avatar">{initialsOf(l.name)}</span>
        <span className="eig-wer">
          <b>{l.name}</b>
          <small>
            {l.art} · {fmtPct(l.pct)}
          </small>
        </span>
        <span className="eig-grund">„{l.grund}“</span>
      </button>
      {auf && (
        <div className="eig-kauf">
          <p className="eig-bedingung">
            <b>Bedingung:</b> {l.bedingung}. Gilt bis {l.bis}.
          </p>
          {!l.nurGanz && max > 1 && (
            <label className="eig-regler">
              <span>
                Du kaufst <b>{fmtPct(menge)}</b>
              </span>
              <input type="range" min={0.5} max={max} step={0.1} value={pct} onChange={(e) => setPct(Number(e.target.value))} />
            </label>
          )}
          {!l.nurSofort && (
            <div className="segmented" role="group" aria-label="Zahlung">
              <button type="button" className={raten ? undefined : "is-active"} aria-pressed={!raten} onClick={() => setRaten(false)}>
                Sofort zahlen
              </button>
              <button type="button" className={raten ? "is-active" : undefined} aria-pressed={raten} onClick={() => setRaten(true)}>
                Drei Jahresraten
              </button>
            </div>
          )}
          <BuyerSelect revision={revision} buyers={buyers} value={payer} onChange={setPayer} amount={p.jetzt} moves />
          <dl className="eig-rechnung">
            <div>
              <dt>Preis</dt>
              <dd>
                <b>{eur(p.preis)}</b>
                <small>{p.posten.length > 0 ? p.posten.map((x) => `${x.text} ${x.pct > 0 ? "+" : "−"}${Math.abs(Math.round(x.pct * 100))} %`).join(" · ") : "Heutiger Wert der Firma, ohne Aufschlag"}</small>
              </dd>
            </div>
            {raten && (
              <div>
                <dt>Heute fällig</dt>
                <dd>
                  <b>{eur(p.jetzt)}</b>
                  <small>danach zweimal {eur(Math.round((p.preis - p.jetzt) / 2))}</small>
                </dd>
              </div>
            )}
            <div>
              <dt>Dein Anteil danach</dt>
              <dd>
                <b>{fmtPct(nachher)}</b>
                <small>{neu ? neu.text : `vorher ${fmtPct(view.meiner)}`}</small>
              </dd>
            </div>
          </dl>
          <div className="eig-knopf">
            <ActionButton action={{ type: "anteile", startupId, holderId: l.id, pct: menge, raten, payer }} revision={revision} days={1} variant="primary" disabled={fehlt > 0}>
              {fmtPct(menge)} kaufen
            </ActionButton>
            {fehlt > 0 && <span className="neg small">Es fehlen {eur(fehlt)}.</span>}
          </div>
        </div>
      )}
    </li>
  );
}

function Abfinden({ a, startupId, buyers, revision }: { a: NonNullable<AnteilView["abfinden"]>; startupId: string; buyers: Buyers; revision: number }) {
  const [wie, setWie] = useState<"knapp" | "fair">("fair");
  const [payer, setPayer] = useState(buyers.start);
  const kosten = a[wie] + a.gutachten;
  const fehlt = kosten - buyerFunds(buyers, payer);
  return (
    <div className="eig-abfinden">
      <h4>Die letzten {fmtPct(a.pct)} abfinden</h4>
      <p className="muted">Ab 95 % darfst du die übrigen Gesellschafter gegen Geld ausschließen. Ein Gutachten legt den Wert fest, es kostet {eur(a.gutachten)}.</p>
      <div className="eig-wahl" role="group" aria-label="Höhe der Abfindung">
        <button type="button" aria-pressed={wie === "fair"} className={wie === "fair" ? "is-an" : undefined} onClick={() => setWie("fair")}>
          <b>Großzügig</b>
          <strong>{eur(a.fair)}</strong>
          <small>Über dem Gutachten. Niemand klagt.</small>
        </button>
        <button type="button" aria-pressed={wie === "knapp"} className={wie === "knapp" ? "is-an" : undefined} onClick={() => setWie("knapp")}>
          <b>Knapp</b>
          <strong>{eur(a.knapp)}</strong>
          <small>Meistens klagt jemand. Verlierst du, legst du in etwa einem Jahr drauf.</small>
        </button>
      </div>
      <BuyerSelect revision={revision} buyers={buyers} value={payer} onChange={setPayer} amount={kosten} moves />
      <div className="eig-knopf">
        <ActionButton action={{ type: "abfinden", startupId, wie, payer }} revision={revision} days={2} variant="primary" disabled={fehlt > 0}>
          Abfinden für {eur(kosten)}
        </ActionButton>
        {fehlt > 0 && <span className="neg small">Es fehlen {eur(fehlt)}.</span>}
      </div>
    </div>
  );
}
