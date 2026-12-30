import { lackFrei } from "./game/fuhrpark";
import { lacke, lackKosten, lackVon, wagenBild, mitLack } from "./game/lack";
import { monthLabel } from "./game/config";
import { payerCash, payerChoices } from "./game/consumption";
import { freiePlaetze, FUHRPARK, kontaktSperre, parkplaetze, seltenSperre, umstellbar, vermietbar, wagenKontakt } from "./game/fuhrpark";
import { holdingsOf } from "./game/tax";
import { garageOf, resaleValue, rideOf, VEHICLES, vehicleOf, type VehicleDef } from "./game/travel";
import type { GameState } from "./game/types";
import { ANLASS, HALLE_MIETE, istWeg, klasseVon, passungen, PLATZ, plaetzeIn, SERVICE, serviceFaellig, serviceKosten, standVon, stehtIn, ueberfuehrung, WERT, zuhause } from "./game/wagen-regeln";

// Was die Fuhrpark-Seite zeigt: nur fertige Werte, damit die Seite im Browser keine Regeln lädt.

const namen = (xs: (keyof typeof ANLASS)[]) => xs.map((a) => ANLASS[a].name);

/** Was dich der Wagen im Jahr wirklich kostet: Unterhalt, Service und was er an Wert verliert oder gewinnt. */
export function imJahr(state: GameState, v: VehicleDef): { unterhalt: number; service: number; wert: number; summe: number } {
  const wert = Math.round(resaleValue(state, v) * WERT[klasseVon(v)].jahr);
  const halle = v.kind === "car" && stehtIn(state, v.id) === "halle" ? HALLE_MIETE : 0;
  const unterhalt = (v.upkeep + halle) * 12;
  const service = v.price > 0 ? serviceKosten(v.price) : 0;
  return { unterhalt, service, wert, summe: unterhalt + service - wert };
}

