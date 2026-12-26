import Link from "next/link";
import { notFound } from "next/navigation";
import { currentGame } from "@/lib/current-game";
import { monthLabel, monthName } from "@/lib/game/config";
import { clubFundAmount, clubView, CONSORTIUM, knownEbitda, type ClubExitKind, type ClubStatus } from "@/lib/game/consortium";
import { daysLeft } from "@/lib/game/engine";
import { eur, eurShort } from "@/components/game/format";
import { LineChart } from "@/components/ui/Charts";
import { ConsortiumDesk } from "./ConsortiumDesk";
import { fahrtVon } from "@/lib/reise";
import { wegZumNotar } from "@/lib/game/travel";
import { weltAn } from "@/lib/welt-an";

// Ein Konsortial-Buyout: Teaser, Prüfung, Tisch, Signing, Halten und Exit auf einer Seite.

const STATUS: Record<ClubStatus, string> = {
  teaser: "Einladung",
  dd: "Prüfung",
  table: "Verhandlung",
  signing: "Signing",
  held: "Im Bestand",
  exited: "Verkauft",
  declined: "Abgesagt",
  lost: "Nicht bekommen",
  expired: "Abgelaufen",
};
const EXIT: Record<ClubExitKind, string> = {
  sale: "Verkauf an einen Strategen",
  ipo: "Börsengang",
  tag: "Mitverkauf mit dem Partner",
  drag: "Verkauf auf Verlangen des Partners",
  secondary: "Anteil an den Partner verkauft",
  sponsor: "Verkauf durch den Lead",
  insolvency: "Insolvenz",
};
const x = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;
const mio = (n: number) => (Math.abs(n) >= 999_500_000 ? eurShort(n) : `${(n / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 0 })} Mio.`);

