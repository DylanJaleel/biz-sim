import { monthLabel } from "./config";
import { estateCity, estateRead, extendedCut, hatHotel, propertyValue, saleOf } from "./estate";
import { abloese, ausbauKosten, bewerber, direktionOf, fallOf, gefuehrt, HOTEL, inGruppe, hotelOrt, jahresLauf, mangelKosten, mangelOf, monatsLauf, nameAusstieg, nameSperre, normErgebnis, note, phase, rufTeile, rufZiel, saison, starteBetrieb, uebergang, uebernahmeSperre, zimmerZahl, type Betrieb } from "./hotel";
import { GRUPPE, hausRechnung, hotelGruppe } from "./hotel-gruppe";
import { AUSBAU, GAST, NAMEN, ORT_IM_HAUS, SERVICE, type AusbauId, type Gast, type Name, type OrtImHaus, type Service } from "./hotel-texte";
import { fahrtZu } from "./fahrt";
import { mnaRandom } from "./lbo";
import { MARKE } from "./marke";
import { szeneZahler } from "./szene";
import type { GameState } from "./types";
import type { Property } from "./wealth-types";

type Hotel = Property & { betrieb: Betrieb };
const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
/** Warum die Zahlen gerade von einem normalen Jahr abweichen. */
const LAGE: Partial<Record<GameState["market"]["regime"], { text: string; gut: boolean }>> = {
  boom: { text: "Die Wirtschaft brummt, es kommen rund 5 % mehr Gäste als sonst.", gut: true },
  weak: { text: "Die Wirtschaft schwächelt, es kommen rund 10 % weniger Gäste als sonst.", gut: false },
  crash: { text: "Krise: Firmen streichen Reisen, rund ein Viertel der Gäste fehlt.", gut: false },
};
const wem = (state: GameState, p: Property) => (p.owner ? (szeneZahler(state).find((z) => z.id === p.owner)?.name ?? "Holding") : "Privat");

