import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentGame } from "@/lib/current-game";
import { monthLabel } from "@/lib/game/config";
import { acquisitionRedirect, acquisitionView } from "@/lib/game/mna-views";
import { ActionButton } from "@/components/game/ActionButton";
import { eur, pct } from "@/components/game/format";
import { DealDesk } from "./DealDesk";
import { HelpersPanel } from "@/components/network/HelpersPanel";
import { rivalFor, specialistsFor } from "@/lib/game/network-views";
import { duelView } from "@/lib/game/rivals-views";
import { DuelPanel } from "./DuelPanel";
import { TakeoverTable } from "./TakeoverTable";
import { takeoverView } from "@/lib/game/takeover";
import { fahrtVon } from "@/lib/reise";
import { wegZumNotar } from "@/lib/game/travel";
import { urkundeFuer, zumNotar } from "@/lib/game/urkunde";
import { gruendeFuer, passtZu } from "@/lib/game/suchauftrag";
import { Kunden } from "@/components/company/Kunden";
import { kundenView } from "@/lib/game/kunden";
import { weltAn } from "@/lib/welt-an";
import { PeKauf } from "@/components/pe/PeKauf";
import { peKauf } from "@/lib/game/pe";
import { WEGE, warumDu, wegVon } from "@/lib/game/herkunft";

// Übernahme strukturieren: ein Familienbetrieb aus der Post, von der
// Suchenden, oder ein Zukauf für die Plattform.

