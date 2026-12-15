import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { netWorth } from "@/lib/game/engine";
import { structureView } from "@/lib/game/holdco";
import { dateText } from "@/lib/game/tax";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Disclosure } from "@/components/ui/Disclosure";
import { HoldingTabs } from "./HoldingTabs";
import { RegisterGraph } from "./RegisterGraph";

// Gesellschaftsstruktur: wem was gehört, wer mit am Tisch sitzt, welche Bank
// am Darlehen hängt, und ob eine Zwischenholding die Haftung trennt.

const q = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export async function StructurePage() {
  const { state, revision } = await currentGame();
  const v = structureView(state, netWorth(state));
  const rows = [...v.holdings.flatMap((h) => h.companies.map((c) => ({ c, owner: h.name }))), ...v.privat.map((c) => ({ c, owner: "Du privat" }))];
  return (
    <div className="page holding holding--structure">
      <header className="page__head">
        <p className="eyebrow">Holding · Struktur</p>
        <h1 className="page__title">Deine Gesellschaftsstruktur</h1>
        <p className="page__lead">
          Wem was gehört: du, deine Holdings und ihre Beteiligungen, wer mit am Tisch sitzt und welche Bank am Darlehen hängt. Tippe eine Firma an, um zu ihr zu springen.
        </p>
        {v.founded && <HoldingTabs current="/holding/struktur" />}
      </header>

      <section className="panel hg-panel" aria-labelledby="hg-title">
        <h2 id="hg-title" className="panel__title">
          Register-Graph
        </h2>
        <p className="muted small">
          Die Linien zeigen, wer wie viel hält. Verkauft eine Holding eine Beteiligung, sind 95 % des Gewinns steuerfrei (§ 8b KStG), effektiv rund 1,5 % statt rund 28 % privat.
          Das Geld bleibt in der Holding und arbeitet weiter; erst eine Ausschüttung an dich kostet Abgeltungsteuer.
        </p>
        <RegisterGraph v={v} revision={revision} month={state.month} />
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
        Lernkarten im <Link href="/notizbuch">Notizbuch</Link>: Zwischenholding, Vetorecht, Mitverkaufspflicht, Passung von Zukäufen.
      </p>
    </div>
  );
}
