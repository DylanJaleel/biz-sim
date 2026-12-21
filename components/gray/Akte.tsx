import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { monthName } from "@/lib/game/config";
import { netWorth } from "@/lib/game/engine";
import {
  banned,
  complianceCost,
  declinePays,
  GRAY,
  grayOpen,
  grayRead,
  KIND_LABEL,
  LAWYERS,
  lawyerFee,
  networkLawyer,
  politicsOptions,
  pressureOf,
  selfReportCost,
  traceLight,
  type GrayOffer,
  type LawyerId,
} from "@/lib/game/grauzone";
import { lessonOf } from "@/lib/game/lessons";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";

// Die Akte: Grauzonen-Angebote, offene Spuren (nur als vage Ampel), laufende
// Verfahren, Sperren und die Compliance-Abteilung. Das Spiel zeigt Vorteil,
// Risiko und Folgen, keine Methoden.

const CARDS = ["korruption", "insiderhandel", "steuerhinterziehung", "bilanzdelikte", "compliance"] as const;

const RISK: Record<GrayOffer["kind"], string> = {
  bribe: "Risiko mittel: Der Bieter weiß Bescheid und kann reden.",
  insider: "Risiko hoch: Die Marktüberwachung sieht jedes Geschäft vor einer Meldung.",
  cosmetics: "Risiko hoch: Der Käufer prüft die Bücher drei Jahre lang.",
};

const SOURCE: Record<string, string> = {
  ermittlung: "Ermittlungen der Staatsanwaltschaft",
  presse: "eine Recherche der Presse",
  hinweis: "einen Hinweis aus deinem Umfeld",
  bafin: "die Marktüberwachung der BaFin",
  kaeufer: "die Prüfung des Käufers",
};

const months = (n: number) => (n === 1 ? "1 Monat" : `${n} Monate`);