/** Welche der modellierten Hallen und Fassaden zu diesem Haus gehört. */
export const hotelBild = (p: Pick<Property, "id" | "gebaut">): { aussen: string; halle: string } => {
  const n = [...p.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return { aussen: n % 2 ? "hotel-lamellen" : "hotel-turm", halle: n % 4 < 2 ? "hotel-lobby" : "hotel-halle" };
};
const chefView = (id: string) => {
  const d = direktionOf(id);
  return { id: d.id, name: d.name, figur: d.figur, art: d.art, text: d.text, macke: d.macke, kosten: d.kosten, ruf: d.ruf, ruhe: d.ruhe };
};
/** Zwei Stimmen, die zu dem passen, was im Haus gerade los ist. */
function stimmen(state: GameState, p: Hotel): { text: string; gut: boolean }[] {
  const b = p.betrieb;
  const r = mnaRandom(state, `stimmen|${p.id}|${state.month}`);
  const wahl = (l: string[]) => l[Math.floor(r() * l.length)]!;
  const schlecht: string[] = [];
  if (b.mangel && !b.mangel.gefunden) schlecht.push(wahl(mangelOf(b.mangel.id).hinweis));
  if (b.preis.hoch >= 20 && b.service !== "erstklassig") schlecht.push(wahl(["„Für das Geld hätte ich mehr erwartet als einen Kugelschreiber.“", "„Schön, aber nicht dieser Preis.“"]));
  if (b.service === "knapp") schlecht.push(wahl(["„Am Empfang hing ein Zettel mit einer Telefonnummer.“", "„Mein Zimmer wurde in vier Nächten einmal gemacht.“"]));
  if (p.condition <= 3) schlecht.push(wahl(["„Der Teppich hat bessere Zeiten gesehen, vor meiner Geburt.“", "„Das Bad ist sauber und sehr braun.“"]));
  if (!b.direktion) schlecht.push("„Niemand wusste, wer hier eigentlich entscheidet.“");
  const gut: string[] = [];
  const offen = b.ausbau.filter((a) => a.fertig <= state.month).map((a) => a.id);
  if (offen.includes("pool")) gut.push("„Nachts im Pool, unter uns die ganze Stadt. Wir kommen wieder.“");
  if (offen.includes("bar")) gut.push("„Wir wollten auf ein Glas in die Bar und gingen um drei.“");
  if (offen.includes("club")) gut.push("„Um sechs trainiert, um acht im Termin. So muss das sein.“");
  if (offen.includes("suiten")) gut.push("„Die Suite war größer als unsere erste Wohnung.“");
  if (b.service === "erstklassig") gut.push(wahl(["„Sie wussten noch, welche Zeitung ich lese.“", "„Mein Koffer war vor mir im Zimmer.“"]));
  if (b.direktion && direktionOf(b.direktion.id).ruf >= 6) gut.push("„Die Direktion hat uns selbst zur Tür gebracht.“");
  if (gut.length === 0) gut.push(wahl(["„Ruhig geschlafen, gut gefrühstückt. Mehr brauche ich nicht.“", "„Alles in Ordnung, gern wieder.“", "„Gute Lage, freundliche Leute.“"]));
  return [...schlecht.slice(0, 1).map((text) => ({ text, gut: false })), { text: wahl(gut), gut: true }, ...schlecht.slice(1, 2).map((text) => ({ text, gut: false }))];
}

export function hotelsView(state: GameState) {
  const alle = estateRead(state).owned.filter((p) => p.kind === "hotel");
  const mine = gefuehrt(state);
  const g = hotelGruppe(state);
  const rechnungen = mine.map(hausRechnung);
  const letzte = mine.map((p) => p.betrieb.verlauf.at(-1));
  return {
    haeuser: mine.map((p) => {
      const b = p.betrieb;
      const l = b.verlauf.at(-1);
      const jahr = b.verlauf.slice(-12);
      return {
        id: p.id,
        name: p.name,
        stadt: estateCity(p.city).name,
        bild: hotelBild(p).aussen,
        zimmer: b.zimmer,
        ruf: note(b.ruf),
        belegt: l ? l.belegt : null,
        preis: l ? l.preis : null,
        ergebnis: jahr.reduce((n, x) => n + x.ergebnis, 0),
        monate: jahr.length,
        pacht: Math.round((p.rent * 0.92 * Math.max(1, jahr.length)) / 12),
        chef: b.direktion ? direktionOf(b.direktion.id).name : null,
        offen: b.fall ? fallOf(b.fall.id).titel : !b.direktion ? "Die Direktion fehlt" : b.mangel?.gefunden ? `${mangelOf(b.mangel.id).titel}: beheben?` : null,
      };
    }),
    summe: { zimmer: mine.reduce((n, p) => n + p.betrieb.zimmer, 0), monat: letzte.reduce((n, l) => n + (l?.ergebnis ?? 0), 0), jahr: rechnungen.length },
    bereit: alle
      .filter((p) => !hatHotel(p) && !inGruppe(state, p))
      .map((p) => {
        // Probelauf auf einer Kopie: Was brächte das Haus, wenn du es ordentlich führst?
        const probe = starteBetrieb(state, structuredClone(p), "sato", false);
        return {
          id: p.id,
          name: p.name,
          stadt: estateCity(p.city).name,
          bild: hotelBild(p).aussen,
          wem: wem(state, p),
          zimmer: zimmerZahl(p),
          paechter: p.lease ? { name: p.lease.tenant, bis: monthLabel(p.lease.until) } : null,
          pacht: p.lease ? Math.round(p.rent * p.lease.share) : 0,
          selbst: jahresLauf(state, probe).ergebnis,
          abloese: abloese(p, state.month),
          uebergang: uebergang(p),
          text: hotelOrt(p.city).text,
          bewerber: bewerber(state, p.id).map(chefView),
          sperre: uebernahmeSperre(state, p),
          steuer: p.owner !== undefined && extendedCut(state, p.owner) ? `${wem(state, p)} zahlt auf Mieten bisher keine Gewerbesteuer. Mit einem eigenen Hotel fällt das für alle Häuser darin weg.` : null,
        };
      }),
    inGruppe: alle.filter((p) => inGruppe(state, p)).map((p) => ({ id: p.id, name: p.name, stadt: estateCity(p.city).name, pacht: Math.round(p.rent * (p.lease?.share ?? 0)) })),
    markt: estateRead(state)
      .offers.filter((o) => o.kind === "hotel" && o.expires >= state.month)
      .map((o) => ({ id: o.id, name: o.name, stadt: estateCity(o.city).name, preis: o.price, pacht: o.rent })),
    gruppe: g ? { id: g.id, name: g.name } : null,
    gruenden: !g && mine.length > 0 ? { ab: HOTEL.gruppeAb, haeuser: rechnungen, zahler: szeneZahler(state).filter((z) => z.id === "p" || state.holdings?.some((h) => h.id === z.id)), tage: GRUPPE.tage } : null,
    dazu: g ? rechnungen : [],
  };
}
export type HotelsView = ReturnType<typeof hotelsView>;

export function hausView(state: GameState, id: string) {
  const p = estateRead(state).owned.find((x) => x.id === id);
  if (!p || !hatHotel(p)) return null;
  const b = p.betrieb;
  const o = hotelOrt(p.city);
  const heute = jahresLauf(state, p);
  const mit = (teil: Partial<Betrieb>) => jahresLauf(state, { ...p, betrieb: { ...b, ...teil } });
  const verlauf = b.verlauf.slice(-12);
  const weg = fahrtZu(state, `hotel|${p.id}|${state.month}`, estateCity(p.city).name);
  const stufen: Record<string, { ergebnis: number; belegt: number; preis: number; ruf: string }> = {};
  for (const s of Object.keys(SERVICE) as Service[])
    for (const hoch of HOTEL.preise)
      for (const ruhig of HOTEL.preise) {
        const x: Hotel = { ...p, betrieb: { ...b, service: s, preis: { hoch, ruhig } } };
        const z = rufZiel(x, state.month);
        const l = jahresLauf(state, x, z);
        stufen[`${s}|${hoch}|${ruhig}`] = { ergebnis: l.ergebnis, belegt: Math.round(l.belegt * 100), preis: l.preis, ruf: note(z) };
      }
  const verkauf = saleOf(p, state.month);
  return {
    id: p.id,
    name: p.name,
    stadt: estateCity(p.city).name,
    wem: wem(state, p),
    bilder: hotelBild(p),
    text: o.text,
    zimmer: b.zimmer,
    ruf: note(b.ruf),
    rufZiel: note(rufZiel(p, state.month)),
    rufTeile: rufTeile(p, state.month).map((t) => ({ label: t.label, wert: Math.round(t.wert) / 10 })),
    wert: propertyValue(p, state.month),
    verkauf: verkauf.value,
    letzter: b.verlauf.at(-1) ?? null,
    lage: [
      ...(LAGE[state.market.regime] ? [LAGE[state.market.regime]!] : []),
      ...(state.month - b.seit < (b.neu ? 9 : 4) ? [{ text: `Das Haus läuft erst seit ${monthLabel(b.seit)} unter dir und ist noch nicht eingespielt.`, gut: false }] : []),
      ...(p.shock && p.shock.until >= state.month ? [{ text: `${p.shock.label}: weniger Gäste bis ${monthLabel(p.shock.until)}.`, gut: false }] : []),
      ...b.nachfrage.filter((n) => n.bis >= state.month).map((n) => ({ text: `${n.grund}: ${n.plus > 0 ? "+" : "−"}${Math.abs(n.plus)} % Gäste bis ${monthLabel(n.bis)}.`, gut: n.plus > 0 })),
    ],
    jahr: { monate: verlauf.length, ergebnis: verlauf.reduce((n, x) => n + x.ergebnis, 0), pacht: Math.round((p.rent * 0.92 * verlauf.length) / 12) },
    prognose: heute,
    norm: Math.round(normErgebnis(p)),
    saison: Array.from({ length: 12 }, (_, i) => {
      const month = state.month + i;
      const l = monatsLauf(state, p, month, { ruf: b.ruf, ruhe: true });
      return { name: MONATE[(month - 1) % 12]!, art: phase(saison(o, month)), belegt: Math.round(l.belegt * 100), ergebnis: l.ergebnis };
    }),
    vergangen: verlauf.map((x) => ({ name: monthLabel(x.month), belegt: Math.round(x.belegt * 100), ergebnis: x.ergebnis })),
    gaeste: (Object.keys(GAST) as Gast[]).map((g) => ({ name: GAST[g], teil: Math.round(o.gaeste[g] * 100) })).sort((a, c) => c.teil - a.teil),
    preis: b.preis,
    service: b.service,
    services: (Object.keys(SERVICE) as Service[]).map((s) => ({ id: s, name: SERVICE[s].name, text: SERVICE[s].text, sperre: NAMEN[b.name].service && NAMEN[b.name].service !== s ? `${NAMEN[b.name].name} verlangt mehr` : null })),
    preise: HOTEL.preise,
    stufen,
    chef: b.direktion ? { ...chefView(b.direktion.id), treue: Math.round(b.direktion.treue), seit: monthLabel(b.direktion.seit) } : null,
    bewerber: b.kandidaten.map(chefView),
    namen: (Object.keys(NAMEN) as Name[]).map((n) => ({
      id: n,
      name: n === "eigen" && state.marke ? state.marke.name : NAMEN[n].name,
      text: NAMEN[n].text,
      an: n === b.name,
      mehr: n === b.name ? 0 : mit({ name: n }).ergebnis - heute.ergebnis,
      gebuehr: NAMEN[n].gebuehr,
      jahre: NAMEN[n].jahre,
      sperre: n === b.name ? null : nameSperre(state, p, n),
      kosten: nameAusstieg(p, state.month) + (n === "eigen" ? MARKE.schild : 0),
    })),
    ausbau: (Object.keys(AUSBAU) as AusbauId[]).map((a) => {
      const da = b.ausbau.find((x) => x.id === a);
      const kosten = ausbauKosten(state, p, a);
      const mehr = da ? 0 : mit({ ausbau: [...b.ausbau, { id: a, fertig: 0 }] }).ergebnis - heute.ergebnis;
      return { id: a, name: AUSBAU[a].name, text: AUSBAU[a].text, bild: AUSBAU[a].bild, kosten, monate: AUSBAU[a].monate, mehr: Math.round(mehr), rendite: Math.round((mehr / kosten) * 1000) / 10, stand: !da ? null : da.fertig <= state.month ? "offen" : `fertig im ${monthLabel(da.fertig)}`, abRuf: AUSBAU[a].abRuf && b.ruf < AUSBAU[a].abRuf! ? note(AUSBAU[a].abRuf!) : null };
    }),
    baut: b.ausbau.some((a) => a.fertig > state.month),
    kasse: szeneZahler(state).find((z) => z.id === (p.owner ?? "p"))?.cash ?? 0,
    stimmen: stimmen(state, p),
    mangel: b.mangel?.gefunden ? { titel: mangelOf(b.mangel.id).titel, text: mangelOf(b.mangel.id).text, kosten: mangelKosten(p) } : null,
    orte: (Object.keys(ORT_IM_HAUS) as OrtImHaus[]).map((w) => ({ id: w, name: ORT_IM_HAUS[w] })),
    gesucht: b.gesucht === state.month,
    besuch: { sperre: b.besucht !== undefined && state.month - b.besucht < 3 ? `Zuletzt warst du im ${monthLabel(b.besucht)} dort. Ab ${monthLabel(b.besucht + 3)} siehst du wieder mehr.` : null, tage: HOTEL.tage.besuch + (weg.nah ? 0 : weg.days), kosten: weg.nah ? 0 : weg.cost, km: weg.km },
    fall: b.fall ? { titel: fallOf(b.fall.id).titel, text: fallOf(b.fall.id).text, grund: fallOf(b.fall.id).grund, bis: monthLabel(b.fall.bis), wahl: fallOf(b.fall.id).wahl.map((w) => ({ label: w.label, text: w.text, geld: w.w.geld ? Math.round((p.rent / 12 / HOTEL.pachtAnteil) * w.w.geld) : 0 })) } : null,
    log: b.log.map((l) => ({ wann: monthLabel(l.month), text: l.text, gut: l.gut })),
    einmal: b.einmal,
    pacht: Math.round(p.rent * 0.92),
  };
}
export type HausView = NonNullable<ReturnType<typeof hausView>>;
