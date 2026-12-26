import { ARCHITEKTEN, KLASSE, LAGE, MAENGEL, NACHBARN, NUTZUNG, VORFAELLE, ZUSAGEN, type ArchitektId, type Klasse, type Nutzung, type Zusage } from "./bau-texte";
import { abschluesse, anhoerungChance, architekt, AUSBAU, BAU, baukosten, bauRead, bauSperre, eigeneBaufirmen, heuteWert, maxEtagen, ortDef, pruefKosten, rechnung, schuld, vorfallGeld, zinsEffekt, zuschlag, type Ausbau, type Bauprojekt, type Grundstueck, type Plan, type Rechnung, type Vorverkauf } from "./bau";
import { szeneKasse, szeneZahler } from "./szene";
import type { GameState } from "./types";

// Was die Seiten „Bauprojekte“ zeigen: reine Daten, ohne Regeln.

const NUTZUNGEN = Object.keys(NUTZUNG) as Nutzung[];
const KLASSEN = Object.keys(KLASSE) as Klasse[];
const VORVERKAUF: Vorverkauf[] = [0, 30, 60];

export type Haus = Pick<Bauprojekt, "hoehe" | "etage" | "lage"> & { etagen: number; stand: number; klasse?: Klasse; architekt?: ArchitektId; nutzung?: Nutzung };
/** Welches Bild der Baustelle zum Fortschritt passt. Bis zum ersten Spatenstich zeigt die Seite den Entwurf als Zeichnung. */
export function baustelle(p: Pick<Bauprojekt, "phase" | "stand" | "etagen">): { bild: string; text: string } | null {
  if (p.phase !== "bau" && p.phase !== "fertig" && p.phase !== "verkauf") return null;
  const typ = p.etagen > 14 ? "hoch" : "flach";
  const s = p.phase === "bau" ? (p.stand ?? 0) : 1;
  const [stufe, text] = s >= 1 ? ["fertig", "Fertig"] : s >= 0.68 ? ["fassade", "Die Fassade wächst nach oben"] : s >= 0.4 ? ["kran", "Der Rohbau steht, innen beginnt der Ausbau"] : s >= 0.14 ? ["rohbau", "Etage um Etage"] : ["grube", "Die Baugrube wird ausgehoben"];
  return { bild: `bau-${typ}-${stufe}`, text };
}
const hausVon = (p: Bauprojekt): Haus => ({ hoehe: p.hoehe, etage: p.etage, lage: p.lage, etagen: p.etagen, stand: p.phase === "fertig" || p.phase === "verkauf" ? 1 : (p.stand ?? 0), klasse: p.klasse, architekt: p.architekt, nutzung: p.nutzung });

/** Beste Rechnung bei einer Etagenzahl: So siehst du, was höher bauen bringt. */
function beste(state: GameState, b: Bauprojekt, etagen: number): { gewinn: number; nutzung: Nutzung; klasse: Klasse } {
  let top: { gewinn: number; nutzung: Nutzung; klasse: Klasse } | null = null;
  for (const nutzung of NUTZUNGEN)
    for (const klasse of KLASSEN) {
      const { gewinn } = rechnung(state, b, { etagen, nutzung, klasse, architekt: "halden", vorverkauf: 0 });
      if (!top || gewinn > top.gewinn) top = { gewinn, nutzung, klasse };
    }
  return top!;
}

const PHASE: Record<Bauprojekt["phase"], string> = { land: "Grundstück", recht: "Baurecht", anhoerung: "Baurecht", entwurf: "Entwurf und Geld", bau: "Baustelle", fertig: "Eröffnung", verkauf: "Eröffnung" };
export const PHASEN = ["Grundstück", "Baurecht", "Entwurf und Geld", "Baustelle", "Eröffnung"];

