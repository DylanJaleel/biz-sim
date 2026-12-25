import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { payerChoices } from "@/lib/game/consumption";
import { hausBlocker } from "@/lib/game/lifestyle";
import { nachbarnVon } from "@/lib/game/nachbarn";
import { holdingsOf } from "@/lib/game/tax";
import { moebelIn } from "@/lib/heim";
import { HAEUSER, hatMoebel, hausErloes, hausOf, MOEBEL, PLAETZE, stehtDa, umzugTage, wohnRead, type Platz } from "@/lib/game/wohnen";
import { saisonText } from "@/lib/home-view";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { Einziehen } from "@/components/wohnen/Ankunft";
import { WealthTabs } from "@/components/wealth/WealthTabs";

// Wohnen: Häuser kaufen und einziehen, Möbel aussuchen. Beides siehst du danach zuhause.

const datei = (id: string) => `/boardroom/haus-${id}.webp`;

export async function Wohnen() {
  const { state, revision } = await currentGame();
  const w = wohnRead(state);
  const mitHolding = holdingsOf(state).length > 0;
  const wohnt = w.lives ? hausOf(w.lives) : undefined;
  return (
    <div className="page">
      <header className="page__head">
        <p className="eyebrow">Privat</p>
        <h1 className="page__title">Wohnen</h1>
        <p className="page__lead">
          Du wohnst gerade {wohnt ? `in ${wohnt.name}, ${wohnt.ort}` : "im Penthouse in der Stadt"}. Wo du wohnst, wachst du morgens auf, und von dort fährst du los. Deine Wagen ziehen mit um.
        </p>
        <Link className="btn btn--sm" href="/schreibtisch?raum=wohnen">
          Nach Hause
        </Link>
      </header>

      <WealthTabs
        storageKey="boardroom:wohnen-tab"
        tabs={[
          { id: "haus", label: "Häuser", count: w.owned.length },
          { id: "moebel", label: "Möbel" },
        ]}
      >
        <section aria-label="Häuser" className="haeuser">
          {w.lives && (
            <p className="haeuser__stadt">
              Dein Penthouse in der Stadt bleibt dir.
              <ActionButton action={{ type: "lifestyle", move: "umzug", id: "penthouse" }} revision={revision} size="sm" days={umzugTage(w.lives, "penthouse") || undefined}>
                Zurück ins Penthouse
              </ActionButton>
            </p>
          )}
          {HAEUSER.map((h) => {
            const besitz = w.owned.find((x) => x.id === h.id);
            const sperre = hausBlocker(state, h.id, mitHolding ? null : "p");
            const kauf = { type: "lifestyle", move: "haus", id: h.id } as const;
            return (
              <article key={h.id} className="haus">
                {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
                <img src={datei(h.id)} alt={`${h.name}, ${h.ort}`} loading="lazy" width={1600} height={900} />
                <div className="haus__text">
                  <h2>{h.name}</h2>
                  {w.lives === h.id && <p className="haus__hier">Hier wohnst du gerade</p>}
                  <p className="haus__ort">{h.ort}</p>
                  <p>{h.text}</p>
                  <p>
                    <b>{h.nutzen}</b>
                  </p>
                  <p className="haus__leute">
                    Hier triffst du {nachbarnVon(h.id).map((n) => `${n.name} (${n.rolle})`).join(" und ")}. Saison: {saisonText(h.id)}.
                  </p>
                  <dl>
                    <div>
                      <dt>{besitz ? "Verkaufserlös" : "Preis"}</dt>
                      <dd>{eur(besitz ? hausErloes(besitz, state.month) : h.preis)}</dd>
                    </div>
                    <div>
                      <dt>Unterhalt im Monat</dt>
                      <dd>{eur(h.unterhalt)}</dd>
                    </div>
                  </dl>
                  <div className="haus__tun">
                    {besitz ? (
                      <>
                        {w.lives === h.id ? (
                          <Link className="btn btn--sm" href="/schreibtisch?raum=eingang&an=1">
                            Hinfahren
                          </Link>
                        ) : (
                          <Einziehen id={h.id} revision={revision} tage={umzugTage(w.lives, h.id)} />
                        )}
                        <ActionButton action={{ type: "lifestyle", move: "hausWeg", id: h.id }} revision={revision} variant="ghost">
                          Verkaufen
                        </ActionButton>
                      </>
                    ) : sperre ? (
                      <span className="muted">{sperre}</span>
                    ) : mitHolding ? (
                      <PayerBuy action={kauf} payers={payerChoices(state, h.preis, "villa")} revision={revision} label="Kaufen und einziehen" />
                    ) : (
                      <ActionButton action={kauf} revision={revision} variant="primary">
                        Kaufen und einziehen
                      </ActionButton>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        <section aria-label="Möbel">
          {(Object.keys(PLAETZE) as Platz[]).filter((platz) => MOEBEL.filter((m) => m.platz === platz).length > 1).map((platz) => {
            const steht = stehtDa(w, platz);
            return (
              <section key={platz} className="moebel">
                <h2>{PLAETZE[platz]}</h2>
                <ul>
                  {MOEBEL.filter((m) => m.platz === platz).map((m) => {
                    const hat = hatMoebel(w, m);
                    const hier = moebelIn(w.lives ?? "penthouse", m);
                    return (
                      <li key={m.id} className={steht === m ? "is-da" : undefined}>
                        {m.von ? (
                          // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
                          <img src={hier.bild} alt="" loading="lazy" width={640} height={480} />
                        ) : (
                          <span className="moebel__leer" />
                        )}
                        <b>{hier.name}</b>
                        <span>{hier.von}</span>
                        <span className="moebel__fuss">
                          <span>{hat ? "" : eur(m.preis)}</span>
                          {steht === m ? (
                            <span className="pill">{platz === "arbeit" ? "Steht im Arbeitszimmer" : "Steht im Wohnzimmer"}</span>
                          ) : (
                            <ActionButton action={{ type: "lifestyle", move: "moebel", id: m.id }} revision={revision} size="sm" disabled={!hat && state.cash < m.preis}>
                              {hat ? "Hinstellen" : "Kaufen"}
                            </ActionButton>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </section>
      </WealthTabs>
    </div>
  );
}
