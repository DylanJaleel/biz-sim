import { zeichenVon, jetMitZeichen, logoVon } from "@/lib/game/marke";
import { MarkenRahmen, WandZeichen } from "@/components/marke/Zeichen";
import { nachweisWort } from "@/lib/game/luxemburg-regeln";
import { gueteWort } from "@/lib/game/standort-regeln";
import { holdingsOf } from "@/lib/game/tax";
import { standortRead } from "@/lib/game/standorte";
import Link from "next/link";
import { redirect } from "next/navigation";
import { kolonneId, kolonneVon } from "@/lib/game/kolonne";
import { cityOf, gigStats, abOrt, gigHalt, vonOrt, vonZuhause, mitKolonne, travelOptions } from "@/lib/game/travel";
import { daysLeft, unterwegs } from "@/lib/game/engine";
import { fallFuer } from "@/lib/game/faelle";
import { companyValue } from "@/lib/game/venture";
import { mitkommen } from "@/lib/game/begleitung";
import { BEGLEITUNG, plaetzeMit, zugAus } from "@/lib/game/begleitwagen";
import { vorfahrtFuer, wagenVorOrt } from "@/lib/vorfeld-view";
import { currentGame } from "@/lib/current-game";
import { monthLabel } from "@/lib/game/config";
import { bauIn } from "@/lib/stadt-view";
import { WELT, vorOrt } from "@/lib/welt";
import { eur } from "@/components/game/format";
import { OrtSzene } from "@/components/welt/OrtSzene";
import { weiterView } from "@/lib/weiter-view";
import { Anfahrt } from "./Anfahrt";
import { Weiter } from "./Weiter";

// Ein Auftrag vor Ort. Womit du fährst, entscheidest du in der Garage; ohne Wahl geht es dorthin.

/** Ab diesem Firmenwert empfängt dich die eigene Firma in einer Zentrale statt im mittleren Bürohaus. */
const GROSSE_FIRMA = 100_000_000;

type Suche = Record<string, string | string[] | undefined>;

