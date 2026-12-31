"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { PayerBuy } from "@/components/holding/HoldingControls";
import { reisetageText } from "@/lib/format";
import { LackWahl } from "@/components/garage/LackWahl";
import { BEGLEITUNG, sitzeVon } from "@/lib/game/begleitwagen";
import { KOLONNE, kolonneVon, type KolonnenGroesse } from "@/lib/game/kolonne";
import { inFarbe, type Lack } from "@/lib/game/lack";
import { istMiete, LEIH } from "@/lib/game/travel";
import type { Fahrt, FahrtWeg } from "@/lib/schreibtisch";

// Was am Stellplatz steht: dein Wagen mit „selbst fahren“ und „fahren lassen“, sonst das Angebot vom Autohaus.

export interface WagenView {
  id: string;
  name: string;
  text: string;
  bild: string;
  /** Bild auf dem Stellplatz, mit der Farbe im Namen. */
  feld: string;
  lack: Lack;
  /** Wählbare Farben, leer wenn es ihn nur in einer gibt. */
  lacke: { id: Lack; name: string; ton: string }[];
  lackKosten: number;
  preis: number;
  erloes: number;
  unterhalt: number;
  fahrt: number;
  schnell: boolean;
  /** Wo er hilft und wo er schadet. */
  gut: string[];
  schlecht: string[];
  /** Steht woanders, zum Beispiel „Garage in Marbella“. */
  woanders: string | null;
  /** Gibt es nur im Fuhrpark: Warteliste, Auktion, Kontakt. */
  selten: boolean;
  /** Hinten sitzt man gut, der Fahrer kann dich fahren. */
  fond: boolean;
  deins: boolean;
  /** Mehrere Wagen auf einmal: Die Kolonne wählst du je Termin, nicht als deinen Wagen. */
  kolonne: boolean;
  /** Er steht gerade auf seinem Stellplatz. */
  stehtDa: boolean;
  /** Gerade gewählt, und wer am Steuer sitzt. */
  wahl: "selbst" | "fahrer" | null;
  sperre: string | null;
  zahler: { id: string; name: string; cash: number; blocker: string | null; note: string; missing?: number }[] | null;
}

