"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { Reise } from "@/components/welt/Reise";
import { reisetageText } from "@/lib/format";
import { kostenText } from "@/lib/reise";
import type { WeiterView, WeiterWeg } from "@/lib/weiter-view";

const km = (n: number) => `${n.toLocaleString("de-DE")} km`;
const HIN: Record<WeiterWeg["mode"], string> = { train: "Mit dem Zug", flight: "Im Linienflug", car: "Du fährst", chauffeur: "Dein Fahrer fährt", heli: "Im Hubschrauber", jet: "Im Jet" };

function Wege({ wege, wahl, setWahl, name }: { wege: WeiterWeg[]; wahl: string; setWahl: (id: string) => void; name: string }) {
  return (
    <fieldset className="weiter__wege">
      <legend className="sr-only">Womit {name}?</legend>
      {wege.map((w) => (
        <label key={w.id} className={w.id === wahl ? "is-an" : undefined}>
          <input type="radio" name={name} checked={w.id === wahl} onChange={() => setWahl(w.id)} />
          <span>
            <b>{w.name}</b>
            <small>
              {w.dauer}
              {w.tage > 0 && `, ${reisetageText(w.tage)}`}
              {w.bringen > 0 && `, davon ${eur(w.bringen)} für den Leerweg`}
            </small>
          </span>
          <strong>{eur(w.kosten)}</strong>
        </label>
      ))}
    </fieldset>
  );
}

/** Nach dem Termin: weiter von hier oder nach Hause. Jede Strecke kostet einzeln. */
export function Weiter({ view: v, revision }: { view: WeiterView; revision: number }) {
  const router = useRouter();
  const { play, pending, error } = usePlay(revision);
  const [offen, setOffen] = useState<string>(v.ziele.find((z) => !z.sperre)?.id ?? "heim");
  const [weg, setWeg] = useState<Record<string, string>>({});
  const [heimfahrt, setHeimfahrt] = useState(false);
  const wahl = (id: string, wege: WeiterWeg[]) => wege.find((w) => w.id === weg[id]) ?? wege[0];
  const heim = wahl("heim", v.heim.wege);
  const daheim = () => play({ type: "route", move: "heim", ...(heim ? { weg: heim.id } : {}) }, () => router.push("/schreibtisch?raum=eingang&an=1"));
  if (heimfahrt && heim && !error)
    return <Reise ziel={{ name: v.heim.name }} mittel={heim.mode} jet={heim.id} zeichen={v.heim.zeichen.includes(heim.id)} fern={v.heim.fern} km={v.heim.km} von={v.ort} neu={false} kosten={kostenText(heim.mode, heim.name, heim.kosten)} onDone={daheim} />;
  return (
    <div className="weiter">
      <h3>Wie geht es weiter?</h3>
      <ul>
        {v.ziele.map((z) => {
          const w = wahl(z.id, z.wege);
          return (
            <li key={z.id} className={offen === z.id ? "is-offen" : undefined}>
              <button type="button" className="weiter__ziel" aria-expanded={offen === z.id} onClick={() => setOffen(z.id)}>
                <span>
                  <b>{z.ort}</b>
                  <small>{z.titel}</small>
                </span>
                <span>
                  <b>{w && (w.kosten > 0 ? eur(w.kosten) : "kostet nichts")}</b>
                  <small>{z.km <= 15 ? "gleich um die Ecke" : km(z.km)}</small>
                </span>
              </button>
              {offen === z.id && (
                <div className="weiter__mehr">
                  <p>
                    {z.wer}, {z.tage === 0 ? "am selben Tag" : z.tage === 1 ? "1 Tag" : `${z.tage} Tage`}
                    {z.zahlt > 0 && `. Zahlt ${eur(z.zahlt)}`}
                  </p>
                  {z.auftrag && z.wege.length > 0 && <Wege wege={z.wege} wahl={w!.id} setWahl={(id) => setWeg({ ...weg, [z.id]: id })} name={`nach ${z.ort}`} />}
                  {z.sperre ? (
                    <p>{z.sperre}.</p>
                  ) : (
                    <Link className="btn btn--primary" href={z.auftrag ? `/auftrag/${z.auftrag}?weg=${w!.id}` : z.href}>
                      {z.ort === v.ort ? "Zum Termin" : `Weiter nach ${z.ort}`}
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
        <li className={offen === "heim" ? "is-offen" : undefined}>
          <button type="button" className="weiter__ziel" aria-expanded={offen === "heim"} onClick={() => setOffen("heim")}>
            <span>
              <b>Nach Hause</b>
              <small>{v.heim.name}</small>
            </span>
            <span>
              <b>{heim && eur(heim.kosten)}</b>
              <small>{km(v.heim.km)}</small>
            </span>
          </button>
          {offen === "heim" && heim && (
            <div className="weiter__mehr">
              <Wege wege={v.heim.wege} wahl={heim.id} setWahl={(id) => setWeg({ ...weg, heim: id })} name="nach Hause" />
              <button type="button" className="btn btn--primary" disabled={pending} onClick={() => setHeimfahrt(true)}>
                {HIN[heim.mode]} nach Hause
              </button>
            </div>
          )}
        </li>
      </ul>
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
