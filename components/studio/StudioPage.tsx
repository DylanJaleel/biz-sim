import Link from "next/link";
import { abschluesse } from "@/lib/bilanz-view";
import { currentGame } from "@/lib/current-game";
import { monthLabel } from "@/lib/game/config";
import { daysLeft, netWorth } from "@/lib/game/engine";
import { rang } from "@/lib/game/ruf";
import { SCOUT } from "@/lib/game/scout";
import { TAG } from "@/lib/game/scout-tag";
import { scoutView } from "@/lib/game/scout-view";
import { building, offeneFrage, studioBlocker, studioRead, umfangSperre } from "@/lib/game/studio";
import { holdingsOf } from "@/lib/game/tax";
import { creditedValue } from "@/lib/game/venture";
import {
  STUDIO_BUILD_MONTHS,
  STUDIO_DAYS,
  STUDIO_ESOP,
  STUDIO_EXITS,
  STUDIO_FOUND_DAYS,
  STUDIO_MAX,
  STUDIO_POOL_MONTHS,
  STUDIO_REPUTATION,
  STUDIO_TEAM_MIN,
  STUDIO_TRANCHES,
  STUDIO_UMFANG,
} from "@/lib/game/venture-config";
import { Bilanz } from "@/components/company/Bilanz";
import { eur, pct } from "@/components/game/format";
import { Gruendung } from "./Gruendung";
import { ScoutPanel } from "./ScoutPanel";
import { StudioFirma } from "./StudioFirma";
import { StudioTabs } from "./StudioTabs";
import { Vorstellungstag } from "./Vorstellungstag";

// Zwei Wege zu jungen Firmen: selbst gründen, mit einem Problem aus den eigenen Firmen
// und einem Gründerteam, oder das Team früh in fremde Gründungen investieren lassen.

