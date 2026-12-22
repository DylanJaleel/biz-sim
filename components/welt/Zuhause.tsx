import { currentGame } from "@/lib/current-game";
import { monthOutlook } from "@/lib/game/month-view";
import { payerChoices } from "@/lib/game/consumption";
import { holdingsOf } from "@/lib/game/tax";
import { RESALE, rideOf, vehicleBlocker, vehicleOf } from "@/lib/game/travel";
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
  const wagen = STELLPLAETZE.map((id) => {
    const d = vehicleOf(id)!;
    const deins = state.garage.includes(id);
    return {
      id,
      name: d.name,
      text: d.text,
      bild: d.image,
      preis: d.price,
      erloes: Math.round(d.price * RESALE),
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
      key={`${state.month}-${start}-${termin ?? ""}`}
      start={start}
      termin={typeof termin === "string" ? termin : undefined}
      bericht={state.reports[0]}
      ausblick={monthOutlook(state)}
      view={{
        monat: v.monat,
        frei,
        zahlen: [
          { name: "Vermögen", wert: `${eurShort(v.vermoegen)} €` },
          { name: "Konto", wert: `${eurShort(v.konto)} €` },
          { name: "Ein, letzter Monat", wert: v.letzter ? `${eurShort(v.letzter.ein)} €` : "–", ton: "pos" },
          { name: "Aus, letzter Monat", wert: v.letzter ? `${eurShort(v.letzter.aus)} €` : "–", ton: "neg" },
        ],
        morgen: `${v.monat}: ${frei}, ${vorOrt}.${v.momente.length > 0 ? ` ${v.momente.length === 1 ? "Eine Sache wartet" : `${v.momente.length} Sachen warten`} auf dem Handy.` : ""}`,
        schlagzeile: v.schlagzeile,
        zeitung: v.zeitung?.text,
        termine: v.termine,
        momente: v.momente.map(({ id, title, label, href }) => ({ id, title, label, href })),
        unterhalt: v.unterhalt > 0 ? `Fuhrpark und Fahrer kosten ${eur(v.unterhalt)} im Monat` : undefined,
        wagen,
        hatFahrer: state.garage.includes("fahrer"),
        revision,
        fahrten: fahrten(state),
      }}
    />
  );
}
