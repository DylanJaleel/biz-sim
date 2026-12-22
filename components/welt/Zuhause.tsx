import { currentGame } from "@/lib/current-game";
import { monthOutlook } from "@/lib/game/month-view";
import { raumAus } from "@/lib/heim";
import { schreibtischView } from "@/lib/schreibtisch";
import { eur, eurShort } from "@/components/game/format";
import { Heim } from "./Heim";

/** Liest den Spielstand und stellt ihn ins Zimmer: Laptop, Zeitung, Handy, Terminmappe. */
export async function Zuhause({ searchParams }: { searchParams: Promise<{ raum?: string | string[] }> }) {
  const [{ state }, { raum }] = await Promise.all([currentGame(), searchParams]);
  const v = schreibtischView(state);
  const start = raumAus(raum);
  const frei = v.frei === 1 ? "1 Tag frei" : `${v.frei} Tage frei`;
  const vorOrt = v.termine.length === 0 ? "nichts vor Ort" : v.termine.length === 1 ? "ein Termin vor Ort" : `${v.termine.length} Termine vor Ort`;
  return (
    <Heim
      key={`${state.month}-${start}`}
      start={start}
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
      }}
    />
  );
}