export async function StudioPage() {
  const { state, revision } = await currentGame();
  const blocker = studioBlocker(state);
  const studio = studioRead(state);
  const inBuild = building(state);
  const own = state.startups.filter((s) => s.studio && s.status === "active" && s.studio.built !== undefined);
  const past = abschluesse(state, (s) => s.studio !== undefined);
  const free = daysLeft(state);
  const worth = netWorth(state);
  const holdings = holdingsOf(state);
  const exits = state.exits.filter((e) => e.status === "accepted").length;
  const nextPool = (studio.period + 1) * STUDIO_POOL_MONTHS;
  const scout = scoutView(state);
  const fragen = inBuild.filter((s) => offeneFrage(state, s)).length;

  const gruenden = (
    <>
      {blocker && (
        <section className="panel">
          <p className="eyebrow">Noch geschlossen</p>
          <h2 className="panel__title">Das Studio öffnet sich später</h2>
          <ul className="reqs">
            <li className={rang(state) >= STUDIO_REPUTATION ? "is-done" : undefined}>
              <span aria-hidden="true">{rang(state) >= STUDIO_REPUTATION ? "✓" : "○"}</span> Ruf {STUDIO_REPUTATION} (heute {state.reputation})
            </li>
            <li className={exits >= STUDIO_EXITS ? "is-done" : undefined}>
              <span aria-hidden="true">{exits >= STUDIO_EXITS ? "✓" : "○"}</span> {STUDIO_EXITS} erfolgreiche Verkäufe (bisher {exits})
            </li>
          </ul>
          <p className="muted">{blocker}</p>
        </section>
      )}


      {inBuild.length > 0 && (
        <section className="panel" aria-labelledby="studio-firms">
          <p className="eyebrow">Im Aufbau</p>
          <h2 id="studio-firms" className="panel__title">
            {fragen > 0 ? (fragen === 1 ? "Ein Team wartet auf dich" : `${fragen} Teams warten auf dich`) : "Deine Gründungen"}
          </h2>
          <ul className="studio-firms">
            {inBuild.map((s) => (
              <StudioFirma key={s.id} s={s} state={state} revision={revision} daysLeft={free} />
            ))}
          </ul>
        </section>
      )}

      {!blocker && (
        <section className="panel" aria-labelledby="pool-title">
          <p className="eyebrow">Neue Probleme und Leute ab {monthLabel(nextPool)}</p>
          <h2 id="pool-title" className="panel__title">
            Eine Firma gründen
          </h2>
          <p className="muted small">
            Löst die neue Firma ein Problem bei dir, ist deine Firma der erste Kunde und spart, sobald der Prototyp läuft. Nach spätestens {STUDIO_BUILD_MONTHS} Monaten steht sie auf eigenen Beinen.
          </p>
          <Gruendung
            key={`${studio.period}-${studio.pool.length}`}
            ideen={studio.pool}
            leute={studio.leute ?? []}
            groessen={STUDIO_UMFANG.map((u) => ({ mal: u.mal, label: u.label, text: u.text, sperre: umfangSperre(worth, u.mal) }))}
            zahler={[{ id: "p", name: "Du privat", cash: Math.floor(state.cash) }, ...holdings.map((h) => ({ id: h.id, name: h.name, cash: Math.floor(h.cash) }))]}
            zahltStart={holdings.find((h) => h.buyer)?.id ?? "p"}
            revision={revision}
            days={STUDIO_FOUND_DAYS}
            daysLeft={free}
            esop={STUDIO_ESOP}
            minTeam={STUDIO_TEAM_MIN}
            ersteRate={STUDIO_TRANCHES[0].share}
            voll={inBuild.length >= STUDIO_MAX ? `${STUDIO_MAX} Firmen sind im Aufbau, mehr begleitest du nicht gleichzeitig. Die nächste gründest du, wenn eine davon auf eigenen Beinen steht.` : null}
          />
        </section>
      )}

      {own.length > 0 && (
        <section className="panel" aria-labelledby="studio-own">
          <p className="eyebrow">Aus dem Studio entlassen</p>
          <h2 id="studio-own" className="panel__title">
            Stehen auf eigenen Beinen
          </h2>
          <ul className="studio-eigen">
            {own.map((s) => (
              <li key={s.id}>
                <Link href={`/firma/${s.id}`}>
                  <span>
                    <b>{s.name}</b>
                    <small>{s.tagline}</small>
                  </span>
                  <span>
                    <b>{eur(s.metrics.revenue)}</b>
                    <small>Umsatz im Monat</small>
                  </span>
                  <span>
                    <b>{eur(creditedValue(s))}</b>
                    <small>
                      dein Anteil, {pct(s.stake / 100, 1)}
                    </small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {past.length > 0 && <Bilanz zeilen={past} titel="Was aus deinen Gründungen wurde" />}
    </>
  );

  return (
    <div className="page studio">
      <header className="page__head">
        <p className="eyebrow">Venture Studio</p>
        <h1 className="page__title">Junge Firmen</h1>
        <p className="page__lead">
          Gründe selbst, mit einem Problem aus deinen Firmen und Leuten, die du aussuchst. Oder lass dein Team früh und klein in viele fremde Gründungen investieren.
        </p>
        <div className="market__summary">
          <span>
            Im Aufbau{" "}
            <b>
              {inBuild.length} von {STUDIO_MAX}
            </b>
          </span>
          <span>
            Dafür im Monat{" "}
            <b>
              {inBuild.length * STUDIO_DAYS} {inBuild.length * STUDIO_DAYS === 1 ? "Tag" : "Tage"}
            </b>
          </span>
          <span>
            Frühe Beteiligungen <b>{scout.summe.laufen}</b>
          </span>
        </div>
      </header>
      <StudioTabs
        start={fragen > 0 ? "gruenden" : scout.tag?.offen || scout.angebote.length > 0 || blocker ? "frueh" : "gruenden"}
        fragen={fragen}
        offen={(scout.tag?.offen ?? 0) + scout.angebote.length}
        gruenden={gruenden}
        frueh={
          <>
            {scout.tag && <Vorstellungstag tag={scout.tag} revision={revision} daysLeft={free} days={TAG.days} />}
            <ScoutPanel view={scout} revision={revision} daysLeft={free} days={SCOUT.days} />
          </>
        }
      />
    </div>
  );
}
