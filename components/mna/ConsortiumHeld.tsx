"use client";

import { useState } from "react";
import { FOKUS, type ClubFokus } from "@/lib/game/consortium";
import { HoldingTopUp } from "@/components/holding/HoldingControls";
import { usePlay } from "@/components/game/usePlay";
import { eur } from "@/components/game/format";
import type { ClubDeskData } from "./ConsortiumDesk";

// Die Firma im Bestand: was gerade eine Antwort braucht, wem sie gehört und was mehr Anteile
// öffnen, wohin der Lead steuert, woher der Wert kommt und was ein Verkauf heute brächte.

const mio = (n: number) => (Math.abs(n) >= 999_500_000 ? eur(n) : `${(n / 1_000_000).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mio. €`);
const plus = (n: number) => `${n >= 0 ? "+" : "−"}${mio(Math.abs(n))}`;
const x = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;
const proz = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const monate = (n: number) => `${n} ${n === 1 ? "Monat" : "Monaten"}`;

type Play = ReturnType<typeof usePlay>["play"];
interface Part {
  d: ClubDeskData;
  play: Play;
  pending: boolean;
}

export function ConsortiumHeld({ d, verlauf }: { d: ClubDeskData; verlauf?: React.ReactNode }) {
  const { play, pending, error } = usePlay(d.revision);
  const part = { d, play, pending };
  return (
    <div className="club">
      {error && (
        <p className="notice notice--bad club__voll" role="alert">
          {error}
        </p>
      )}
      <Frage {...part} />
      <Streit {...part} />
      <div className="club__spalte">
        <Eigentum key={`${d.share}-${d.revision}`} {...part} />
        <Woher d={d} />
      </div>
      <div className="club__spalte">
        <Kurs {...part} />
        <Ausstieg {...part} />
        {verlauf}
      </div>
    </div>
  );
}

function Frage({ d, play, pending }: Part) {
  const q = d.decision;
  if (!q) return null;
  return (
    <section className="panel club__voll club__frage" aria-labelledby="club-dec">
      <p className="eyebrow">Im Beirat · Antwort bis Ende {q.due}</p>
      <h2 id="club-dec" className="panel__title">
        {q.title}
      </h2>
      <p>{q.text}</p>
      <ul className="club__wahl">
        {q.options.map((o) => (
          <li key={o.id}>
            <b>{o.label}</b>
            {!d.held?.allein && o.id === q.partner && <span className="tag">So wollen es die Partner</span>}
            <span className="muted small">{o.text}</span>
            <button type="button" className="btn btn--sm" disabled={pending} onClick={() => play({ type: "consortium", dealId: d.id, move: "decide", choice: o.id })}>
              {q.decisive[o.id] ? "So machen wir es" : "Dafür stimmen"}
            </button>
          </li>
        ))}
      </ul>
      <p className="small muted">
        {d.role === "lead"
          ? d.held?.allein
            ? "Du entscheidest allein."
            : "Als Lead gilt dein Wort. Entscheidest du gegen die Partner, merken sie es sich: Dann verkaufen sie dir Anteile nur noch teurer."
          : `Wo „Dafür stimmen“ steht, entscheidet am Ende ${d.sponsor}.`}
      </p>
    </section>
  );
}

function Streit({ d, play, pending }: Part) {
  const c = d.conflict;
  if (!c) return null;
  const go = (choice: "tag" | "buy" | "block") => play({ type: "consortium", dealId: d.id, move: "conflict", choice });
  return (
    <section className="panel club__voll club__frage" aria-labelledby="club-conf">
      <p className="eyebrow">Antwort bis Ende {c.due}</p>
      <h2 id="club-conf" className="panel__title">
        Die Partner wollen verkaufen
      </h2>
      <p>Ein Käufer bietet {mio(c.offer)} für die ganze Firma.</p>
      <ul className="club__wahl">
        <li>
          <b>Mitverkaufen</b>
          <span className="muted small">Alle bekommen denselben Preis je Anteil. Das Geld kommt sofort.</span>
          <button type="button" className="btn btn--sm" disabled={pending} onClick={() => go("tag")}>
            Verkaufen
          </button>
        </li>
        <li>
          <b>Die Partner auskaufen</b>
          <span className="muted small">Du zahlst ihnen den gebotenen Preis. Danach gehört dir alles, und niemand redet mehr mit.</span>
          <button type="button" className="btn btn--sm" disabled={pending} onClick={() => go("buy")}>
            Auskaufen
          </button>
        </li>
        <li>
          <b>{d.canBlock ? "Blockieren" : "Ablehnen"}</b>
          <span className="muted small">
            {d.canBlock ? "Die Firma bleibt. Die Partner sind verärgert und kommen in zwei Jahren wieder." : `Unter ${d.limits.block} % ziehen dich die Partner trotzdem mit (Drag-along).`}
          </span>
          <button type="button" className="btn btn--sm" disabled={pending} onClick={() => go("block")}>
            {d.canBlock ? "Blockieren" : "Trotzdem ablehnen"}
          </button>
        </li>
      </ul>
    </section>
  );
}

