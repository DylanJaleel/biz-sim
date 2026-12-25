import Link from "next/link";
import { monthLabel } from "@/lib/game/config";
import type { ZukaufView } from "@/lib/game/ma-view";
import { eur } from "@/components/game/format";
import { Disclosure } from "@/components/ui/Disclosure";
import { TargetSearch } from "./TargetSearch";

// Der Bereich „Zukäufe“ auf jeder Firmenseite: Wer steht zum Verkauf, passt er, und was wären beide zusammen wert.

const x = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })}×`;
const PASST = { good: "passt gut", ok: "passt ordentlich", bad: "passt schlecht" } as const;

export function Zukaeufe({ view: v, id, name, revision, stand }: { view: ZukaufView; id: string; name: string; revision: number; stand: number }) {
  return (
    <>
      <section className="panel zuk" aria-labelledby="zuk-title" data-pane="zukaeufe">
        <h2 id="zuk-title" className="panel__title">
          Firmen, die {name} kaufen kann
        </h2>
        {v.sperre ? (
          <p className="notice">{v.sperre}</p>
        ) : (
          <p className="muted">
            Klein kaufen ist billig, als größere Gruppe ist jeder Euro Gewinn mehr wert.{" "}
            {v.betreut ? `${v.betreut} betreut die Firma und bereitet Zukäufe vor.` : "Mit einem Operating Partner an der Firma kommen mehr Kandidaten, und die Passung ist vorab geprüft."}
          </p>
        )}
        {v.kandidaten.length > 0 && (
          <ul className="zuk__liste">
            {v.kandidaten.map((k) => {
              const plus = k.danach - k.heute - k.preis;
              return (
                <li key={k.id}>
                  <div className="zuk__kopf">
                    <div>
                      <h3>{k.name}</h3>
                      <span className="muted">
                        {k.art ? `${k.art} · ` : ""}
                        {eur(k.ebitda)} Gewinn vor Zinsen und Steuern im Jahr
                      </span>
                    </div>
                    <span className={`op-fit op-fit--${k.passung === "good" ? "good" : k.passung === "bad" ? "weak" : k.passung === "ok" ? "mid" : "unknown"}`}>{k.passung ? PASST[k.passung] : "noch ungeprüft"}</span>
                  </div>
                  <dl className="zuk__werte">
                    <div>
                      <dt>{name} heute</dt>
                      <dd>{eur(k.heute)}</dd>
                    </div>
                    <div>
                      <dt>Kaufpreis</dt>
                      <dd>
                        {eur(k.preis)} <small>{x(k.multiple)}</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Beide zusammen</dt>
                      <dd>{eur(k.danach)}</dd>
                    </div>
                    <div>
                      <dt>{plus >= 0 ? "Mehr wert" : "Weniger wert"}</dt>
                      <dd className={plus >= 0 ? "pos" : "neg"}>{eur(Math.abs(plus))}</dd>
                    </div>
                  </dl>
                  <div className="zuk__fuss">
                    {k.pruefung ? (
                      <span className="muted">Gekauft, das Kartellamt prüft noch.</span>
                    ) : (
                      <>
                        <Link className="btn btn--sm btn--primary" href={`/uebernahme/${k.id}`}>
                          Prüfen und kaufen
                        </Link>
                        <span className="muted small">Bis Ende {monthLabel(k.bis)}. Der gemeinsame Wert gilt, wenn das Zusammenwachsen gelingt.</span>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {!v.sperre && v.kandidaten.length === 0 && !v.suche.laeuft && <p>Gerade ruft niemand von selbst an. Lass gezielt suchen, nach zwei Monaten hast du zwei Kandidaten.</p>}
      </section>

      {!v.sperre && (
        <section className="panel" aria-labelledby="suche-title" data-pane="zukaeufe">
          <h2 id="suche-title" className="panel__title">
            Gezielt suchen lassen
          </h2>
          {v.suche.laeuft ? (
            <p>
              Dein Berater sucht: {v.suche.laeuft.art}, {v.suche.laeuft.groesse}. Die Kandidaten kommen Ende {monthLabel(v.suche.laeuft.due)}.
            </p>
          ) : (
            <TargetSearch id={id} revision={revision} blocker={v.suche.blocker} arten={v.suche.arten} groessen={v.suche.groessen} cash={v.kasse} company={name} />
          )}
        </section>
      )}

      {(v.integrationen.length > 0 || v.bisher.length > 0) && (
        <section className="panel" aria-labelledby="int-title" data-pane="zukaeufe">
          <h2 id="int-title" className="panel__title">
            {v.integrationen.length === 0 ? "Alles zusammengewachsen" : `${v.integrationen.length === 1 ? "Eine Firma wächst" : `${v.integrationen.length} Firmen wachsen`} gerade hinein (dein Team schafft ${v.schafft})`}
          </h2>
          {v.integrationen.length > 0 && (
            <ul className="list">
              {v.integrationen.map((i) => (
                <li key={i.name} className="list__row">
                  <b>{i.name}</b>
                  <span className="muted small">
                    {i.kind === "fast" ? "schnell" : "behutsam"} · noch {i.left} Monat{i.left === 1 ? "" : "e"} · {eur(i.cost)} Kosten im Monat
                    {i.fit === "good" ? " · passt gut" : i.fit === "bad" ? " · passt schlecht" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {v.bisher.length > 0 && (
            <Disclosure title={v.bisher.length === 1 ? "Bisher ein Zukauf" : `Bisher ${v.bisher.length} Zukäufe für ${eur(v.bisher.reduce((n, a) => n + a.ev, 0))}`} as="h3">
              <ul className="list">
                {[...v.bisher].reverse().map((a) => (
                  <li key={`${a.name}-${a.month}`} className="list__row">
                    <b>{a.name}</b>
                    <span className="muted small">
                      {a.month > stand - 12 ? monthLabel(a.month) : `vor ${Math.floor((stand - a.month) / 12)} Jahr${stand - a.month >= 24 ? "en" : ""}`} · {eur(a.ev)} · {x(a.multiple)}
                    </span>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
        </section>
      )}
    </>
  );
}