const SOURCE = { search: "Von deiner Suchenden", market: "Über einen M&A-Berater", referral: "Empfehlung", team: "Von deinem Deal-Team", fonds: "Von einem Fonds", sparte: "Sparte eines Konzerns" } as const;
const FIT_TITLE = { good: "gut", ok: "ordentlich", bad: "schlecht" } as const;
const FIT_TEXT = {
  good: "Gute Passung: Die Einsparungen kommen öfter, dazu Cross-Selling und gemeinsamer Einkauf, etwa 10 % des EBITDA im Jahr extra.",
  ok: "Durchschnitt: Synergien und Risiken wie bei jedem Zukauf.",
  bad: "Schlechte Passung: Die Integration kostet die Hälfte mehr, Schlüsselleute kündigen, Kunden gehen, und doppelte Strukturen fressen etwa 10 % des EBITDA im Jahr.",
} as const;
const x = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })}×`;

export async function Acquisition({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, revision } = await currentGame();
  const v = acquisitionView(state, id);
  if (!v) {
    // Signed, expired or merged: the page re-renders after the purchase, old links live on in mails.
    const next = acquisitionRedirect(state, id);
    if (next) redirect(next);
    notFound();
  }
  const addon = v.kind === "addon";
  const deal0 = addon ? undefined : state.startups.find((x) => x.id === id);
  const gruende = deal0 ? { ...gruendeFuer(state, deal0), passt: passtZu(state, deal0) } : null;
  const duel = addon ? null : duelView(state, id);
  const deal = deal0;
  // Große Übernahmen beurkundet der Notar vor Ort, kleine Verträge und Zukäufe kommen per Post.
  const weg = deal && zumNotar(v.ask) && (await weltAn()) ? fahrtVon(wegZumNotar(state)) : undefined;
  const urkunde = weg && deal ? urkundeFuer(state, deal) : undefined;
  const tko = deal && duel?.status !== "won" ? takeoverView(state, deal) : null;
  const kunden = deal ? kundenView(state, deal) : null;
  const pe = deal ? peKauf(state, deal) : null;
  const herkunft = deal ? WEGE[wegVon(deal)] : null;
  return (
    <div className="page mna mna--acq">
      <header className="page__head">
        <nav className="crumbs" aria-label="Pfad">
          {addon ? <Link href={`/firma/${v.platform!.id}#zukaeufe`}>{v.platform!.name}</Link> : <Link href="/nachfolge">Käufe und Verkäufe</Link>}
          <span aria-hidden="true">/</span>
          <span>{v.name}</span>
        </nav>
        <p className="eyebrow">
          {addon ? `Zukauf für ${v.platform!.name}` : `Übernahme · ${v.source ? SOURCE[v.source] : "Nachfolge"}`} · {v.sector}
        </p>
        <h1 className="page__title">{v.name}</h1>
        <p className="page__lead">
          {v.text.replace(/[^.!?]$/, "$&.")} {pe?.verkaeufer ? `Eigentümer: ${pe.verkaeufer.name}.` : pe?.konzern ? `Eigentümer: ${pe.konzern}.` : v.owner && `Inhaber: ${v.owner}.`} Das Angebot gilt bis Ende {monthLabel(v.expires)}.
        </p>
      </header>

      <section className="kpis" aria-label="Eckdaten">
        <div>
          <small>Umsatz im Monat</small>
          <b>{eur(v.revenue)}</b>
          <span>EBITDA-Marge {pct(v.margin)}</span>
        </div>
        <div>
          <small>EBITDA im Jahr</small>
          <b>{eur(v.ebitdaAdjusted)}</b>
          <span>{Math.abs(v.ebitdaAdjusted - v.ebitdaReported) > 1000 ? `laut Büchern ${eur(v.ebitdaReported)}` : "laut Büchern, ungeprüft"}</span>
        </div>
        <div>
          <small>Gefordert</small>
          <b>{eur(v.ask)}</b>
          <span>
            {x(v.multiple)} EBITDA · Faustregel {x(v.rule)}
          </span>
        </div>
        <div>
          <small>Preis nach Prüfung</small>
          <b>{eur(v.priceNow)}</b>
          <span>{addon ? "100 % der Firma" : `für ${v.stake} % der Firma`}</span>
        </div>
      </section>

      {herkunft && deal && (
        <aside className="panel herkunft" aria-label={`Herkunft: ${herkunft.name}`}>
          <b>{herkunft.name}</b>
          <p>
            <span>Warum du</span>
            {warumDu(state, deal)}
          </p>
          <p>
            <span>Reiz</span>
            {herkunft.besonders}
          </p>
          <p>
            <span>Haken</span>
            {herkunft.haken}
          </p>
        </aside>
      )}

      <section className="panel" aria-labelledby="risk-title">
        <p className="eyebrow">Vor dem Kauf</p>
        <h2 id="risk-title" className="panel__title">
          {v.risk.open.length > 0 ? `Ungeprüftes Risiko: bis zu ${eur(v.risk.amount)} (${pct(v.risk.share, 0)} des Preises)` : "Alle vier Bausteine geprüft"}
        </h2>
        {v.risk.open.length > 0 ? (
          <p className="muted">
            Offen: {v.risk.open.join(", ")}. Was die Prüfung nicht findet, kostet nach dem Kauf einen Anteil am Preis, bei einer großen Firma also viel Geld.
            {v.risk.fraud > 0 && ` Ein Bilanzbetrug ist selten, findet sich nur in der Financial DD und kann bis zu ${pct(v.risk.fraud, 0)} des Werts kosten.`}
          </p>
        ) : (
          <p className="muted">Kein ungeprüftes Risiko mehr: Was gefunden wurde, steckt im Preis.</p>
        )}
        {v.risk.open.length > 0 && v.risk.flags.length > 0 && (
          <p className="notice notice--warn">Auffällig: {v.risk.flags.join("; ")}. Das beweist nichts, macht eine gründliche Prüfung aber wichtiger.</p>
        )}
      </section>

      {pe && <PeKauf v={pe} id={id} revision={revision} />}

      {kunden && <Kunden view={kunden} />}

      {gruende && (gruende.passt.length > 0 || deal!.offer?.source === "team") && (
        <section className="panel" aria-labelledby="gruende-t">
          <h2 id="gruende-t" className="panel__title">
            {gruende.passt[0] ? `Passt zu ${gruende.passt[0].name}` : "Warum diese Firma?"}
          </h2>
          {gruende.passt[0] && (
            <p>
              Nach dem Kauf kannst du beide unter „Zukäufe“ zusammenlegen. Klappt das, spart ihr etwa <b>{eur(gruende.passt[0].spart)}</b> im Jahr, und beide zusammen wären rund <b>{eur(gruende.passt[0].zusammen)}</b> wert.
            </p>
          )}
          <ul className="fit-list">
            {gruende.dafuer.filter((t) => !t.startsWith("Passt zu")).map((t) => (
              <li key={t} className="fit-list__i fit-list__i--good">
                <span>{t}</span>
              </li>
            ))}
            {gruende.dagegen.map((t) => (
              <li key={t} className="fit-list__i fit-list__i--bad">
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {addon && v.platform && (
        <p className="notice">
          {v.platform.name} wird heute mit etwa {x(v.platform.multiple)} EBITDA bewertet, dieser Zukauf kostet {x(v.multiple)}. Den Unterschied nennt man Multiple-Arbitrage, aber
          nur, wenn die Integration gelingt. Laufende Integrationen: {v.platform.integrations}, dein Team schafft {v.platform.capacity} gleichzeitig.
        </p>
      )}
      {addon && v.fit && (
        <section className="panel" aria-labelledby="fit-title">
          <p className="eyebrow">Passung</p>
          <h2 id="fit-title" className="panel__title">
            {v.fit.known ? `Passt ${FIT_TITLE[v.fit.level!]} zu ${v.platform!.name}` : "Passung noch unbekannt"}
          </h2>
          {v.fit.known ? (
            <>
              <ul className="fit-list">
                {v.fit.criteria.map((c) => (
                  <li key={c.label} className={`fit-list__i fit-list__i--${c.value > 0 ? "good" : c.value < 0 ? "bad" : "ok"}`}>
                    <b>{c.label}</b> <span>{c.text}</span>
                  </li>
                ))}
              </ul>
              <p className="muted small">
                {FIT_TEXT[v.fit.level!]}
                {v.fit.by ? ` Geprüft von ${v.fit.by}, deinem Operating Partner an der Firma.` : ""}
              </p>
            </>
          ) : (
            <p className="muted">
              Ob Branche, Kultur, Standort und Kunden zusammenpassen, zeigt erst die Commercial Due Diligence oder ein Operating Partner an der Firma. Gute Passung bringt
              zusätzliche Synergien, schlechte kostet Integration, Leute und Wert.
            </p>
          )}
        </section>
      )}
      {addon && v.veto && <p className="notice notice--bad">{v.veto}</p>}
      {v.searcher && (
        <p className="notice">
          {v.searcher.name} wird nach dem Kauf Geschäftsführerin und bekommt 8 % der Firma, mit guten Zahlen bis zu 25 %. Ihre Führungserfahrung ({v.searcher.operator} von 100)
          senkt das Risiko der Übergabe.
        </p>
      )}

      {duel && <DuelPanel id={id} duel={duel} revision={revision} owner={v.owner} />}

      <HelpersPanel
        helpers={specialistsFor(state, id)}
        rival={rivalFor(state, id)}
        revision={revision}
        targetId={id}
        title="Spezialisten aus deinem Netzwerk"
        lead="Kennst du die richtigen Leute, wird die Prüfung billiger, die Finanzierung lockerer und das Kartellamt harmloser."
      />

      {v.found.length > 0 && (
        <section className="panel" aria-labelledby="found">
          <h2 id="found" className="panel__title">
            Gefunden
          </h2>
          <ul className="dd">
            {v.found.map((f) => (
              <li key={f.title} className="dd__fact dd__fact--bad">
                <b>{f.title}</b> {f.text} Preis −{Math.round(f.priceCut * 100)} %.
              </li>
            ))}
          </ul>
        </section>
      )}

      {!addon && deal && (
        <section className="panel ddc-teaser" aria-labelledby="dd-cfo-title">
          <p className="eyebrow">Schritt 1 · Due Diligence mit der CFO</p>
          <h2 id="dd-cfo-title" className="panel__title">
            {deal.diligence?.done ? "Prüfung abgeschlossen" : deal.diligence ? "Prüfung läuft" : "Bevor du verhandelst: prüfen"}
          </h2>
          <p className="muted">
            {deal.diligence?.done
              ? `${deal.diligence.log.filter((l) => l.missed).length === 0 ? "Nichts übersehen." : `${deal.diligence.log.filter((l) => l.missed).length} Punkte übersehen.`} Berater ${eur(deal.diligence.cost)}. ${deal.diligence.pain === "exact" ? "Die Schmerzgrenze des Inhabers liegt offen." : deal.diligence.pain === "range" ? "Die Schmerzgrenze ist eingegrenzt." : "Die Schmerzgrenze bleibt verdeckt."}`
              : "Mit Marie Lenz gehst du die neun Schritte durch und holst für jeden die richtigen Leute an den Tisch. Befunde senken den Preis, eine gründliche Prüfung verrät die Schmerzgrenze des Inhabers."}
          </p>
          <div className="panel__actions">
            <Link className={`btn${deal.diligence?.done ? "" : " btn--primary"}`} href={`/pruefung/${v.id}`}>
              {deal.diligence?.done ? "Prüfung ansehen" : deal.diligence ? "Prüfung fortsetzen" : "Prüfung starten"}
            </Link>
            {v.teamDd && !deal.diligence && v.dd.some((d) => !d.done) && (
              <ActionButton action={{ type: "examine", targetId: v.id, modules: v.dd.filter((d) => !d.done).map((d) => d.module) }} revision={revision}>
                {v.teamDd} prüft alles ({eur(v.dd.filter((d) => !d.done).reduce((sum, d) => sum + d.cost, 0))}, keine eigenen Tage)
              </ActionButton>
            )}
          </div>
          {!v.teamDd && !deal.diligence?.done && (
            <p className="muted small">Mit einem Operating Partner im Team übernimmt das Team die Prüfung: Berater zahlst du trotzdem, deine Tage bleiben frei.</p>
          )}
        </section>
      )}

      {!addon && tko && (
        <TakeoverTable
          name={v.name}
          t={tko}
          preview={v.preview}
          limits={v.limits}
          rule={v.rule}
          buyers={v.buyers}
          daysLeft={v.daysLeft}
          acquireDays={v.acquireDays}
          revision={revision}
          weg={weg}
          urkunde={urkunde}
          blocker={v.blocker}
          fund={v.fund}
          cover={v.cover}
        />
      )}

      {(addon || !tko) && (
        <DealDesk
          id={v.id}
          kind={v.kind}
          revision={revision}
          weg={weg}
          urkunde={urkunde}
          name={v.name}
          dd={v.dd}
          preview={v.preview}
          limits={v.limits}
          lowBid={v.lowBid}
          found={v.found.length}
          buyers={v.buyers}
          daysLeft={v.daysLeft}
          acquireDays={v.acquireDays}
          blocker={duel?.status === "open" ? "Erst das Bietgefecht entscheiden: erhöhen, Konzept vorlegen oder aussteigen." : v.blocker}
          integration={addon ? v.integration : undefined}
          group={addon ? { bank: v.platform!.bank, ebitda: v.platform!.ebitda } : undefined}
          fund={v.fund}
          cover={addon ? undefined : v.cover}
          teamDd={v.teamDd}
        />
      )}

      {!addon && (
        <div className="panel__actions">
          <ActionButton action={{ type: "decline", startupId: v.id }} revision={revision} variant="ghost" size="sm">
            Absagen
          </ActionButton>
        </div>
      )}
      <p className="muted small">
        Lernkarten im <Link href="/notizbuch">Notizbuch</Link>: Due Diligence, Quality of Earnings, Garantien und W&amp;I, Kauf mit Kredit, Covenant, Verkäuferdarlehen, Earn-out.
      </p>
    </div>
  );
}
