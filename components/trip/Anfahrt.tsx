"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Reise } from "@/components/welt/Reise";
import type { MarkenLogo } from "@/lib/game/marke";
import type { Mitkommen } from "@/lib/game/begleitung";
import { gibtZuSehen, type Fall } from "@/lib/game/fall-regeln";
import type { Unterwegs as Anlass } from "@/lib/game/unterwegs";
import { zusatzKosten, zusatzWagen } from "@/lib/game/begleitwagen";
import { eur } from "@/components/game/format";
import type { KolonnenGroesse } from "@/lib/game/kolonne";
import type { TravelOption } from "@/lib/game/travel";
import { kostenText } from "@/lib/reise";
import type { Vorfahrt } from "@/lib/vorfeld";
import { ausstiegZu, landeanflug, type WeltBild } from "@/lib/welt";
import { Gespraech } from "./Gespraech";
import { Unterwegs } from "./Unterwegs";
import { Vorfeld } from "./Vorfeld";

interface Props {
  revision: number;
  gig: { id: string; client: string; days: number };
  stadt: string;
  /** Dein eigener Bau in dieser Stadt: Er ist beim Landen zu sehen. */
  bau?: "haus" | "turm";
  weg: Pick<TravelOption, "id" | "name" | "mode" | "cost" | "leih">;
  /** Weitere eigene Wagen, die mit zum Flugzeug fahren. */
  zug: string[];
  /** So viele deiner Leute haben Platz. */
  plaetze: number;
  /** Dein eigener Jet mit deinem Zeichen am Leitwerk. */
  zeichen: boolean;
  /** Der Wagen, der am Ziel vorrollt. */
  wagen?: string;
  /** Der Auftrag liegt auf einem anderen Kontinent. */
  fern: boolean;
  /** Von wo es losgeht, wie weit es ist und ob du zum ersten Mal hinfährst. */
  strecke: { von: string; km: number; neu: boolean };
  ankunft: WeltBild;
  schild?: { name: string; sector: string; eigen: MarkenLogo | null };
  raum: WeltBild;
  /** Steht dort auf dem Bildschirm an der Wand. */
  wand: ReactNode;
  fall: Fall;
  /** Tage, die nach diesem Termin im Monat übrig sind. */
  frei: number;
  /** Unterwegs war Zeit, die Unterlagen zu lesen. */
  gelesen: boolean;
  /** Wer sich auf der Fahrt meldet. */
  anlass: Anlass | null;
  /** Mit Jet oder Hubschrauber: wie du vorfährst. */
  vorfahrt?: Vorfahrt;
  /** Wer mitkommen könnte, die passende Person zuerst. */
  team: Mitkommen[];
  /** Mit der Kolonne unterwegs: Du kannst mehrere Leute mitnehmen. */
  kolonne?: KolonnenGroesse;
}

/** Von der Garage bis zu den Leuten vor Ort: die Fahrt mit allem, was unterwegs kommt, dann das Gespräch. */
export function Anfahrt({ revision, gig, stadt, bau, weg, zeichen, wagen, fern, strecke, ankunft, schild, raum, wand, fall, frei, gelesen, anlass, vorfahrt, team, kolonne, zug, plaetze }: Props) {
  const [da, setDa] = useState(false);
  const [zuege, setZuege] = useState<number[]>();
  const [erledigt, setErledigt] = useState(false);
  // null: Du bist noch auf dem Vorfeld. Leer: Du fliegst allein.
  const [mit, setMit] = useState<string[] | null>(vorfahrt ? null : []);
  const angekommen = useCallback(() => setDa(true), []);
  const ziel = useMemo(() => ({ name: `${gig.client}, ${stadt}`, landung: landeanflug(stadt, bau), ausstieg: ausstiegZu(wagen) }), [gig.client, stadt, bau, wagen]);
  if (mit === null && vorfahrt)
    return (
      <Vorfeld
        fahrt={vorfahrt}
        kosten={kostenText(weg.mode, weg.name, weg.cost)}
        team={team.filter((t) => !t.sperre)}
        plaetze={plaetze}
        nutzen={`${plaetze > 1 ? `Platz ist für ${plaetze} Leute.${kolonne || plaetze >= 5 ? "" : " Für mehr nimmst du in der Garage einen weiteren Wagen dazu."} ` : ""}${gibtZuSehen(fall) ? "Je mehr von euch hinsehen, desto mehr seht ihr vor Ort." : "Gemeinsam macht ihr Eindruck: Läuft es gut, gibt es 1 Ruf mehr."} Wer mitkommt, hat diesen Monat für keine zweite Reise Zeit.`}
        amZiel={(n) => {
          const mehr = zusatzWagen(weg, n);
          return mehr > 0 ? `Am Ziel ${mehr === 1 ? "wartet ein weiterer" : `warten ${mehr} weitere`} Maybach GLS für deine Leute, ${eur(zusatzKosten(weg, n, 0))} mehr.` : null;
        }}
        onAbflug={setMit}
      />
    );
  if (da) return <Gespraech revision={revision} gigId={gig.id} travel={weg.id} ort={ziel.name} ankunft={ankunft} schild={schild} wagen={wagen} raum={raum} wand={wand} fall={fall} frei={frei} gelesen={gelesen} unterwegs={zuege} team={team} vorgewaehlt={vorfahrt ? mit! : undefined} plaetze={plaetze} kolonne={vorfahrt ? kolonne : undefined} zug={zug} />;
  return (
    <Reise begleitung={team.find((t) => t.id === mit?.[0])} ziel={ziel} mittel={weg.mode} jet={weg.id} zeichen={zeichen} fern={fern} {...strecke} kosten={kostenText(weg.mode, weg.name, weg.cost + zusatzKosten(weg, mit?.length ?? 0, 0))} unterlagen={gelesen ? fall.vorab : undefined} onDone={angekommen}>
      {anlass && gelesen && !erledigt && (
        <Unterwegs
          anlass={anlass}
          onFertig={(z) => {
            setZuege(z);
            setErledigt(true);
          }}
        />
      )}
    </Reise>
  );
}
