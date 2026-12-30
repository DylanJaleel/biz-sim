"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MonthOutlook } from "@/lib/game/month-view";
import type { Platz } from "@/lib/game/wohnen";
import type { MonthReport } from "@/lib/game/types";
import { HEIM_FOV, HEIM_LAT, LAPTOP, moebelBild, moebelFeld, platzMitte, RAUM_IDS, raumBasis, raumIn, SCHIRME, EBENEN, stellplatz, vorSchirm, wagenFeld, WAND, type Ding, type Ecke, type RaumId, type Wohnsitz } from "@/lib/heim";
import { kolonneVon } from "@/lib/game/kolonne";
import { Rundblick, type Vier } from "@/lib/rundblick";
import { eur } from "@/components/game/format";
import { usePlay } from "@/components/game/usePlay";
import { reisetageText } from "@/lib/format";
import type { AbendView } from "@/lib/home-view";
import type { MonitorView } from "@/lib/monitor-view";
import type { Fach } from "@/lib/wand-view";
import type { Fahrt, FahrtWeg } from "@/lib/schreibtisch";
import { ReportDialog } from "@/components/shell/CloseMonth";
import { AbendAnzeige, Abendessen, AbendTafel, NachbarSzene, type AbendOrt } from "./Abend";
import { BrandMark } from "@/components/brand/BrandMark";
import { Monitor } from "./Monitore";
import { WagenTafel, type WagenView } from "./WagenTafel";
import { FachTafel, Wand } from "./Wand";
import { maleWand, WAND_RAND } from "./wandbild";

// Dein Zuhause: du siehst dich um, gehst von Raum zu Raum und nimmst Dinge in die Hand.
// Das bisherige Spiel lebt im Laptop: ein Klick fährt hinein, „Laptop zuklappen“ wieder heraus.

export interface HeimView {
  /** Wo du gerade wohnst und wie es heißt. */
  haus: Wohnsitz;
  hausName: string;
  /** Was im Wohnzimmer steht und was du dafür aussuchen kannst (Preis 0: gehört dir). */
  moebel: { platz: Platz; name: string; steht: string; wahl: { id: string; name: string; von: string; preis: number; zuTeuer: boolean }[] }[];
  monat: string;
  frei: string;
  /** Alle Tage des Monats sind verbraucht: draußen ist es dunkel. */
  abend: boolean;
  /** Der Laptop zeigt Boardroom selbst: was heute auf dich wartet, je Zeile direkt zum Ort. */
  heute: { text: string; href: string; dringend: boolean }[];
  wartet: number;
  bereiche: { name: string; href: string; zahl: number }[];
  morgen: string;
  schlagzeile: string;
  zeitung?: string;
  termine: { id: string; titel: string; wo: string; href: string }[];
  momente: { id: string; title: string; label: string; href: string }[];
  unterhalt?: string;
  /** Alle Stellplätze der Garage, Ebene für Ebene, zuletzt die Kolonne. */
  wagen: WagenView[];
  hatFahrer: boolean;
  revision: number;
  /** Offene Aufträge und die Wege dorthin. */
  fahrten: Fahrt[];
  /** Deine Abende: Gäste, Keller, Training, Akten, Personal. */
  zuhause: AbendView;
  /** Was auf den Monitoren im Arbeitszimmer steht. */
  monitore: MonitorView;
  /** Heute Nacht legen in New York Firmen Zahlen vor: was dabei drin ist. */
  nacht: string | null;
  /** Die Vitrine an der Wand, Fach für Fach von oben links nach unten rechts. */
  wand: Fach[];
}

type Tafel = "einrichten" | "zeitung" | "handy" | "mappe" | "aufzug" | "wege" | { wagen: string } | { ort: AbendOrt } | { fach: number };

const SCHIRM = { w: 960, h: 618 };
/** Der Laptop zählt neben den Monitoren als eigener Bildschirm. */
const LAP = -1;
/** Die Vitrine an der Wand. */
const REGAL = -2;
const FAECHER = WAND.spalten * WAND.zeilen;
const NAH = { ...LAPTOP.mitte, fov: 13 };
const ruhig = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Die ganze Vitrine im Blick; quer auf dem Handy etwas knapper, damit die Gravur lesbar bleibt. */
const vorWand = () => vorSchirm(WAND, window.innerWidth / window.innerHeight, window.innerHeight < 500 ? 1.12 : 1.3);