/** Mit diesem Wagen zum Termin: ans Steuer oder nach hinten, bei weiten Zielen über den Flughafen. */
function Losfahren({ wagen: w, hatFahrer, revision, fahrt }: { wagen: WagenView; hatFahrer: boolean; revision: number; fahrt: Fahrt }) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const jets = fahrt.wege.filter((x) => (x.mode === "jet" || x.mode === "heli") && x.sperre === null);
  // Vorgewählt ist der eigene Flieger nur, wenn er einen Reisetag spart; ein gemieteter Hubschrauber nie.
  const strasse = fahrt.wege.find((x) => x.id === w.id)?.reisetage ?? 0;
  const [flug, setFlug] = useState(jets.find((j) => !istMiete(j.id) && (fahrt.nurFlug || j.reisetage < strasse))?.id ?? "");
  const jet = jets.find((x) => x.id === flug);
  // Auf einen anderen Kontinent bringt dich der Wagen nur bis zum Jet.
  const zumJet = fahrt.nurFlug ? jet : undefined;
  const selbst = fahrt.wege.find((x) => x.id === w.id) ?? zumJet;
  // Der Fahrer nimmt diesen Wagen, nicht den, den er sonst wählen würde.
  const chauffeur = fahrt.wege.find((x) => x.mode === "chauffeur" && !kolonneVon(x.id));
  const gefahren = w.fond && hatFahrer ? (chauffeur ? { ...chauffeur, folge: selbst?.folge, bringen: selbst?.bringen, kosten: chauffeur.kosten - (chauffeur.bringen ?? 0) + (selbst?.bringen ?? 0) } : zumJet) : undefined;
  const id = useId();
  const strecke = (n: KolonnenGroesse) => fahrt.wege.find((x) => x.id === `kolonne${n}`);
  // Zum Hubschrauber passt keine Kolonne, und ohne Flugzeug kommt sie nur über Land.
  const kolonnen = fahrt.kolonnen.filter((k) => k.sperre === null && (jet ? jet.mode === "jet" : strecke(k.n)?.sperre === null));
  const [zug, setZug] = useState<KolonnenGroesse | undefined>(w.kolonne ? (kolonnen.find((k) => k.n === kolonneVon(w.id)) ?? kolonnen[0])?.n : undefined);
  const kolonne = kolonnen.find((k) => k.n === zug);
  const [dazu, setDazu] = useState<string[]>([]);
  const weitere = jet && !kolonne ? fahrt.weitere.filter((x) => x.id !== w.id) : [];
  const mit = weitere.filter((x) => dazu.includes(x.id));
  const platz = Math.min(jet?.kabine ?? 0, mit.reduce((n, x) => n + x.sitze, sitzeVon(w.id)));
  const los = (weg: FahrtWeg, driven: boolean) =>
    play({ type: "chooseRide", vehicleId: w.id, driven, einmal: true }, () =>
      router.push(`/auftrag/${fahrt.id}?weg=${jet ? jet.id : weg.id}&zu=${driven ? "fahrer" : "selbst"}${mit.length > 0 ? `&wagen=${mit.map((x) => x.id).join(",")}` : ""}`),
    );
  const zeile = (weg: FahrtWeg, wer: "fahrer" | "selbst") => (jet ? (jet.mode === "heli" ? "bis zum Hubschrauber" : `Am Ziel ${LEIH[wer].kurz}, ${eur(LEIH[wer].kosten)} je Halt`) : `${eur(weg.kosten)}${weg.reisetage > 0 ? `, ${reisetageText(weg.reisetage)}` : ""}${weg.folge ? `, ${weg.folge}` : ""}${weg.bringen ? ", wird gebracht" : ""}`);
  return (
    <div className="wagen__los">
      <h3>
        {fahrt.titel}, {fahrt.stadt}
      </h3>
      {jets.map((j) => (
        <label key={j.id} htmlFor={`${id}${j.id}`} className="wagen__flug">
          <input
            id={`${id}${j.id}`}
            type={fahrt.nurFlug ? "radio" : "checkbox"}
            name={id}
            checked={flug === j.id}
            onChange={(e) => setFlug(e.target.checked ? j.id : "")}
          />
          <span>
            <b>{j.mode === "heli" ? (j.id === "helicharter" ? "Mit gemietetem Hubschrauber" : `Mit deinem Hubschrauber, ${j.name}`) : istMiete(j.id) ? "Mit einem gemieteten Gulfstream G700" : `Mit dem ${jets.filter((x) => x.mode === "jet").length > 1 ? j.name : "Jet"}`}</b>
            Hinflug {eur(j.nurFlug ?? j.kosten)}, {j.reisetage > 0 ? reisetageText(j.reisetage) : "kein Reisetag"}
          </span>
        </label>
      ))}
      {fahrt.wege
        .filter((x) => x.mode === "jet" && x.sperre?.startsWith("Fliegt nur"))
        .map((x) => (
          <p key={x.id} className="muted small">
            {x.name}: {x.sperre}.
          </p>
        ))}
      {fahrt.nurFlug && jets.length === 0 && <p>Nach {fahrt.stadt} kommst du nur mit dem Flugzeug. Linienflüge findest du unter „Anders reisen“.</p>}
      {jet?.mode === "jet" && fahrt.gast !== null && (
        <p className="wagen__gast">
          <b>Ein Gast fliegt mit:</b> jemand aus der Geschäftsführung von {fahrt.kunde}.{" "}
          {fahrt.gast === 1 ? "Drei oder mehr eigene Wagen machen Eindruck, Honorar +5\u00a0%." : fahrt.gast === -1 ? "Drei oder mehr eigene Wagen wirken dort protzig, Honorar −5\u00a0%." : "Wie viele Wagen vorfahren, spielt dort keine Rolle."}
        </p>
      )}
      {kolonnen.map((k) => (
        <label key={k.n} htmlFor={`${id}k${k.n}`} className="wagen__flug">
          <input id={`${id}k${k.n}`} type="checkbox" checked={zug === k.n} onChange={(e) => setZug(e.target.checked ? k.n : undefined)} />
          <span>
            <b>Mit {k.n === 3 ? "drei" : "fünf"} schwarzen Escalades</b>
            {eur(jet ? k.amFlughafen : k.strasse)}, Platz für {KOLONNE.plaetze[k.n]} deiner Leute{k.folge ? `, ${k.folge}` : ""}
          </span>
        </label>
      ))}
      {weitere.length > 0 && (
        <fieldset className="dabei wagen__zug">
          <legend>Weitere Wagen bis zum {jet?.mode === "heli" ? "Hubschrauber" : "Jet"}</legend>
          <div>
            {weitere.map((x) => (
              <label key={x.id}>
                <input type="checkbox" checked={dazu.includes(x.id)} onChange={() => setDazu(dazu.includes(x.id) ? dazu.filter((d) => d !== x.id) : [...dazu, x.id])} />
                <span>
                  {x.name}, {x.sitze === 1 ? "1 Platz" : `${x.sitze} Plätze`}
                </span>
              </label>
            ))}
          </div>
          <p>
            Damit {platz === 1 ? "kann eine Person" : `können ${platz} Leute`} aus deinem Team mitfliegen.
            {mit.length > 0 && ` Fahrer für ${mit.length === 1 ? "den weiteren Wagen" : `${mit.length} weitere Wagen`}: ${eur(mit.length * BEGLEITUNG.fahrer)}.`}
          </p>
        </fieldset>
      )}
      <div className="welt-tafel__tun">
        {kolonne && (
          <button
            type="button"
            className="btn btn--primary"
            disabled={pending}
            onClick={() => router.push(jet ? `/auftrag/${fahrt.id}?weg=${jet.id}&kolonne=${kolonne.n}` : `/auftrag/${fahrt.id}?weg=kolonne${kolonne.n}`)}
          >
            Mit der Kolonne los <small>{jet ? "bis zum Jet und am Ziel" : `${eur(kolonne.strasse)}${(strecke(kolonne.n)?.reisetage ?? 0) > 0 ? `, ${reisetageText(strecke(kolonne.n)!.reisetage)}` : ""}`}</small>
          </button>
        )}
        {gefahren && !kolonne && (
          <button type="button" className="btn btn--primary" disabled={pending || (!jet && gefahren.sperre !== null)} onClick={() => los(gefahren, true)}>
            Fahren lassen <small>{zeile(gefahren, "fahrer")}</small>
          </button>
        )}
        {selbst && !w.kolonne && !kolonne && (
          <button type="button" className={gefahren ? "btn" : "btn btn--primary"} disabled={pending || (!jet && selbst.sperre !== null)} onClick={() => los(selbst, false)}>
            Selbst fahren <small>{zeile(selbst, "selbst")}</small>
          </button>
        )}
      </div>
      {(jet || fahrt.fern) && <p className="muted small">Einfache Strecke. {gefahren ? "Ob dein Fahrer dabei ist, gilt für die ganze Reise. " : ""}Danach geht es weiter oder nach Hause.</p>}
      {!jet && selbst?.sperre && <p>{selbst.sperre}</p>}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function WagenTafel({ wagen: w, hatFahrer, revision, fahrt }: { wagen: WagenView; hatFahrer: boolean; revision: number; /** Der Termin, zu dem du aufbrichst. */ fahrt?: Fahrt }) {
  // Die angetippte Farbe siehst du im Bild, bevor du bezahlst.
  const [probe, setProbe] = useState<Lack>(w.lack);
  if (w.deins && fahrt)
    return (
      <>
        <small>{w.kolonne ? "Deine Kolonne" : "Dein Wagen"}</small>
        <h2>{w.name}</h2>
        {!w.stehtDa && (
          // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
          <img className="wagen__bild" src={`/boardroom/${w.bild}.webp`} alt="" />
        )}
        <Losfahren wagen={w} hatFahrer={hatFahrer} revision={revision} fahrt={fahrt} />
      </>
    );
  return (
    <>
      <small>{w.deins ? (w.kolonne ? "Deine Kolonne" : w.woanders ? `Dein Wagen, ${w.woanders}` : "Dein Wagen") : "Freier Stellplatz"}</small>
      <h2>{w.name}</h2>
      {(!(w.deins && w.stehtDa) || probe !== w.lack) && (
        // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
        <img className="wagen__bild" src={`/boardroom/${inFarbe(w, probe)}.webp`} alt="" />
      )}
      <p>{w.text}</p>
      <dl className="wagen__daten">
        <div>
          <dt>Tempo</dt>
          <dd>{w.schnell ? "spart den Reisetag" : "ein Reisetag"}</dd>
        </div>
        <div>
          <dt>Im Monat</dt>
          <dd>{eur(w.unterhalt)}</dd>
        </div>
        <div>
          <dt>Pro Fahrt</dt>
          <dd>{eur(w.fahrt)}</dd>
        </div>
      </dl>
      <p>
        Passt: {w.gut.join(", ")}.{w.schlecht.length > 0 && ` Schadet: ${w.schlecht.join(", ")}.`}
      </p>
      {w.deins ? (
        <>
          <p>
            {w.kolonne ? "Du wählst sie beim Aufbruch zu einem Termin, auch zusammen mit dem Jet. " : w.wahl === "selbst"
              ? "Mit diesem Wagen bist du gerade unterwegs, du fährst selbst."
              : w.wahl === "fahrer"
                ? "Mit diesem Wagen bist du gerade unterwegs, dein Fahrer sitzt am Steuer."
                : "Nimmst du ihn, reist du damit zu deinen Terminen."}
            {w.fond && !hatFahrer && " Fahren lassen kannst du dich, sobald du einen Fahrer hast."}
          </p>
          <LackWahl id={w.id} lack={w.lack} lacke={w.lacke} kosten={w.lackKosten} revision={revision} onWahl={setProbe} />
          <div className="welt-tafel__tun">
            {!w.kolonne && w.wahl !== "selbst" && (
              <ActionButton action={{ type: "chooseRide", vehicleId: w.id, driven: false }} revision={revision} variant={w.fond && hatFahrer ? undefined : "primary"}>
                Selbst fahren
              </ActionButton>
            )}
            {w.fond && hatFahrer && w.wahl !== "fahrer" && (
              <ActionButton action={{ type: "chooseRide", vehicleId: w.id, driven: true }} revision={revision} variant="primary">
                Fahren lassen
              </ActionButton>
            )}
            <ActionButton action={{ type: "sellVehicle", vehicleId: w.id }} revision={revision} variant="ghost">
              Verkaufen für {eur(w.erloes)}
            </ActionButton>
          </div>
        </>
      ) : (
        <>
          <p>
            <b>{eur(w.preis)}</b>
            {w.sperre && ` · ${w.sperre}`}
          </p>
          {w.selten ? (
            <Link href="/fuhrpark#fp-car" className="btn btn--primary">
              Warteliste und Auktion ansehen
            </Link>
          ) : w.zahler ? (
            <PayerBuy action={{ type: "buyVehicle", vehicleId: w.id }} payers={w.zahler} revision={revision} label="Kaufen" />
          ) : (
            <div className="welt-tafel__tun">
              <ActionButton action={{ type: "buyVehicle", vehicleId: w.id }} revision={revision} variant="primary" disabled={w.sperre !== null}>
                Kaufen
              </ActionButton>
            </div>
          )}
        </>
      )}
    </>
  );
}
