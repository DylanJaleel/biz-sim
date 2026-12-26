import type { GameState, Startup } from "@/lib/game/types";
import { monthLabel } from "@/lib/game/config";
import { companyValue, ventureView } from "@/lib/game/venture";
import { IPO_VALUE } from "@/lib/game/boersengang";
import { helpView } from "@/lib/game/konzernhilfe";
import { GroupHelpPanel } from "./GroupHelpPanel";
import { daysLeft } from "@/lib/game/engine";
import { roundPrepView } from "@/lib/game/round-prep";
import { growthLeverViews } from "@/lib/game/growth-levers";
import { GoalProgress, RoundPrep } from "./RoundPrep";
import { marktView } from "@/lib/game/markt";
import { GrowthLevers } from "./GrowthLevers";
import { Hype, Teilverkauf, TrendHinweis } from "./Hype";
import { Markt } from "./Markt";
import { Engpass } from "./Engpass";
import { engpassView } from "@/lib/game/engpass";
import { modellVon } from "@/lib/game/modell";
import { hypeView, passtZumTrend, PHASE_TEXT, trendOf } from "@/lib/game/hyper";
import { teilView } from "@/lib/game/teilverkauf";
import { PAPER_CREDIT, SEED_POST, VENTURE_IPO_STAGE } from "@/lib/game/venture-config";
import { eur, pct } from "@/components/game/format";

// Der Wachstumspfad einer jungen Firma: sechs Stufen bis zum Unicorn, was die
// Investoren sehen wollen, die Chance auf die nächste Runde und der Unterschied
// zwischen Papierwert und dem, was davon heute zu deinem Vermögen zählt.

const big = (v: number) =>
  v >= 1_000_000_000 ? `${(v / 1_000_000_000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Mrd. €` : `${Math.round(v / 1_000_000).toLocaleString("de-DE")} Mio. €`;

const mio1 = (v: number) => (Math.abs(v) >= 999_500_000 ? eur(v) : `${(v / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio. €`);