export function Heim({ view, start, termin, bericht, ausblick, zurWand = false }: { view: HeimView; start: RaumId; /** Auftrag, zu dem du gerade aufbrichst. */ termin?: string; bericht?: MonthReport; ausblick: MonthOutlook; /** Zuerst zur Vitrine schauen. */ zurWand?: boolean }) {
  const router = useRouter();
  const { haus, abend } = view;
  const [raum, setRaum] = useState<RaumId>(start);
  const [tafel, setTafel] = useState<Tafel | null>(null);
  const [ziel, setZiel] = useState<string | null>(termin ?? null);
  // Ein Abendessen lässt sich mit Escape kurz verlassen und am Esstisch fortsetzen.
  const [nachbar, setNachbar] = useState<string | null>(null);
  const [pause, setPause] = useState(false);
  const [nah, setNah] = useState<number | null>(zurWand ? REGAL : null);
  const monitore = useRef<(HTMLDivElement | null)[]>([]);
  const [zeigBericht, setZeigBericht] = useState(false);
  const [blende, setBlende] = useState(false);
  const [bereit, setBereit] = useState(false);
  const [flach, setFlach] = useState(false);
  const flaeche = useRef<HTMLDivElement>(null);
  const pins = useRef(new Map<string, HTMLButtonElement>());
  const schirm = useRef<HTMLDivElement>(null);
  const regal = useRef<HTMLDivElement>(null);
  const [wandNr, setWandNr] = useState(0);
  const blick = useRef<Rundblick | null>(null);
  // Wer aus dem Laptop kommt, sieht zuerst den Bildschirm und dann das Zimmer.
  const ausLaptop = useRef(start === "arbeiten" && !zurWand);
  const warte = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Nur was dir gehört, steht in der Garage; der Kauf eines Wagens baut das Bild neu auf.
  const platzVon = (w: WagenView) => stellplatz(w.id)!;
  // Zuerst der Wagen, mit dem du fährst, sonst einer, der wirklich hier steht.
  const erster = [(w: WagenView) => w.wahl && w.stehtDa, (w: WagenView) => w.deins && w.stehtDa].map((f) => view.wagen.find(f)).find(Boolean) ?? view.wagen[0]!;
  const [ebene, setEbene] = useState(platzVon(erster).ebene);
  const stehen = raum === "garage" ? view.wagen.flatMap((w) => (w.deins && w.stehtDa && platzVon(w).ebene === ebene ? [w.feld] : [])).join() : "";
  // Die Grundausstattung (jeweils das erste Stück) ist schon im Raumbild.
  const gestellt = view.moebel.flatMap((m) => (raum === (m.platz === "arbeit" ? "arbeiten" : "wohnen") && m.steht !== m.wahl[0]!.id ? [m.steht] : [])).join();
  const arbeit = view.moebel.find((m) => m.platz === "arbeit")!.steht;
  const schirme = SCHIRME[arbeit]!;
  // Hohe Aufbauten brauchen einen höheren Blick, sonst liegt die obere Reihe unter der Kopfleiste.
  const startIn = (r: RaumId) => ({ ...raumIn(haus, r).start, ...(r === "arbeiten" && schirme.length > 2 ? { lat: 1 } : {}) });
  const letzterPlatz = useRef<number | null>(null);
  const ersterPlatz = platzVon(view.wagen.find((w) => w.deins && w.stehtDa && platzVon(w).ebene === ebene && (w === erster || platzVon(erster).ebene !== ebene)) ?? view.wagen.find((w) => platzVon(w).ebene === ebene)!).platz;
  const meine = view.wagen.filter((w) => w.deins);
  const zahlAuf = (n: number) => {
    const hier = meine.filter((w) => w.stehtDa && platzVon(w).ebene === n).reduce((z, w) => z + (kolonneVon(w.id) ?? 1), 0);
    return hier === 0 ? "leer" : hier === 1 ? "1 Wagen" : `${hier} Wagen`;
  };

  // Die Kopfleiste zeigt hier nur Monat und Zahlen. Next hält Seiten im Hintergrund, deshalb über das Dokument statt :has().
  useLayoutEffect(() => {
    document.documentElement.dataset.heim = "";
    return () => {
      delete document.documentElement.dataset.heim;
    };
  }, []);

  // Next hält die Seite im Hintergrund: wer wiederkommt, steht im gewünschten Zimmer, nicht im letzten.
  useEffect(
    () => () => {
      setRaum(start);
      setTafel(null);
      setNah(null);
      setZiel(termin ?? null);
      letzterPlatz.current = null;
      ausLaptop.current = start === "arbeiten";
    },
    [start, termin],
  );

  useEffect(() => {
    const box = flaeche.current;
    if (!box) return;
    const canvas = document.createElement("canvas");
    box.append(canvas);
    const vonLaptop = raum === "arbeiten" && ausLaptop.current && !ruhig();
    ausLaptop.current = false;
    const garage = raum === "garage";
    const start = garage ? { ...raumIn(haus, "garage").start, lon: platzMitte(letzterPlatz.current ?? ersterPlatz) } : startIn(raum);
    const setze = (r: Rundblick) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      for (const [name, knopf] of pins.current) {
        const d = raumIn(haus, raum).dinge.find((x) => x.name === name);
        const p = d && r.ort(d.lon, d.lat);
        const weg = !p || (d.ebene ?? ebene) !== ebene || p[0] < 40 || p[0] > w - 40 || p[1] < 80 || p[1] > h - 60;
        knopf.style.visibility = weg ? "hidden" : "";
        if (p && !weg) knopf.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -100%)`;
      }
      const lege = (el: HTMLElement | null | undefined, breit: number, hoch: number, ecken: Vier) => {
        if (!el) return;
        const m = r.auf(breit, hoch, ecken);
        el.style.visibility = m ? "" : "hidden";
        if (m) el.style.transform = m;
      };
      schirme.forEach((mo, i) => lege(monitore.current[i], mo.w, mo.h, mo.ecken));
      lege(regal.current, WAND.w, WAND.h, WAND.ecken as Vier);
      lege(schirm.current, SCHIRM.w, SCHIRM.h, LAPTOP.ecken as Vier);
    };
    const wagenBilder = stehen.split(",").flatMap((id) => wagenFeld(id) ?? []);
    const r = Rundblick.an(canvas, {
      basis: raumBasis(raum, haus, abend),
      scharf: garage ? wagenBilder.map((f) => ({ ...f, bild: f.gross })) : undefined,
      stuecke: garage ? wagenBilder.map((f) => ({ ...f, bild: f.klein })) : view.moebel.filter((m) => gestellt.split(",").includes(m.steht)).map((m) => ({ bild: moebelBild(m.steht, haus, abend), ...moebelFeld(m.steht, m.platz) })),
      wand: raum === "arbeiten" ? { ecken: WAND.ecken as Vier, rand: WAND_RAND, bild: maleWand(view.wand.slice(wandNr * FAECHER, (wandNr + 1) * FAECHER), abend) } : undefined,
      start: vonLaptop ? NAH : raum === "arbeiten" && zurWand && nah === REGAL ? vorWand() : start,
      lat: raumIn(haus, raum).lat ?? HEIM_LAT,
      maxFov: garage ? 64 : HEIM_FOV + 6,
      ruhig: ruhig(),
      nach: setze,
      bereit: () => {
        setBereit(true);
        setBlende(false);
        if (vonLaptop) r?.zu(startIn("arbeiten"), 0.05);
      },
      fehler: () => setFlach(true),
    });
    blick.current = r;
    if (!r) setFlach(true);
    return () => {
      r?.ende();
      canvas.remove();
      blick.current = null;
      clearTimeout(warte.current);
      setBereit(false);
      setBlende(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- der erste Platz zählt nur beim Betreten
  }, [raum, ebene, stehen, gestellt, haus, abend]);

  const geh = useCallback(
    (ziel: RaumId) => {
      setTafel(null);
      setNah(null);
      letzterPlatz.current = null;
      if (ziel === raum) return;
      const tuer = raumIn(haus, raum).dinge.find((d) => "geh" in d.griff && d.griff.geh === ziel);
      if (tuer) blick.current?.zu({ lon: tuer.lon, lat: tuer.lat, fov: 38 }, 0.09);
      setBlende(true);
      clearTimeout(warte.current);
      warte.current = setTimeout(() => setRaum(ziel), ruhig() || !tuer ? 0 : 420);
    },
    [raum, haus],
  );

  const oeffneLaptop = useCallback(
    (ziel = "/") => {
      ausLaptop.current = true;
      if (raum !== "arbeiten") return router.push(ziel);
      blick.current?.zu(NAH, 0.12);
      warte.current = setTimeout(() => router.push(ziel), ruhig() ? 0 : 520);
    },
    [raum, router],
  );

  const wagenVon = (d: Ding) => ("wagen" in d.griff ? view.wagen.find((w) => w.id === d.name || (d.name === "kolonne" && w.kolonne)) : undefined);
  const nimm = (d: Ding) => {
    if ("geh" in d.griff) return geh(d.griff.geh);
    if ("href" in d.griff) return d.griff.href === "/" ? oeffneLaptop() : router.push(d.griff.href);
    if ("wagen" in d.griff) {
      letzterPlatz.current = stellplatz(d.name)!.platz;
      // Der Wagen rückt nach links, damit die Tafel ihn nicht verdeckt.
      const [weit, fov] = { 0: [7, 38], 3: [13, 62], 5: [17, 70] }[kolonneVon(wagenVon(d)!.id) ?? 0]!;
      blick.current?.zu({ lon: d.lon + (window.innerWidth > 700 ? weit! : 0), lat: -4, fov: fov! });
      return setTafel({ wagen: wagenVon(d)!.id });
    }
    if ("abend" in d.griff) {
      blick.current?.zu({ lon: d.lon + (window.innerWidth > 700 ? 9 : 0), lat: Math.min(d.lat, -4), fov: 46 });
      if (d.griff.abend === "tisch" && view.zuhause.dinner) return setPause(false);
      return setTafel({ ort: d.griff.abend });
    }
    if (d.griff.nimm === "bericht") return setZeigBericht(true);
    if (d.griff.nimm === "wand") return heran(REGAL, true);
    blick.current?.zu({ lon: d.lon, lat: d.lat, fov: 46 });
    setTafel(d.griff.nimm);
  };

  /** Aus der Leiste: Steht der Wagen im Raum, schwenkt die Kamera zu ihm. */
  const zeigWagen = (id: string) => {
    const p = stellplatz(id)!;
    if (p.ebene === ebene) return nimm(raumIn(haus, "garage").dinge.find((x) => "wagen" in x.griff && x.ebene === ebene && stellplatz(x.name)!.platz === p.platz)!);
    // Auf einer anderen Ebene: hinfahren, der Wagen steht dann vor dir.
    zurEbene(p.ebene, p.platz);
    setTafel({ wagen: id });
  };
  const zurEbene = (n: number, platz: number | null = null) => {
    letzterPlatz.current = platz;
    setTafel(null);
    if (n === ebene) return;
    setBlende(true);
    setEbene(n);
  };

  const zeigFach = (i: number) => {
    const [x, y] = [((i % WAND.spalten) + 0.5) / WAND.spalten, (Math.floor(i / WAND.spalten) + 0.5) / WAND.zeilen];
    const [a, b, c] = WAND.ecken as [Ecke, Ecke, Ecke];
    // Das Stück rückt nach links, damit die Tafel es nicht verdeckt.
    blick.current?.zu({ lon: a[0] + (b[0] - a[0]) * x + (window.innerWidth > 700 ? 6 : 4), lat: (a[1] + b[1]) / 2 + (c[1] - (a[1] + b[1]) / 2) * y, fov: 26 });
    setTafel({ fach: i });
  };

  const heran = (i: number, ja: boolean) => {
    setTafel(null);
    setNah(ja ? i : null);
    const quer = window.innerWidth / window.innerHeight;
    // Auf dem Handy füllt der Laptop die Höhe, sonst wären seine Zeilen zu klein zum Tippen.
    blick.current?.zu(!ja ? startIn("arbeiten") : i === REGAL ? vorWand() : i === LAP ? vorSchirm(LAPTOP, quer, window.innerHeight < 500 ? 1.08 : 1.3) : vorSchirm(schirme[i]!, quer), 0.1);
  };

  const zurueck = () => {
    setTafel(null);
    setNah(null);
    blick.current?.zu({ ...startIn(raum), ...(raum === "garage" ? { lon: platzMitte(letzterPlatz.current ?? ersterPlatz) } : {}) });
  };

  const waende = Math.ceil(view.wand.length / FAECHER);
  // Das neue Bild erst malen, dann tauschen: Tasten und Vitrine wechseln zusammen.
  const blaettern = async () => {
    const n = (wandNr + 1) % waende;
    blick.current?.setzeWand(await maleWand(view.wand.slice(n * FAECHER, (n + 1) * FAECHER), abend));
    setWandNr(n);
  };
  const neueStuecke = view.wand.filter((f) => f.neu).length;
  const zahl = (d: Ding) => ("nimm" in d.griff ? (d.griff.nimm === "wand" ? neueStuecke : d.griff.nimm === "handy" ? view.momente.length : d.griff.nimm === "mappe" ? view.termine.length : 0) : 0);
  const offen = tafel && typeof tafel === "object" && "wagen" in tafel ? view.wagen.find((w) => w.id === tafel.wagen) : undefined;
  const fahrt = view.fahrten.find((f) => f.id === ziel);
  const los = (id: string) => {
    geh("garage");
    setZiel(id);
  };
  const dreh = raum === "garage" ? 34.5 : 18;
  const dinge = raumIn(haus, raum).dinge.filter((d) => (d.ebene ?? ebene) === ebene && (bericht || !("nimm" in d.griff) || d.griff.nimm !== "bericht"));

  return (
    <div
      className={flach ? "heim heim--flach" : "heim"}
      onKeyDown={(e) => {
        if (e.key === "Escape" && (tafel || nah !== null)) zurueck();
      }}
    >
      <h1 className="sr-only">
        {view.hausName}, {raumIn(haus, raum).name}. {view.monat}
      </h1>
      <div
        ref={flaeche}
        className="heim__blick"
        role="application"
        tabIndex={0}
        aria-label={`Rundblick ${raumIn(haus, raum).name}. Ziehen oder Pfeiltasten zum Umsehen.`}
        style={flach ? { backgroundImage: `url(${raumBasis(raum, haus, abend)}v.webp)` } : undefined}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") blick.current?.dreh(-dreh);
          else if (e.key === "ArrowRight") blick.current?.dreh(dreh);
          else return;
          e.preventDefault();
        }}
      />
      {!bereit && !flach && (
        <p className="heim__laedt" role="status">
          Zimmer lädt
        </p>
      )}

      <div className={bereit || flach ? "heim__dinge is-da" : "heim__dinge"}>
        {raum === "arbeiten" && !flach && (
          <div ref={schirm} className={nah === LAP ? "heim-lap is-nah" : "heim-lap"} style={{ width: SCHIRM.w, height: SCHIRM.h }}>
            <div className="heim-lap__kopf" inert={nah !== LAP}>
              <BrandMark size={40} />
              {view.bereiche.map((b) => (
                <button key={b.href} type="button" onClick={() => oeffneLaptop(b.href)}>
                  {b.name}
                  {b.zahl > 0 && <i>{b.zahl}</i>}
                </button>
              ))}
              {nah === LAP && (
                <button type="button" className="heim-lap__zu" onClick={() => heran(LAP, false)}>
                  Zurück
                </button>
              )}
            </div>
            <div className="heim-lap__heute" inert={nah !== LAP}>
              <h2>
                {view.wartet === 0 ? "Heute wartet nichts" : "Wartet auf dich"} <small>{view.wartet > view.heute.length ? `${view.heute.length} von ${view.wartet}` : view.frei}</small>
              </h2>
              <ul>
                {view.heute.map((t) => (
                  <li key={t.href + t.text}>
                    <button type="button" className={t.dringend ? "is-dringend" : undefined} onClick={() => oeffneLaptop(t.href)}>
                      <span>{t.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <button type="button" className="heim-lap__fuss" inert={nah !== LAP} onClick={() => oeffneLaptop()}>
              Laptop öffnen
            </button>
            {nah !== LAP && <button type="button" className="heim-lap__ran" onClick={() => heran(LAP, true)} aria-label={`Laptop heranholen, ${view.wartet} ${view.wartet === 1 ? "Sache wartet" : "Sachen warten"}`} />}
          </div>
        )}
        {raum === "arbeiten" && !flach && (
          <Wand
            key={wandNr}
            faecher={view.wand.slice(wandNr * FAECHER, (wandNr + 1) * FAECHER)}
            nah={nah === REGAL}
            wahl={tafel && typeof tafel === "object" && "fach" in tafel ? tafel.fach : null}
            onNah={() => heran(REGAL, true)}
            waehle={zeigFach}
            ref={(el) => {
              regal.current = el;
            }}
          />
        )}
        {raum === "arbeiten" &&
          !flach &&
          schirme.map((s, i) => (
            <Monitor
              key={`${arbeit}-${i}`}
              nr={i}
              schirm={s}
              view={view.monitore}
              nah={nah === i}
              onNah={heran}
              ref={(el) => {
                monitore.current[i] = el;
              }}
            />
          ))}
        {dinge.map((d) => (
          <button
            key={`${raum}-${d.name}`}
            type="button"
            className={"geh" in d.griff ? "pin pin--tuer" : wagenVon(d) && (!wagenVon(d)!.deins || wagenVon(d)!.woanders) ? "pin pin--frei" : "pin"}
            ref={(el) => {
              if (el) pins.current.set(d.name, el);
              else pins.current.delete(d.name);
            }}
            onClick={() => nimm(d)}
          >
            {wagenVon(d)?.name ?? d.name}
            {wagenVon(d)?.deins === false && <span className="sr-only"> (freier Stellplatz)</span>}
            {wagenVon(d)?.wahl && <span className="pin__wahl">unterwegs</span>}
            {wagenVon(d)?.deins && wagenVon(d)?.woanders && <span className="pin__weg">{wagenVon(d)!.woanders}</span>}
            {zahl(d) > 0 && <span className="pin__zahl">{zahl(d)}</span>}
          </button>
        ))}
      </div>
      <div className={blende ? "heim__blende is-an" : "heim__blende"} aria-hidden="true" />

      {raum === "schlafen" && !tafel && (
        <section className="heim__morgen">
          <h2>{abend ? "Guten Abend" : "Guten Morgen"}</h2>
          <p>{view.morgen}</p>
          <div className="welt-tafel__tun">
            <button type="button" className="btn btn--primary" onClick={() => geh("arbeiten")}>
              Ins Arbeitszimmer
            </button>
            {bericht && (
              <button type="button" className="btn" onClick={() => setZeigBericht(true)}>
                Monatsbericht
              </button>
            )}
          </div>
        </section>
      )}

      {raum !== "garage" && !tafel && nah === null && <AbendAnzeige abend={view.zuhause} />}
      {raum === "arbeiten" && !tafel && nah === null && view.nacht && (
        <Link href="/nachtboerse" className="btn heim__nacht">
          {view.nacht}
        </Link>
      )}
      <nav className="heim__wege" aria-label="Räume" hidden={nah === REGAL}>
        {RAUM_IDS.map((r) => (
          <button key={r} type="button" aria-current={r === raum ? "true" : undefined} onClick={() => geh(r)}>
            {raumIn(haus, r).name}
          </button>
        ))}
      </nav>

      {raum === "garage" && fahrt && !tafel && (
        <section className="heim__fahrt" aria-live="polite">
          <p>
            <b>
              {fahrt.titel}, {fahrt.stadt}
            </b>
            <span>{meine.length > 0 ? "Wähl den Wagen, mit dem du fährst." : "Dir gehört noch kein Wagen."}</span>
          </p>
          <button type="button" className="btn btn--sm" onClick={() => setTafel("wege")}>
            Anders reisen
          </button>
        </section>
      )}

      {raum === "garage" && !tafel && (
        <nav className="heim__ebenen" aria-label="Ebenen der Garage">
          {EBENEN.map((e, i) => (
            <button key={e.name} type="button" aria-current={i === ebene ? "true" : undefined} onClick={() => zurEbene(i)}>
              {e.name}
              <small>{zahlAuf(i)}</small>
            </button>
          ))}
        </nav>
      )}
      {raum === "garage" && !tafel && meine.length > 0 && (
        <nav className="heim__meine" aria-label="Deine Wagen">
          {meine.map((w) => (
            <button key={w.id} type="button" aria-current={w.wahl ? "true" : undefined} onClick={() => zeigWagen(w.id)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
              <img src={`/boardroom/${w.bild}.webp`} alt="" loading="lazy" />
              <span>{w.name}</span>
              {w.woanders && <small>{w.woanders}</small>}
            </button>
          ))}
        </nav>
      )}

      {nah === REGAL && !tafel && (
        <div className="wand__zu">
          {waende > 1 && (
            <button type="button" className="btn" onClick={blaettern}>
              Weitere<span> Stücke ({wandNr + 1} von {waende})</span>
            </button>
          )}
          <button type="button" className="btn" onClick={zurueck}>
            Zurück<span> an den Schreibtisch</span>
          </button>
        </div>
      )}
      {tafel && typeof tafel === "object" && "fach" in tafel && (
        <section key={tafel.fach} className="welt-tafel zettel" aria-live="polite">
          <FachTafel fach={view.wand[wandNr * FAECHER + tafel.fach]!} />
          <div className="welt-tafel__tun">
            <button type="button" className="btn btn--sm" onClick={() => heran(REGAL, true)}>
              Ganze Vitrine
            </button>
          </div>
        </section>
      )}
      {offen && (
        <section key={offen.id} className="welt-tafel zettel wagen" aria-live="polite">
          <WagenTafel key={`${offen.id}-${fahrt?.id}`} wagen={offen} hatFahrer={view.hatFahrer} revision={view.revision} fahrt={fahrt} />
          {offen.deins && !fahrt && view.fahrten.length > 0 && (
            <>
              <h3>Damit zum Termin</h3>
              <Fahrten fahrten={view.fahrten} waehle={setZiel} />
            </>
          )}
          <button type="button" className="btn btn--sm" onClick={zurueck}>
            Umsehen
          </button>
        </section>
      )}

      {tafel && typeof tafel === "object" && "ort" in tafel && !view.zuhause.dinner && (
        <section key={tafel.ort} className="welt-tafel zettel" aria-live="polite">
          <AbendTafel ort={tafel.ort} abend={view.zuhause} revision={view.revision} waehle={(ort) => setTafel({ ort })} nachbar={setNachbar} />
          <div className="welt-tafel__tun">
            <button type="button" className="btn btn--sm" onClick={zurueck}>
              Umsehen
            </button>
          </div>
        </section>
      )}
      {nachbar && view.zuhause.nachbarn && <NachbarSzene key={nachbar} nachbarn={view.zuhause.nachbarn} id={nachbar} haus={haus} revision={view.revision} zu={() => setNachbar(null)} />}
      {view.zuhause.dinner && !pause && <Abendessen abend={view.zuhause} haus={haus} revision={view.revision} onPause={() => setPause(true)} />}

      {tafel && typeof tafel === "string" && (
        <section className="welt-tafel zettel" aria-live="polite">
          {tafel === "einrichten" ? <Einrichten view={view} raum={raum} /> : <Inhalt tafel={tafel} view={view} los={los} fahrt={fahrt} />}
          <div className="welt-tafel__tun">
            {tafel === "handy" && (
              <button type="button" className="btn btn--sm btn--primary" onClick={() => setTafel({ ort: "anruf" })}>
                Jemanden anrufen
              </button>
            )}
            {tafel === "aufzug" && (
              <button type="button" className="btn btn--sm btn--primary" onClick={() => geh("garage")}>
                In die Garage
              </button>
            )}
            <button type="button" className="btn btn--sm" onClick={zurueck}>
              {tafel === "einrichten" ? "Umsehen" : "Weglegen"}
            </button>
          </div>
        </section>
      )}
      {zeigBericht && bericht && <ReportDialog report={bericht} outlook={ausblick} animate onClose={() => setZeigBericht(false)} />}
    </div>
  );
}

function Liste({ eintraege }: { eintraege: { id: string; titel: string; zeile: string; href: string }[] }) {
  return (
    <ul>
      {eintraege.map((t) => (
        <li key={t.id}>
          <Link href={t.href}>
            <b>{t.titel}</b>
            <span>{t.zeile}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Aufträge zum Antippen: von hier geht es in die Garage. */
function Fahrten({ fahrten, waehle }: { fahrten: Fahrt[]; waehle: (id: string) => void }) {
  return (
    <ul>
      {fahrten.map((f) => (
        <li key={f.id}>
          <button type="button" onClick={() => waehle(f.id)}>
            <b>{f.titel}</b>
            <span>
              {f.kunde}, {f.stadt}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Möbel aussuchen und sofort im Raum sehen. */
function Einrichten({ view, raum }: { view: HeimView; raum: RaumId }) {
  const { play, pending, error } = usePlay(view.revision);
  return (
    <>
      <small>{view.hausName}</small>
      <h2>{raum === "arbeiten" ? "Arbeitszimmer" : "Wohnzimmer"} einrichten</h2>
      {view.moebel.filter((m) => (m.platz === "arbeit") === (raum === "arbeiten")).map((m) => (
        <fieldset key={m.platz} className="heim__moebel" disabled={pending}>
          <legend>{m.name}</legend>
          {m.wahl.map((w) => (
            <button key={w.id} type="button" aria-pressed={w.id === m.steht} disabled={w.zuTeuer} onClick={() => w.id !== m.steht && play({ type: "lifestyle", move: "moebel", id: w.id })}>
              <b>{w.name}</b>
              <span>{w.preis > 0 ? eur(w.preis) : w.id === m.steht ? "steht hier" : "gehört dir"}</span>
            </button>
          ))}
        </fieldset>
      ))}
      {error && (
        <p className="action__error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

const WEG_ART: Record<FahrtWeg["mode"], string> = { train: "Taxi zum Bahnhof", flight: "Taxi zum Flughafen", car: "Dein Wagen vor der Tür", chauffeur: "Dein Fahrer wartet", heli: "Wartet auf dem Landeplatz", jet: "Dein Fahrer bringt dich aufs Vorfeld" };

function Inhalt({ tafel, view, los, fahrt }: { tafel: "zeitung" | "handy" | "mappe" | "aufzug" | "wege"; view: HeimView; los: (id: string) => void; fahrt?: Fahrt }) {
  if (tafel === "wege")
    return (
      <>
        <small>{fahrt ? `${fahrt.titel}, ${fahrt.stadt}` : "Unterwegs"}</small>
        <h2>Ohne die Wagen aus der Garage</h2>
        <ul>
          {fahrt?.wege
            .filter((w) => !view.wagen.some((x) => x.id === w.id) && (w.mode !== "jet" || w.sperre === null))
            .map((w) => (
              <li key={w.id}>
                {w.sperre ? (
                  <p>
                    <b>{w.name}</b>
                    <span>{w.sperre}</span>
                  </p>
                ) : (
                  <Link href={`/auftrag/${fahrt.id}?weg=${w.id}`}>
                    <b>
                      {w.name}, {eur(w.kosten)}
                    </b>
                    <span>
                      {WEG_ART[w.mode]} · {w.dauer}
                      {w.reisetage > 0 ? ` · ${reisetageText(w.reisetage)}` : ""}
                    </span>
                  </Link>
                )}
              </li>
            ))}
        </ul>
      </>
    );
  if (tafel === "zeitung")
    return (
      <>
        <small>Wirtschaftsblatt</small>
        <h2>{view.schlagzeile}</h2>
        {view.zeitung && <p>{view.zeitung}</p>}
      </>
    );
  if (tafel === "handy")
    return (
      <>
        <small>Handy</small>
        <h2>{view.momente.length === 0 ? "Das Telefon bleibt still" : "Das wartet auf dich"}</h2>
        <Liste eintraege={view.momente.map((m) => ({ id: m.id, titel: m.title, zeile: m.label, href: m.href }))} />
      </>
    );
  return (
    <>
      <small>{tafel === "aufzug" ? "Vor der Tür" : `Terminmappe · ${view.frei}`}</small>
      <h2>{tafel === "aufzug" ? "Wohin fährst du?" : "Diesen Monat vor Ort"}</h2>
      {view.termine.length === 0 && <p>Diesen Monat musst du für nichts das Haus verlassen.</p>}
      <Fahrten fahrten={view.fahrten} waehle={los} />
      <Liste eintraege={view.termine.filter((t) => !view.fahrten.some((f) => f.id === t.id)).map((t) => ({ id: t.id, titel: t.titel, zeile: t.wo, href: t.href }))} />
      {tafel === "aufzug" && view.unterhalt && <p>{view.unterhalt}</p>}
    </>
  );
}
