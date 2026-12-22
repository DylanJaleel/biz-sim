"use client";

import { useState } from "react";
import { clubStructure, type ClubDeal, type ClubTone, type DecisionOption } from "@/lib/game/consortium";
import type { DdModule } from "@/lib/game/mna-config";
import type { Regime } from "@/lib/game/types";
import { HoldingTopUp } from "@/components/holding/HoldingControls";
import { NegotiationDesk } from "@/components/scene/NegotiationDesk";
import { usePlay } from "@/components/game/usePlay";
import { eur, pct } from "@/components/game/format";
import { SignButton } from "@/components/welt/SignButton";
import type { Mittel } from "@/lib/reise";

// Der Konsortial-Deal zum Anfassen: Zusage mit Rolle und Anteil, Prüfung, der Tisch mit
// dem Verkäufer, Signing mit Mittelherkunft und danach Beirat, Streit und Exit.
// Die Server-Seite gibt nur weiter, was du kennst (keine verdeckten Befunde, keine Schmerzgrenze).

const mio = (n: number) => `${(n / 1_000_000).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mio. €`;
const x = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;

export interface ClubDeskData {
  /** Womit du zum Signing anreist („Welt“ aus: nichts). */
  weg?: { mittel: Mittel; name: string };
  id: string;
  name: string;
  status: ClubDeal["status"];
  role?: ClubDeal["role"];
  share?: number;
  sponsor: string;
  sellerPerson: string;
  sellerTitle: string;
  ask: number;
  ebitda: number;
  regime: Regime;
  rounds: number;
  played: number;
  counter: number;
  proposal: number;
  mood: number;
  tableStatus?: "open" | "agreed" | "walked" | "left";
  tableRounds: { offer: number; counter?: number; say: string }[];
  agreed?: number;
  painRange?: [number, number];
  ddCosts: { module: DdModule; title: string; text: string; cost: number }[];
  fundOffer: { amount: number; name: string } | null;
  payers: { id: string; name: string; cash: number }[];
  payer: string;
  canLead: boolean;
  rivalName?: string;
  limits: { coShare: [number, number]; leadShare: [number, number]; leadReputation: number; block: number; seatPct: number; days: { join: number; dd: number; offer: number; sign: number; exit: number; sell: number } };
  decision?: { title: string; text: string; options: DecisionOption[]; decisive: Record<string, boolean>; partner: string; due: string };
  conflict?: { offer: number; due: string };
  canBlock: boolean;
  exitIn: number;
  secondaryIn: number;
  ipo: boolean;
  ev?: number;
  daysLeft: number;
  revision: number;
}

export function ConsortiumDesk(d: ClubDeskData) {
  const { play, pending, error } = usePlay(d.revision);
  const err = error && (
    <p className="notice notice--bad" role="alert">
      {error}
    </p>
  );
  if (d.status === "teaser") return <JoinForm d={d} play={play} pending={pending} err={err} />;
  if (d.status === "dd") return <DdForm d={d} play={play} pending={pending} err={err} />;
  if (d.status === "table" || d.status === "signing") return <Table d={d} play={play} pending={pending} err={err} />;
  if (d.status === "held") return <Held d={d} play={play} pending={pending} err={err} />;
  return null;
}

type Play = ReturnType<typeof usePlay>["play"];
interface Part {
  d: ClubDeskData;
  play: Play;
  pending: boolean;
  err: React.ReactNode;
}

function cashOf(d: ClubDeskData, id: string): number {
  return d.payers.find((p) => p.id === id)?.cash ?? 0;
}

/** Der gewählten Holding fehlt Geld: direkt vom Privatkonto einlegen. */
function TopUp({ d, payer, amount }: { d: ClubDeskData; payer: string; amount: number }) {
  const h = payer === "p" ? undefined : d.payers.find((p) => p.id === payer);
  if (!h || amount <= h.cash) return null;
  return <HoldingTopUp holdingId={h.id} holdingName={h.name} missing={amount - h.cash} privateCash={cashOf(d, "p")} revision={d.revision} />;
}

