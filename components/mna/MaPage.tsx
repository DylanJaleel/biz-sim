import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { monthLabel } from "@/lib/game/config";
import { clubList } from "@/lib/game/consortium";
import { SECTORS } from "@/lib/game/dealgen";
import { bilanzMa, kaeufe, verkaeufe, type Vorgang } from "@/lib/game/ma-view";
import { TEAM_MANDAT } from "@/lib/game/mna";
import { mandateLines, successionView } from "@/lib/game/mna-views";
import { mnaRead } from "@/lib/game/mna-core";
import { zukaufSperre } from "@/lib/game/platform";
import { herkunftView } from "@/lib/game/herkunft";
import { auftragView } from "@/lib/game/suchauftrag";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Disclosure } from "@/components/ui/Disclosure";
import { Suchauftrag } from "./Suchauftrag";

// Käufe und Verkäufe: Was suchst du, was läuft, was wartet auf dich. Alles andere steht dort, wo es hingehört.

const x = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })}×`;

function Liste({ titel, leer, zeilen, monat }: { titel: string; leer: string; zeilen: Vorgang[]; monat: number }) {
  return (
    <section className="panel ma-liste" aria-label={titel}>
      <h2 className="panel__title">{titel}</h2>
      {zeilen.length === 0 ? (
        <p className="muted">{leer}</p>
      ) : (
        <ul>
          {zeilen.map((v) => (
            <li key={v.id}>
              <Link href={v.href}>
                <span className="ma-liste__wer">
                  <b>{v.name}</b>
                  <span>{v.art}</span>
                </span>
                <span className="ma-liste__stand">
                  <b>{v.betrag ? eur(v.betrag) : ""}</b>
                  <span>{v.stand}</span>
                </span>
                <span className={`ma-liste__schritt${v.du ? " is-du" : ""}`}>
                  <b>{v.schritt}</b>
                  {v.bis !== undefined && <span>{v.bis <= monat ? "bis Monatsende" : `${v.du ? "bis" : "im"} ${monthLabel(v.bis)}`}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function MaPage() {
  const { state, revision } = await currentGame();
  const v = successionView(state);
  const ein = kaeufe(state);
  const aus = verkaeufe(state);
  const du = [...ein, ...aus].filter((z) => z.du).length;
  const auftrag = auftragView(state, v.worth);
  const mandate = mandateLines(state).filter((m) => !["closed", "failed", "expired", "declined"].includes(m.status));
  const b = bilanzMa(state);
  const h = herkunftView(state, v.worth);
  const gehalten = clubList(state).filter((c) => c.status === "held");
  const kaufen = state.startups.filter((s) => zukaufSperre(state, s) === null);
  const offen = (id: string) => mnaRead(state).addons.filter((a) => a.platformId === id && a.status === "open").length;
  const exits = v.record.platformExits;
  const teamMacht = (state.team ?? []).length > 0 && v.worth >= TEAM_MANDAT.ab;
  return (
    <div className="page mna ma">
      <header className="page__head">
        <nav className="crumbs" aria-label="Pfad">
          <Link href="/holding">Holding</Link>
          <span aria-hidden="true">/</span>
          <span>Käufe und Verkäufe</span>
        </nav>
        <h1 className="page__title">Käufe und Verkäufe</h1>
        <p className="page__lead">
          {du === 0 ? "Gerade wartet nichts auf dich." : du === 1 ? "Ein Vorgang wartet auf dich." : `${du} Vorgänge warten auf dich.`}
          {b.gekauft + b.verkauft > 0 && ` Bisher hast du ${b.gekauft} Familienfirmen gekauft${b.zukaeufe > 0 ? `, ${b.zukaeufe} dazugekauft` : ""} und ${b.verkauft} Beteiligungen verkauft.`}
        </p>
      </header>

      <section className="panel" aria-labelledby="auftrag-t">
        <h2 id="auftrag-t" className="panel__title">
          {auftrag.laeuft ? "Dein Team sucht" : "Was suchst du?"}
        </h2>
        {!auftrag.laeuft && !auftrag.sperre && <p className="muted">Dein Team geht los, bringt nur, was passt, und sagt dir dazu, was dafür und was dagegen spricht.</p>}
        <Suchauftrag key={auftrag.laeuft ? "an" : "aus"} view={auftrag} branchen={SECTORS.map((s) => s.sector).sort()} revision={revision} daysLeft={v.daysLeft} />
        {v.active ? (
          <div className="ma-suchend">
            <p>
              <b>{v.active.name}</b> sucht seit {monthLabel(v.active.started)} eine Firma, die sie danach selbst führt. {eur(v.active.cost)} im Monat, noch {v.active.left} Monate, bisher {v.active.targets === 1 ? "eine Firma" : `${v.active.targets} Firmen`} vorgeschlagen.
              {v.active.quiet && " Die ersten drei Monate baut sie ihre Liste auf."}
            </p>
            <ActionButton action={{ type: "search", move: "stop" }} revision={revision} variant="ghost" size="sm">
              Diese Suche beenden
            </ActionButton>
          </div>
        ) : (
          <details className="more-past ma-selbst" open={Boolean(auftrag.sperre) && !v.blocker}>
            <summary>Oder jemand sucht eine Firma und führt sie danach selbst</summary>
            <p className="muted">
              Du bezahlst bis zu {v.maxMonths} Monate die Suche. Nach dem Kauf übernimmt diese Person die Geschäftsführung und verdient sich bis zu {v.earnIn.max} % der Firma. Findet sie nichts, ist das Geld weg.
            </p>
            {v.blocker && <p className="notice">{v.blocker}</p>}
            <ul className="mna-cards">
              {v.candidates.map((c, i) => (
                <li key={c.name} className="mna-card">
                  <b>{c.name}</b>
                  <span className="muted small">{c.background}</span>
                  <span className="small">
                    Führung {c.operator} · Netzwerk {c.network} · {eur(c.cost)} im Monat
                  </span>
                  <ActionButton action={{ type: "search", move: "start", candidate: i }} revision={revision} days={v.startDays} size="sm" disabled={Boolean(v.blocker) || v.cash < c.cost * 6}>
                    Suche finanzieren
                  </ActionButton>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <div className="ma-zwei">
        <Liste titel="Käufe" leer="Kein Kauf läuft. Schick dein Team los oder lass eine deiner Firmen gezielt suchen." zeilen={ein} monat={state.month} />
        <Liste titel="Verkäufe" leer="Nichts steht zum Verkauf. Ein Bieterverfahren startest du auf der Seite der Firma unter „Gesellschafter“." zeilen={aus} monat={state.month} />
      </div>

      <section className="panel" aria-labelledby="wege-t">
        <h2 id="wege-t" className="panel__title">
          Woher Angebote kommen
        </h2>
        <p className="muted">
          Im Monat erreichen dich höchstens drei, die zu dir passen. Was du selbst anstößt, kommt immer dazu. Verfügbar sind {eur(h.frei)} auf Konten und in Depots, danach richtet sich die Größe.
          {h.verkauf && ` Seit dem Verkauf von ${h.verkauf.name} rufen öfter Leute an.`}
        </p>
        <ul className="wege">
          {h.wege.map((w) => (
            <li key={w.id} className={w.offen ? undefined : "is-zu"}>
              <Link href={w.href}>
                <b>{w.name}</b>
                <span className="wege__was">{w.bringt}</span>
                <span className="wege__stand">{w.stand}</span>
                {w.zuletzt && (
                  <small>
                    Zuletzt {w.zuletzt.name}, {monthLabel(w.zuletzt.month)}
                  </small>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {kaufen.length > 0 && (
        <section className="panel" aria-labelledby="zuk-firmen">
          <h2 id="zuk-firmen" className="panel__title">
            Diese Firmen können andere kaufen
          </h2>
          <ul className="ma-firmen">
            {kaufen.map((s) => {
              const n = offen(s.id);
              return (
                <li key={s.id}>
                  <Link href={`/firma/${s.id}#zukaeufe`}>
                    <b>{s.name}</b>
                    <span>{n > 0 ? `${n} ${n === 1 ? "Kandidat" : "Kandidaten"}` : s.platform?.suche ? "sucht gerade" : (s.platform?.addons.length ?? 0) > 0 ? `${s.platform!.addons.length} dazugekauft` : s.sector}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(mandate.length > 0 || teamMacht || b.mandate > 0) && (
        <section className="panel" aria-labelledby="mandate-t">
          <h2 id="mandate-t" className="panel__title">
            Du berätst andere
          </h2>
          {mandate.length > 0 ? (
            <ul className="list">
              {mandate.map((m) => (
                <li key={m.id} className="list__row">
                  <Link href={`/mandat/${m.id}`}>{m.company}</Link>
                  <span className="muted">
                    {m.side === "sell" ? "Verkauf" : "Kauf"} · {m.label}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Gerade liegt kein Mandat bei dir.</p>
          )}
          <p className="muted small">
            {teamMacht ? "Kleine Beratungsaufträge erledigt dein Team, das Honorar kommt zu dir. Auf deinen Tisch kommen nur große, und dort kannst du danach selbst mit einsteigen." : "Anfragen findest du bei den Aufträgen im Büro."}
            {b.mandate > 0 && ` Bisher ${b.mandate} abgeschlossen, ${eur(b.honorar)} Honorar.`}
          </p>
        </section>
      )}

      {gehalten.length > 0 && (
        <section className="panel" aria-labelledby="konsortien-t" id="konsortien">
          <h2 id="konsortien-t" className="panel__title">
            Deine Konsortien
          </h2>
          <ul className="list">
            {gehalten.map((c) => (
              <li key={c.id} className="list__row">
                <Link href={`/konsortium/${c.id}`}>{c.name}</Link>
                <span className="muted">
                  {c.share?.toLocaleString("de-DE", { maximumFractionDigits: 1 })} % · {eur(c.value)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {exits.length + v.past.length > 0 && (
        <section className="panel" aria-label="Früher">
          <Disclosure title="Verkaufte Gruppen und frühere Suchen" as="h2" headingClass="panel__title" hint={String(exits.length + v.past.length)}>
            <ul className="list">
              {exits.map((e) => (
                <li key={`${e.name}-${e.month}`} className="list__row">
                  <b>{e.name}</b>
                  <span className="muted small">
                    {e.forced ? "Zwangsverkauf durch die Bank" : `verkauft zum ${x(e.multiple)} des Gewinns, gekauft zum ${x(e.entryMultiple)}`} · {x(e.moic)} deines Geldes
                  </span>
                </li>
              ))}
              {v.past.map((p) => (
                <li key={`${p.name}-${p.ended}`} className="list__row">
                  <b>{p.name}</b>
                  <span className="muted small">
                    Suche: {p.status} · {eur(p.spent)}
                    {p.ended ? ` · ${monthLabel(p.ended)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </Disclosure>
        </section>
      )}
    </div>
  );
}
