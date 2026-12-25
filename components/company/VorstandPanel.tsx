import { ActionButton } from "@/components/game/ActionButton";
import { eur } from "@/components/game/format";
import { Balken, Gesicht } from "@/components/runde/Gesicht";
import { monthLabel } from "@/lib/game/config";
import type { VorstandView } from "@/lib/game/vorstand";
import type { ArbeitView } from "@/lib/game/vorstand-arbeit";

// Der Vorstand einer großen Firma: wer sie führt, was ihr vereinbart habt, was gerade auf deine Antwort wartet.

interface Zug {
  startupId: string;
  revision: number;
  daysLeft: number;
}

function Vorhaben({ v, name, zug }: { v: NonNullable<ArbeitView["vorhaben"]>; name: string; zug: Zug }) {
  return (
    <div className="vst-vorhaben">
      <p className="eyebrow">{name} braucht deine Antwort</p>
      <h3>{v.titel}</h3>
      <p>
        <b>{v.grund}</b> {v.text}
      </p>
      <p className="vst-sicher">
        <span>{v.sicher}</span>
        {!v.geprueft && (
          <ActionButton action={{ type: "vorstandZug", startupId: zug.startupId, move: "pruefen" }} revision={zug.revision} days={1} size="sm" variant="ghost" disabled={zug.daysLeft < 1}>
            Selbst nachrechnen
          </ActionButton>
        )}
      </p>
      <ul className="teil__wahl">
        {v.wahl.map((w) => (
          <li key={w.id}>
            <strong>{w.label}</strong>
            <span>{w.preis}</span>
            <small>{w.sperre ?? `${w.folge}.`}</small>
            <ActionButton
              action={{ type: "vorstandZug", startupId: zug.startupId, move: "vorhaben", wahl: w.id }}
              revision={zug.revision}
              size="sm"
              variant={w.id === "ja" ? "primary" : undefined}
              disabled={w.sperre !== null}
            >
              {w.id === "nein" ? "Nein sagen" : w.id === "halb" ? "So klein anfangen" : "Freigeben"}
            </ActionButton>
          </li>
        ))}
      </ul>
      <p className="muted small">{v.frist <= 1 ? "Antwortest du diesen Monat nicht, entscheidet die Person selbst." : `Du hast noch ${v.frist} Monate Zeit.`}</p>
    </div>
  );
}

function Auftrag({ a, zug }: { a: ArbeitView; zug: Zug }) {
  if (a.auftrag)
    return (
      <div className="vst-ziel">
        <h3>Euer Jahresziel: {a.auftrag.ziel}</h3>
        <Balken wert={a.auftrag.anteil * 100} />
        <p className="muted small">
          Bisher {a.auftrag.ist}, noch {a.auftrag.rest === 1 ? "1 Monat" : `${a.auftrag.rest} Monate`}. Bei Erfolg zahlt die Firma {a.auftrag.bonus} Bonus.
        </p>
      </div>
    );
  return (
    <div className="vst-ziel">
      <h3>Jahresgespräch: Was soll in zwölf Monaten geschafft sein?</h3>
      <p className="muted small">Läuft alles so weiter, rechnet der CFO mit {a.prognose}.</p>
      <ul className="teil__wahl">
        {a.ziele.map((z) => (
          <li key={z.stufe}>
            <strong>{z.label}</strong>
            <span>{z.ziel}</span>
            <small>
              {z.text} Bonus {z.bonus}.
            </small>
            <ActionButton action={{ type: "vorstandZug", startupId: zug.startupId, move: "auftrag", stufe: z.stufe }} revision={zug.revision} days={1} size="sm" disabled={zug.daysLeft < 1}>
              Vereinbaren
            </ActionButton>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Wahl({ v, zug }: { v: VorstandView; zug: Zug }) {
  return (
    <ul className="teil__wahl">
      {v.wahl.map((w) => (
        <li key={w.art}>
          <span className="vst-kopf">
            <Gesicht figur={w.figur} gross={52} />
            <span>
              <strong>{w.name}</strong>
              <small>{w.vorher}</small>
            </span>
          </span>
          <span>Richtung {w.label}</span>
          <small>
            {w.text} {w.folge}
          </small>
          <ActionButton action={{ type: "vorstand", startupId: zug.startupId, art: w.art }} revision={zug.revision} days={1} size="sm" disabled={zug.daysLeft < 1}>
            {v.heute ? "Wechseln" : "Einsetzen"}
          </ActionButton>
        </li>
      ))}
    </ul>
  );
}

export function VorstandPanel({ view: v, ...zug }: { view: VorstandView } & Zug) {
  const h = v.heute;
  return (
    <section className="panel vst" aria-labelledby="vorstand-title" data-pane="zahlen">
      <h2 id="vorstand-title" className="panel__title">
        {h ? "Vorstand" : "Ein eigener Vorstand"}
      </h2>
      {h ? (
        <>
          <div className="vst-person">
            <Gesicht figur={h.figur} gross={84} />
            <div>
              <h3>{h.name}</h3>
              <p className="muted">
                Richtung {h.label}, seit {monthLabel(h.seit)}, {eur(h.gehalt)} im Monat. {h.arbeit.urteil}
              </p>
              <p className="vst-vertrauen">
                <span>
                  Vertrauen {h.arbeit.vertrauen}, {h.arbeit.stimmung}
                </span>
                <Balken wert={h.arbeit.vertrauen} warn={h.arbeit.vertrauen < 28} />
              </p>
            </div>
          </div>
          <p className="small">Vorlagen für den Beirat kommen hier nicht mehr zu dir. Du vereinbarst ein Jahresziel und entscheidest über die großen Vorhaben, etwa zweimal im Jahr.</p>
          {h.arbeit.vorhaben && <Vorhaben v={h.arbeit.vorhaben} name={h.name} zug={zug} />}
          <Auftrag a={h.arbeit} zug={zug} />
          {(h.arbeit.laeuft.length > 0 || h.taten.length > 0 || h.arbeit.jahre.length > 0) && (
            <ul className="taten">
              {h.arbeit.laeuft.map((l) => (
                <li key={l.titel}>
                  Läuft: {l.titel}, Ergebnis in {l.monate === 1 ? "einem Monat" : `${l.monate} Monaten`}
                </li>
              ))}
              {h.taten.map((t) => (
                <li key={t}>{t}</li>
              ))}
              {h.arbeit.jahre.map((j) => (
                <li key={j.month}>
                  {monthLabel(j.month)}: {j.ok ? "Ziel erreicht" : "Ziel verfehlt"}, {j.text}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p>
          So große Firmen führt ein Vorstand. Er nimmt dir alle Vorlagen für den Beirat ab, bekommt von dir ein Jahresziel und legt dir nur noch große Vorhaben vor. Kostet die Firma{" "}
          {eur(v.gehalt)} im Monat.
        </p>
      )}
      {v.sperre ? (
        <p className="muted small">{v.sperre}</p>
      ) : h ? (
        <details className="vst-wechsel">
          <summary>Jemand anderen einsetzen</summary>
          <p className="muted small">Ein Wechsel kostet die Firma {eur(h.abfindung)} Abfindung, und das Jahresziel beginnt neu.</p>
          <Wahl v={v} zug={zug} />
        </details>
      ) : (
        <Wahl v={v} zug={zug} />
      )}
    </section>
  );
}