function PayerSelect({ d, payer, setPayer }: { d: ClubDeskData; payer: string; setPayer: (id: string) => void }) {
  if (d.payers.length < 2) return null;
  return (
    <label className="tko-slider">
      <span className="tko-slider__head">
        <b>Wer zahlt und kassiert</b>
      </span>
      <select value={payer} onChange={(e) => setPayer(e.target.value)}>
        {d.payers.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {eur(p.cash)}
          </option>
        ))}
      </select>
      <span className="muted small">Über eine Holding sind Verkaufsgewinne zu 95 % steuerfrei, privat gilt das Teileinkünfteverfahren.</span>
    </label>
  );
}

function JoinForm({ d, play, pending, err }: Part) {
  const [role, setRole] = useState<"co" | "lead">(d.canLead ? "lead" : "co");
  const range = role === "lead" ? d.limits.leadShare : d.limits.coShare;
  const [share, setShare] = useState(range[0]);
  const s = Math.min(range[1], Math.max(range[0], share));
  const [fund, setFund] = useState(Boolean(d.fundOffer));
  const [payer, setPayer] = useState(d.payer);
  const st = clubStructure(d.ask, d.ebitda, d.regime, role);
  const mine = Math.round((st.equity * s) / 100);
  const fundAmount = fund && d.fundOffer ? Math.min(mine, Math.max(d.fundOffer.amount, 0)) : 0;
  const short = mine > cashOf(d, payer);
  return (
    <section className="tko" aria-label="Zusage zum Konsortium">
      <div className="tko__grid">
        <div className="tko__panel">
          <div className="tko__head">
            <h2>Deine Rolle</h2>
            <span>Zusage kostet {d.limits.days.join} Tag</span>
          </div>
          <div className="hebel" role="group" aria-label="Rolle im Konsortium">
            <button type="button" aria-pressed={role === "co"} onClick={() => setRole("co")}>
              <span>
                <b>Co-Investor</b>
                <br />
                <small className="muted">
                  {d.limits.coShare[0]} bis {d.limits.coShare[1]} % · {d.sponsor} führt, du zahlst mit. Veto ab {d.limits.block} %, Beiratssitz ab {d.limits.seatPct} %.
                </small>
              </span>
            </button>
            <button type="button" aria-pressed={role === "lead"} disabled={!d.canLead} onClick={() => setRole("lead")}>
              <span>
                <b>Lead</b>
                <br />
                <small className="muted">
                  {d.canLead
                    ? `${d.limits.leadShare[0]} bis ${d.limits.leadShare[1]} % · du verhandelst den Preis, führst den Beirat, entscheidest über den Exit und bekommst Gebühren.`
                    : `ab Ruf ${d.limits.leadReputation}`}
                </small>
              </span>
            </button>
          </div>
          <label className="tko-slider">
            <span className="tko-slider__head">
              <b>Dein Anteil am Eigenkapital</b>
              <b>
                {s} % · {mio(mine)}
              </b>
            </span>
            <input type="range" min={range[0]} max={range[1]} step={1} value={s} onChange={(e) => setShare(Number(e.target.value))} />
            <span className="muted small">Beim geforderten Preis. Nach Prüfung und Verhandlung ändert sich der Betrag, der Prozentsatz bleibt.</span>
          </label>
          {d.fundOffer && (
            <label className="tko__pledge">
              <input type="checkbox" checked={fund} onChange={(e) => setFund(e.target.checked)} />
              <span>
                <b>{d.fundOffer.name} investiert mit</b>
                <small>Bis zur Höhe deines eigenen Tickets, höchstens {mio(d.fundOffer.amount)} nach heutigem Stand. Erlöse fließen anteilig in den Fonds.</small>
              </span>
            </label>
          )}
          <PayerSelect d={d} payer={payer} setPayer={setPayer} />
          {short && <p className="notice notice--warn">Heute fehlen dafür {eur(mine - cashOf(d, payer))}. Bezahlt wird erst beim Signing.</p>}
          <TopUp d={d} payer={payer} amount={mine} />
          {err}
          <div className="tko__actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={pending || d.daysLeft < d.limits.days.join}
              onClick={() => play({ type: "consortium", dealId: d.id, move: "join", role, share: s, fund, payer })}
            >
              Zusagen ({d.limits.days.join} Tag)
            </button>
            <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "decline" })}>
              Absagen
            </button>
          </div>
        </div>
        <Sources price={d.ask} d={d} role={role} share={s} fundAmount={fundAmount} title="Finanzierung beim geforderten Preis" />
      </div>
    </section>
  );
}

