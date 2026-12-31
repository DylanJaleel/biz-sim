import { wagenBild } from "@/lib/game/lack";
import { MarkenJet } from "@/components/marke/MarkenBild";
import { logoVon } from "@/lib/game/marke";
import { currentGame } from "@/lib/current-game";
import {
  resaleValue,
  VEHICLES,
  vehicleBlocker,
  garageUpkeep,
  type VehicleDef,
} from "@/lib/game/travel";
import { holdingsOf } from "@/lib/game/tax";
import { consumptionPayer, payerChoices } from "@/lib/game/consumption";
import { ActionButton } from "@/components/game/ActionButton";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { eur } from "@/components/game/format";
import { Expander } from "@/components/ui/Expander";
import { fuhrparkView } from "@/lib/fuhrpark-view";
import { ANLASS, klasseVon, passungen, WERT } from "@/lib/game/wagen-regeln";
import { Autohaus, type Bauart } from "./Autohaus";
import { Auktion, Bestellungen, SeltenKauf } from "./Bestellen";
import { MeineWagen, Standorte } from "./MeineWagen";
import { rang } from "@/lib/game/ruf";

// Der Fuhrpark: oben deine Wagen und Flugzeuge mit Wert, Standort und Kosten, darunter was es zu kaufen gibt.

const SPEED = (v: VehicleDef) =>
  v.kind === "jet" || v.kind === "heli" ? "sehr schnell" : v.fast ? "schnell" : "normal";
const IMPRESS = ["–", "+", "++", "+++"];
const KIND: Record<VehicleDef["kind"], string> = {
  car: "Autohaus",
  chauffeur: "Chauffeur",
  kolonne: "Kolonne",
  heli: "Hubschrauber",
  jet: "Privatjet",
};

const BAUART: Record<string, Bauart> = { kompakt: "Alltag", kombi: "Alltag", elektro: "Limousine", rs5: "Sport", m4: "Sport", neunelf: "Sport", db11: "Sport", coupe: "Sport", cabrio: "Sport", super: "Sport", sian: "Sport", p918: "Sport", laferrari: "Sport", one1: "Sport", suv: "SUV", urus: "SUV", gls: "SUV", maybach: "Limousine", ghost: "Limousine" };

function Specs({ v }: { v: VehicleDef }) {
  const p = passungen(v.id);
  return (
    <>
      <div className="specs">
        <span>
          Tempo <b>{SPEED(v)}</b>
        </span>
        {v.kind !== "car" && (
          <span>
            Eindruck <b>{IMPRESS[v.impress]}</b>
          </span>
        )}
        <span>
          Unterhalt <b>{v.upkeep > 0 ? eur(v.upkeep) : "–"}</b>
        </span>
        <span>
          {v.kind === "jet" || v.kind === "heli" ? "Flug über 450 km" : "Pro Fahrt"} <b>{eur(v.trip.national)}</b>
        </span>
      </div>
      {(v.kind === "car" || v.kind === "kolonne") && (
        <p className="muted small" style={{ margin: 0 }}>
          Passt: {p.gut.map((a) => ANLASS[a].name).join(", ")}
          {p.schlecht.length > 0 && `. Schadet: ${p.schlecht.map((a) => ANLASS[a].name).join(", ")}`}. {v.price > 0 && `${v.kind === "kolonne" ? "Sie" : "Er"} ${WERT[klasseVon(v)].name}.`}
        </p>
      )}
    </>
  );
}

