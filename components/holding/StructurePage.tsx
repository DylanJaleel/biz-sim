import { LUX_LEITUNG } from "@/lib/game/luxemburg-regeln";
import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { netWorth } from "@/lib/game/engine";
import { structureView } from "@/lib/game/holdco";
import { auszuegeVon, kontoLage } from "@/lib/game/konto";
import { dateText } from "@/lib/game/tax";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Disclosure } from "@/components/ui/Disclosure";
import { abroadView } from "@/lib/game/abroad";
import { auditChance, CONSUMPTION, openVga } from "@/lib/game/consumption";
import { holdingsOf, TAX } from "@/lib/game/tax";
import { HoldingTabs } from "./HoldingTabs";
import { MoveAbroad } from "./HoldingControls";
import { RegisterGraph } from "./RegisterGraph";

// Gesellschaftsstruktur: wem was gehört, wer mit am Tisch sitzt, welche Bank
// am Darlehen hängt, und ob eine Zwischenholding die Haftung trennt.

const q = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const p = (r: number) => q(r * 100);

export async function StructurePage() {
  const { state, revision } = await currentGame();
  const v = structureView(state, netWorth(state));
  const rows = [...v.holdings.flatMap((h) => h.companies.map((c) => ({ c, owner: h.name }))), ...v.privat.map((c) => ({ c, owner: "Du privat" }))];
  const abroad = abroadView(state);
  const vga = openVga(state);
  const risk = Math.max(0, ...holdingsOf(state).map(auditChance));
  return (
    <div className="page holding holding--structure">
      <header className="page__head">
        <p className="eyebrow">Holding · Struktur</p>
        <h1 className="page__title">Deine Gesellschaftsstruktur</h1>
        <p className="page__lead">
          Wem was gehört: du, deine Holdings und ihre Beteiligungen, wer mit am Tisch sitzt und welche Bank am Darlehen hängt. Tippe eine Firma an, um zu ihr zu springen.
        </p>
        {v.founded && <HoldingTabs current="/holding/struktur" />}
        {v.holdings.length > 0 && (
          <p>
            <a href={`#geld-${v.holdings[0]!.id}`} className="btn btn--sm">
              Wohin das Geld deiner Holdings geht
            </a>
          </p>
        )}
      </header>

      <section className="panel hg-panel" aria-labelledby="hg-title">
        <h2 id="hg-title" className="panel__title">
          Register-Graph
        </h2>
        <p className="muted small">
          Die Linien zeigen, wer wie viel hält. Verkauft eine Holding eine Beteiligung, sind 95 % des Gewinns steuerfrei (§ 8b KStG), effektiv rund 1,5 % statt rund 28 % privat.
          Das Geld bleibt in der Holding und arbeitet weiter; erst eine Ausschüttung an dich kostet Abgeltungsteuer.
        </p>
        <RegisterGraph
          v={v}
          revision={revision}
          month={state.month}
          geld={Object.fromEntries(holdingsOf(state).map((h) => [h.id, { auszuege: auszuegeVon(state, h.id), lage: kontoLage(state, h) }]))}
        />
        <Disclosure as="h3" headingId="hg-list" headingClass="hg-list__title" title="Als Liste anzeigen">
          <table className="st-table hg-list">
            <caption className="sr-only">Alle Beteiligungen mit Eigentümer</caption>
            <thead>
              <tr>
                <th scope="col">Firma</th>
                <th scope="col">Gehalten von</th>
                <th scope="col">Anteil</th>
                <th scope="col">Wert</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.c.id}>
                  <th scope="row">
                    <Link href={r.c.kind === "startup" ? `/firma/${r.c.id}` : `/plattform/${r.c.id}`}>{r.c.name}</Link>
                  </th>
                  <td>
                    {r.owner}
                    {r.c.lock ? ` · Sperrfrist bis ${dateText(r.c.lock.until)}` : ""}
                  </td>
                  <td>{q(r.c.stake)}</td>
                  <td>{eur(r.c.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="muted small">Du hältst noch keine Beteiligung.</p>}
        </Disclosure>
      </section>

      {v.holdings.length > 0 && (
        <section className="panel" aria-labelledby="family-title">
          <p className="eyebrow">Familienholding</p>
          <h2 id="family-title" className="panel__title">
            {v.family ? `Oben: die ${v.family.name}` : "Warum eine zweite Holding?"}
          </h2>
          <ul className="op-rules">
            <li>
              <b>Geld bleibt in der Familie:</b> Die Holdings unter der Familienholding schütten an sie aus, zu 95 % steuerfrei (§ 8b KStG, rund {p(TAX.taxable8b * TAX.corp)}). An dich
              privat kostet derselbe Gewinn {p(TAX.flat)}. Ohne Familienholding landet jede Ausschüttung bei dir.
            </li>
            <li>
              <b>Dort anlegen:</b> Mit dem Geld kauft die Familienholding Immobilien (Käuferin beim Kauf wählen) oder legt es im Depot an. Mieten kosten rund {p(TAX.corp)}, bei reiner
              Grundstücks- und Kapitalverwaltung nur {p(TAX.kst)} (erweiterte Kürzung, keine Gewerbesteuer). Privat wären es bis zu {p(TAX.top)}.
            </li>
            <li>
              <b>Haftung bleibt getrennt:</b> Die Mittelstand Holding mit deinen Firmen hängt darunter. Geht dort etwas schief, ist das Vermögen in der Familienholding sicher.
            </li>
            <li>
              <b>Wann privat besser ist:</b> Für Geld, das du privat ausgibst, führt kein Weg an der Ausschüttung vorbei. Und eine Immobilie privat ist nach zehn Jahren steuerfrei
              verkauft, in der Holding nie.
            </li>
          </ul>
          {!v.family && <p className="muted small">Gründe sie im Register-Graph oben unter „Neue Holding GmbH“ oder mache eine bestehende Holding dazu, dann hänge die anderen darunter.</p>}
        </section>
      )}

      {v.holdings.length > 0 && (
        <section className="panel" aria-labelledby="perk-title">
          <p className="eyebrow">Konsum über die Holding</p>
          <h2 id="perk-title" className="panel__title">
            Dienstwagen ja, Yacht eher nicht
          </h2>
          <ul className="op-rules">
            <li>
              <b>Dienstwagen:</b> Im Fuhrpark wählst du die Holding als Zahlerin. Den privaten Vorteil versteuerst du jeden Monat mit 1 % des Listenpreises zum persönlichen Satz.
            </li>
            <li>
              <b>Jet, Yacht, Villa, Penthouse:</b> Nur der nachweisbar betriebliche Teil ist erlaubt (Jet und Penthouse rund {p(CONSUMPTION.business.jet)}). Der Rest ist eine verdeckte
              Gewinnausschüttung, je Jahr rund {p(CONSUMPTION.use)} des Preises. Die Betriebsprüfung kommt alle paar Jahre, öfter bei viel Luxus: Dann zahlen Holding und du die Steuer
              nach, mit {p(TAX.auditInterest)} Zinsen im Jahr, und dein Ruf leidet.
            </li>
          </ul>
          {vga > 0 ? (
            <p className="notice notice--warn">
              Offene verdeckte Gewinnausschüttung: {eur(vga)}. Eine Prüfung würde rund {eur(vga * (TAX.corp + TAX.flat))} plus Zinsen nachfordern. Chance auf eine Prüfung im Juni:
              rund {p(risk)}.
            </p>
          ) : (
            <p className="muted small">Bisher bezahlt keine Holding etwas für dein Privatleben.</p>
          )}
        </section>
      )}

      {v.holdings.length > 0 && (
        <section className="panel" aria-labelledby="abroad-title">
          <p className="eyebrow">Ausland, legal</p>
          <h2 id="abroad-title" className="panel__title">
            {abroad.country ? `Du wohnst in ${abroad.name}` : "Wegzug in die Schweiz oder nach Dubai"}
          </h2>
          {abroad.country ? (
            <p>
              Seit {dateText(abroad.since ?? state.month)}. Festgesetzte Wegzugsteuer {eur(abroad.tax ?? 0)}, in Jahresraten unter <Link href="/steuern">Steuern</Link>.{" "}
              {abroad.options.find((o) => o.id === abroad.country)?.text} Jeden Monat fehlen dir {abroad.daysLost} Tage für Flüge nach Deutschland, und dein Netzwerk kühlt ab.
            </p>
          ) : (
            <>
              <p>
                Wer wegzieht, wird besteuert, als hätte er seine Anteile verkauft (Wegzugsteuer, § 6 AStG): heute rund <b>{eur(abroad.preview.tax)}</b> auf{" "}
                {eur(abroad.preview.gain)} stille Reserven, in {abroad.installments} Jahresraten. Danach gelten die Regeln des neuen Landes. Der Preis: {abroad.daysLost} Tage weniger
                im Monat, ein abkühlendes Netzwerk und {abroad.reputation} Punkte Ruf für die Schlagzeile.
              </p>
              <ul className="op-rules">
                {abroad.options.map((o) => (
                  <li key={o.id}>
                    <b>{o.name}:</b> {o.text}
                  </li>
                ))}
              </ul>
              <MoveAbroad revision={revision} options={abroad.options} tax={abroad.preview.tax} cost={abroad.cost} blocker={abroad.blocker} />
            </>
          )}
          <Disclosure as="h3" headingId="lux-title" headingClass="hg-list__title" title="Luxemburger Holding">
            <p className="muted">
              Eine S.à r.l. in Luxemburg kostet {eur(v.lux.notary + v.lux.capital)} zum Gründen und {eur(v.lux.upkeep)} Abschluss im Jahr. Sie zahlt rund {p(TAX.lux)} statt{" "}
              {p(TAX.corp)}, aber nur mit Substanz: ein Büro und jemand, der dort entscheidet, ab {eur(LUX_LEITUNG.treuhand.monat)} im Monat. Beides richtest du auf der Europakarte ein, und das Finanzamt sieht alle paar Jahre nach. Ohne Substanz rechnet das deutsche Finanzamt ihre Zinsen,
              Mieten und Kursgewinne dir privat zu (Hinzurechnungsbesteuerung). Richtig lohnt sie sich erst nach einem Wegzug nach Dubai: Ausschüttungen aus Luxemburg sind dort
              steuerfrei.
            </p>
            {v.lux.blocker && <p className="muted small">{v.lux.blocker}</p>}
          </Disclosure>
        </section>
      )}

      <section className="panel" aria-labelledby="holdco-title">
        <p className="eyebrow">Zwischenholding</p>
        <h2 id="holdco-title" className="panel__title">
          {v.holdco ? "Haftung getrennt" : "Haftung trennen?"}
        </h2>
        {v.holdco ? (
          <p>
            Die {v.holdco.name} hält deine gekauften Firmen. Fällt eine aus, verliert die Holding ihren Anteil, aber die Bank kommt nicht an dein Privatvermögen oder deine anderen
            Firmen. Die Gesellschaftervereinbarung enthält die Mitverkaufspflicht: Beim Verkauf einer Plattform verkaufen alle Mitgesellschafter mit.
          </p>
        ) : (
          <>
            <p>
              Eine Zwischenholding ist eine eigene GmbH zwischen dir und deinen gekauften Firmen. Sie kostet einmal {eur(v.cost)} für Notar und Steuerberatung und einen Tag. Dafür:
            </p>
            <ul className="op-rules">
              <li>
                <b>Haftungstrennung:</b> Ohne Holding verlangt die Bank deine persönliche Bürgschaft über {Math.round(v.guaranteeShare * 100)} % ihres Kredits. Geht eine Firma in
                die Insolvenz oder wird zwangsverkauft, zahlst du privat. Heute stehen {eur(v.guarantee)} im Risiko.
              </li>
              <li>
                <b>Mitverkaufspflicht (Drag-along):</b> Mit der Holding wird eine Gesellschaftervereinbarung beurkundet. Ohne sie ziehen Käufer einer Plattform{" "}
                {Math.round(v.holdout * 100)} % ab, weil Mitgesellschafter ihre Anteile behalten könnten.
              </li>
            </ul>
            {v.blocker && <p className="notice notice--warn">{v.blocker}</p>}
            <ActionButton action={{ type: "holdco" }} revision={revision} days={v.days} variant="primary" disabled={Boolean(v.blocker)}>
              {`Zwischenholding gründen (${eur(v.cost)})`}
            </ActionButton>
          </>
        )}
      </section>

      <section className="panel" aria-labelledby="rights-title">
        <Disclosure as="h2" headingId="rights-title" headingClass="panel__title" title="Rechte der Mitgesellschafter">
          <ul className="op-rules">
            <li>
              <b>Vetorecht:</b> Wer mindestens {v.vetoMin} % hält (der Verkäufer mit Rückbeteiligung, die Suchende), muss großen Zukäufen zustimmen. Ab{" "}
              {Math.round(v.vetoSize * 100)} % des Firmenwerts verlangt er eine Commercial Due Diligence, die die Passung zeigt. Zeigt sie, dass ein Zukauf nicht passt, legt er
              sein Veto ein.
            </li>
            <li>
              <b>Mitverkaufspflicht:</b> Verkaufst du die Mehrheit, müssen die anderen zu denselben Bedingungen mitverkaufen. Käufer wollen 100 % und zahlen dafür den vollen Preis.
            </li>
          </ul>
        </Disclosure>
      </section>
      <p className="muted small">
        Lernkarten im <Link href="/notizbuch">Notizbuch</Link>: Zwischenholding, Familienholding, verdeckte Gewinnausschüttung, Wegzugsteuer, Vetorecht, Mitverkaufspflicht,
        Passung von Zukäufen.
      </p>
    </div>
  );
}