function DdForm({ d, play, pending, err }: Part) {
  const [picks, setPicks] = useState<DdModule[]>(d.ddCosts.slice(0, 2).map((m) => m.module));
  const share = d.share ?? 0;
  const mine = d.ddCosts.filter((m) => picks.includes(m.module)).reduce((s, m) => s + Math.round((m.cost * share) / 100 / 1000) * 1000, 0);
  return (
    <section className="tko__panel" aria-labelledby="club-dd">
      <div className="tko__head">
        <h2 id="club-dd">Due Diligence im Konsortium</h2>
        <span>Kosten teilen sich die Partner nach Anteil · {d.limits.days.dd} Tage</span>
      </div>
      <p className="muted small">Jedes Prüfmodul deckt eine Art Problem auf und senkt den Preis, den das Konsortium vertreten kann. Ab zwei Modulen kennst du die Schmerzgrenze ungefähr.</p>
      <div className="hebel">
        {d.ddCosts.map((m) => {
          const on = picks.includes(m.module);
          return (
            <button key={m.module} type="button" aria-pressed={on} onClick={() => setPicks(on ? picks.filter((p) => p !== m.module) : [...picks, m.module])}>
              <span>
                <b>{m.title}</b>
                <br />
                <small className="muted">{m.text}</small>
              </span>
              <span>{eur(Math.round((m.cost * share) / 100 / 1000) * 1000)}</span>
            </button>
          );
        })}
      </div>
      <TopUp d={d} payer={d.payer} amount={mine} />
      {err}
      <div className="tko__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={pending || (picks.length > 0 && d.daysLeft < d.limits.days.dd)}
          onClick={() => play({ type: "consortium", dealId: d.id, move: "dd", modules: picks })}
        >
          {picks.length > 0 ? `Prüfen lassen, dein Anteil ${eur(mine)}` : "Ohne Prüfung an den Tisch"}
        </button>
        <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "leave" })}>
          Aussteigen
        </button>
      </div>
    </section>
  );
}

const TONES: { id: ClubTone; label: string; text: string; factor: number }[] = [
  { id: "harder", label: "Härter verhandeln", text: "3 % unter dem Vorschlag des Leads. Spart Geld, kostet Laune.", factor: 0.97 },
  { id: "follow", label: "Dem Lead folgen", text: "Das Konsortium bietet, was der Lead vorschlägt.", factor: 1 },
  { id: "softer", label: "Entgegenkommen", text: "3 % darüber. Hebt die Laune, kostet Geld.", factor: 1.03 },
];