export async function Akte() {
  const { state, revision } = await currentGame();
  const g = grayRead(state);
  const open = grayOpen(state);
  const light = traceLight(state);
  const pressure = pressureOf(state);
  const worth = netWorth(state);
  const offers = g.offers.filter((o) => o.month >= state.month);
  const politics = politicsOptions(state);
  const duels = state.startups.filter((s) => s.status === "offered" && s.offer?.duel?.status === "open");
  const c = g.case;
  const lawyer = networkLawyer(state);
  const ban = banned(state) ? g.banUntil! - state.month + 1 : 0;
  const pressureLabel = pressure.value >= 1.6 ? "Hoch" : pressure.value > 1.2 ? "Erhöht" : "Normal";

  return (
    <div className="page st-page">
      <header className="page__head">
        <p className="eyebrow">Grauzone</p>
        <h1 className="page__title">Akte</h1>
        <p className="page__lead">
          Ein Beraterhonorar für ein Ja, ein Tipp aus dem Aufsichtsrat, eine Briefkastenfirma: Jede Abkürzung bringt sofort Geld und hinterlässt eine Spur. Spuren verblassen langsam, aber
          solange sie da sind, kann jeden Monat etwas auffliegen. Dann kosten Bußgeld und Abschöpfung das Zwei- bis Fünffache des Vorteils, dazu Ruf, Mandate und für einige Zeit die Gremien. Das
          Spiel geht danach weiter; im Schnitt lohnt es sich nicht.
        </p>
      </header>

      {!open && <p className="notice">Die Grauzone öffnet sich ab Monat {GRAY.fromMonth}. Bis dahin klopft niemand mit unmoralischen Angeboten an.</p>}

      <section className="st-kpis" aria-label="Überblick">
        <div className={light.level === "high" || light.level === "mid" ? "st-kpi st-kpi--warn" : "st-kpi"}>
          <span>Offene Spuren</span>
          <b>{light.label}</b>
          <small>{light.text}</small>
        </div>
        <div className="st-kpi">
          <span>Ermittlungsdruck</span>
          <b>{pressureLabel}</b>
          <small>{pressure.reasons.length > 0 ? pressure.reasons.join(", ") : "Niemand sucht gerade nach dir."}</small>
        </div>
        <div className={c ? "st-kpi st-kpi--warn" : "st-kpi"}>
          <span>Verfahren</span>
          <b>{c ? "Läuft" : "Keins"}</b>
          <small>{c ? `Entscheidung Ende ${monthName(c.due)}` : `${g.verdicts.length} abgeschlossen`}</small>
        </div>
        <div className={ban > 0 ? "st-kpi st-kpi--warn" : "st-kpi"}>
          <span>Sperre für Mandate</span>
          <b>{ban > 0 ? months(ban) : "Keine"}</b>
          <small>{ban > 0 ? "Keine Aufsichtsratsmandate" : "Gremien stehen dir offen"}</small>
        </div>
      </section>

      {c && (
        <section className="panel" aria-labelledby="gz-case">
          <h2 id="gz-case" className="panel__title">
            Laufendes Verfahren
          </h2>
          <p>
            Ausgelöst durch {SOURCE[c.source]}. Es geht um: {[...new Set(c.traces.map((t) => KIND_LABEL[t.kind]))].join(", ")}. Vergleich oder Urteil kommen Ende {monthName(c.due)}.
          </p>
          {c.lawyer ? (
            <p className="notice">Deine Verteidigung: {LAWYERS[c.lawyer].label}.</p>
          ) : (
            <>
              <p className="muted small">Wähle deine Verteidigung. Ohne Wahl übernimmt die Kanzlei vor Ort.</p>
              <ul className="st-list">
                {(Object.keys(LAWYERS) as LawyerId[]).map((id) => {
                  const l = LAWYERS[id];
                  const missing = id === "network" && !lawyer;
                  return (
                    <li key={id} className="st-item">
                      <span>
                        <b>
                          {l.label}
                          {id === "network" && lawyer ? ` (über ${lawyer.name})` : ""}
                        </b>
                        <small>{missing ? "Dafür brauchst du einen Draht zum M&A-Anwalt im Netzwerk." : l.text}</small>
                      </span>
                      <ActionButton action={{ type: "gray", move: "lawyer", lawyer: id }} revision={revision} days={1} size="sm" disabled={missing}>
                        {eur(lawyerFee(state, id))}
                      </ActionButton>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      <div className="st-grid">
        <section className="panel" aria-labelledby="gz-offers">
          <h2 id="gz-offers" className="panel__title">
            Angebote
          </h2>
          {offers.length === 0 ? (
            <p className="muted">Gerade liegt nichts auf dem Tisch. Angebote kommen per Post und gelten bis Monatsende.</p>
          ) : (
            <ul className="st-list">
              {offers.map((o) => (
                <li key={o.id} className="st-item st-item--due">
                  <span>
                    <b>{o.title}</b>
                    <small>{o.text}</small>
                    <small>
                      Vorteil etwa {eur(o.gain)}
                      {o.kind === "insider" ? ` (großer Kauf: ${eur(o.gain * 4)}, braucht ${eur((o.volume ?? 0) * 4)})` : ""}. {RISK[o.kind]}
                    </small>
                    <span className="st-actions">
                      {o.kind === "insider" ? (
                        <>
                          <ActionButton action={{ type: "gray", move: "accept", offerId: o.id, size: "small" }} revision={revision} size="sm" variant="danger">
                            Klein kaufen
                          </ActionButton>
                          <ActionButton action={{ type: "gray", move: "accept", offerId: o.id, size: "large" }} revision={revision} size="sm" variant="danger">
                            Groß kaufen
                          </ActionButton>
                        </>
                      ) : (
                        <ActionButton action={{ type: "gray", move: "accept", offerId: o.id }} revision={revision} size="sm" variant="danger">
                          Annehmen
                        </ActionButton>
                      )}
                      <ActionButton action={{ type: "gray", move: "decline", offerId: o.id }} revision={revision} size="sm" variant="primary">
                        {declinePays(state) ? `Ablehnen (+${GRAY.declineReputation} Ruf)` : "Ablehnen"}
                      </ActionButton>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small">Wer ablehnt, wird bemerkt: Einmal im Jahr bringt das etwas Ruf. Zehn Jahre ohne Grauzone bringen die Trophäe „Weiße Weste“.</p>
        </section>

        <section className="panel" aria-labelledby="gz-politics">
          <h2 id="gz-politics" className="panel__title">
            Politik
          </h2>
          <p className="muted small">
            Legal: Parteispende und Lobby-Termin, offen im Lobbyregister. Kostet Geld, Tage und etwas Ruf und hilft nur manchmal, schwächer. Illegal: ein Amtsträger wird bezahlt. Wirkt sicher und
            hinterlässt eine schwere Spur.
          </p>
          {politics.length === 0 ? (
            <p className="muted">Kein Vorhaben, bei dem eine Behörde entscheidet: Fördermittel und Aufträge für Beteiligungen, Baugenehmigungen für Gewerbeimmobilien, Kartellfreigaben für Zukäufe.</p>
          ) : (
            <ul className="st-list">
              {politics.map((p) => (
                <li key={`${p.target}-${p.ref}`} className="st-item">
                  <span>
                    <b>{p.label}</b>
                    <small>{p.blocked ?? `Vorteil etwa ${eur(p.gain)}.`}</small>
                    <span className="st-actions">
                      {p.legal !== undefined && (
                        <ActionButton action={{ type: "gray", move: "politics", target: p.target, ref: p.ref, legal: true }} revision={revision} days={2} size="sm" disabled={!open || p.blocked !== null}>
                          Lobby {eur(p.legal)}
                        </ActionButton>
                      )}
                      <ActionButton action={{ type: "gray", move: "politics", target: p.target, ref: p.ref }} revision={revision} days={1} size="sm" variant="danger" disabled={!open || p.blocked !== null}>
                        Bestechen {eur(p.bribe)}
                      </ActionButton>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="gz-tax">
          <h2 id="gz-tax" className="panel__title">
            Steuern
          </h2>
          <p className="muted small">
            Legal und aggressiv geht über Holding, Wegzug und eine Auslandsholding mit Substanz (<Link href="/holding/struktur">Gesellschaftsstruktur</Link>). Illegal ist eine Gesellschaft ohne
            Substanz, deren Erträge du nicht erklärst.
          </p>
          {g.offshore ? (
            <>
              <p>
                Offshore-Gesellschaft seit {monthName(g.offshore.since)}. Nicht erklärt bisher: <b>{eur(g.offshore.saved)}</b>. Jeden Dezember kommen {Math.round(GRAY.offshore.share * 100)} % deiner
                privaten Steuer dazu, die Spur wächst jedes Jahr.
              </p>
              <ActionButton action={{ type: "gray", move: "selfReport" }} revision={revision} days={1} size="sm" variant="primary" disabled={c !== undefined}>
                Selbstanzeige: {eur(selfReportCost(state))}
              </ActionButton>
              <p className="muted small">Nachzahlung mit {Math.round(GRAY.selfReport.surcharge * 100)} % Zuschlag und Zinsen, dafür keine Strafe. Nur möglich, solange kein Verfahren läuft.</p>
            </>
          ) : (
            <>
              <p>
                Gründung {eur(GRAY.offshore.setup)}, danach {eur(GRAY.offshore.fee)} im Jahr. Spart jedes Jahr {Math.round(GRAY.offshore.share * 100)} % deiner privaten Steuer, bis es auffliegt
                oder du dich selbst anzeigst.
              </p>
              <ActionButton action={{ type: "gray", move: "offshore" }} revision={revision} days={1} size="sm" variant="danger" disabled={!open || c !== undefined}>
                Offshore-Gesellschaft gründen
              </ActionButton>
            </>
          )}
        </section>

        <section className="panel" aria-labelledby="gz-press">
          <h2 id="gz-press" className="panel__title">
            Dossier an die Presse
          </h2>
          <p className="muted small">Ein Bericht über Altlasten eines Rivalen macht den Inhaber vorsichtig: Der Rivale bietet weniger. Die Journalistin kennt ihre Quelle, und Rivalen schlagen zurück.</p>
          {duels.length === 0 ? (
            <p className="muted">Gerade läuft kein Bietgefecht.</p>
          ) : (
            <ul className="st-list">
              {duels.map((s) => (
                <li key={s.id} className="st-item st-item--wrap">
                  <span>
                    <b>Bietgefecht um {s.name}</b>
                    <small>Risiko mittel. Gegenreaktion möglich.</small>
                  </span>
                  <ActionButton action={{ type: "gray", move: "dossier", targetId: s.id }} revision={revision} days={1} size="sm" variant="danger" disabled={!open}>
                    Dossier
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="gz-compliance">
          <h2 id="gz-compliance" className="panel__title">
            Compliance-Abteilung
          </h2>
          <p className="muted small">
            Richtlinien, Schulungen, ein Hinweisgebersystem und die Prüfung von Zahlungen in deiner Gruppe. Sie fängt die Hälfte der Angebote und jede Bilanzkosmetik ab, bevor sie bei dir landen,
            und in einem Verfahren senken System und Kooperation Bußgeld und Sperre.
          </p>
          <p>
            {g.compliance !== undefined ? `Arbeitet seit ${monthName(g.compliance)}. ` : ""}Kosten: <b>{eur(complianceCost(state, worth))}</b> im Monat.
          </p>
          {g.compliance !== undefined ? (
            <ActionButton action={{ type: "gray", move: "compliance", on: false }} revision={revision} size="sm" variant="ghost">
              Abteilung auflösen
            </ActionButton>
          ) : (
            <ActionButton action={{ type: "gray", move: "compliance", on: true }} revision={revision} days={1} size="sm" variant="primary">
              Abteilung aufbauen
            </ActionButton>
          )}
        </section>

        <section className="panel" aria-labelledby="gz-traces">
          <h2 id="gz-traces" className="panel__title">
            Gegenspieler und Spuren
          </h2>
          <p className="muted small">
            Lea Brandt aus dem Investigativ-Ressort schaut auf bekannte Investoren und auf jeden, der mit Luxus auffällt. Wer etwas weiß, ein Bieter, ein Beamter, ein Käufer, kann reden. Die BaFin
            sieht jedes Geschäft vor einer Meldung.
          </p>
          {g.traces.length === 0 ? (
            <p className="muted">Keine offenen Spuren.</p>
          ) : (
            <ul className="st-list">
              {g.traces.map((t) => (
                <li key={t.id} className="st-item">
                  <span>
                    <b>{KIND_LABEL[t.kind]}</b>
                    <small>
                      {t.label} · {monthName(t.month)}
                    </small>
                  </span>
                  <small>{t.kind === "tax" && g.offshore ? "wächst" : state.month - t.month < 12 ? "frisch" : "verblasst"}</small>
                </li>
              ))}
            </ul>
          )}
          {g.verdicts.length > 0 && (
            <>
              <h3 className="st-subject__name">Abgeschlossene Verfahren</h3>
              <ul className="st-list">
                {g.verdicts.map((v, i) => (
                  <li key={`${v.month}-${i}`} className="st-item">
                    <span>
                      <b>
                        {v.settled ? "Vergleich" : "Urteil"} · {monthName(v.month)}
                      </b>
                      <small>
                        {v.kinds.map((k) => KIND_LABEL[k]).join(", ")}. Vorteil {eur(v.gain)}, Faktor {v.factor.toLocaleString("de-DE")}
                        {v.ban > 0 ? `, Sperre ${months(v.ban)}` : ""}.
                      </small>
                    </span>
                    <b className="st-amount">{eur(v.fine)}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <section className="panel st-cards" aria-labelledby="gz-cards">
        <h2 id="gz-cards" className="panel__title">
          Warum das verboten ist und wie es auffliegt
        </h2>
        <div className="st-cards__grid">
          {CARDS.map((id) => {
            const l = lessonOf(id);
            return (
              <article key={id} className="st-card">
                <h3>{l.title}</h3>
                <p>{l.summary}</p>
                <p className="st-card__rule">{l.rule}</p>
              </article>
            );
          })}
        </div>
        <p className="muted small">
          Freigeschaltete Lernkarten sammelst du im <Link href="/notizbuch">Notizbuch</Link>.
        </p>
      </section>
    </div>
  );
}
