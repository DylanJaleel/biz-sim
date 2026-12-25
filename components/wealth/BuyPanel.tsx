"use client";

import type { AnreiseView } from "@/lib/anreise-view";
import { useState } from "react";
import type { OfferView } from "@/lib/game/wealth-views";
import type { Binding } from "@/lib/game/wealth-types";
import { HoldingTopUp } from "@/components/holding/HoldingControls";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";

const BINDINGS: Binding[] = [5, 10, 15];
const rate = (r: number) => pct(r, 2);
const factor = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })}fach`;
const STARS = ["", "●○○○○", "●●○○○", "●●●○○", "●●●●○", "●●●●●"];

/** Marktplatz: Karten links, rechts das Angebot mit Beleihung und Zinsbindung zum Durchrechnen. */
export function BuyPanel({
  offers,
  daysLeft,
  days,
  revision,
  payers,
  covenant,
  anreisen,
}: {
  /** Der Weg zur Besichtigung, je Angebot. */
  anreisen: Record<string, AnreiseView>;
  offers: OfferView[];
  /** Mindest-Zinsdeckung der Bank für große Objekte. */
  covenant: number;
  daysLeft: number;
  days: number;
  revision: number;
  /** Du privat und deine Holdings: wer kauft. */
  payers: { id: string; name: string; cash: number; note: string }[];
}) {
  const [payerId, setPayer] = useState("p");
  const payer = payers.find((p) => p.id === payerId) ?? payers[0]!;
  const cash = payer.cash;
  const [selectedId, setSelectedId] = useState(offers.find((o) => !o.blocker)?.id ?? offers[0]!.id);
  const offer = offers.find((o) => o.id === selectedId) ?? offers[0]!;
  const weg = anreisen[offer.id]!;
  const ltvs = [...new Set(offer.options.map((o) => o.ltv))];
  const [ltvWish, setLtv] = useState<number | null>(null);
  const [binding, setBinding] = useState<Binding>(10);
  // Vorgewählt ist der höchste Kredit, den die Miete trägt.
  const traegt = (o: (typeof offer.options)[number]) => o.f.icr === null || o.f.icr >= covenant;
  const ltv = ltvWish !== null && ltvs.includes(ltvWish) ? ltvWish : Math.max(0, ...offer.options.filter((o) => o.binding === binding && traegt(o)).map((o) => o.ltv));
  const f = offer.options.find((o) => o.ltv === ltv && o.binding === binding)?.f ?? offer.standard;
  const short = Math.max(0, f.cash - cash);
  const zuViel = f.icr !== null && f.icr < covenant;
  // Schmale Ansicht: Das Angebot steht unter den Karten, also dorthin scrollen.
  const pick = (id: string) => {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1024px)").matches) document.getElementById("wl-offer")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div className="wl-market">
      <div className="wl-cards">
        {offers.map((o) => (
          <button
            key={o.id}
            type="button"
            className={o.id === offer.id ? "wl-card-on" : "wl-card"}
            data-blocked={o.blocker !== null}
            onClick={() => pick(o.id)}
            aria-pressed={o.id === offer.id}
          >
            <div className="wl-card-img" style={{ backgroundImage: `url(/boardroom/${o.image}.webp)` }}>
              <span className="wl-kind">{o.label}</span>
              <span className="wl-city">{o.cityName}</span>
            </div>
            <div className="wl-card-body">
              <b>{o.name}</b>
              <span className="muted small">
                {o.area.toLocaleString("de-DE")} m²{o.units > 1 ? ` · ${o.units} ${o.kind === "gewerbe" || o.lease ? "Mieter" : "Wohnungen"}` : ""}
              </span>
              {o.lease && (
                <span className="muted small">
                  Anker {o.lease.tenant} · Bonität {o.lease.grade} · {pct(o.lease.share, 0)} der Miete
                </span>
              )}
              <dl className="wl-facts">
                <div>
                  <dt>Preis</dt>
                  <dd>{eur(o.price)}</dd>
                </div>
                <div>
                  <dt>{o.kind === "penthouse" ? "Mietwert" : "Faktor"}</dt>
                  <dd>{o.kind === "penthouse" ? pct(o.rent / o.price) : factor(o.price / o.rent)}</dd>
                </div>
                <div>
                  <dt>{o.kind === "penthouse" ? "Zustand" : "Rendite"}</dt>
                  <dd>{o.kind === "penthouse" ? STARS[o.condition] : pct(o.rent / o.price)}</dd>
                </div>
              </dl>
              {o.blocker && <span className="muted small">{o.blocker}</span>}
            </div>
          </button>
        ))}
      </div>

      <aside id="wl-offer" className="panel wl-panel-sticky" aria-label={`Angebot ${offer.name}`}>
        <p className="eyebrow">Angebot prüfen</p>
        <h2 className="panel__title">{offer.name}</h2>
        <p className="muted small">
          {offer.label} in {offer.cityName}, Zustand {offer.conditionLabel}. Steht bis Ende des Quartals.
        </p>
        {offer.befund ? (
          <div className={`wl-befund ist-${offer.befund.art}`}>
            <b>Besichtigt: {offer.befund.titel}</b>
            <p>
              {offer.befund.text}
              {offer.befund.art === "mangel" && ` Der Verkäufer senkt den Preis um ${eur(offer.befund.betrag)}.`}
              {offer.befund.art === "plus" && ` Das bringt ${eur(offer.befund.betrag)} Miete mehr im Jahr.`}
            </p>
          </div>
        ) : (
          !offer.blocker && (
            <div className="wl-befund">
              <b>Noch nicht besichtigt</b>
              <p>
                Ein Mangel, den vorher niemand sieht, wird nach dem Kauf zu deiner Rechnung. {weg.nah ? `${weg.ort} liegt bei dir um die Ecke.` : `${weg.ort}: ${weg.km.toLocaleString("de-DE")} km, ${weg.womit}, ${eur(weg.kosten)}${weg.geplant ? ", liegt auf deiner Route" : ""}.`}
              </p>
              <ActionButton action={{ type: "estate", move: "visit", offerId: offer.id }} revision={revision} days={1 + weg.tage} size="sm" disabled={weg.sperre !== null}>
                Besichtigen
              </ActionButton>
              {weg.sperre && <p>{weg.sperre}</p>}
            </div>
          )
        )}
        <div className="wl-lines">
          <div>
            <span>Kaufpreis</span>
            <span>{eur(offer.price)}</span>
          </div>
          <div>
            <span>{offer.kind === "penthouse" ? "Mietwert im Jahr (du wohnst selbst)" : "Jahresmiete bei Vollvermietung"}</span>
            <span>{eur(offer.rent)}</span>
          </div>
          <div>
            <span>Bruttomietrendite · Faktor</span>
            <span>
              {pct(f.grossYield, 2)} · {factor(f.factor)}
            </span>
          </div>
          {offer.lease && (
            <div>
              <span>Ankermieter (Bonität {offer.lease.grade})</span>
              <span>
                {offer.lease.tenant}, {pct(offer.lease.share, 0)} bis {offer.leaseUntil}
              </span>
            </div>
          )}
          <div>
            <span>Nebenkosten (Steuer, Notar, Makler)</span>
            <span>
              {pct(offer.costsShare)} · {eur(f.costs)}
            </span>
          </div>
        </div>

        {payers.length > 1 && (
          <>
            <b className="small">Wer kauft?</b>
            <div className="wl-choices" role="radiogroup" aria-label="Wer kauft">
              {payers.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={p.id === payer.id} className={p.id === payer.id ? "wl-choice-on" : "wl-choice"} onClick={() => setPayer(p.id)}>
                  {p.name}
                  <small>{eur(p.cash)}</small>
                </button>
              ))}
            </div>
            <p className="muted small">{payer.note}</p>
          </>
        )}
        <b className="small">Beleihung (Hypothek in % vom Kaufpreis)</b>
        <div className="wl-choices" role="radiogroup" aria-label="Beleihung">
          {ltvs.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={l === ltv} className={l === ltv ? "wl-choice-on" : "wl-choice"} onClick={() => setLtv(l)}>
              {pct(l, 0)}
            </button>
          ))}
        </div>
        <b className="small">Zinsbindung</b>
        <div className="wl-choices" role="radiogroup" aria-label="Zinsbindung">
          {BINDINGS.map((b) => {
            const r = offer.options.find((o) => o.ltv === ltv && o.binding === b)?.f.rate ?? offer.rates[b];
            return (
              <button key={b} type="button" role="radio" aria-checked={b === binding} className={b === binding ? "wl-choice-on" : "wl-choice"} onClick={() => setBinding(b)}>
                {b} Jahre
                <small>{rate(r)}</small>
              </button>
            );
          })}
        </div>

        <div className="wl-lines">
          <div>
            <span>Darlehen</span>
            <span>{eur(f.loan)}</span>
          </div>
          {f.loan > 0 && (
            <>
              <div>
                <span>Zins fest für {binding} Jahre</span>
                <span>{rate(f.rate)}</span>
              </div>
              <div>
                <span>Rate im Monat (Zins plus 2 % Tilgung)</span>
                <span>{eur(f.payment)}</span>
              </div>
            </>
          )}
          <div className="sum">
            <span>Eigenmittel gesamt</span>
            <span>{eur(f.cash)}</span>
          </div>
          <div>
            <span>{payer.id === "p" ? "Konto danach" : `Konto der ${payer.name} danach`}</span>
            <span className={short > 0 ? "neg" : undefined}>{eur(cash - f.cash)}</span>
          </div>
          <div className="sum">
            <span>{offer.kind === "penthouse" ? "Unterhalt im Monat" : "Miete nach Leerstand minus Instandhaltung"}</span>
            <span>{eur(f.rentMonth - f.upkeepMonth)}</span>
          </div>
          <div>
            <b>Cashflow im Monat</b>
            <b className={f.cashflow < 0 ? "neg" : "pos"}>{eur(f.cashflow)}</b>
          </div>
          {f.aufEigen !== null && (
            <div>
              <span>Im Jahr auf dein Geld, mit üblichem Wertzuwachs</span>
              <b className={f.aufEigen < 0 ? "neg" : "pos"}>{pct(f.aufEigen)}</b>
            </div>
          )}
          {f.icr !== null && (
            <div>
              <span>Zinsdeckung (Miete nach Kosten ÷ Zinsen, Bank: ab {covenant.toLocaleString("de-DE")})</span>
              <span className={f.icr < covenant ? "neg" : undefined}>{f.icr.toLocaleString("de-DE", { maximumFractionDigits: 2 })}</span>
            </div>
          )}
          {f.dscr !== null && offer.kind !== "penthouse" && (
            <div>
              <span>Kapitaldienstdeckung (Miete ÷ Rate)</span>
              <span className={f.dscr < 1.1 ? "neg" : undefined}>{f.dscr.toLocaleString("de-DE", { maximumFractionDigits: 2 })}</span>
            </div>
          )}
        </div>
        {f.loan > 0 && (
          <p className={f.stressCashflow < 0 ? "wl-stress" : "wl-stress-ok"}>
            <b>Zinswende-Test:</b> Nach {binding} Jahren bleiben {eur(f.rest)} Restschuld. Bei zwei Punkten mehr ({rate(f.stressRate)}) wird der Cashflow zu {eur(f.stressCashflow)}{" "}
            im Monat.
          </p>
        )}
        {offer.lease && (
          <p className="muted small">
            Ein großer Mieter trägt das Objekt. Zieht er aus oder wird insolvent, steht seine Fläche leer und der Wert fällt. Mit Kredit prüft die Bank jedes Quartal die Zinsdeckung und
            verlangt darunter eine Sondertilgung.
          </p>
        )}
        {offer.kind === "penthouse" && (
          <p className="muted small">
            Ein Penthouse ersetzt dein Büro: Die Büromiete entfällt, die Vorteile deiner Büro-Stufe bleiben. Einmalig +3 Ruf, jedes Jahr ein Neujahrsempfang.
          </p>
        )}
        <ActionButton
          action={{ type: "estate", move: "buy", offerId: offer.id, ltv, binding, ...(offer.befund ? {} : { ungesehen: true }), ...(payer.id !== "p" ? { payer: payer.id } : {}) }}
          revision={revision}
          days={days}
          variant="primary"
          disabled={offer.blocker !== null || short > 0 || zuViel || daysLeft < days}
        >
          {offer.befund ? "Kaufen" : "Ungesehen kaufen"}
        </ActionButton>
        {offer.blocker ? (
          <p className="muted small">{offer.blocker}</p>
        ) : zuViel ? (
          <p className="muted small">So viel Kredit trägt die Miete beim heutigen Zins nicht. Wähle eine kleinere Beleihung.</p>
        ) : short > 0 ? (
          <p className="muted small">Es fehlen {eur(short)} Eigenkapital. Mehr Beleihung oder Geld aus dem Depot holen.</p>
        ) : null}
        {!offer.blocker && payer.id !== "p" && (
          <HoldingTopUp holdingId={payer.id} holdingName={payer.name} missing={short} privateCash={payers.find((p) => p.id === "p")?.cash ?? 0} revision={revision} />
        )}
      </aside>
    </div>
  );
}
