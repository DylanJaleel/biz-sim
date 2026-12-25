import { eur } from "@/components/game/format";
import { currentGame } from "@/lib/current-game";
import { szeneView } from "@/lib/szene-view";
import { Szene } from "./Szene";

/** Große Startups: wer wächst, wer gerade Geld sucht und was dir davon gehört. */
export async function SzenePage() {
  const { state, revision } = await currentGame();
  const v = szeneView(state);
  const s = v.summe;
  return (
    <div className="page gst">
      <header className="page__head">
        <p className="eyebrow">Meine Firmen</p>
        <h1 className="page__title">Große Startups</h1>
        <p className="page__lead">
          Sie wachsen und fallen auch ohne dich. Im Trend liegt gerade {v.trend.name}
          {v.trend.phase === "heiss" ? ", die Preise sind hoch." : v.trend.phase === "kippt" ? ", aber die Stimmung kippt." : "."}
        </p>
        {s.zahl > 0 && (
          <p className="page__lead gst__summe">
            Du hältst Anteile an {s.zahl === 1 ? "einer Firma" : `${s.zahl} Firmen`}: <b>{eur(s.eingesetzt)}</b> eingesetzt, heute etwa <b>{eur(s.wert)}</b> wert{s.fonds ? ", dein Fonds eingerechnet" : ""}.
          </p>
        )}
      </header>
      {v.sperre && <p className="notice">{v.sperre}</p>}
      <Szene v={v} revision={revision} />
    </div>
  );
}
