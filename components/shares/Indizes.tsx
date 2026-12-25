import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import type { IndexView } from "@/lib/game/indizes";

// Die Leiter der Indizes: wo die Firma steht, wer vor und hinter ihr liegt und womit sie nach oben kommt.

const zahl = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 1 });

export function Indizes({ view: v, name, startupId, revision, daysLeft }: { view: IndexView; name: string; startupId: string; revision: number; daysLeft: number }) {
  return (
    <section className="panel idx" aria-labelledby="idx-titel" data-pane="anteile">
      <h2 id="idx-titel" className="panel__title">
        {v.heute ? `${name} im ${v.heute.name}` : `Der Weg in die großen Indizes`}
      </h2>
      <p>
        {v.heute ? (
          <>
            Platz <b>{v.heute.platz}</b> von {v.heute.plaetze}, dabei seit {monthLabel(v.heute.seit)}.{" "}
          </>
        ) : null}
        {v.naechster ? (
          <>
            Bis zum {v.naechster.name} fehlen <b>{eur(v.naechster.fehlt)}</b> Börsenwert.{" "}
          </>
        ) : null}
        Die nächste Prüfung ist im {monthLabel(v.pruefung)}.
      </p>
      {v.heute?.warn !== undefined && (
        <p className="idx__warnung" role="status">
          Der Platz wackelt: Bis {monthLabel(v.heute.warn)} braucht die Firma {eur(v.heute.braucht)}, heute sind es {eur(v.kurs)}.
        </p>
      )}

      <ol className="idx__leiter">
        {v.leiter.map((x) => (
          <li key={x.id} className={x.da ? "is-da" : undefined}>
            <b>{x.name}</b>
            <span>ab {eur(x.ab)}</span>
            <div className="idx__balken" role="meter" aria-label={`${name} auf dem Weg in den ${x.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x.anteil * 100)}>
              <i style={{ width: `${x.anteil * 100}%` }} />
            </div>
            <small>{x.da ? "Dabei" : (x.hinweis ?? x.text)}</small>
          </li>
        ))}
      </ol>

      <div className="idx__raum">
        <div>
          <h3>Wer neben {name} steht</h3>
          <table className="idx__tabelle">
            <thead>
              <tr>
                <th scope="col">Platz</th>
                <th scope="col">Firma</th>
                <th scope="col">Börsenwert</th>
              </tr>
            </thead>
            <tbody>
              {v.tabelle.map((r) => (
                <tr key={r.name} className={r.du ? "is-du" : undefined}>
                  <td>{r.du && !v.heute ? "draußen" : v.heute && r.platz > v.heute.plaetze ? "wartet" : r.platz}</td>
                  <td>{r.name}</td>
                  <td>{eur(r.wert)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="idx__tun">
          <h3>Aktien zurückkaufen</h3>
          <p className="muted small">
            Die Firma kauft für {eur(v.rueckkauf.geld)} eigene Aktien vom Markt. Der Kurs steigt um 5 %, dein Anteil auf {zahl(v.rueckkauf.anteil)} %.
          </p>
          <ActionButton action={{ type: "indizes", startupId, move: "rueckkauf" }} revision={revision} days={1} size="sm" disabled={daysLeft < 1 || v.rueckkauf.sperre !== null}>
            {v.rueckkauf.sperre ?? "Rückkauf starten"}
          </ActionButton>
        </div>
      </div>

      <h3>Ein Tag mit den großen Fonds</h3>
      <p className="muted small">
        Achtzig Fonds in einem Saal, einmal im Jahr. Passt deine Botschaft zu den Zahlen, steigt der Kurs um 6 %, sonst fällt er um 4 %. Kostet die Firma {eur(v.tag.kosten)}.
      </p>
      <ul className="mna-cards">
        {v.botschaften.map((b) => (
          <li key={b.id} className="mna-card">
            <b>{b.label}</b>
            <span className="muted">{b.text}</span>
            <small>{b.zahl}</small>
            <ActionButton action={{ type: "indizes", startupId, move: "tag", botschaft: b.id }} revision={revision} days={v.tag.tage} size="sm" disabled={daysLeft < v.tag.tage || v.tag.sperre !== null}>
              {v.tag.sperre ?? "Damit auftreten"}
            </ActionButton>
          </li>
        ))}
      </ul>

      {v.umzug.length > 0 && (
        <>
          <h3>Nach Amerika</h3>
          <p className="muted small">Mit einem Sitz in den USA ist der S&amp;P 500 offen. Dafür fällt die Firma aus den deutschen Indizes.</p>
          <ul className="mna-cards">
            {v.umzug.map((u) => (
              <li key={u.id} className="mna-card">
                <b>{u.label}</b>
                <span className="muted">{u.text}</span>
                <small>Kostet die Firma {eur(u.kosten)}</small>
                <ActionButton action={{ type: "indizes", startupId, move: "umzug", weg: u.id }} revision={revision} days={2} size="sm" disabled={daysLeft < 2 || u.sperre !== null}>
                  {u.sperre ?? "So machen"}
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
      {v.usa && <p className="muted small">Der Sitz ist in den USA.</p>}
    </section>
  );
}
