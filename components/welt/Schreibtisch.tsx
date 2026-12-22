import Link from "next/link";
import { currentGame } from "@/lib/current-game";
import { schreibtischView } from "@/lib/schreibtisch";
import { WELT } from "@/lib/welt";
import { eur, eurShort } from "@/components/game/format";
import { Szene } from "./Szene";

// Der Startpunkt der Welt: du sitzt am Schreibtisch. Der Laptop im Bild zeigt deine
// Zahlen und öffnet das Büro, unten liegt, was du in die Hand nimmst. Zettel öffnen sich als schmale
// Tafel rechts (natives Popover: Escape und Klick daneben schließen).

const ICON = {
  zeitung: "M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7 9h7M7 13h7M7 16h4",
  mappe: "M3 7h7l2 2h9v10H3zM7 13h10",
  handy: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2",
  schluessel: "M14 4a6 6 0 11-5.6 8.2L3 17.6V21h4v-2h2v-2h2l1.6-1.6M16 8h.01",
};

function Icon({ name }: { name: keyof typeof ICON }) {
  return (
    <svg className="ding__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON[name]} />
    </svg>
  );
}

export async function Schreibtisch() {
  const { state } = await currentGame();
  const v = schreibtischView(state);
  return (
    <div className="zuhause">
      {/* Bild und Laptop teilen sich ein Seitenverhältnis: die Zahlen sitzen genau auf dem Bildschirm. */}
      <div className="zuhause__bild">
        <Szene bild={WELT.schreibtisch} fahrt={false} />
        <Link href="/" className="lap">
          <span className="lap__schirm">
            <span>
              <small>Vermögen</small>
              <b>{eurShort(v.vermoegen)} €</b>
            </span>
            <span>
              <small>Konto</small>
              <b>{eurShort(v.konto)} €</b>
            </span>
            <span>
              <small>Ein, letzter Monat</small>
              <b className="pos">{v.letzter ? `${v.letzter.ein > 0 ? "+" : ""}${eurShort(v.letzter.ein)} €` : "–"}</b>
            </span>
            <span>
              <small>Aus, letzter Monat</small>
              <b className="neg">{v.letzter ? `${eurShort(v.letzter.aus)} €` : "–"}</b>
            </span>
          </span>
          <span className="lap__fuss">Laptop öffnen</span>
        </Link>
      </div>
      <h1 className="zuhause__kopf">
        Dein Schreibtisch
        <small>
          {v.monat} · {v.frei === 1 ? "1 Tag frei" : `${v.frei} Tage frei`}
        </small>
      </h1>

      <nav className="zuhause__dinge" aria-label="Auf deinem Schreibtisch">
        <button type="button" className="ding" popoverTarget="zettel-zeitung">
          <Icon name="zeitung" />
          <b>Zeitung</b>
          <small>{v.schlagzeile}</small>
        </button>
        <button type="button" className="ding" popoverTarget="zettel-mappe">
          <Icon name="mappe" />
          <b>Terminmappe</b>
          <small>{v.termine.length === 0 ? "nichts vor Ort" : `${v.termine.length === 1 ? "1 Termin" : `${v.termine.length} Termine`} vor Ort`}</small>
        </button>
        <button type="button" className="ding" popoverTarget="zettel-handy">
          <Icon name="handy" />
          <b>Handy</b>
          <small>{v.momente.length === 0 ? "bleibt still" : v.momente.length === 1 ? "1 wartet auf dich" : `${v.momente.length} warten auf dich`}</small>
          {v.momente.length > 0 && (
            <span className="ding__zahl" aria-hidden="true">
              {v.momente.length}
            </span>
          )}
        </button>
        <Link href="/fuhrpark" className="ding">
          <Icon name="schluessel" />
          <b>Schlüssel</b>
          <small>{v.weg}</small>
        </Link>
      </nav>

      <div id="zettel-zeitung" popover="auto" className="welt-tafel zettel">
        <small>Zeitung</small>
        <h2>{v.schlagzeile}</h2>
        {v.zeitung && <p>{v.zeitung.text}</p>}
        <Link href="/boerse" className="btn btn--sm">
          Zur Börse
        </Link>
      </div>

      <div id="zettel-mappe" popover="auto" className="welt-tafel zettel">
        <small>Terminmappe · {v.frei === 1 ? "1 Tag frei" : `${v.frei} Tage frei`}</small>
        <h2>Diesen Monat vor Ort</h2>
        {v.termine.length === 0 ? (
          <p>Nichts, wofür du das Haus verlassen musst.</p>
        ) : (
          <ul>
            {v.termine.map((t) => (
              <li key={t.id}>
                <Link href={t.href}>
                  <b>{t.titel}</b>
                  <span>{t.wo}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {v.unterhalt > 0 && <p>Fuhrpark und Fahrer: {eur(v.unterhalt)} im Monat.</p>}
      </div>

      <div id="zettel-handy" popover="auto" className="welt-tafel zettel">
        <small>Handy</small>
        <h2>{v.momente.length === 0 ? "Das Telefon bleibt still" : "Das wartet auf dich"}</h2>
        {v.momente.length > 0 && (
          <ul>
            {v.momente.map((m) => (
              <li key={m.id}>
                <Link href={m.href}>
                  <b>{m.title}</b>
                  <span>{m.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