export async function Garage() {
  const { state, revision } = await currentGame();
  const owned = new Set(state.garage);
  const upkeep = garageUpkeep(state);
  const logo = state.marke?.jet ? logoVon(state) : null;
  const v = fuhrparkView(state);
  const groups = (["car", "chauffeur", "kolonne", "heli", "jet"] as const).map((kind) => ({
    kind,
    // Deine Wagen und Flugzeuge stehen oben, hier steht, was es sonst noch gibt.
    items: VEHICLES.filter((x) => x.kind === kind && !((kind === "car" || v.flieger.some((f) => f.id === x.id)) && owned.has(x.id))),
  }));
  // With a holding you choose who pays: privately, or the holding (company car, 1-%-rule; jet: hidden distribution risk).
  const withHolding = holdingsOf(state).length > 0;
  const jetOpen = groups[4]!.items.some(
    (v) =>
      owned.has(v.id) ||
      vehicleBlocker(state, v) === null ||
      rang(state) >= v.reputation,
  );
  const seltene = new Map(v.selten.map((x) => [x.id, x]));
  const karte = (v: VehicleDef) => {
                const has = owned.has(v.id);
                const blocker = has ? null : vehicleBlocker(state, v);
                return (
                  <article
                    key={v.id}
                    className={`card ocard${has ? " is-owned" : ""}${blocker !== null ? " is-secondary" : ""}`}
                  >
                    <div className="ph" style={{ height: 160 }}>
                      {has && logo && (v.id === "jet" || v.id === "g700") ? (
                        <MarkenJet logo={logo} art={v.id} ganz />
                      ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
                      <img
                        src={`/boardroom/${has ? wagenBild(state, v) : v.image}.webp`}
                        alt={v.name}
                        loading="lazy"
                        decoding="async"
                        style={
                          blocker !== null
                            ? { filter: "saturate(0.6)" }
                            : undefined
                        }
                      />
                      )}
                      {has && <span className="chipov tr">Deins</span>}
                    </div>
                    <div className="bd">
                      <div className="ch" style={{ margin: 0 }}>
                        <h3>{v.name}</h3>
                        {!has && (
                          <b>{v.price > 0 ? eur(v.price) : "Anstellen"}</b>
                        )}
                      </div>
                      <p className="muted small" style={{ margin: 0 }}>
                        {v.text}
                      </p>
                      <Specs v={v} />
                      <div className="row">
                        {has ? (
                          <>
                            <ActionButton
                              action={{ type: "sellVehicle", vehicleId: v.id }}
                              revision={revision}
                              size="sm"
                              variant="ghost"
                            >
                              {v.price > 0
                                ? `Verkaufen für ${eur(resaleValue(state, v))}`
                                : "Kündigen"}
                            </ActionButton>
                            {consumptionPayer(state, v.id) !== "p" && (
                              <span className="muted small">
                                {v.kind === "car"
                                  ? "Dienstwagen deiner Holding: 1 % im Monat versteuerst du privat"
                                  : "Bezahlt von deiner Holding: Privatanteil ist eine verdeckte Gewinnausschüttung"}
                              </span>
                            )}
                          </>
                        ) : v.kind === "car" && klasseVon(v) === "selten" ? (
                          <SeltenKauf s={seltene.get(v.id)!} revision={revision} />
                        ) : (
                          withHolding && v.price > 0 && vehicleBlocker(state, v, Infinity) === null ? (
                            <PayerBuy
                              action={{ type: "buyVehicle", vehicleId: v.id }}
                              payers={payerChoices(state, v.price, v.kind === "car" || v.kind === "kolonne" ? "car" : "jet")}
                              revision={revision}
                              label="Kaufen"
                            />
                          ) : (
                            <>
                              <ActionButton
                                action={{ type: "buyVehicle", vehicleId: v.id }}
                                revision={revision}
                                size="sm"
                                disabled={blocker !== null}
                              >
                                {v.price > 0 ? "Kaufen" : "Fahrer anstellen"}
                              </ActionButton>
                              {blocker && (
                                <span className="muted small">{blocker}</span>
                              )}
                            </>
                          )
                        )}
                      </div>
                    </div>
                  </article>
                );
  };
  return (
    <div className="page fuhrpark">
      <header className="page__head">
        <p className="eyebrow">Auf deinem Schreibtisch</p>
        <h1 className="page__title">Fuhrpark</h1>
        <p className="page__lead">
          Es zählt, wo du womit vorfährst: Der passende Wagen bringt mehr Honorar, Vertrauen oder Ruf, der falsche kostet. Dein Unterhalt im Monat: {eur(upkeep)}.
        </p>
        <nav className="steps hero-steps" aria-label="Zum Kaufen springen">
          {groups
            .filter((g) => g.items.length > 0)
            .map((g) => (
              <a key={g.kind} href={`#fp-${g.kind}`}>
                {KIND[g.kind]}
              </a>
            ))}
        </nav>
      </header>

      {v.auktion && <Auktion a={v.auktion} revision={revision} />}
      {v.wagen.length > 0 && <MeineWagen v={v} revision={revision} />}
      {v.wagen.length > 0 && <Standorte v={v} revision={revision} />}
      {v.bestellt.length > 0 && <Bestellungen b={v.bestellt} revision={revision} />}

      {v.flieger.length > 0 && (
        <section className="card mb" aria-labelledby="fp-flieger">
          <h2 id="fp-flieger" className="panel__title">
            Deine Flugzeuge
          </h2>
          <ul className="fuhr-flieger">
            {v.flieger.map((f) => (
              <li key={f.id}>
                <div className="fuhr-flieger__bild">
                  {logo && (f.id === "jet" || f.id === "g700") ? (
                    <MarkenJet logo={logo} art={f.id} ganz />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
                    <img src={`/boardroom/${f.bild}.webp`} alt={f.name} loading="lazy" decoding="async" />
                  )}
                </div>
                <div className="fuhr-flieger__text">
                  <h3>{f.name}</h3>
                  <p>
                    {f.weg
                      ? `Bis Ende ${f.weg.bis} vermietet an ${f.weg.wer}. Danach kommen ${eur(f.weg.ertrag)}.`
                      : f.an
                        ? `Wird vermietet, wenn du nicht fliegst. Das bringt meist ${eur(f.spanne[0])} bis ${eur(f.spanne[1])} im Monat, der Unterhalt kostet ${eur(f.unterhalt)}.`
                        : `Steht zwischen deinen Flügen am Boden und kostet ${eur(f.unterhalt)} im Monat. Vermietet bringt er meist ${eur(f.spanne[0])} bis ${eur(f.spanne[1])}.`}
                  </p>
                  <p className="muted small">
                    Heute wert {eur(f.wert)}
                    {f.verdient > 0 && ` · Bisher ${eur(f.verdient)} eingeflogen`}
                    {f.an && !f.weg && " · In etwa jedem fünften Monat ist er weg, dann mietest du selbst"}
                  </p>
                  <div className="fuhr__tun">
                    {f.weg && (
                      <ActionButton action={{ type: "fuhrpark", move: "zurueck", id: f.id }} revision={revision} size="sm">
                        Zurückholen, {eur(f.weg.absage)}
                      </ActionButton>
                    )}
                    <ActionButton action={{ type: "fuhrpark", move: "vermieten", id: f.id, an: !f.an }} revision={revision} size="sm" variant={f.an ? "ghost" : "primary"}>
                      {f.an ? "Nicht mehr vermieten" : "Vermieten, wenn er steht"}
                    </ActionButton>
                    <ActionButton action={{ type: "sellVehicle", vehicleId: f.id }} revision={revision} size="sm" variant="ghost">
                      Verkaufen für {eur(f.wert)}
                    </ActionButton>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {v.ankunft.length > 0 && (
        <section className="card mb" aria-labelledby="fp-ankunft">
          <h2 id="fp-ankunft" className="panel__title">
            Zuletzt vorgefahren
          </h2>
          <ul className="fuhr-liste">
            {v.ankunft.map((x, n) => (
              <li key={n}>
                <span>
                  <b>{x.titel}</b>
                  <small className="muted">
                    {x.wann}, {x.wagen}
                  </small>
                </span>
                <span className={`schip ${x.gut ? "k-pos" : "k-warn"}`}>{x.folge}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {groups.filter((g) => g.items.length > 0).map((g) => (
        <section
          key={g.kind}
          id={`fp-${g.kind}`}
          className="card mb"
          aria-labelledby={`fp-h-${g.kind}`}
        >
          <div className="ch">
            <h2
              id={`fp-h-${g.kind}`}
              className="panel__title"
              style={{ margin: 0 }}
            >
              {KIND[g.kind]}
            </h2>
            {g.kind === "jet" && !jetOpen && (
              <span className="schip k-warn">noch gesperrt</span>
            )}
          </div>
          {g.kind === "car" ? (
            <Autohaus wagen={g.items.map((v) => ({ id: v.id, bauart: BAUART[v.id] ?? "Alltag", preis: v.price, deins: owned.has(v.id), frei: vehicleBlocker(state, v) === null, karte: karte(v) }))} />
          ) : (
            <Expander count={g.items.filter((v) => !owned.has(v.id) && vehicleBlocker(state, v) !== null).length} noun="noch nicht verfügbar">
              <div className="ocards">{g.items.map(karte)}</div>
            </Expander>
          )}
        </section>
      ))}
    </div>
  );
}