export async function TripPage({ params, searchParams }: { params: Promise<{ gigId: string }>; searchParams: Promise<Suche> }) {
  const [{ gigId }, { weg, kolonne: k, wagen: w }] = await Promise.all([params, searchParams]);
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
  const ziel = vonZuhause(state, cityOf(gig));
  const start = abOrt(state, gigHalt(gig.id));
  const etappe = vonOrt(state, cityOf(gig), start);
  const strecke = { von: start, km: etappe.km, neu: ziel.distance !== "local" && !gigStats(state).cities.includes(ziel.id) };
  const { ankunft: haus, raum } = vorOrt(gig.lux ? "lux" : gig.kind);

  const fall = fallFuer(state, gig);
  // Ein Besuch in der eigenen Firma: Dann hängt ihr Name am Haus. An einer Konzernzentrale leuchtet der Name des Kunden.
  const sitz = gig.standort && standortRead(state).liste.find((x) => x.id === gig.standort);
  const eigene = sitz ? state.startups.find((s) => s.id === sitz.startupId) : undefined;
  const zeichen = eigene && zeichenVon(state, eigene.id);
  // Eine große Firma sitzt auch groß: Sie bekommt die Zentrale, mit deinem Zeichen an der Fassade, wenn sie es trägt.
  const ankunft =
    eigene && companyValue(eigene) >= GROSSE_FIRMA ? { ...WELT["vor-konzern"], alt: `Die Zentrale von ${eigene.name}`, vorplatz: `/welt/vorplatz-konzern${zeichen?.zeichen === "dj" ? "-dj" : ""}.webp` } : haus;
  // Was im Sitzungssaal an der Wand steht: dieser Termin, bei diesem Kunden.
  const folie = (
    <>
      <i>
        <MarkenRahmen logo={logoVon(state)}>
          <WandZeichen />
        </MarkenRahmen>
        {gig.client}
      </i>
      <b>{gig.title}</b>
      <span className="szene__folie">
        <span>Vertraulich</span>
        <span>
          {stadt}, {monthLabel(state.month)}
        </span>
      </span>
    </>
  );

  if (gig.status === "booked") {
    const t = gig.trip;
    const standort = standortRead(state).liste.find((x) => x.id === gig.standort && x.status !== "zu");
    const holding = holdingsOf(state).find((x) => x.id === gig.lux && x.lux);
    const ort = gig.standort ?? gig.lux;
    const weiter = weiterView(state, 4);
    const ruf = (gig.reputation ?? 0) + (t?.reputation ?? 0);
    return (
      <OrtSzene bild={raum} wand={folie} label={`${gig.title} bei ${gig.client}`} figur={t?.fall && fall ? { id: fall.person.figur, laune: t.success ? 1 : t.reputation < 0 || gig.fee < t.offeredFee ? -1 : 0 } : undefined}>
        <small>
          {gig.title}, {gig.client} in {stadt}
        </small>
        <h2>{t ? t.head : "Gebucht"}</h2>
        <p>{t ? t.text : "Der Auftrag ist gebucht. Bezahlt wird am Monatsende."}</p>
        <dl className="wagen__daten">
          {gig.lux ? (
            <div>
              <dt>Nachweis für das Finanzamt</dt>
              <dd>{holding?.lux?.substance ? nachweisWort(holding.lux.nachweis ?? 55) : "nicht anerkannt"}</dd>
            </div>
          ) : gig.standort ? (
            <div>
              <dt>Der Standort</dt>
              <dd>{standort ? gueteWort(standort.guete) : "geschlossen"}</dd>
            </div>
          ) : (
            <div>
              <dt>Honorar am Monatsende</dt>
              <dd>
                {eur(gig.fee)}
                {t && gig.fee !== t.offeredFee && <small> statt {eur(t.offeredFee)}</small>}
                {!!gig.pauschale && t?.travel !== "video" && <small> und {eur(gig.pauschale)} für die Reise</small>}
              </dd>
            </div>
          )}
          <div>
            <dt>Anreise</dt>
            <dd>{t ? `${t.travelName}, ${eur(t.travelCost)}` : "–"}</dd>
          </div>
          {t?.mitName && (
            <div>
              <dt>Dabei</dt>
              <dd>{t.mitName}</dd>
            </div>
          )}
          <div>
            <dt>Tage</dt>
            <dd>{gig.days}</dd>
          </div>
          <div>
            <dt>Ruf</dt>
            <dd>{ruf > 0 ? `+${ruf}` : ruf < 0 ? `−${-ruf}` : "±0"}</dd>
          </div>
        </dl>
        {!!t?.spaeter && <p>Das ist noch nicht vorbei: Was du hier entschieden hast, kommt in ein paar Monaten per Post zurück.</p>}
        {weiter && <Weiter view={weiter} revision={revision} />}
        <div className="welt-tafel__tun">
          {!weiter && (
            <Link href="/schreibtisch?raum=eingang" className="btn btn--primary">
              Nach Hause
            </Link>
          )}
          {(ort || !weiter) && (
            <Link href={ort ? `/karte?ort=${ort}` : "/schreibtisch?raum=garage"} className="btn">
              {ort ? "Auf der Karte ansehen" : "Zum nächsten Termin"}
            </Link>
          )}
        </div>
      </OrtSzene>
    );
  }

  const gewaehlt = travelOptions(state, gig).find((o) => o.id === weg && !o.locked);
  // Auf der Straße steckt die Kolonne im Weg, beim Fliegen wartet sie an den Flughäfen.
  const amFlughafen = gewaehlt?.mode === "jet" ? kolonneVon(`kolonne${String(k)}`) : undefined;
  const mit = gewaehlt && amFlughafen ? mitKolonne(state, gig, gewaehlt, amFlughafen) : gewaehlt;
  const option = mit?.locked ? gewaehlt : mit;
  const kolonne = kolonneVon(option?.id) ?? (option === gewaehlt ? undefined : amFlughafen);
  const geflogen = option?.mode === "jet" || option?.mode === "heli";
  const zug = geflogen && !kolonne && typeof w === "string" ? zugAus(state, w.split(",")) : [];
  if (!option || !fall) redirect(`/schreibtisch?raum=garage&termin=${gig.id}`);
  return (
    <Anfahrt
      key={gig.id}
      revision={revision}
      gig={{ id: gig.id, client: gig.client, days: gig.days }}
      stadt={stadt}
      bau={bauIn(state, stadt)}
      weg={{ id: option.id, name: option.name, mode: option.mode, cost: option.cost + zug.length * BEGLEITUNG.fahrer, leih: option.leih }}
      zug={zug}
      plaetze={plaetzeMit(state, option, kolonne, zug)}
      zeichen={jetMitZeichen(state, option.id)}
      wagen={amFlughafen && kolonne ? kolonneId(kolonne) : wagenVorOrt(state, option)}
      kolonne={kolonne}
      fern={etappe.fern === true}
      strecke={strecke}
      ankunft={ankunft}
      schild={eigene ? { name: eigene.name, sector: eigene.sector, eigen: zeichen } : ankunft === WELT["vor-konzern"] ? { name: gig.client } : undefined}
      raum={raum}
      wand={folie}
      fall={fall}
      frei={daysLeft(state) - gig.days - option.days}
      gelesen={option.prep}
      anlass={unterwegs(state, gig, option.id)}
      vorfahrt={vorfahrtFuer(state, option, kolonne, zug)}
      team={mitkommen(state, gig)}
    />
  );
}