function naechstes(p: Bauprojekt, month: number): { text: string; offen: boolean } {
  switch (p.phase) {
    case "land":
      return { text: "Bauantrag stellen", offen: true };
    case "recht":
      return { text: `Das Amt prüft, noch ${Math.max(1, p.bescheid! - month)} ${p.bescheid! - month <= 1 ? "Monat" : "Monate"}`, offen: false };
    case "anhoerung":
      return { text: "Die Nachbarn warten im Gemeindesaal", offen: true };
    case "entwurf":
      return { text: "Entwurf und Finanzierung wählen", offen: true };
    case "bau":
      if (p.vorfall) return { text: VORFAELLE.find((v) => v.id === p.vorfall!.id)!.titel, offen: true };
      if (p.ausbau === "offen") return { text: "Über den Ausbau entscheiden", offen: true };
      return { text: `Es wird gebaut, noch rund ${Math.max(1, Math.ceil((1 - p.stand!) * p.monate!))} Monate`, offen: false };
    case "fertig":
      return { text: "Verkaufen oder behalten", offen: true };
    case "verkauf":
      return { text: `${Math.round((1 - p.rest!) * 100)} % der Wohnungen verkauft`, offen: false };
  }
}

const platz = (g: Pick<Grundstueck, "ort" | "platz" | "lage">) => ({ stadt: ortDef(g.ort).name, platz: g.platz, lage: LAGE[g.lage].name, text: ortDef(g.ort).text });

export function bauView(state: GameState, worth: number) {
  const z = bauRead(state);
  return {
    sperre: bauSperre(state, worth),
    vermoegenFehlt: worth < BAU.ab,
    zahler: szeneZahler(state).filter((x) => !x.id.startsWith("fonds")),
    zuschlag: zuschlag(state),
    neu: z.neu,
    angebote: z.angebote.map((g) => {
      const land = Math.round(g.preis * (1 + BAU.erwerb));
      const b = { ...g, land, etagen: g.hoehe, zusagen: [] } as unknown as Bauprojekt;
      const top = beste(state, b, g.hoehe);
      return {
        id: g.id,
        ...platz(g),
        hoehe: g.hoehe,
        etage: g.etage,
        flaeche: g.hoehe * g.etage,
        preis: g.preis,
        land,
        mehr: Math.round(g.preis * 1.1 * (1 + BAU.erwerb)),
        bis: g.bis,
        begehrt: Boolean(g.begehrt),
        pruefen: pruefKosten(g),
        geprueft: Boolean(g.geprueft),
        befund: g.geprueft && g.mangel ? { titel: MAENGEL[g.mangel].titel, text: MAENGEL[g.mangel].befund, kosten: Math.round((baukosten(b, { etagen: g.hoehe, nutzung: top.nutzung, klasse: top.klasse, architekt: "halden", vorverkauf: 0 }) * MAENGEL[g.mangel].kosten * 0.5) / 10_000) * 10_000 } : null,
        gewinn: top.gewinn,
        wofuer: `${NUTZUNG[top.nutzung].name}, ${KLASSE[top.klasse].name.toLowerCase()}`,
        haus: { hoehe: g.hoehe, etage: g.etage, lage: g.lage, etagen: g.hoehe, stand: 0 } satisfies Haus,
      };
    }),
    projekte: z.projekte.map((p) => ({ id: p.id, name: p.name, ...platz(p), phase: PHASE[p.phase], ...naechstes(p, state.month), eigen: p.eigen, kredit: schuld(p), haus: hausVon(p), baustelle: baustelle(p) })),
    fertig: z.fertig.slice(0, 6).map((f) => ({ ...f, stadt: ortDef(f.ort).name, was: NUTZUNG[f.nutzung].name })),
    summe: { zahl: z.fertig.length, gewinn: z.fertig.reduce((n, f) => n + f.gewinn, 0) },
  };
}
export type BauView = ReturnType<typeof bauView>;

export const planKey = (p: { nutzung: string; klasse: string; architekt: string; vorverkauf: number; firma: boolean }): string => [p.nutzung, p.klasse, p.architekt, p.vorverkauf, p.firma ? 1 : 0].join("|");

