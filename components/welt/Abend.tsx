"use client";

import { useState } from "react";
import type { MenuId, WineId } from "@/lib/game/home-life";
import type { GameAction } from "@/lib/game/types";
import type { AbendView, NachbarnView } from "@/lib/home-view";
import type { Wohnsitz } from "@/lib/heim";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { AM_TISCH, WELT } from "@/lib/welt";
import { Mensch } from "./Mensch";
import { Szene } from "./Szene";
import { Vollbild } from "./Vollbild";

// Deine Abende zuhause: jeder Platz im Haus hat etwas zu tun. Regeln in lib/game/home-life.ts.

export type AbendOrt = "tisch" | "keller" | "training" | "akten" | "kamin" | "personal" | "anruf";

const abendText = (n: number) => (n === 1 ? "1 Abend" : `${n} Abende`);
const warte = (n: number) => (n === 0 ? "Sofort trinkreif" : n === 1 ? "Trinkreif in 1 Monat" : `Trinkreif in ${n} Monaten`);

type Spiel = ReturnType<typeof usePlay>;
interface Teil {
  abend: AbendView;
  spiel: Spiel;
}
const tu = (spiel: Spiel, a: GameAction, danach?: () => void) => () => spiel.play(a, danach);

/** Vier Lichter für die vier Abende im Monat, daneben deine Form. */
export function AbendAnzeige({ abend }: { abend: AbendView }) {
  return (
    <p className="abende">
      <span role="img" aria-label={`${abend.frei} von ${abend.gesamt} Abenden frei`}>
        {Array.from({ length: abend.gesamt }, (_, i) => (
          <i key={i} className={i < abend.frei ? "is-frei" : undefined} />
        ))}
      </span>
      {abendText(abend.frei)} frei, Form {abend.form}
    </p>
  );
}

export function AbendTafel({ ort, abend, revision, waehle, nachbar }: { ort: AbendOrt; abend: AbendView; revision: number; waehle: (ort: AbendOrt) => void; nachbar: (id: string) => void }) {
  const spiel = usePlay(revision);
  const T = { tisch: Tisch, keller: Keller, training: Training, akten: Akten, kamin: Kamin, personal: Personal, anruf: Anruf }[ort];
  return (
    <>
      {ort === "tisch" && abend.nachbarn && <Nachbarn nachbarn={abend.nachbarn} frei={abend.frei} waehle={nachbar} />}
      <T abend={abend} spiel={spiel} waehle={waehle} />
      {spiel.error && (
        <p className="action__error" role="alert">
          {spiel.error}
        </p>
      )}
    </>
  );
}