export async function Consortium({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const v = clubView(state, id);
  if (!v) notFound();
  const weg = (await weltAn()) ? fahrtVon(wegZumNotar(state)) : undefined;
  const d = v.deal;
  const ebitda = d.status === "held" || d.status === "exited" ? (d.ebitdaNow ?? d.ebitda) : knownEbitda(d);
  const share = d.share ?? 0;
  const found = d.findings.filter((f) => f.found);
  const fundCap = clubFundAmount(state, Number.MAX_SAFE_INTEGER, true);
  const headline = v.ev ?? d.price ?? (d.status === "table" || d.status === "signing" ? (d.table?.agreed ?? v.counter) : v.ask);
  const history = (d.history ?? []).map((h) => ({ label: monthName(h.month).slice(0, 3), value: Math.round((h.value * share) / 100) }));
  const lead =
    d.status === "teaser"
      ? `${d.sponsor} bietet dir einen Platz im Konsortium. Verkäufer: ${d.seller}. Die Einladung gilt bis Ende ${monthLabel(d.due)}.`
      : d.status === "held"
        ? `Seit ${monthLabel(d.since ?? state.month)} im Bestand. ${d.role === "lead" ? "Du führst das Konsortium." : `${d.sponsor} führt, du bist Co-Investor.`}${d.seat ? " Du sitzt im Beirat." : ""}`
        : d.status === "exited" && d.exit
          ? `${EXIT[d.exit.kind]} in ${monthLabel(d.exit.month)}.`
          : `${d.role === "lead" ? "Du führst das Konsortium" : `${d.sponsor} führt das Konsortium`}. Verkäufer: ${d.seller}.`;
  const verlauf =
    history.length >= 2 ? (
      <section className="panel club__chart" aria-labelledby="club-chart">
        <div className="ch">
          <div>
            <h2 id="club-chart">Wert deines Anteils</h2>
            <small>Eigenkapital nach Schulden, Monatsabschlüsse</small>
          </div>
        </div>
        <LineChart x={history.map((h) => h.label)} y={history.map((h) => h.value)} fmt={mio} tipFmt={eur} label={`Wert deines Anteils an ${d.name}`} />
      </section>
    ) : null;
  return (
    <div className="page mna mna--acq mna--club">
      <header className="page__head">
        <nav className="crumbs" aria-label="Pfad">
          <Link href="/nachfolge#konsortien">Konsortien</Link>
          <span aria-hidden="true">/</span>
          <span>{d.name}</span>
        </nav>
        <p className="eyebrow">
          Konsortial-Buyout · {STATUS[d.status]} · {d.sector}
        </p>
        <h1 className="page__title">{d.name}</h1>
        <p className="page__lead">{lead}</p>
      </header>

      <section className="kpis" aria-label="Eckdaten">
        <div>
          <small>{d.status === "held" ? "Unternehmenswert heute" : d.price ? "Kaufpreis" : d.table?.agreed ? "Vereinbart" : "Gefordert"}</small>
          <b>{eur(headline)}</b>
          <span>{x(headline / Math.max(1, ebitda))} EBITDA</span>
        </div>
        <div>
          <small>EBITDA im Jahr</small>
          <b>{eur(ebitda)}</b>
          <span>{d.status === "held" ? `Kredit ${eur(d.debt ?? 0)}` : `Plan: +${Math.round(d.growth * 100)} % im Jahr`}</span>
        </div>
        <div>
          <small>Deine Rolle</small>
          <b>{d.role === "lead" ? "Lead" : d.role === "co" ? "Co-Investor" : "offen"}</b>
          <span>{d.role ? `${share.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %${d.fundShare ? ` + Fonds ${d.fundShare.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %` : ""}` : `${CONSORTIUM.coShare[0]} bis ${CONSORTIUM.leadShare[1]} % möglich`}</span>
        </div>
        <div>
          <small>{d.status === "exited" ? "Dein Erlös" : d.status === "held" ? "Dein Anteil wert" : "Mitbieter"}</small>
          <b>{d.status === "exited" ? eur(d.exit?.mine ?? 0) : d.status === "held" ? eur(v.mine ?? 0) : (v.rivalName ?? "keiner bekannt")}</b>
          <span>
            {d.status === "exited" && d.exit
              ? `${x(d.exit.moic)} deines Einsatzes`
              : d.status === "held"
                ? `eingesetzt ${eur(d.cost ?? 0)}${d.fees ? ` · Gebühren ${eur(d.fees)}` : ""}`
                : `Lead ab Ruf ${CONSORTIUM.leadReputation}`}
          </span>
        </div>
      </section>

      {found.length > 0 && (
        <section className="panel" aria-labelledby="club-found">
          <h2 id="club-found" className="panel__title">
            Befunde der Prüfung
          </h2>
          <ul className="list">
            {found.map((f) => (
              <li key={f.kind} className="list__row">
                <b>{f.title}</b>
                <span className="muted small">
                  {f.text} Preisabschlag {Math.round(f.priceCut * 100)} %.
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConsortiumDesk
        id={d.id}
        name={d.name}
        status={d.status}
        {...(d.role ? { role: d.role } : {})}
        {...(d.share !== undefined ? { share: d.share } : {})}
        growth={d.growth}
        {...(d.fundShare ? { fundShare: d.fundShare } : {})}
        {...(v.held ? { held: v.held } : {})}
        sponsor={d.sponsor}
        sellerPerson={d.sellerPerson}
        sellerTitle={d.sellerTitle}
        ask={v.ask}
        ebitda={knownEbitda(d)}
        regime={state.market.regime}
        rounds={v.rounds}
        played={v.played}
        counter={v.counter}
        proposal={v.proposal}
        mood={d.table?.mood ?? 50}
        {...(d.table ? { tableStatus: d.table.status } : {})}
        tableRounds={d.table?.rounds ?? []}
        {...(d.table?.agreed ? { agreed: d.table.agreed } : {})}
        {...(v.pain.range ? { painRange: v.pain.range } : {})}
        ddCosts={v.ddCosts.map((m) => ({ module: m.module, title: m.title, text: m.text, cost: m.cost }))}
        fundOffer={fundCap ? { amount: fundCap.amount, name: fundCap.name } : null}
        payers={v.payers}
        payer={d.payer ?? "p"}
        canLead={v.canLead}
        {...(v.rivalName ? { rivalName: v.rivalName } : {})}
        limits={{
          coShare: CONSORTIUM.coShare as [number, number],
          leadShare: CONSORTIUM.leadShare as [number, number],
          leadReputation: CONSORTIUM.leadReputation,
          block: CONSORTIUM.block,
          seatPct: CONSORTIUM.seatPct,
          control: CONSORTIUM.control,
          days: CONSORTIUM.days,
        }}
        {...(v.decision
          ? { decision: { title: v.decision.title, text: v.decision.text, options: v.decision.options, decisive: v.decision.decisive, partner: v.decision.partner, due: monthLabel(v.decision.due) } }
          : {})}
        {...(d.conflict ? { conflict: { offer: d.conflict.offer, due: monthLabel(d.conflict.due) } } : {})}
        canBlock={v.canBlock}
        exitIn={v.exitIn}
        secondaryIn={v.secondaryIn}
        ipo={v.ipo}
        daysLeft={daysLeft(state)}
        revision={revision}
        weg={weg}
        {...(d.status === "held" ? { verlauf } : {})}
      />

      {d.status !== "held" && verlauf}

      {d.log.length > 0 && (
        <section className="panel" aria-labelledby="club-log">
          <h2 id="club-log" className="panel__title">
            Chronik
          </h2>
          <ol className="list">
            {[...d.log].reverse().map((l, i) => {
              const [m, ...rest] = l.split(": ");
              return (
                <li key={i} className="list__row">
                  <span className="decision__month">{monthLabel(Number(m))}</span>
                  <span>{rest.join(": ")}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