/** Welche Rechte ein Anteil bringt. `haus` = du und dein Fonds zusammen. */
export function rechte(limits: ClubDeskData["limits"], sponsor: string, lead: boolean, haus: number): { text: string; ab: string; da: boolean }[] {
  return [
    { text: "Sitz im Beirat", ab: `ab ${limits.seatPct} %`, da: lead || haus >= limits.seatPct },
    { text: "Große Beschlüsse verhindern", ab: `ab ${limits.block} %`, da: lead || haus >= limits.block },
    { text: "Kurs, Beirat und Verkauf bestimmen", ab: `Lead oder ab ${limits.control} %, sonst ${sponsor}`, da: lead },
    { text: "Abschluss- und Betreuungsgebühr", ab: "nur der Lead", da: lead },
  ];
}

export function Rechte({ list }: { list: ReturnType<typeof rechte> }) {
  return (
    <ul className="club__rechte">
      {list.map((r) => (
        <li key={r.text} className={r.da ? "is-da" : undefined}>
          <span aria-hidden="true">{r.da ? "✓" : "–"}</span>
          <b>{r.text}</b>
          <small className="muted">{r.da ? "hast du" : r.ab}</small>
        </li>
      ))}
    </ul>
  );
}

function Eigentum({ d, play, pending }: Part) {
  const h = d.held!;
  const share = d.share ?? 0;
  const fonds = d.fundShare ?? 0;
  const haus = share + fonds;
  const [i, setI] = useState(0);
  const q = h.raise.quotes[Math.min(i, h.raise.quotes.length - 1)];
  const neu = haus + (q?.pct ?? 0);
  const lead = d.role === "lead";
  const geld = d.payers.find((p) => p.id === d.payer);
  const fehlt = q ? Math.max(0, q.price - (geld?.cash ?? 0)) : 0;
  const danach = q ? rechte(d.limits, d.sponsor, lead || neu >= d.limits.control, neu).filter((r, k) => r.da && !rechte(d.limits, d.sponsor, lead, haus)[k]!.da) : [];
  // Was genau dieser Schritt öffnet, steht schon auf dem Knopf.
  const tor = (pct: number) => (lead ? null : haus < d.limits.control && haus + pct >= d.limits.control ? "Führung" : haus < d.limits.block && haus + pct >= d.limits.block ? "Veto" : haus < d.limits.seatPct && haus + pct >= d.limits.seatPct ? "Beirat" : null);
  const zuWenigRuf = !lead && neu >= d.limits.control && !d.canLead;
  return (
    <section className="panel" aria-labelledby="club-own">
      <h2 id="club-own" className="panel__title">
        Wem die Firma gehört
      </h2>
      <div className="club__balken" role="img" aria-label={`Du ${proz(share)}${fonds > 0 ? `, dein Fonds ${proz(fonds)}` : ""}, Partner ${proz(100 - haus)}`}>
        <i className="club-c--du" style={{ width: `${share}%` }} />
        {fonds > 0 && <i className="club-c--fonds" style={{ width: `${fonds}%` }} />}
        {!h.raise.blocker && q && <i className="club-c--neu" style={{ width: `${q.pct}%` }} />}
      </div>
      <p className="club__legende">
        <span>
          <i className="club-c--du" /> Du <b>{proz(share)}</b>
        </span>
        {fonds > 0 && (
          <span>
            <i className="club-c--fonds" /> Dein Fonds <b>{proz(fonds)}</b>
          </span>
        )}
        <span>
          <i className="club-c--rest" /> Partner <b>{proz(Math.max(0, 100 - haus))}</b>
        </span>
      </p>
      <Rechte list={rechte(d.limits, d.sponsor, lead, haus)} />
      <h3 className="venture__sub">Nachlegen</h3>
      {h.raise.blocker || !q ? (
        <p className="muted small">{h.raise.blocker}</p>
      ) : (
        <>
          <div className="club__stufen" role="group" aria-label="Wie viel du dazukaufst">
            {h.raise.quotes.map((r, k) => (
              <button key={r.pct} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
                +{proz(r.pct)}
                {tor(r.pct) && <small> · {tor(r.pct)}</small>}
              </button>
            ))}
          </div>
          <p className="club__preis">
            <b>{mio(q.price)}</b>
            <span className="muted small">
              {q.premium >= 0 ? `${Math.round(q.premium * 100)} % über Wert` : `${Math.round(-q.premium * 100)} % unter Wert`} · {geld?.name ?? "Privat"} zahlt · danach {proz(neu)}
            </span>
          </p>
          <ul className="club__gruende small muted">
            {q.gruende.map((g) => (
              <li key={g.text}>
                {g.text} <b>{g.pct >= 0 ? "+" : "−"}
                {Math.abs(Math.round(g.pct * 100))} %</b>
              </li>
            ))}
          </ul>
          {danach.length > 0 && <p className="small">Neu für dich: {danach.map((r) => r.text).join(", ")}.</p>}
          {zuWenigRuf && <p className="notice notice--warn">Die Mehrheit geben dir die Partner erst ab Ruf {d.limits.leadReputation}.</p>}
          {fehlt > 0 && d.payer === "p" && <p className="notice notice--warn">Dafür fehlen dir {eur(fehlt)}.</p>}
          {fehlt > 0 && d.payer !== "p" && (
            <HoldingTopUp holdingId={d.payer} holdingName={geld?.name ?? "Holding"} missing={fehlt} privateCash={d.payers.find((p) => p.id === "p")?.cash ?? 0} revision={d.revision} />
          )}
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={pending || fehlt > 0 || zuWenigRuf || d.daysLeft < d.limits.days.raise}
            onClick={() => play({ type: "consortium", dealId: d.id, move: "raise", pct: q.pct })}
          >
            {proz(q.pct)} kaufen ({d.limits.days.raise} Tage)
          </button>
        </>
      )}
    </section>
  );
}

