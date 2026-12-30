import { currentGame } from "@/lib/current-game";
import { monthOutlook } from "@/lib/game/month-view";
import { payerChoices } from "@/lib/game/consumption";
import { holdingsOf } from "@/lib/game/tax";
import { ANLASS, istVergeben, klasseVon, passungen, PLATZ, stehtIn, zuhause as zuhauseIn } from "@/lib/game/wagen-regeln";
import { resaleValue, rideOf, vehicleBlocker, vehicleOf } from "@/lib/game/travel";
import { villaBild } from "@/lib/game/villa-view";
import { eigenesHaus, hatMoebel, hausIn, MOEBEL, PLAETZE, stehtDa, wohnRead, type Platz } from "@/lib/game/wohnen";
import { abendView } from "@/lib/home-view";
import { monitorView } from "@/lib/monitor-view";
import { EBENEN, moebelIn, raumAus, wohnsitzVon } from "@/lib/heim";
import { nachtRuf } from "@/lib/nacht-view";
import { wandView } from "@/lib/wand-view";
import { fahrten, schreibtischView } from "@/lib/schreibtisch";
import { lackFrei } from "@/lib/game/fuhrpark";
import { lacke, lackKosten, lackVon, mitLack, wagenBild } from "@/lib/game/lack";
import { deinWagen } from "@/lib/vorfeld-view";
import { eur } from "@/components/game/format";
import { LESSONS } from "@/lib/game/lessons";
import { deskView } from "@/lib/game/views";
import { Ankunft } from "@/components/wohnen/Ankunft";
import { Weiter } from "@/components/trip/Weiter";
import { weiterView } from "@/lib/weiter-view";
import { Heim } from "./Heim";
import { OrtSzene } from "./OrtSzene";
import Link from "next/link";

