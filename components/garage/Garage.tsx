import { MarkenJet } from "@/components/marke/MarkenBild";
import { logoVon } from "@/lib/game/marke";
import { currentGame } from "@/lib/current-game";
import {
  resaleValue,
  VEHICLES,
  vehicleBlocker,
  garageUpkeep,
  rideOf,
  type VehicleDef,
} from "@/lib/game/travel";
import { holdingsOf } from "@/lib/game/tax";
import { consumptionPayer, payerChoices } from "@/lib/game/consumption";
import { ActionButton } from "@/components/game/ActionButton";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { eur } from "@/components/game/format";
import { Expander } from "@/components/ui/Expander";
import { Autohaus, type Bauart } from "./Autohaus";
import { rang } from "@/lib/game/ruf";

// Der Fuhrpark: Was auf dem Schreibtisch als Schlüssel liegt, bestimmt, wie du
// zu deinen Aufträgen kommst. Schnelle Autos sparen Reisetage, der Fahrer
// lässt dich unterwegs arbeiten, der Jet macht Eindruck. Alles kostet Unterhalt.

const SPEED = (v: VehicleDef) =>
  v.kind === "jet" || v.kind === "heli" ? "sehr schnell" : v.fast ? "schnell" : "normal";
const IMPRESS = ["–", "+", "++", "+++"];
const KIND: Record<VehicleDef["kind"], string> = {
  car: "Autohaus",
  chauffeur: "Chauffeur",
  heli: "Hubschrauber",
  jet: "Privatjet",
};

const BAUART: Record<string, Bauart> = { kompakt: "Alltag", kombi: "Alltag", elektro: "Limousine", rs5: "Sport", m4: "Sport", neunelf: "Sport", db11: "Sport", coupe: "Sport", cabrio: "Sport", super: "Sport", sian: "Sport", suv: "SUV", urus: "SUV", gls: "SUV", maybach: "Limousine", ghost: "Limousine" };

function Specs({ v }: { v: VehicleDef }) {
  return (
    <div className="specs">
      <span>
        Tempo <b>{SPEED(v)}</b>
      </span>
      <span>
        Eindruck <b>{IMPRESS[v.impress]}</b>
      </span>
      <span>
        Unterhalt <b>{v.upkeep > 0 ? eur(v.upkeep) : "–"}</b>
      </span>
      <span>
        Pro Fahrt <b>{eur(v.trip.national)}</b>
      </span>
    </div>
  );
}

export async function Garage() {
  const { state, revision } = await currentGame();
  const owned = new Set(state.garage);
  const upkeep = garageUpkeep(state);
  const logo = state.marke?.jet ? logoVon(state) : null;
  const wahl = rideOf(state);
  const groups = (["car", "chauffeur", "heli", "jet"] as const).map((kind) => ({
    kind,
    items: VEHICLES.filter((v) => v.kind === kind),
  }));
  const mine = VEHICLES.filter((v) => owned.has(v.id));
  // With a holding you choose who pays: privately, or the holding (company car, 1-%-rule; jet: hidden distribution risk).
  const withHolding = holdingsOf(state).length > 0;
  const star =
    [...mine].sort((a, b) => b.impress - a.impress || b.price - a.price)[0] ??
    VEHICLES.find((v) => v.kind === "car") ??
    VEHICLES[0]!;
  const starOwned = owned.has(star.id);
  const jetOpen = groups[2]!.items.some(
    (v) =>
      owned.has(v.id) ||
      vehicleBlocker(state, v) === null ||
      rang(state) >= v.reputation,
  );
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
                        src={`/boardroom/${v.image}.webp`}
                        alt={v.name}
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
                            {v.kind === "car" &&
                              (wahl?.car.id === v.id ? (
                                <span className="schip k-pos">Damit fährst du</span>
                              ) : (
                                <ActionButton action={{ type: "chooseRide", vehicleId: v.id, driven: Boolean(v.fond && owned.has("fahrer")) }} revision={revision} size="sm">
                                  Zu Terminen nehmen
                                </ActionButton>
                              ))}
                            <ActionButton
                              action={{ type: "sellVehicle", vehicleId: v.id }}
                              revision={revision}
                              size="sm"
                              variant="ghost"
                            >
                              {v.price > 0
                                ? `Verkaufen für ${eur(resaleValue(v))}`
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
                        ) : (
                          withHolding && v.price > 0 && vehicleBlocker(state, v, Infinity) === null ? (
                            <PayerBuy
                              action={{ type: "buyVehicle", vehicleId: v.id }}
                              payers={payerChoices(state, v.price, v.kind === "car" ? "car" : "jet")}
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
          Wie du zu deinen Aufträgen kommst, ändert, wie gut sie laufen. Im Zug
          arbeitest du unterwegs, ein schneller Wagen spart den Reisetag, mit
          Fahrer kommst du vorbereitet und ausgeruht an, der Jet macht Eindruck.
          Die Bahncard hast du immer dabei.
        </p>
        <nav className="steps hero-steps" aria-label="Fuhrpark-Stufen">
          {groups.map((g, i) => (
            <a
              key={g.kind}
              href={`#fp-${g.kind}`}
              className={i === 0 ? "on" : undefined}
            >
              {i + 1} · {KIND[g.kind]}
            </a>
          ))}
        </nav>
      </header>

      <section
        className="card feature herocar"
        aria-label={starOwned ? "Dein bestes Fahrzeug" : "Empfehlung"}
      >
        <div>
          <p className="lbl">
            {starOwned ? "Dein bestes Fahrzeug" : "Zum Einstieg"}
          </p>
          <h2>{star.name}</h2>
          <p className="muted small">{star.text}</p>
          <Specs v={star} />
          <p className="muted small mt">
            Konto {eur(state.cash)} · Unterhalt im Monat {eur(upkeep)}
          </p>
        </div>
        <div className="hstage">
          {starOwned && logo && (star.id === "jet" || star.id === "g700") ? (
            <MarkenJet logo={logo} art={star.id} ganz />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
            <img src={`/boardroom/${star.image}.webp`} alt={star.name} />
          )}
        </div>
      </section>

      {groups.map((g, gi) => (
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
              {gi + 1} · {KIND[g.kind]}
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