function Table({ d, play, pending, err }: Part) {
  const lead = d.role === "lead";
  const agreed = d.status === "signing" ? d.agreed : undefined;
  const open = d.status === "table" && d.tableStatus === "open";
  const lastOffer = d.tableRounds[d.tableRounds.length - 1]?.offer;
  const [price, setPrice] = useState(Math.round((lastOffer ?? d.ask * 0.9) / 100_000) * 100_000);
  const [tone, setTone] = useState<ClubTone>("follow");
  const shown = agreed ?? (lead ? price : Math.round((d.proposal * (TONES.find((t) => t.id === tone)?.factor ?? 1)) / 100_000) * 100_000);
  const left = d.rounds - d.played;
  const last = d.tableRounds[d.tableRounds.length - 1];
  const paper = (title: string, p: number, note: string) => ({
    title,
    lines: [
      { label: "Unternehmenswert", value: mio(p) },
      { label: "Multiple", value: x(p / Math.max(1, d.ebitda)) },
    ],
    note,
  });
  const st = clubStructure(shown, d.ebitda, d.regime, d.role ?? "co");
  const mine = Math.round((st.equity * (d.share ?? 0)) / 100);
  const [payer, setPayer] = useState(d.payer);
  const short = mine > cashOf(d, payer);
  const fundAmount = d.fundOffer ? Math.min(mine, d.fundOffer.amount) : 0;
  return (
    <section className="tko" aria-label={`Verhandlung: ${d.name}`}>
      <NegotiationDesk
        scene
        name={d.sellerPerson}
        role={d.sellerTitle}
        look="exec"
        mood={d.mood}
        relieved={Boolean(agreed)}
        gone={d.tableStatus === "walked" || d.tableStatus === "left"}
        played={Math.min(d.played, d.rounds)}
        rounds={d.rounds}
        bubble={agreed ? "„Wir sind uns einig. Die Anwälte setzen den Vertrag auf.“" : (last?.say ?? "„Sie kennen unsere Vorstellung. Was bietet Ihr Konsortium?“")}
        bubbleNote={agreed ? "Einigung" : last ? `Runde ${d.played}` : (d.rivalName && `Mitbieter: ${d.rivalName}`) || undefined}
        offer={paper(agreed ? "Einigung" : "Forderung des Verkäufers", agreed ?? d.counter, d.played > 0 ? `nach Runde ${d.played}` : "Ausgangspreis nach Prüfung")}
        counter={paper(lead ? "Dein Angebot" : `Angebot des Konsortiums`, shown, agreed ? "per Handschlag" : lead ? "noch nicht hingelegt" : `Vorschlag ${d.sponsor}`)}
        painThreshold={null}
        painText={d.painRange ? `${mio(d.painRange[0])} bis ${mio(d.painRange[1])}` : undefined}
        painHint="verdeckt: mindestens zwei Prüfmodule verraten sie ungefähr"
      />
      <div className="tko__grid">
        <div className="tko__panel">
          <div className="tko__head">
            <h2>{agreed ? "Signing" : lead ? "Dein Angebot als Lead" : "Deine Stimme im Konsortium"}</h2>
            <span>{agreed ? `kostet ${d.limits.days.sign} Tage` : open ? `Runde ${Math.min(d.played + 1, d.rounds)} von ${d.rounds}` : "Verhandlung beendet"}</span>
          </div>
          {open && lead && (
            <label className="tko-slider">
              <span className="tko-slider__head">
                <b>Preis (Unternehmenswert)</b>
                <b>
                  {x(price / Math.max(1, d.ebitda))} · {mio(price)}
                </b>
              </span>
              <input
                type="range"
                min={Math.round((d.ask * 0.7) / 100_000) * 100_000}
                max={Math.round((d.ask * 1.05) / 100_000) * 100_000}
                step={100_000}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
              />
              <span className="muted small">
                Gefordert sind {mio(d.counter)} ({x(d.counter / Math.max(1, d.ebitda))} EBITDA). Weit unter der Schmerzgrenze verärgert ihn, unter 25 steht er auf.
              </span>
            </label>
          )}
          {open && !lead && (
            <div className="hebel" role="group" aria-label="Deine Linie">
              {TONES.map((t) => (
                <button key={t.id} type="button" aria-pressed={tone === t.id} onClick={() => setTone(t.id)}>
                  <span>
                    <b>{t.label}</b>
                    <br />
                    <small className="muted">{t.text}</small>
                  </span>
                  <span>{mio(Math.round((d.proposal * t.factor) / 100_000) * 100_000)}</span>
                </button>
              ))}
            </div>
          )}
          {agreed && (
            <p className="muted small">
              Kaufpreis {mio(agreed)}. Mit der Unterschrift zahlst du deinen Anteil am Eigenkapital{d.fundOffer ? ", dein Fonds legt dazu" : ""}. Danach hält das Konsortium die Firma mindestens drei Jahre.
            </p>
          )}
          {short && (agreed || open) && <p className="notice notice--bad">Für deinen Anteil fehlen {eur(mine - cashOf(d, payer))}.</p>}
          {agreed && <PayerSelect d={d} payer={payer} setPayer={setPayer} />}
          {(agreed || open) && <TopUp d={d} payer={payer} amount={mine} />}
          {err}
          <div className="tko__actions">
            {open && (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={pending || left <= 0 || d.daysLeft < d.limits.days.offer}
                  onClick={() => play(lead ? { type: "consortium", dealId: d.id, move: "offer", price } : { type: "consortium", dealId: d.id, move: "offer", tone })}
                >
                  {left > 0 ? `Angebot hinlegen (${d.limits.days.offer} Tag)` : "Keine Runde mehr"}
                </button>
                {d.played > 0 && last?.counter && (
                  <button type="button" className="btn" disabled={pending || d.daysLeft < d.limits.days.offer} onClick={() => play({ type: "consortium", dealId: d.id, move: "accept" })}>
                    Gegenangebot annehmen ({mio(last.counter)})
                  </button>
                )}
              </>
            )}
            {agreed && (
              <SignButton
                action={{ type: "consortium", dealId: d.id, move: "sign", payer }}
                revision={d.revision}
                weg={d.weg}
                vertrag={d.name}
                days={d.limits.days.sign}
                disabled={pending || short || d.daysLeft < d.limits.days.sign}
              >
                Unterschreiben
              </SignButton>
            )}
            {(open || agreed) && (
              <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "leave" })}>
                Aussteigen
              </button>
            )}
          </div>
        </div>
        <Sources price={shown} d={d} role={d.role ?? "co"} share={d.share ?? 0} fundAmount={fundAmount} title="Mittelherkunft und -verwendung" />
      </div>
      {d.tableRounds.length > 0 && (
        <ol className="tko__log" aria-label="Verlauf">
          {d.tableRounds.map((r, i) => (
            <li key={i}>
              <b>Runde {i + 1}:</b> Konsortium {mio(r.offer)}
              {r.counter ? `, Verkäufer ${mio(r.counter)}` : ""}. {r.say}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Sources({ price, d, role, share, fundAmount, title }: { price: number; d: ClubDeskData; role: "co" | "lead"; share: number; fundAmount: number; title: string }) {
  const st = clubStructure(price, d.ebitda, d.regime, role);
  const mine = Math.round((st.equity * share) / 100);
  const fund = Math.min(fundAmount, Math.max(0, st.equity - mine));
  const partners = Math.max(0, st.equity - mine - fund);
  const uses = price + st.fees + st.leadFee;
  const bar = (n: number) => `${(n / Math.max(1, uses)) * 100}%`;
  return (
    <div className="tko__panel">
      <div className="tko__head">
        <h2>{title}</h2>
        <span>{mio(uses)}</span>
      </div>
      <div
        className="tko__bars"
        role="img"
        aria-label={`Verwendung ${mio(uses)}; Herkunft: Akquisitionskredit ${mio(st.bank)}, Partner ${mio(partners)}, dein Anteil ${mio(mine)}${fund > 0 ? `, Fonds ${mio(fund)}` : ""}`}
      >
        <span>Verwendung</span>
        <div className="tko__bar">
          <i className="tko-c--price" style={{ width: bar(price) }} />
          <i className="tko-c--fees" style={{ width: bar(st.fees + st.leadFee) }} />
        </div>
        <span>Herkunft</span>
        <div className="tko__bar">
          <i className="tko-c--bank" style={{ width: bar(st.bank) }} />
          <i className="tko-c--vendor" style={{ width: bar(partners) }} />
          <i className="tko-c--fund" style={{ width: bar(fund) }} />
          <i className="tko-c--equity" style={{ width: bar(mine) }} />
        </div>
      </div>
      <dl className="tko__legend">
        <div>
          <dt>
            <i className="tko-c--price" /> Kaufpreis
          </dt>
          <dd>{mio(price)}</dd>
        </div>
        <div>
          <dt>
            <i className="tko-c--bank" /> Akquisitionskredit
          </dt>
          <dd>{mio(st.bank)}</dd>
        </div>
        <div>
          <dt>
            <i className="tko-c--fees" /> Kosten und Lead-Gebühr
          </dt>
          <dd>{mio(st.fees + st.leadFee)}</dd>
        </div>
        <div>
          <dt>
            <i className="tko-c--vendor" /> Partner
          </dt>
          <dd>{mio(partners)}</dd>
        </div>
        <div />
        <div>
          <dt>
            <i className="tko-c--equity" /> Dein Anteil ({share} %)
          </dt>
          <dd>{mio(mine)}</dd>
        </div>
        {fund > 0 && (
          <>
            <div />
            <div>
              <dt>
                <i className="tko-c--fund" /> {d.fundOffer?.name ?? "Fonds"}
              </dt>
              <dd>{mio(fund)}</dd>
            </div>
          </>
        )}
      </dl>
      <p className="muted small">
        Kredit {x(st.leverage)} EBITDA zu {pct(st.rate)}, er liegt in der Firma und wird aus ihrem Cashflow getilgt.
        {role === "lead" ? ` Als Lead bekommst du beim Abschluss ${mio(st.leadFee)} und danach eine monatliche Betreuungsgebühr.` : ""}
      </p>
    </div>
  );
}

function Held({ d, play, pending, err }: Part) {
  const lead = d.role === "lead";
  return (
    <div className="g g-boerse">
      {d.decision && (
        <section className="card feature" aria-labelledby="club-dec">
          <div className="ch">
            <div>
              <h2 id="club-dec">Im Beirat: {d.decision.title}</h2>
              <small>Antwort bis Ende {d.decision.due}. Ohne Antwort entscheiden die Partner.</small>
            </div>
          </div>
          <p>{d.decision.text}</p>
          <p className="small">Die Partner wollen: {d.decision.options.find((o) => o.id === d.decision!.partner)?.label ?? d.decision.partner}.</p>
          <div className="tko__actions">
            {d.decision.options.map((o) => (
              <button key={o.id} type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "decide", choice: o.id })}>
                {o.label}
                {d.decision!.decisive[o.id] ? " · entscheidet" : ""}
              </button>
            ))}
          </div>
          <ul className="small">
            {d.decision.options.map((o) => (
              <li key={o.id}>
                <b>{o.label}:</b> {o.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      {d.conflict && (
        <section className="card feature" aria-labelledby="club-conf">
          <div className="ch">
            <div>
              <h2 id="club-conf">Der Partner will verkaufen</h2>
              <small>Antwort bis Ende {d.conflict.due}</small>
            </div>
          </div>
          <p>
            Ein Käufer bietet {mio(d.conflict.offer)} für die ganze Firma. {d.canBlock ? "Du kannst blockieren." : `Blockieren kannst du erst ab ${d.limits.block} % oder als Lead; sonst zieht dich der Partner mit (Drag-along).`}
          </p>
          <div className="tko__actions">
            <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "conflict", choice: "tag" })}>
              Mitverkaufen
            </button>
            <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "conflict", choice: "buy" })}>
              Partner auskaufen
            </button>
            <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "conflict", choice: "block" })}>
              {d.canBlock ? "Blockieren" : "Ablehnen (wird überstimmt)"}
            </button>
          </div>
        </section>
      )}
      <section className="card" aria-labelledby="club-exit">
        <div className="ch">
          <div>
            <h2 id="club-exit">{lead ? "Exit" : "Ausstieg"}</h2>
            <small>{lead ? "Du entscheidest als Lead über Zeitpunkt und Weg." : `${d.sponsor} entscheidet über den Verkauf der Firma.`}</small>
          </div>
        </div>
        {lead ? (
          d.exitIn > 0 ? (
            <p className="muted">Verkaufen könnt ihr frühestens in {d.exitIn} Monaten; so ist es im Konsortialvertrag vereinbart.</p>
          ) : (
            <div className="tko__actions">
              <button type="button" className="btn btn--primary btn--sm" disabled={pending || d.daysLeft < d.limits.days.exit} onClick={() => play({ type: "consortium", dealId: d.id, move: "exit", kind: "sale" })}>
                An einen Strategen verkaufen ({d.limits.days.exit} Tage)
              </button>
              <button type="button" className="btn btn--sm" disabled={pending || !d.ipo || d.daysLeft < d.limits.days.exit} onClick={() => play({ type: "consortium", dealId: d.id, move: "exit", kind: "ipo" })}>
                Börsengang{d.ipo ? "" : " (Markt oder Größe passen nicht)"}
              </button>
            </div>
          )
        ) : d.secondaryIn > 0 ? (
          <p className="muted">Der Lead kauft deinen Anteil frühestens in {d.secondaryIn} Monaten zurück, mit Abschlag.</p>
        ) : (
          <button type="button" className="btn btn--sm" disabled={pending || d.daysLeft < d.limits.days.sell} onClick={() => play({ type: "consortium", dealId: d.id, move: "sell" })}>
            Anteil an den Lead verkaufen (15 % Abschlag)
          </button>
        )}
        {err}
      </section>
    </div>
  );
}
