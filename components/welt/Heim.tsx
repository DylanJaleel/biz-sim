"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MonthOutlook } from "@/lib/game/month-view";
import type { MonthReport } from "@/lib/game/types";
import { HEIM_FOV, HEIM_LAT, LAPTOP, RAEUME, RAUM_IDS, raumBasis, type Ding, type RaumId } from "@/lib/heim";
import { aufEcken, Rundblick } from "@/lib/rundblick";
import { ReportDialog } from "@/components/shell/CloseMonth";

// Dein Zuhause: du siehst dich um, gehst von Raum zu Raum und nimmst Dinge in die Hand.
// Das bisherige Spiel lebt im Laptop: ein Klick fährt hinein, „Laptop zuklappen“ wieder heraus.

export interface HeimView {
  monat: string;
  frei: string;
  /** Vier Werte für den Bildschirm des Laptops. */
  zahlen: { name: string; wert: string; ton?: "pos" | "neg" }[];
  morgen: string;
  schlagzeile: string;
  zeitung?: string;
  termine: { id: string; titel: string; wo: string; href: string }[];
  momente: { id: string; title: string; label: string; href: string }[];
  unterhalt?: string;
}

type Tafel = "zeitung" | "handy" | "mappe" | "aufzug" | "plan";

const SCHIRM = { w: 640, h: 412 };
const NAH = { ...LAPTOP.mitte, fov: 13 };
const ruhig = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Heim({ view, start, bericht, ausblick }: { view: HeimView; start: RaumId; bericht?: MonthReport; ausblick: MonthOutlook }) {
  const router = useRouter();
  const [raum, setRaum] = useState<RaumId>(start);
  const [tafel, setTafel] = useState<Tafel | null>(null);
  const [zeigBericht, setZeigBericht] = useState(false);
  const [blende, setBlende] = useState(false);
  const [bereit, setBereit] = useState(false);
  const [flach, setFlach] = useState(false);
  const flaeche = useRef<HTMLDivElement>(null);
  const pins = useRef(new Map<string, HTMLButtonElement>());
  const schirm = useRef<HTMLButtonElement>(null);
  const blick = useRef<Rundblick | null>(null);
  // Wer aus dem Laptop kommt, sieht zuerst den Bildschirm und dann das Zimmer.
  const ausLaptop = useRef(start === "arbeiten");
  const warte = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Die Kopfleiste zeigt hier nur Monat und Zahlen. Next hält Seiten im Hintergrund, deshalb über das Dokument statt :has().
  useLayoutEffect(() => {
    document.documentElement.dataset.heim = "";
    return () => {
      delete document.documentElement.dataset.heim;
    };
  }, []);

  useEffect(() => {
    const box = flaeche.current;
    if (!box) return;
    const canvas = document.createElement("canvas");
    box.append(canvas);
    const vonLaptop = raum === "arbeiten" && ausLaptop.current && !ruhig();
    ausLaptop.current = false;
    const setze = (r: Rundblick) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      for (const [name, knopf] of pins.current) {
        const d = RAEUME[raum].dinge.find((x) => x.name === name);
        const p = d && r.ort(d.lon, d.lat);
        const weg = !p || p[0] < 40 || p[0] > w - 40 || p[1] < 80 || p[1] > h - 60;
        knopf.style.visibility = weg ? "hidden" : "";
        if (p && !weg) knopf.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -100%)`;
      }
      const s = schirm.current;
      if (!s) return;
      const e = LAPTOP.ecken.map(([lon, lat]) => r.ort(lon, lat));
      const [a, b, c, d] = e;
      s.style.visibility = a && b && c && d ? "" : "hidden";
      if (a && b && c && d) s.style.transform = aufEcken(SCHIRM.w, SCHIRM.h, [a, b, c, d]);
    };
    const r = Rundblick.an(canvas, {
      basis: raumBasis(raum),
      start: vonLaptop ? NAH : RAEUME[raum].start,
      lat: HEIM_LAT,
      maxFov: HEIM_FOV + 6,
      ruhig: ruhig(),
      nach: setze,
      bereit: () => {
        setBereit(true);
        setBlende(false);
        if (vonLaptop) r?.zu(RAEUME.arbeiten.start, 0.05);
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
  }, [raum]);

  const geh = useCallback(
    (ziel: RaumId) => {
      setTafel(null);
      if (ziel === raum) return;
      const tuer = RAEUME[raum].dinge.find((d) => "geh" in d.griff && d.griff.geh === ziel);
      if (tuer) blick.current?.zu({ lon: tuer.lon, lat: tuer.lat, fov: 38 }, 0.09);
      setBlende(true);
      clearTimeout(warte.current);
      warte.current = setTimeout(() => setRaum(ziel), ruhig() || !tuer ? 0 : 420);
    },
    [raum],
  );

  const oeffneLaptop = useCallback(() => {
    ausLaptop.current = true;
    if (raum !== "arbeiten") return router.push("/");
    blick.current?.zu(NAH, 0.12);
    warte.current = setTimeout(() => router.push("/"), ruhig() ? 0 : 520);
  }, [raum, router]);

  const nimm = (d: Ding) => {
    if ("geh" in d.griff) return geh(d.griff.geh);
    if ("href" in d.griff) return router.push(d.griff.href);
    if (d.griff.nimm === "bericht") return setZeigBericht(true);
    blick.current?.zu({ lon: d.lon, lat: d.lat, fov: 46 });
    setTafel(d.griff.nimm);
  };

  const zurueck = () => {
    setTafel(null);
    blick.current?.zu(RAEUME[raum].start);
  };

  const zahl = (d: Ding) => ("nimm" in d.griff ? (d.griff.nimm === "handy" ? view.momente.length : d.griff.nimm === "mappe" ? view.termine.length : 0) : 0);
  const dinge = RAEUME[raum].dinge.filter((d) => bericht || !("nimm" in d.griff) || d.griff.nimm !== "bericht");

  return (
    <div
      className={flach ? "heim heim--flach" : "heim"}
      onKeyDown={(e) => {
        if (e.key === "Escape" && tafel) zurueck();
      }}
    >
      <h1 className="sr-only">
        Dein Zuhause, {RAEUME[raum].name}. {view.monat}
      </h1>
      <div
        ref={flaeche}
        className="heim__blick"
        role="application"
        tabIndex={0}
        aria-label={`Rundblick ${RAEUME[raum].name}. Ziehen oder Pfeiltasten zum Umsehen.`}
        style={flach ? { backgroundImage: `url(${raumBasis(raum)}v.webp)` } : undefined}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") blick.current?.dreh(-18);
          else if (e.key === "ArrowRight") blick.current?.dreh(18);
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
        {raum === "arbeiten" && (
          <button ref={schirm} type="button" className="heim-lap" style={flach ? undefined : { width: SCHIRM.w, height: SCHIRM.h }} onClick={oeffneLaptop}>
            <span className="heim-lap__zahlen">
              {view.zahlen.map((z) => (
                <span key={z.name}>
                  <small>{z.name}</small>
                  <b className={z.ton}>{z.wert}</b>
                </span>
              ))}
            </span>
            <span className="heim-lap__fuss">Laptop öffnen</span>
          </button>
        )}
        {dinge.map((d) => (
          <button
            key={`${raum}-${d.name}`}
            type="button"
            className={"geh" in d.griff ? "pin pin--tuer" : "pin"}
            ref={(el) => {
              if (el) pins.current.set(d.name, el);
              else pins.current.delete(d.name);
            }}
            onClick={() => nimm(d)}
          >
            {d.name}
            {zahl(d) > 0 && <span className="pin__zahl">{zahl(d)}</span>}
          </button>
        ))}
      </div>
      <div className={blende ? "heim__blende is-an" : "heim__blende"} aria-hidden="true" />

      {raum === "schlafen" && !tafel && (
        <section className="heim__morgen">
          <h2>Guten Morgen</h2>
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

      <nav className="heim__wege" aria-label="Räume">
        <button type="button" onClick={() => setTafel(tafel === "plan" ? null : "plan")} aria-expanded={tafel === "plan"}>
          Grundriss
        </button>
        {RAUM_IDS.map((r) => (
          <button key={r} type="button" aria-current={r === raum ? "true" : undefined} onClick={() => geh(r)}>
            {RAEUME[r].name}
          </button>
        ))}
      </nav>

      {tafel === "plan" && (
        <div className="heim__plan">
          <div className="heim__grundriss">
            {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized WebP */}
            <img src="/heim/grundriss.webp" alt="Dein Penthouse von oben" />
            {RAUM_IDS.map((r) => {
              const [left, top, width, height] = RAEUME[r].plan;
              return (
                <button key={r} type="button" aria-current={r === raum ? "true" : undefined} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }} onClick={() => geh(r)}>
                  <span>{RAEUME[r].name}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="btn" onClick={() => setTafel(null)}>
            Schließen
          </button>
        </div>
      )}

      {tafel && tafel !== "plan" && (
        <section className="welt-tafel zettel" aria-live="polite">
          <Inhalt tafel={tafel} view={view} />
          <div className="welt-tafel__tun">
            <button type="button" className="btn btn--sm" onClick={zurueck}>
              Weglegen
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

function Inhalt({ tafel, view }: { tafel: Exclude<Tafel, "plan">; view: HeimView }) {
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
      <small>{tafel === "aufzug" ? "Aufzug nach unten" : `Terminmappe · ${view.frei}`}</small>
      <h2>{tafel === "aufzug" ? "Wohin fährst du?" : "Diesen Monat vor Ort"}</h2>
      {view.termine.length === 0 && <p>Diesen Monat musst du für nichts das Haus verlassen.</p>}
      <Liste eintraege={[...view.termine.map((t) => ({ id: t.id, titel: t.titel, zeile: t.wo, href: t.href })), ...(tafel === "aufzug" ? [{ id: "garage", titel: "In die Garage", zeile: view.unterhalt ?? "Deine Wagen, Fahrer und Jet", href: "/fuhrpark" }] : [])]} />
    </>
  );
}