function Kurs({ d, play, pending }: Part) {
  const h = d.held!;
  const lead = d.role === "lead";
  const liste = (Object.keys(FOKUS) as ClubFokus[]).filter((f) => lead || f === h.fokus);
  return (
    <section className="panel" aria-labelledby="club-kurs">
      <h2 id="club-kurs" className="panel__title">
        Wohin die Firma steuert
      </h2>
      <p className="muted small">
        {lead ? (h.fokusIn > 0 ? `Den Kurs wechselst du frühestens in ${monate(h.fokusIn)} wieder.` : "Als Lead legst du den Kurs fest, höchstens einmal im Jahr.") : `Den Kurs bestimmt ${d.sponsor}. Ab ${d.limits.control} % bestimmst du ihn.`}
      </p>
      <div className="hebel" role="group" aria-label="Kurs der Firma">
        {liste.map((f) => (
          <button key={f} type="button" aria-pressed={f === h.fokus} disabled={!lead || pending || (f !== h.fokus && (h.fokusIn > 0 || d.daysLeft < d.limits.days.fokus))} onClick={() => f !== h.fokus && play({ type: "consortium", dealId: d.id, move: "fokus", fokus: f })}>
            <span>
              <b>{FOKUS[f].title}</b>
              <br />
              <small className="muted">{FOKUS[f].text}</small>
            </span>
            <span className="small club__tag">{f === h.fokus ? "läuft" : `${d.limits.days.fokus} Tag`}</span>
          </button>
        ))}
      </div>
      {!h.allein && (
        <>
          <h3 className="venture__sub">Stimmung der Partner</h3>
          <div className="markt__balken" role="img" aria-label={`Stimmung der Partner ${Math.round(h.laune)} von 100`}>
            <span style={{ width: `${h.laune}%` }} />
          </div>
          <p className="small muted">
            {h.laune < 40
              ? "Verärgert: Sie verkaufen teurer und drängen auf den Ausstieg."
              : h.laune < 70
                ? "Sachlich: Sie ziehen mit, solange die Zahlen stimmen."
                : "Sie vertrauen dir und kommen dir beim Preis entgegen."}
          </p>
        </>
      )}
    </section>
  );
}