/** Der erste Satz, ohne Punkt: Auf dem Laptop zählt das Stichwort, der Rest steht dahinter. */
const kurzSatz = (t: string) => (t.match(/^.*?[^\d][.?!](?=\s|$)/)?.[0] ?? t).replace(/\s*\(„.*$|\.$/, "");

/** Liest den Spielstand und stellt ihn ins Zimmer: Laptop, Zeitung, Handy, Terminmappe. */
export async function Zuhause({ searchParams }: { searchParams: Promise<{ raum?: string | string[]; termin?: string | string[]; an?: string | string[]; wand?: string | string[] }> }) {
  const [{ state, revision }, { raum, termin, an, wand }] = await Promise.all([currentGame(), searchParams]);
  // Wer unterwegs ist, sitzt nicht am Schreibtisch: Von hier geht es weiter oder nach Hause.
  const unterwegs = weiterView(state);
  if (unterwegs)
    return (
      <OrtSzene bild={unterwegs.bild} label={`Du bist in ${unterwegs.ort}`} zurueck="/">
        <small>Zuletzt: {unterwegs.titel}</small>
        <h2>Du bist in {unterwegs.ort}</h2>
        {unterwegs.womit && <p>Vor der Tür steht: {unterwegs.womit}.</p>}
        <Weiter view={unterwegs} revision={revision} />
        <div className="welt-tafel__tun">
          <Link href="/" className="btn">
            Laptop aufklappen
          </Link>
        </div>
      </OrtSzene>
    );
  const v = schreibtischView(state);
  const start = wand ? "arbeiten" : raumAus(raum);
  // Dringendes zuerst, in der Reihenfolge des Büros.
  const alle = deskView(state, LESSONS.length).tasks;
  const aufgaben = [...alle.filter((t) => t.tone === "urgent"), ...alle.filter((t) => t.tone !== "urgent")];
  const frei = v.frei === 1 ? "1 Tag frei" : `${v.frei} Tage frei`;
  const vorOrt = v.termine.length === 0 ? "nichts vor Ort" : v.termine.length === 1 ? "ein Termin vor Ort" : `${v.termine.length} Termine vor Ort`;
  const wahl = rideOf(state);
  const mitHolding = holdingsOf(state).length > 0;
  const wohnen = wohnRead(state);
  const wohnsitz = wohnen.lives;
  const eigen = eigenesHaus(wohnen, wohnsitz);
  const raumHaus = wohnsitzVon(wohnsitz, eigen);
  const moebel = (Object.keys(PLAETZE) as Platz[]).map((platz) => ({
    platz,
    name: PLAETZE[platz],
    steht: stehtDa(wohnen, platz).id,
    wahl: MOEBEL.filter((m) => m.platz === platz).map((m) => ({ id: m.id, name: moebelIn(raumHaus, m).name, von: moebelIn(raumHaus, m).von, preis: hatMoebel(wohnen, m) ? 0 : m.preis, zuTeuer: !hatMoebel(wohnen, m) && state.cash < m.preis })),
  }));
  // Jeder Wagen hat seinen Stellplatz; von den beiden Kolonnen steht deine größte da, sonst das Angebot mit drei Wagen.
  const kolonne = state.garage.includes("kolonne5") ? "kolonne5" : "kolonne3";
  const wagen = EBENEN.flatMap((e) => e.plaetze).flatMap((id) => (id === "" ? [] : [id === "kolonne" ? kolonne : id])).map((id: string) => {
    const d = vehicleOf(id)!;
    const deins = state.garage.includes(id);
    return {
      id,
      name: d.name,
      text: d.text,
      bild: deins ? wagenBild(state, d) : d.image,
      feld: deins ? mitLack(state, id) : id,
      lack: lackVon(state, id),
      lacke: deins ? lacke(id) : [],
      lackKosten: lackFrei(state, id) ? 0 : lackKosten(d.price),
      preis: d.price,
      erloes: resaleValue(state, d),
      unterhalt: d.upkeep,
      fahrt: d.trip.national,
      schnell: d.fast,
      gut: passungen(id).gut.map((a) => ANLASS[a].name),
      schlecht: passungen(id).schlecht.map((a) => ANLASS[a].name),
      woanders: deins && (istVergeben(state, id) || stehtIn(state, id) !== zuhauseIn(state)) ? (istVergeben(state, id) ? "als Dienstwagen unterwegs" : PLATZ[stehtIn(state, id)].name) : null,
      selten: klasseVon(d) === "selten",
      fond: d.fond === true,
      deins,
      kolonne: d.kind === "kolonne",
      stehtDa: !(deins && (istVergeben(state, id) || stehtIn(state, id) !== zuhauseIn(state))),
      wahl: wahl?.car.id === id ? (wahl.driven ? ("fahrer" as const) : ("selbst" as const)) : null,
      sperre: deins ? null : vehicleBlocker(state, d),
      zahler: !deins && mitHolding && vehicleBlocker(state, d, Infinity) === null ? payerChoices(state, d.price, "car") : null,
    };
  });
  return (
    <>
    {an && wohnsitz && <Ankunft haus={wohnsitz} name={hausIn(state, wohnsitz)!.name} wagen={deinWagen(state)?.wagen} bild={eigen && villaBild(eigen.id, eigen.stil, true)} />}
    <Heim
      key={`${wohnsitz}-${state.month}-${v.frei <= 0}-${start}-${termin ?? ""}-${!!wand}`}
      start={start}
      termin={typeof termin === "string" ? termin : undefined}
      bericht={state.reports[0]}
      ausblick={monthOutlook(state)}
      zurWand={!!wand}
      view={{
        haus: raumHaus,
        hausName: (wohnsitz && hausIn(state, wohnsitz)?.name) || "Dein Penthouse",
        moebel,
        monat: v.monat,
        frei,
        abend: v.frei <= 0,
        heute: aufgaben.slice(0, 4).map((t) => ({ text: kurzSatz(t.text), href: t.href, dringend: t.tone === "urgent" })),
        wartet: aufgaben.length,
        bereiche: [
          { name: "Portfolio", href: "/portfolio", zahl: state.startups.filter((s) => s.status === "active").length },
          { name: "Post", href: "/post", zahl: state.mails.filter((m) => !m.read).length },
          { name: "Netzwerk", href: "/netzwerk", zahl: 0 },
          { name: "Börse", href: "/boerse", zahl: 0 },
          { name: "Holding", href: "/holding", zahl: 0 },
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
        nacht: nachtRuf(state),
        wand: wandView(state),
      }}
    />
    </>
  );
}