export function VenturePane({ state, s, revision }: { state: GameState; s: Startup; revision: number }) {
  const v = ventureView(state, s);
  if (!v.eligible) return null;
  const days = daysLeft(state);
  const prep = s.status === "active" && s.stake > 0 ? roundPrepView(state, s, days) : null;
  const levers = growthLeverViews(state, s);
  const markt = s.stake > 0 ? marktView(s) : null;
  const hilfe = helpView(state, s);
  const hype = hypeView(state, s);
  const teil = teilView(state, s);
  const engpass = engpassView(state, s);
  const modell = modellVon(s);
  const trend = trendOf(state);
  const listed = state.exits.some((e) => e.startupId === s.id && e.ipo && e.status === "accepted");
  const onPath = s.venture !== undefined;
  const unicorn = v.unicorn !== undefined;
  const stufe = v.stages[v.stage]?.label ?? "Pre-Seed";
  const bereit = Boolean(prep?.ready) && !prep?.prep && prep?.blocker === null;
  const naechste = bereit ? `Bereit für die ${prep!.label}` : `Nächste Stufe: ${v.stages[v.stage + 1]?.label ?? "Börsengang"}`;
  const preSeed = v.early.findLast((r) => r.label.startsWith("Pre-Seed"));
  const roundPush = s.push?.find((p) => p.id === "runde" && p.left > 0);
  return (
    <section className={`panel venture${unicorn ? " venture--unicorn" : ""}`} aria-labelledby="venture-title" data-pane="wachstum">
      <p className="eyebrow">Wachstumspfad</p>
      <h2 id="venture-title" className="panel__title">
        {unicorn
          ? `${s.name} ist ein Unicorn`
          : onPath
            ? v.ended !== undefined
              ? "Der Weg nach oben ist vorerst zu Ende"
              : naechste
            : naechste}
      </h2>
      {unicorn && (
        <p className="venture__banner" role="status">
          <span aria-hidden="true">✦</span> Seit {monthLabel(v.unicorn!)} über eine Milliarde wert, heute {big(v.paper)}. An die Börse muss sie nicht: Solange Umsatz und Wachstum den Preis
          tragen, kommen weitere Runden von allein.
        </p>
      )}
      <p className="venture__modell">
        <b>{modell.name}</b>: {modell.tempo}, wenn es läuft. {modell.gefahr}
      </p>
      {engpass && <Engpass key={`${engpass.startupId}-${engpass.bis}`} view={engpass} revision={revision} daysLeft={days} bis={monthLabel(engpass.bis)} />}
      <ol className="ladder ladder--full" aria-label="Stufen von Pre-Seed bis zum Börsengang">
        <li className={`ladder__step${v.stage < 0 ? " is-current" : " is-reached"}`}>
          <b>Pre-Seed</b>
          <small>{preSeed ? mio1(preSeed.post) : `unter ${mio1(SEED_POST)}`}</small>
          {preSeed && <small className="muted">{monthLabel(preSeed.month)}</small>}
        </li>
        {v.stages.map((st, i) => (
          <li key={st.label} className={`ladder__step${st.reached ? " is-reached" : ""}${st.current ? " is-current" : ""}${i === v.stages.length - 1 ? " ladder__step--top" : ""}`}>
            <b>{st.label}</b>
            <small>{st.post < 10_000_000 ? mio1(st.post) : big(st.post)}</small>
            {st.month !== undefined && st.reached && <small className="muted">{monthLabel(st.month)}</small>}
          </li>
        ))}
        <li className={`ladder__step ladder__step--ipo${listed ? " is-reached is-current" : ""}`}>
          <b>Börsengang</b>
          <small>ab {v.stages[VENTURE_IPO_STAGE]?.label}</small>
        </li>
      </ol>
      {hype && <Hype view={hype} startupId={s.id} revision={revision} daysLeft={days} />}
      {!hype && s.stake > 0 && passtZumTrend(state, s) && trend.phase !== "kippt" && (
        <TrendHinweis name={trend.trend.name} phase={PHASE_TEXT[trend.phase]} text={trend.trend.text} produkt={Math.round(s.metrics.axes.product)} wachstum={s.metrics.growth} />
      )}
      {!unicorn && v.ended === undefined && (
        <p className="muted">
          Heute steht die Firma auf der Stufe <b>{stufe}</b>, nach Zahlen ist sie {eur(v.fundamental)} wert. Die Stufe folgt der letzten Runde oder der Größe, je nachdem, was höher ist.
        </p>
      )}
      {onPath && (
        <div className="kpis kpis--compact venture__values">
          <span>
            <small>Papierwert der Firma</small>
            <b>{eur(v.paper)}</b>
          </span>
          <span>
            <small>Wert nach Zahlen</small>
            <b>{eur(v.fundamental)}</b>
          </span>
          <span>
            <small>Dein Anteil auf dem Papier</small>
            <b>{eur(v.stakePaper)}</b>
          </span>
          <span>
            <small>Zählt zu deinem Vermögen</small>
            <b>{eur(v.credited)}</b>
          </span>
        </div>
      )}
      {onPath && (
        <p className="muted small">
          Vom Papiergewinn zählen {Math.round(PAPER_CREDIT * 100)} % zu deinem Vermögen, weil niemand deinen ganzen Anteil auf einmal kauft. Der Erlös zählt voll.
        </p>
      )}
      {onPath && teil && <Teilverkauf view={teil} startupId={s.id} revision={revision} daysLeft={days} />}
      {hype?.laeuft ? null : prep && prep.target !== null ? (
        <RoundPrep view={prep} startupId={s.id} revision={revision} month={state.month} boerse={companyValue(s) >= IPO_VALUE} />
      ) : (
        !unicorn &&
        v.ended === undefined && (
          <GoalProgress checks={v.checks} title="Was die Investoren sehen wollen" />
        )
      )}
      {onPath && !unicorn && !hype?.laeuft && v.ended === undefined && !prep?.prep && (
        <p className="small muted">
          Ohne Vorbereitung kommen die Investoren von allein
          {v.next !== undefined ? ` ab ${monthLabel(v.next)}` : ""}, Chance <b>{Math.round(v.chance * 100)} %</b>. Bis zum Unicorn mit diesen Werten:{" "}
          <b>{(v.odds * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %</b>.
        </p>
      )}
      {markt && <Markt view={markt} revenue={s.metrics.revenue} growth={s.metrics.growth} />}
      <GrowthLevers levers={levers} startupId={s.id} revision={revision} daysLeft={days} bereit={bereit} />
      {hilfe && <GroupHelpPanel view={hilfe} startupId={s.id} name={s.name} revision={revision} daysLeft={days} />}
      {!onPath && (
        <p className="small muted">
          {v.stage >= 0 ? `Ab ${big(v.entry.value)} Bewertung und ${pct(v.entry.growth)} Wachstum im Monat melden sich Investoren auch von allein. ` : ""}Das Geld jeder Runde arbeitet: Es bezahlt ein Jahr lang Vertrieb und Produkt und hebt das Wachstum. So wächst die Firma in die nächste Stufe hinein. Voll wirkt es nur, wenn der Beirat sie auch führt: Hat er ein halbes Jahr nichts entschieden, verpufft der größte Teil.
          {roundPush ? ` Zurzeit bringt es ${pct(roundPush.growth)} mehr im Monat, noch ${roundPush.left === 1 ? "einen Monat" : `${roundPush.left} Monate`}.` : ""}
        </p>
      )}
      {(v.log.length > 0 || v.early.length > 0) && (
        <ul className="list venture__log">
          {v.early.map((r) => (
            <li key={`e-${r.month}-${r.label}`} className="list__row">
              <b>
                {monthLabel(r.month)} · {r.label}
              </b>
              <span className="muted">
                {eur(r.amount)} von {r.lead}, bewertet mit {eur(r.post)}
              </span>
            </li>
          ))}
          {v.log.map((l) => (
            <li key={`${l.month}-${l.stage}-${l.down ? "d" : l.bridge ? "b" : "u"}`} className="list__row">
              <b>
                {monthLabel(l.month)} · {l.down ? "Down Round" : l.bridge ? "Bridge" : v.stages[l.stage]?.label}
              </b>
              <span className="muted">
                {l.down
                  ? `neue Bewertung ${big(l.post)}`
                  : l.bridge
                    ? `${eur(l.amount)} Wandeldarlehen der Bestandsinvestoren`
                    : l.amount === 0
                      ? `${v.stages[l.stage]?.label ?? "Seed"}-Niveau erreicht, bewertet mit ${eur(l.post)}`
                      : `${big(l.amount)} von ${l.lead}, bewertet mit ${big(l.post)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
