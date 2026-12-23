import { currentGame } from "@/lib/current-game";
import { monthOutlook } from "@/lib/game/month-view";
import { payerChoices } from "@/lib/game/consumption";
import { holdingsOf } from "@/lib/game/tax";
import { resaleValue, rideOf, vehicleBlocker, vehicleOf } from "@/lib/game/travel";
import { hatMoebel, hausOf, MOEBEL, PLAETZE, stehtDa, wohnRead, type Platz } from "@/lib/game/wohnen";
import { abendView } from "@/lib/home-view";
import { monitorView } from "@/lib/monitor-view";
import { raumAus, STELLPLAETZE } from "@/lib/heim";
import { fahrten, schreibtischView } from "@/lib/schreibtisch";
import { eur, eurShort } from "@/components/game/format";
import { Heim } from "./Heim";

/** Liest den Spielstand und stellt ihn ins Zimmer: Laptop, Zeitung, Handy, Terminmappe. */
export async function Zuhause({ searchParams }: { searchParams: Promise<{ raum?: string | string[]; termin?: string | string[] }> }) {
  const [{ state, revision }, { raum, termin }] = await Promise.all([currentGame(), searchParams]);
  const v = schreibtischView(state);
  const start = raumAus(raum);
  const frei = v.frei === 1 ? "1 Tag frei" : `${v.frei} Tage frei`;
  const vorOrt = v.termine.length === 0 ? "nichts vor Ort" : v.termine.length === 1 ? "ein Termin vor Ort" : `${v.termine.length} Termine vor Ort`;
  const wahl = rideOf(state);
  const mitHolding = holdingsOf(state).length > 0;
  const wohnen = wohnRead(state);
  const wohnsitz = wohnen.lives;
  const moebel = (Object.keys(PLAETZE) as Platz[]).map((platz) => ({
    platz,
    name: PLAETZE[platz],
    steht: stehtDa(wohnen, platz).id,
    wahl: MOEBEL.filter((m) => m.platz === platz).map((m) => ({ id: m.id, name: m.name, von: m.von, preis: hatMoebel(wohnen, m) ? 0 : m.preis, zuTeuer: !hatMoebel(wohnen, m) && state.cash < m.preis })),
  }));
  const wagen = STELLPLAETZE.map((id) => {
    const d = vehicleOf(id)!;
    const deins = state.garage.includes(id);
    return {
      id,
      name: d.name,
      text: d.text,
      bild: d.image,
      preis: d.price,
      erloes: resaleValue(d),
      unterhalt: d.upkeep,
      fahrt: d.trip.national,
      schnell: d.fast,
      eindruck: d.impress,
      fond: d.fond === true,
      deins,
      wahl: wahl?.car.id === id ? (wahl.driven ? ("fahrer" as const) : ("selbst" as const)) : null,
      sperre: deins ? null : vehicleBlocker(state, d),
      zahler: !deins && mitHolding && vehicleBlocker(state, d, Infinity) === null ? payerChoices(state, d.price, "car") : null,
    };
  });
  return (
    <Heim
      key={`${wohnsitz}-${state.month}-${v.frei <= 0}-${start}-${termin ?? ""}`}
      start={start}
      termin={typeof termin === "string" ? termin : undefined}
      bericht={state.reports[0]}
      ausblick={monthOutlook(state)}
      view={{
        haus: wohnsitz ?? "penthouse",
        hausName: (wohnsitz && hausOf(wohnsitz)?.name) || "Dein Penthouse",
        moebel,
        monat: v.monat,
        frei,
        abend: v.frei <= 0,
        zahlen: [
          { name: "Vermögen", wert: `${eurShort(v.vermoegen)} €` },
          { name: "Konto", wert: `${eurShort(v.konto)} €` },
          { name: "Ein, letzter Monat", wert: v.letzter ? `${eurShort(v.letzter.ein)} €` : "–", ton: "pos" },
          { name: "Aus, letzter Monat", wert: v.letzter ? `${eurShort(v.letzter.aus)} €` : "–", ton: "neg" },
        ],
        morgen: v.frei <= 0 ? `Deine Tage im ${v.monat} sind verplant. Schließ den Monat ab, dann wird es wieder Morgen.` : `${v.monat}: ${frei}, ${vorOrt}.${v.momente.length > 0 ? ` ${v.momente.length === 1 ? "Eine Sache wartet" : `${v.momente.length} Sachen warten`} auf dem Handy.` : ""}`,
        schlagzeile: v.schlagzeile,
        zeitung: v.zeitung?.text,
        termine: v.termine,
        momente: v.momente.map(({ id, title, label, href }) => ({ id, title, label, href })),
        unterhalt: v.unterhalt > 0 ? `Fuhrpark und Fahrer kosten ${eur(v.unterhalt)} im Monat` : undefined,
        wagen,
        hatFahrer: state.garage.includes("fahrer"),
        revision,
        fahrten: fahrten(state),
        zuhause: abendView(state),
        monitore: monitorView(state),
      }}
    />
  );
}