export function fuhrparkView(state: GameState) {
  const f = state.fuhrpark;
  const hier = zuhause(state);
  const wahl = rideOf(state);
  const fahrer = state.garage.includes("fahrer");
  const orte = parkplaetze(state).map((id) => ({ id, name: PLATZ[id].name, ort: PLATZ[id].ort, frei: freiePlaetze(state, id) }));
  const wagen = garageOf(state)
    .filter((v) => v.kind === "car")
    .map((v) => {
      const s = standVon(state, v.id);
      const wo = stehtIn(state, v.id);
      const p = passungen(v.id);
      const wer = s?.team ? state.team.find((m) => m.id === s.team)?.name : undefined;
      return {
        id: v.id,
        name: v.name,
        text: v.text,
        bild: wagenBild(state, v),
        feld: mitLack(state, v.id),
        lack: lackVon(state, v.id),
        lacke: lacke(v.id),
        lackKosten: lackFrei(state, v.id) ? 0 : lackKosten(v.price),
        wert: resaleValue(state, v),
        trend: WERT[klasseVon(v)].name,
        steigt: WERT[klasseVon(v)].jahr > 0,
        km: s?.km ?? 14_000,
        jahr: imJahr(state, v),
        gut: namen(p.gut),
        schlecht: namen(p.schlecht),
        wo: wer ? `Bei ${wer}` : PLATZ[wo].name,
        ort: wo,
        /** Was der Hänger zu jedem deiner Orte kostet. */
        wege: orte.map((o) => ({ id: o.id, kosten: o.id === wo ? 0 : ueberfuehrung(state, v.id, o.id) })),
        team: s?.team ?? null,
        fond: v.fond === true,
        wahl: wahl?.car.id === v.id ? (wahl.driven ? ("fahrer" as const) : ("selbst" as const)) : null,
        service: {
          faellig: serviceFaellig(state, v.id),
          kosten: serviceKosten(v.price),
          naechster: s ? monthLabel(s.service + SERVICE.monate) : null,
        },
      };
    });
  const flieger = garageOf(state)
    .filter(vermietbar)
    .map((v) => {
      const w = istWeg(state, v.id);
      return {
        id: v.id,
        name: v.name,
        bild: v.image,
        wert: resaleValue(state, v),
        unterhalt: v.upkeep,
        an: f?.vermieten.includes(v.id) ?? false,
        verdient: f?.verdient[v.id] ?? 0,
        spanne: FUHRPARK.miete.monat.map((x) => Math.round((v.upkeep * x) / 1_000) * 1_000) as [number, number],
        weg: w ? { wer: w.wer, ertrag: w.ertrag, absage: Math.round(w.ertrag * FUHRPARK.miete.absage), bis: monthLabel(w.bis) } : null,
      };
    });
  const auk = f?.auktion && f.auktion.month === state.month ? f.auktion : undefined;
  const a = auk && vehicleOf(auk.id);
  const kontakt = wagenKontakt(state);
  const zahler = [{ id: "p", name: "Privat", cash: state.cash }, ...holdingsOf(state).map((h) => ({ id: h.id, name: h.name, cash: Math.round(h.cash) }))];
  return {
    wagen,
    flieger,
    fahrer,
    kuemmert: fahrer ? "Dein Fahrer" : state.assistenz ? "Deine Assistenz" : null,
    platz: { name: PLATZ[hier].name, frei: freiePlaetze(state, hier), zahl: plaetzeIn(state, hier) },
    // Zuerst, wo du wohnst, dann wo etwas steht, die leeren Orte zuletzt.
    orte: orte.map((o) => {
      const fehlen = o.id === "halle" ? [] : umstellbar(state, o.id);
      return {
        ...o,
        frei: Number.isFinite(o.frei) ? o.frei : null,
        hier: o.id === hier,
        wagen: wagen.filter((w) => w.team === null && w.ort === o.id).map((w) => ({ id: w.id, name: w.name, bild: w.bild, feld: w.feld })),
        /** Alle übrigen Wagen in einem Zug hierher: wie viele, was es kostet, was dagegen spricht. */
        alle:
          fehlen.length < 2
            ? null
            : { zahl: fehlen.length, kosten: fehlen.reduce((n, id) => n + ueberfuehrung(state, id, o.id), 0), sperre: o.frei < fehlen.length ? `Platz für ${o.frei} weitere` : null },
      };
    }).sort((a, b) => Number(b.hier) - Number(a.hier) || Number(b.wagen.length > 0) - Number(a.wagen.length > 0)),
    konto: state.cash,
    halle: HALLE_MIETE,
    team: state.team.map((m) => ({ id: m.id, name: m.name, hat: wagen.some((w) => w.team === m.id) })),
    ankunft: (f?.ankunft ?? []).map((x) => ({ ...x, wann: monthLabel(x.month) })),
    auktion:
      a && auk
        ? { name: a.name, bild: a.image, schaetz: auk.schaetz, gebote: FUHRPARK.auktion.gebote.map((g) => Math.round(auk.schaetz * g)), gebuehr: FUHRPARK.auktion.gebuehr, zahler }
        : null,
    bestellt: (f?.bestellt ?? []).map((b) => {
      const v = vehicleOf(b.id)!;
      const rest = v.price - b.anzahlung;
      return { id: b.id, name: v.name, bereit: b.bereit === true, da: monthLabel(b.da), rest, reicht: payerCash(state, b.payer) >= rest, bis: monthLabel(b.da + FUHRPARK.abholen) };
    }),
    selten: VEHICLES.filter((v) => v.kind === "car" && klasseVon(v) === "selten" && !state.garage.includes(v.id)).map((v) => ({
      id: v.id,
      sperre: seltenSperre(state, v),
      bestellt: (f?.bestellt ?? []).some((b) => b.id === v.id),
      anzahlung: Math.round(v.price * FUHRPARK.anzahlung),
      zahler: payerChoices(state, Math.round(v.price * FUHRPARK.anzahlung), "car").map((p) => ({ ...p, note: "Der Rest wird fällig, wenn du ihn abholst." })),
      kontakt: kontakt && !kontaktSperre(state) ? { name: kontakt.name, preis: Math.round(v.price * FUHRPARK.kontakt.aufschlag), zahler: payerChoices(state, Math.round(v.price * FUHRPARK.kontakt.aufschlag), "car") } : null,
      kontaktSperre: kontaktSperre(state),
    })),
  };
}
export type FuhrparkView = ReturnType<typeof fuhrparkView>;