function Woher({ d }: { d: ClubDeskData }) {
  const b = d.held!.bridge;
  if (!b) return null;
  const zeilen: [string, number, string][] = [
    ["Mehr Gewinn", b.betrieb, "EBITDA gegenüber dem Kauf"],
    ["Schulden", b.schulden, "getilgt oder neu aufgenommen"],
    ["Börsenklima", b.markt, "was der Markt für Firmen zahlt"],
  ];
  const max = Math.max(1, ...zeilen.map(([, v]) => Math.abs(v)));
  return (
    <section className="panel" aria-labelledby="club-woher">
      <h2 id="club-woher" className="panel__title">
        Woher der Wert kommt
      </h2>
      <p className="muted small">Eigenkapital der ganzen Firma seit dem Kauf</p>
      <dl className="club__bruecke">
        <div>
          <dt>Beim Kauf</dt>
          <dd>{mio(b.start)}</dd>
        </div>
        {zeilen.map(([label, v, note]) => (
          <div key={label}>
            <dt>
              {label}
              <small className="muted">{note}</small>
            </dt>
            <dd className={Math.abs(v) < 50_000 ? "muted" : v > 0 ? "pos" : "neg"}>
              <i style={{ width: `${(Math.abs(v) / max) * 100}%` }} aria-hidden="true" />
              {Math.abs(v) < 50_000 ? "unverändert" : plus(v)}
            </dd>
          </div>
        ))}
        <div className="club__summe">
          <dt>Heute</dt>
          <dd>{mio(b.now)}</dd>
        </div>
      </dl>
    </section>
  );
}

function Ausstieg({ d, play, pending }: Part) {
  const lead = d.role === "lead";
  const h = d.held!;
  const zu = lead ? d.exitIn : d.secondaryIn;
  return (
    <section className="panel" aria-labelledby="club-exit">
      <h2 id="club-exit" className="panel__title">
        {lead ? "Verkaufen" : "Aussteigen"}
      </h2>
      <p className="club__preis">
        <b>{mio(h.exitNow.mine)}</b>
        <span className="muted small">
          brächte ein Verkauf heute vor Steuern, das {x(h.exitNow.moic).replace("×", "")}-Fache deines Einsatzes{lead ? "" : " (mit 15 % Abschlag an den Lead)"}
        </span>
      </p>
      {zu > 0 ? (
        <p className="muted small">
          {lead ? `Verkaufen könnt ihr frühestens in ${monate(zu)}, so steht es im Konsortialvertrag. Gehört dir alles, entfällt die Frist.` : `Der Lead kauft deinen Anteil frühestens in ${monate(zu)} zurück.`}
        </p>
      ) : lead ? (
        <div className="tko__actions">
          <button type="button" className="btn btn--primary btn--sm" disabled={pending || d.daysLeft < d.limits.days.exit} onClick={() => play({ type: "consortium", dealId: d.id, move: "exit", kind: "sale" })}>
            An einen Strategen ({d.limits.days.exit} Tage)
          </button>
          <button type="button" className="btn btn--sm" disabled={pending || !d.ipo || d.daysLeft < d.limits.days.exit} onClick={() => play({ type: "consortium", dealId: d.id, move: "exit", kind: "ipo" })}>
            Börsengang ({d.limits.days.exit} Tage)
          </button>
          {!d.ipo && <small className="muted">Der Börsengang braucht 250 Mio. € Unternehmenswert und keinen schwachen Markt.</small>}
        </div>
      ) : (
        <button type="button" className="btn btn--sm" disabled={pending || d.daysLeft < d.limits.days.sell} onClick={() => play({ type: "consortium", dealId: d.id, move: "sell" })}>
          Anteil an den Lead verkaufen ({d.limits.days.sell} Tag)
        </button>
      )}
    </section>
  );
}
