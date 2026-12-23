import Link from "next/link";
import { redirect } from "next/navigation";
import { approachesFor, boldChance, BRIEF, cityOf, garageOf, rideOf, travelOptions } from "@/lib/game/travel";
import { besterWeg } from "@/lib/reise";
import { currentGame } from "@/lib/current-game";
import { vorOrt } from "@/lib/welt";
import { eur } from "@/components/game/format";
import { OrtSzene } from "@/components/welt/OrtSzene";
import { Anfahrt } from "./Anfahrt";

// Ein Auftrag vor Ort. Womit du fährst, entscheidest du in der Garage; ohne Wahl geht es dorthin.

type Suche = Record<string, string | string[] | undefined>;

export async function TripPage({ params, searchParams }: { params: Promise<{ gigId: string }>; searchParams: Promise<Suche> }) {
  const [{ gigId }, { weg, zu }] = await Promise.all([params, searchParams]);
  const { state, revision } = await currentGame();
  const gig = state.gigs.find((g) => g.id === gigId);

  if (!gig || gig.status === "expired") {
    return (
      <div className="page">
        <header className="page__head">
          <h1 className="page__title">Dieser Auftrag ist nicht mehr zu haben</h1>
          <p className="page__lead">Aufträge gelten nur im Monat, in dem sie angefragt werden.</p>
          <Link href="/schreibtisch" className="btn">
            Laptop zuklappen
          </Link>
        </header>
      </div>
    );
  }

  const stadt = cityOf(gig).name;
  const { ankunft, raum } = vorOrt(gig.kind);

  if (gig.status === "booked") {
    const t = gig.trip;
    const ruf = (gig.reputation ?? 0) + (t?.reputation ?? 0);
    return (
      <OrtSzene bild={raum} label={`${gig.title} bei ${gig.client}`}>
        <small>
          {gig.title}, {gig.client} in {stadt}
        </small>
        <h2>{t ? t.head : "Gebucht"}</h2>
        <p>{t ? t.text : "Der Auftrag ist gebucht. Bezahlt wird am Monatsende."}</p>
        <dl className="wagen__daten">
          <div>
            <dt>Honorar am Monatsende</dt>
            <dd>{eur(gig.fee)}</dd>
          </div>
          <div>
            <dt>Anreise</dt>
            <dd>{t ? `${t.travelName}, ${eur(t.travelCost)}` : "–"}</dd>
          </div>
          <div>
            <dt>Tage</dt>
            <dd>{gig.days}</dd>
          </div>
          <div>
            <dt>Ruf</dt>
            <dd>{ruf > 0 ? `+${ruf}` : ruf < 0 ? `−${-ruf}` : "±0"}</dd>
          </div>
        </dl>
        <div className="welt-tafel__tun">
          <Link href="/schreibtisch?raum=eingang" className="btn btn--primary">
            Nach Hause
          </Link>
          <Link href="/schreibtisch?raum=garage" className="btn">
            Zum nächsten Termin
          </Link>
        </div>
      </OrtSzene>
    );
  }

  const option = travelOptions(state, gig).find((o) => o.id === weg && !o.locked);
  if (!option) redirect(`/schreibtisch?raum=garage&termin=${gig.id}`);
  return (
    <Anfahrt
      key={gig.id}
      revision={revision}
      gig={{ id: gig.id, client: gig.client, days: gig.days }}
      stadt={stadt}
      weg={{ id: option.id, name: option.name, mode: option.mode, cost: option.cost }}
      zubringer={zu === "selbst" ? "car" : "chauffeur"}
      wagen={option.mode === "car" ? option.id : besterWeg(garageOf(state), rideOf(state)).wagen}
      fern={cityOf(gig).fern === true}
      ankunft={ankunft}
      raum={raum}
      brief={cityOf(gig).fern ? gig.text : (BRIEF[gig.kind] ?? gig.text)}
      chance={Math.round(boldChance(option) * 100)}
      approaches={approachesFor(gig)}
    />
  );
}