/** Leute, die es nur hier gibt. */
function Nachbarn({ nachbarn, frei, waehle }: { nachbarn: NachbarnView; frei: number; waehle: (id: string) => void }) {
  return (
    <section className="nachbarn">
      <small>{nachbarn.ort}</small>
      <h2>Deine Nachbarn</h2>
      <p>{nachbarn.saison}</p>
      <ul>
        {nachbarn.leute.map((n) => (
          <li key={n.id}>
            <i style={{ backgroundImage: `url(/welt/leute/frei-${n.figur}-${n.vertraut ? "froh" : "neutral"}.webp)` }} />
            <div>
              <b>{n.name}</b>
              <span>{n.rolle}</span>
              <span>{n.kann}.</span>
              <small>{n.stand}</small>
              {n.abend && (
                <button type="button" className="btn btn--sm btn--primary" disabled={n.sperre !== null || frei < 1} onClick={() => waehle(n.id)}>
                  {n.sperre ?? (frei < 1 ? "Diesen Monat kein Abend mehr frei" : "Abend verbringen, 1 Abend")}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Ein Abend mit einer Person aus der Nachbarschaft: eine Lage, drei Wege, und die Antwort darauf. */
export function NachbarSzene({ nachbarn, id, haus, revision, zu }: { nachbarn: NachbarnView; id: string; haus: Wohnsitz; revision: number; zu: () => void }) {
  const { play, pending, error } = usePlay(revision);
  const n = nachbarn.leute.find((x) => x.id === id);
  // Die Szene bleibt nach der Antwort stehen, auch wenn schon der nächste Abend bereitliegt.
  const [abend] = useState(n?.abend);
  const [gesagt, setGesagt] = useState<string | null>(null);
  if (!n || !abend) return null;
  return (
    <Vollbild label={`Abend mit ${n.name}`} onEscape={zu}>
      <Szene bild={WELT[haus === "penthouse" ? "tisch" : "tisch-garten"]} fahrt={false} />
      <div className="empfang empfang--eins">
        <div>
          <Mensch id={n.figur} laune={gesagt && n.naehe >= 40 ? 1 : 0} className="empfang__mensch" privat />
          <b>{n.name}</b>
          <span>{n.rolle}</span>
        </div>
      </div>
      <section className="tischrede" aria-live="polite">
        {gesagt === null ? (
          <>
            {abend.einstieg && <p>{abend.einstieg}</p>}
            <h2>{abend.frage}</h2>
            <div className="tischrede__wahl">
              {abend.wahl.map((w, i) => (
                <button key={w.label} type="button" disabled={pending || w.zuTeuer} onClick={() => play({ type: "home", move: "nachbar", id, choice: i }, () => setGesagt(w.label))}>
                  <b>{w.label}</b>
                  <span>{w.zuTeuer ? "Dafür reicht dein Konto nicht." : w.text}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p>{gesagt}</p>
            <h2>{n.antwort}</h2>
            <button type="button" className="btn btn--primary" onClick={zu}>
              Gute Nacht
            </button>
          </>
        )}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </section>
    </Vollbild>
  );
}

function Tisch({ abend, spiel, waehle }: Teil & { waehle: (ort: AbendOrt) => void }) {
  const [wer, setWer] = useState<string[]>([]);
  const [menu, setMenu] = useState<MenuId>("einfach");
  const [wein, setWein] = useState<WineId | "">("");
  const z = abend.zuletzt;
  const waehl = (id: string) => setWer((w) => (w.includes(id) ? w.filter((x) => x !== id) : w.length < 3 ? [...w, id] : w));
  return (
    <>
      <small>Esstisch</small>
      <h2>Wen lädst du ein?</h2>
      {z?.diesenMonat && (
        <div className="abend__zuletzt">
          <b>{z.kopf}</b>
          {z.zeilen.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
          <p>{z.gaeste.map((g) => `${g.name}: ${g.waerme > 0 ? "+" : ""}${g.waerme} Wärme`).join(", ")}</p>
        </div>
      )}
      <p>Ein bis drei Gäste. Wer zu wem passt und worüber man spricht, entscheidet über den Abend.</p>
      <fieldset className="heim__moebel abend__gaeste" disabled={spiel.pending}>
        <legend>Gäste</legend>
        {abend.gaeste.map((g) => (
          <button key={g.id} type="button" aria-pressed={wer.includes(g.id)} disabled={g.sperre !== null || (wer.length === 3 && !wer.includes(g.id))} onClick={() => waehl(g.id)}>
            <span>
              <b>{g.name}</b>
              <small>
                {g.rolle}, {g.art}
              </small>
            </span>
            <small>{g.sperre ?? `Wärme ${g.waerme}`}</small>
          </button>
        ))}
      </fieldset>
      <fieldset className="heim__moebel" disabled={spiel.pending}>
        <legend>Menü</legend>
        {abend.menus.map((m) => (
          <button key={m.id} type="button" aria-pressed={menu === m.id} disabled={m.zuTeuer} onClick={() => setMenu(m.id)}>
            <span>
              <b>{m.name}</b>
              <small>{m.text}</small>
            </span>
            <span>{m.preis > 0 ? eur(m.preis) : "im Lohn"}</span>
          </button>
        ))}
      </fieldset>
      <fieldset className="heim__moebel" disabled={spiel.pending}>
        <legend>Wein</legend>
        <button type="button" aria-pressed={wein === ""} onClick={() => setWein("")}>
          <b>Hauswein</b>
          <span>kostenlos</span>
        </button>
        {abend.weine.map((w) => (
          <button key={w.id} type="button" aria-pressed={wein === w.id} onClick={() => setWein(w.id)}>
            <b>{w.name}</b>
            <span>{w.reif ? `trinkreif, ${w.flaschen} Fl.` : "noch zu jung"}</span>
          </button>
        ))}
        {abend.weine.length === 0 && (
          <button type="button" onClick={() => waehle("keller")}>
            <span>Dein Weinkeller ist leer. Kisten kaufen</span>
          </button>
        )}
      </fieldset>
      <div className={wer.length > 0 ? "abend__los is-fest" : "abend__los"}>
        <button
          type="button"
          className="btn btn--primary"
          disabled={spiel.pending || wer.length === 0 || abend.frei < abend.dinnerAbende}
          onClick={tu(spiel, { type: "home", move: "dinner", guests: wer, menu, ...(wein ? { wine: wein } : {}) }, () => setWer([]))}
        >
          {abend.frei < abend.dinnerAbende ? `Dafür brauchst du ${abendText(abend.dinnerAbende)}` : `Einladen, ${abendText(abend.dinnerAbende)}`}
        </button>
      </div>
    </>
  );
}

function Keller({ abend, spiel }: Teil) {
  const k = abend.keller;
  return (
    <>
      <small>Weinkeller</small>
      <h2>
        {k.belegt} von {k.platz} Flaschen
      </h2>
      <p>Reifer Wein hebt die Stimmung am Tisch. Gute Jahrgänge gewinnen mit der Zeit an Wert.{k.wert > 0 ? ` Dein Keller ist ${eur(k.wert)} wert.` : ""}</p>
      {k.kisten.length > 0 && (
        <ul>
          {k.kisten.map((c, i) => (
            <li key={i}>
              <button type="button" disabled={spiel.pending} onClick={tu(spiel, { type: "home", move: "weinWeg", index: i })}>
                <b>
                  {c.flaschen} × {c.name}
                </b>
                <span>
                  {c.reifIn > 0 ? warte(c.reifIn) : "Trinkreif"}. Verkaufen für {eur(c.wert)}, bezahlt {eur(c.bezahlt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <fieldset className="heim__moebel" disabled={spiel.pending}>
        <legend>Kiste mit sechs Flaschen kaufen</legend>
        {k.laden.map((w) => (
          <button key={w.id} type="button" disabled={w.sperre !== null} onClick={tu(spiel, { type: "home", move: "wein", id: w.id })}>
            <span>
              <b>{w.name}</b>
              <small>
                {w.von}. {warte(w.reif)}
              </small>
            </span>
            <span>{w.sperre ?? eur(w.preis)}</span>
          </button>
        ))}
      </fieldset>
    </>
  );
}

function Form({ abend }: { abend: AbendView }) {
  return (
    <div className="abend__form">
      <i style={{ width: `${abend.form}%` }} />
      <p>
        Form {abend.form} von 100. {abend.formText}
      </p>
    </div>
  );
}

function Training({ abend, spiel, waehle }: Teil & { waehle: (ort: AbendOrt) => void }) {
  const trainer = abend.personal.find((p) => p.id === "trainer")!;
  return (
    <>
      <small>Training</small>
      <h2>Eine Stunde nur für dich</h2>
      <Form abend={abend} />
      <div className="welt-tafel__tun">
        <button type="button" className="btn btn--primary" disabled={spiel.pending || abend.frei < 1} onClick={tu(spiel, { type: "home", move: "solo", what: "sport" })}>
          Trainieren, 1 Abend
        </button>
        {!trainer.da && (
          <button type="button" className="btn" onClick={() => waehle("personal")}>
            Trainer einstellen
          </button>
        )}
      </div>
    </>
  );
}

function Kamin({ abend, spiel }: Teil) {
  return (
    <>
      <small>Am Kamin</small>
      <h2>Ein Abend ohne Termine</h2>
      <p>{abend.familie ? "Zeit mit der Familie hält sie zusammen, und du kommst zur Ruhe." : "Handy aus, Feuer an. Du kommst zur Ruhe."}</p>
      <Form abend={abend} />
      <div className="welt-tafel__tun">
        <button type="button" className="btn btn--primary" disabled={spiel.pending || abend.frei < 1} onClick={tu(spiel, { type: "home", move: "solo", what: "familie" })}>
          {abend.familie ? "Familienabend, 1 Abend" : "Ausspannen, 1 Abend"}
        </button>
      </div>
    </>
  );
}

function Akten({ abend, spiel }: Teil) {
  return (
    <>
      <small>Aktenregal</small>
      <h2>{abend.akten.length > 0 ? "Vorlagen in Ruhe durcharbeiten" : "Alles durchgearbeitet"}</h2>
      <p>{abend.akten.length > 0 ? "Danach kennst du die Empfehlung, ohne dafür einen Arbeitstag zu opfern. Es kostet dich einen Abend und etwas Form." : "Für diesen Monat liegt keine Vorlage mehr hier, die du noch nicht kennst."}</p>
      <ul>
        {abend.akten.map((a) => (
          <li key={a.id}>
            <button type="button" disabled={spiel.pending || abend.frei < 1} onClick={tu(spiel, { type: "home", move: "akte", itemId: a.id })}>
              <b>{a.titel}</b>
              <span>{a.firma}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Anruf({ abend, spiel }: Teil) {
  return (
    <>
      <small>Telefon</small>
      <h2>Wen rufst du heute Abend an?</h2>
      <p>Ein privater Anruf kostet einen Abend und bringt 5 Wärme.</p>
      <ul>
        {abend.gaeste.map((g) => (
          <li key={g.id}>
            <button type="button" disabled={spiel.pending || abend.frei < 1 || g.anruf !== null} onClick={tu(spiel, { type: "home", move: "anruf", contactId: g.id })}>
              <b>{g.name}</b>
              <span>
                {g.rolle}. {g.anruf ?? `Wärme ${g.waerme}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Personal({ abend, spiel }: Teil) {
  return (
    <>
      <small>Personal</small>
      <h2>Wer für dich im Haus arbeitet</h2>
      {abend.personal.map((p) => (
        <div key={p.id} className="abend__person">
          <b>
            {p.name}, {eur(p.lohn)} im Monat
          </b>
          <p>{p.text}</p>
          <button type="button" className={p.da ? "btn btn--sm" : "btn btn--sm btn--primary"} disabled={spiel.pending} onClick={tu(spiel, { type: "home", move: "staff", id: p.id })}>
            {p.da ? "Entlassen" : "Einstellen"}
          </button>
        </div>
      ))}
    </>
  );
}

const PLAETZE = ["links", "rechts", "hinten"] as const;

/** Die Gäste sind da: erst stehen sie im Raum, dann sitzen sie mit dir am Tisch. Ihre Gesichter zeigen, wie der Abend läuft. */
export function Abendessen({ abend, haus, revision, onPause }: { abend: AbendView; haus: Wohnsitz; revision: number; onPause: () => void }) {
  const { play, pending, error } = usePlay(revision);
  const d = abend.dinner;
  if (!d) return null;
  const sitzen = d.gaeste.every((g) => AM_TISCH.includes(g.figur));
  const antworte = (i: number) => play({ type: "home", move: "answer", choice: i });
  return (
    <Vollbild label="Abendessen mit Gästen" onEscape={onPause}>
      <Szene bild={WELT[haus === "penthouse" ? "tisch" : "tisch-garten"]} fahrt={false} />
      {d.stehen ? (
        <ul className="empfang">
          {d.gaeste.map((g, i) => (
            <li key={g.name}>
              <button type="button" disabled={pending} onClick={() => antworte(i)}>
                <Mensch id={g.figur} laune={g.gut >= 60 ? 1 : 0} className="empfang__mensch" />
                <b>{g.name}</b>
                <span>{d.wahl[i]?.text}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {/* Von hinten nach vorn, alle im selben Bildausschnitt wie der Tisch. */}
          {(sitzen ? d.gaeste : [])
            .map((g, i) => ({ ...g, platz: PLAETZE[i]! }))
            .reverse()
            .map((g) => (
              // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP
              <img key={g.name} className="szene__bild gast" src={`/welt/leute/tisch-${g.figur}-${g.platz}-${g.gut >= 45 ? "froh" : "kuehl"}.webp`} alt="" />
            ))}
          <ul className={sitzen ? "gast__namen" : "gast__namen gast__namen--reihe"}>
            {d.gaeste.map((g, i) => (
              <li key={g.name} className={`gast__name--${PLAETZE[i]}`}>
                {!sitzen && <i className="gast__bild" style={{ backgroundImage: `url(/welt/leute/${g.figur}-${g.gut >= 45 ? "froh" : "kuehl"}.webp)` }} />}
                <b>{g.name}</b>
                <span>{g.laune}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <section className="tischrede" aria-live="polite">
        {d.gesagt.length > 0 && <p>{d.gesagt.at(-1)}</p>}
        <h2>{d.frage}</h2>
        {!d.stehen && (
          <div className="tischrede__wahl">
            {d.wahl.map((w, i) => (
              <button key={w.label} type="button" disabled={pending} onClick={() => antworte(i)}>
                <b>{w.label}</b>
                {w.text && <span>{w.text}</span>}
              </button>
            ))}
          </div>
        )}
        {error && (
          <p className="action__error" role="alert">
            {error}
          </p>
        )}
      </section>
    </Vollbild>
  );
}