export function projektView(state: GameState, id: string) {
  const p = bauRead(state).projekte.find((x) => x.id === id);
  if (!p) return null;
  const zahler = szeneZahler(state).find((x) => x.id === p.payer);
  const o = ortDef(p.ort);
  const kasse = szeneKasse(state, p.payer);
  const firmen = eigeneBaufirmen(state).map((s) => ({ id: s.id, name: s.name }));
  const plaene: Record<string, Rechnung> = {};
  if (p.phase === "entwurf")
    for (const nutzung of NUTZUNGEN)
      for (const klasse of KLASSEN)
        for (const a of ARCHITEKTEN)
          for (const vorverkauf of nutzung === "wohnen" ? VORVERKAUF : ([0] as Vorverkauf[]))
            for (const firma of firmen.length > 0 ? [false, true] : [false]) {
              const plan: Plan = { etagen: p.etagen, nutzung, klasse, architekt: a.id, vorverkauf, firma };
              plaene[planKey({ ...plan, firma })] = rechnung(state, p, plan);
            }
  const schaetz: Plan = { etagen: p.etagen, nutzung: "wohnen", klasse: "gehoben", architekt: "halden", vorverkauf: 0 };
  const grund = p.phase === "anhoerung" ? baukosten({ ...p, zusagen: [] }, schaetz) : 0;
  const v = p.vorfall ? VORFAELLE.find((x) => x.id === p.vorfall!.id)! : null;
  const wert = p.phase === "bau" || p.phase === "fertig" ? heuteWert(state, p) : 0;
  return {
    id: p.id,
    name: p.name,
    ...platz(p),
    phase: p.phase,
    schritt: PHASEN.indexOf(PHASE[p.phase]),
    ...naechstes(p, state.month),
    haus: hausVon(p),
    baustelle: baustelle(p),
    konto: zahler?.name ?? "Privat",
    kasse,
    eigen: p.eigen,
    land: p.land,
    bodenOffen: !p.geprueft && (p.phase === "land" || p.phase === "recht" || p.phase === "anhoerung" || p.phase === "entwurf"),
    befund: p.geprueft && p.mangel ? MAENGEL[p.mangel].titel : null,
    aufgeben: ["land", "recht", "anhoerung", "entwurf"].includes(p.phase) ? Math.round(p.land * 0.88) : null,
    antrag:
      p.phase === "land"
        ? { erlaubt: p.hoehe, max: maxEtagen(p), min: 3, dauer: BAU.recht.monate, dauerMehr: BAU.recht.anhoerung - 3, stufen: Array.from({ length: maxEtagen(p) - 2 }, (_, i) => ({ etagen: i + 3, gewinn: beste(state, p, i + 3).gewinn })) }
        : null,
    anhoerung:
      p.phase === "anhoerung"
        ? {
            etagen: p.etagen,
            erlaubt: p.hoehe,
            nachbarn: p.nachbarn!.map((n) => NACHBARN.find((x) => x.id === n)!).map((n) => ({ id: n.id, name: n.name, wer: n.wer, figur: n.figur, sagt: n.sagt, will: n.will })),
            zusagen: (Object.keys(ZUSAGEN) as Zusage[]).map((k) => ({ id: k, name: ZUSAGEN[k].name, text: ZUSAGEN[k].text, kosten: Math.round((grund * ZUSAGEN[k].kosten) / 10_000) * 10_000, wert: ZUSAGEN[k].wert, monate: ZUSAGEN[k].monate })),
            chancen: Object.fromEntries([[], ...Object.keys(ZUSAGEN).map((k) => [k]), ...Object.keys(ZUSAGEN).flatMap((a, i, l) => l.slice(i + 1).map((b) => [a, b]))].map((l) => [[...l].sort().join("+"), anhoerungChance(p, l as Zusage[], state.reputation)])),
            mehrGewinn: beste(state, p, p.etagen).gewinn - beste(state, p, p.hoehe).gewinn,
          }
        : null,
    entwurf:
      p.phase === "entwurf"
        ? {
            etagen: p.etagen,
            abgelehnt: Boolean(p.abgelehnt),
            nutzungen: NUTZUNGEN.map((k) => ({ id: k, name: NUTZUNG[k].name, text: NUTZUNG[k].text })),
            klassen: KLASSEN.map((k) => ({ id: k, name: KLASSE[k].name, text: KLASSE[k].text })),
            architekten: ARCHITEKTEN,
            vorverkauf: VORVERKAUF.map((n) => ({ id: n, name: n === 0 ? "Erst bauen, dann verkaufen" : `${n} % vorab verkaufen`, text: n === 0 ? "Volle Preise, dafür der teuerste Kredit." : `${BAU.vorabRabatt * 100} % Nachlass auf diese Wohnungen. Dafür weniger eigenes Geld und ein niedrigerer Zins. Behalten geht dann nicht mehr.` })),
            firmen,
            zusagen: p.zusagen.map((k) => ZUSAGEN[k].name),
            plaene,
            start: { ...beste(state, p, p.etagen), architekt: "halden" as ArchitektId, vorverkauf: 0 as Vorverkauf },
          }
        : null,
    bau:
      p.phase === "bau"
        ? {
            stand: p.stand!,
            rest: Math.max(1, Math.ceil((1 - p.stand!) * p.monate!)),
            plan: p.plan!,
            verbaut: p.verbaut!,
            topf: p.topf!,
            kredit: schuld(p),
            zins: p.rate!,
            guete: p.guete,
            zins100: Math.round((zinsEffekt(state, p) - 1) * 100),
            wert,
            gewinn: Math.round(wert * (1 - BAU.verkaufskosten) - p.plan! - p.land - (p.zinsen ?? 0) - ((p.plan! - p.verbaut!) * 0.5 + schuld(p)) * p.rate! * ((1 - p.stand!) * p.monate!) / 12),
            nutzung: NUTZUNG[p.nutzung!].name,
            klasse: KLASSE[p.klasse!].name,
            architekt: architekt(p.architekt!).name,
            firma: state.startups.find((s) => s.id === p.eigeneFirma)?.name ?? null,
            ausbau: p.ausbau === "offen" ? { bis: p.ausbauBis!, wahl: (Object.keys(AUSBAU) as Ausbau[]).map((k) => ({ id: k, name: AUSBAU[k].name, text: AUSBAU[k].text, geld: Math.round(p.plan! * AUSBAU[k].geld), wert: Math.round(wert * AUSBAU[k].wert) })) } : null,
            vorfall: v ? { titel: v.titel, text: v.text, grund: v.grund, bis: p.vorfall!.bis, wahl: v.wahl.map((f) => ({ label: f.label, text: f.text, geld: vorfallGeld(p, f), monate: f.monate ?? 0, wert: Math.round(wert * (f.wert ?? 0)), guete: f.guete ?? 0, risiko: f.risiko ?? 0, aussteigen: f.aussteigen ? Math.round((p.eigen + p.kredit!) * f.aussteigen - p.kredit! - p.zinsen!) : null })) } : null,
          }
        : null,
    fertig: p.phase === "fertig" ? { wert, kredit: schuld(p), zins: p.rate!, monat: Math.round((schuld(p) * p.rate!) / 12), guete: p.guete, wege: abschluesse(state, p), namen: [`${p.platz} Eins`, `Haus ${p.platz}`, ...(state.marke ? [`${state.marke.name} ${o.name}`] : [])] } : null,
    verkauf: p.phase === "verkauf" ? { rest: p.rest!, erloes: p.erloes!, kredit: schuld(p), bekommen: p.topf ?? 0 } : null,
    log: p.log,
  };
}
export type ProjektView = NonNullable<ReturnType<typeof projektView>>;
