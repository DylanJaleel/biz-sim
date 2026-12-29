import { LACK } from "./lack";
import { PLATZ } from "./wagen-regeln";
import { ZUG } from "./maulwurf-texte";
import { RAEUME, type RaumExtra } from "./villa-texte";
import { AUSBAU, type Ausbau } from "./bau";
import { AUSBAU as HOTEL_AUSBAU, NAMEN, ORT_IM_HAUS, SERVICE, type AusbauId, type Name as HotelName, type OrtImHaus, type Service } from "./hotel-texte";
import { ARCHITEKTEN, KLASSE, NUTZUNG, ZUSAGEN, type ArchitektId, type Klasse, type Nutzung, type Zusage } from "./bau-texte";
import { GIPFEL } from "./gipfel-texte";
import { PE } from "./pe";
import { CHEFS, MONDE } from "./mond-texte";
import { markeGueltig } from "./marke";
import type { KreisAction } from "./kreise";
import type { AktivistWahl } from "./notiert";
import { GEHALT_MAX, STILE } from "./privat-regeln";
import { KLAUSELN, NACHFRAGEN } from "./urkunde-regeln";
import type { PressAction } from "./press";
import { LAENDER } from "./standort-regeln";
import type { StandortAction } from "./standorte";
import type { ResultsAction } from "./results";
import type { Topic } from "./results-texts";
import { DD_MODULES, type DdModule } from "./mna-config";
import { PREP_MONTHS } from "./venture-config";
import type { RundeAction } from "./runde";
import type { KiAction } from "./ki";
import { GEBIET_IDS } from "./ki-texte";
import type { NachtAction } from "./nachtboerse";
import { MENUS, wineOf, type HomeAction, type MenuId, type WineId } from "./home-life";
import { type BuyItem, type LifestyleAction, type SellItem } from "./lifestyle";
import { ROUTEN, type ToernAction } from "./toern";
import type { GrossreiseAction } from "./grossreise";
import type { SzeneAction } from "./szene";
import type { TalentAction } from "./talente";
import { HAEUSER, moebelOf, type HausId } from "./wohnen";
import type { WealthAction } from "./wealth-types";
import type { ThesenArt } from "./boerse";
import type { DepotAction } from "./depotbank";
import type { ScoutBudget, TagWahl } from "./scout";
import type { AuftragGroesse, AuftragTempo } from "./suchauftrag";
import type { StakeAction } from "./stakes";
import type { ConsortiumAction } from "./consortium";
import type { GrayAction } from "./grauzone";
import type { MomentAction } from "./moments";
import type {
  AssetId,
  BuyerFocus,
  CovenantId,
  ExitChoice,
  FundMove,
  GameAction,
  GigApproach,
  GrowthLeverId,
  GvVote,
  LeverId,
  MandateLever,
  MandateMove,
  AddonArt,
  AddonSize,
  ProcessKind,
  RoundTake,
  SeatId,
  Ausblick,
  HypeWahl,
  VorstandArt,
  VentureRoundMove,
  RoundAmbition,
  TeamRole,
  Vote,
} from "./types";

// Server actions receive whatever the browser sends. This turns it into a
// GameAction or nothing; the engine then checks the game rules.

const SEATS: readonly SeatId[] = ["ceo", "cto", "vc", "indep", "angel"];
const VOTES: readonly Vote[] = ["go", "conditions", "no"];
const TAKES: readonly RoundTake[] = ["none", "half", "prorata", "lead", "syndicate"];
const EXIT_CHOICES: readonly ExitChoice[] = ["accept", "negotiate", "reject"];
const ROLES: readonly TeamRole[] = ["operating"];
const GV_VOTES: readonly GvVote[] = ["go", "no"];
type TaxMove = Extract<GameAction, { type: "tax" }>["move"];
const TAX_MOVES: readonly TaxMove[] = ["file", "fileAdvisor", "pay", "reduce", "advisor", "dismiss", "moveCH", "moveAE"];
const ASSET_IDS: readonly AssetId[] = ["tagesgeld", "anleihen", "dividenden", "tech"];
const COVENANT_IDS: readonly CovenantId[] = [
  ...(["budget", "stagegate", "pilot", "second", "kpi", "veto"] as const),
  ...([
    "kreditdeckel",
    "tranchen",
    "geldgeberkennzahl",
    "stellenplan",
    "testphase",
    "vertretung",
    "testmarkt",
    "meilenstein",
    "projektdeckel",
    "mindestkasse",
    "haelfte",
    "quartal",
  ] as const),
  ...([
    "stufen",
    "garantien",
    "schluesselkunden",
    "testkunden",
    "zweiterweg",
    "margenboden",
    "zustimmungskatalog",
    "zielstufen",
    "monatsbericht",
    "krisenbudget",
    "ersatzquelle",
    "krisenstab",
  ] as const),
];

const MANDATE_MOVES: readonly MandateMove[] = ["accept", "decline", "comps", "launch", "accept_bid", "final", "negotiate", "teaser", "round"];
const MANDATE_LEVERS: readonly MandateLever[] = ["bnf", "exclusive", "earnout", "batna"];
const BUYER_FOCUS: readonly BuyerFocus[] = ["strategic", "financial", "mixed"];
const PROCESSES: readonly ProcessKind[] = ["exclusive", "auction"];
const LEVER_IDS: readonly LeverId[] = ["interim", "costs", "pricing", "workingCapital", "refinance", "ausbau", "kunden"];
const GROWTH_LEVER_IDS: readonly GrowthLeverId[] = ["sales", "international", "launch", "hire", "acquihire"];

/** A share between 0 and max, or null. */
function share(value: unknown, max: number): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 1000) / 1000 : null;
}

function modules(value: unknown): DdModule[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 4) return null;
  return value.every((v) => DD_MODULES.includes(v as DdModule)) ? [...new Set(value as DdModule[])] : null;
}

function id(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 64 && /^[\w-]+$/.test(value);
}

export function parseAction(input: unknown): GameAction | null {
  if (typeof input !== "object" || input === null) return null;
  const a = input as Record<string, unknown>;
  switch (a.type) {
    case "invest":
      if (!id(a.startupId)) return null;
      if (a.payer !== undefined && !id(a.payer)) return null;
      return { type: "invest", startupId: a.startupId, ...(a.size === "half" ? { size: "half" as const } : {}), ...(a.payer !== undefined ? { payer: a.payer as string } : {}) };
    case "dd":
    case "decline":
    case "founderCall":
      return id(a.startupId) ? { type: a.type, startupId: a.startupId } : null;
    case "anteile":
      return id(a.startupId) && id(a.holderId) && typeof a.pct === "number" && a.pct > 0 && a.pct <= 100
        ? { type: "anteile", startupId: a.startupId, holderId: a.holderId, pct: a.pct, raten: a.raten === true, ...(id(a.payer) ? { payer: a.payer } : {}) }
        : null;
    case "kauf":
      if (!id(a.exitId)) return null;
      if (a.move === "waehlen") return id(a.kaeufer) ? { type: "kauf", exitId: a.exitId, move: "waehlen", kaeufer: a.kaeufer } : null;
      if (a.move === "hebel")
        return a.hebel === "preis" || a.hebel === "sofort" || a.hebel === "behalten" || a.hebel === "jobs" ? { type: "kauf", exitId: a.exitId, move: "hebel", hebel: a.hebel, ...(a.vorOrt === true ? { vorOrt: true } : {}) } : null;
      return a.move === "pruefung" && Array.isArray(a.offen) && a.offen.length <= 5 && a.offen.every(id) ? { type: "kauf", exitId: a.exitId, move: "pruefung", offen: a.offen as string[] } : null;
    case "abfinden":
      return id(a.startupId) && (a.wie === "knapp" || a.wie === "fair") ? { type: "abfinden", startupId: a.startupId, wie: a.wie, ...(id(a.payer) ? { payer: a.payer } : {}) } : null;
    case "round":
      if (a.payer !== undefined && !id(a.payer)) return null;
      return id(a.roundId) && TAKES.includes(a.take as RoundTake) && GV_VOTES.includes(a.vote as GvVote)
        ? { type: "round", roundId: a.roundId, take: a.take as RoundTake, vote: a.vote as GvVote, ...(a.vorOrt === true ? { vorOrt: true } : {}), ...(a.payer !== undefined ? { payer: a.payer as string } : {}) }
        : null;
    case "gig": {
      if (!id(a.gigId)) return null;
      if (a.travel !== undefined && !id(a.travel)) return null;
      if (a.approach !== undefined && !["safe", "thorough", "bold"].includes(a.approach as string)) return null;
      const zuege = (v: unknown) => v === undefined || (Array.isArray(v) && v.length <= 30 && v.every((z) => typeof z === "number" && Number.isFinite(z)));
      if (!zuege(a.zuege) || !zuege(a.unterwegs) || (a.mit !== undefined && typeof a.mit !== "string")) return null;
      if (a.dazu !== undefined && !(Array.isArray(a.dazu) && a.dazu.length <= 11 && a.dazu.every((x) => id(x)))) return null;
      if (a.kolonne !== undefined && a.kolonne !== 3 && a.kolonne !== 5) return null;
      if (a.wagen !== undefined && !(Array.isArray(a.wagen) && a.wagen.length <= 20 && a.wagen.every((x) => id(x)))) return null;
      return {
        type: "gig",
        gigId: a.gigId,
        ...(a.zuege !== undefined ? { zuege: a.zuege as number[] } : {}),
        ...(a.unterwegs !== undefined ? { unterwegs: a.unterwegs as number[] } : {}),
        ...(typeof a.mit === "string" ? { mit: a.mit } : {}),
        ...(a.dazu !== undefined ? { dazu: a.dazu as string[] } : {}),
        ...(a.wagen !== undefined ? { wagen: a.wagen as string[] } : {}),
        ...(a.kolonne !== undefined ? { kolonne: a.kolonne as 3 } : {}),
        ...(a.travel !== undefined ? { travel: a.travel as string } : {}),
        ...(a.approach !== undefined ? { approach: a.approach as GigApproach } : {}),
      };
    }
    case "buyVehicle":
      if (!id(a.vehicleId)) return null;
      if (a.payer !== undefined && !id(a.payer)) return null;
      return { type: "buyVehicle", vehicleId: a.vehicleId, ...(a.payer !== undefined ? { payer: a.payer as string } : {}) };
    case "sellVehicle":
      return id(a.vehicleId) ? { type: a.type, vehicleId: a.vehicleId } : null;
    case "chooseRide":
      return id(a.vehicleId) && typeof a.driven === "boolean" ? { type: "chooseRide", vehicleId: a.vehicleId, driven: a.driven, ...(a.einmal === true ? { einmal: true } : {}) } : null;
    case "trade": {
      const amount = Number(a.amount);
      if (!ASSET_IDS.includes(a.assetId as AssetId) || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 50_000_000) return null;
      return { type: "trade", assetId: a.assetId as AssetId, amount: Math.round(amount) };
    }
    case "exit":
      return id(a.exitId) && EXIT_CHOICES.includes(a.choice as ExitChoice) ? { type: "exit", exitId: a.exitId, choice: a.choice as ExitChoice, ...(a.vorOrt === true ? { vorOrt: true } : {}) } : null;
    case "moveOffice": {
      const level = Number(a.level);
      return Number.isInteger(level) && level >= 0 && level <= 4 ? { type: "moveOffice", level } : null;
    }
    case "joinCorporate":
      return typeof a.accept === "boolean" ? { type: "joinCorporate", accept: a.accept } : null;
    case "diligence": {
      if (!id(a.startupId)) return null;
      if (a.restart === true) return { type: "diligence", startupId: a.startupId, restart: true };
      const picks = Array.isArray(a.picks) && a.picks.length <= 12 && a.picks.every((p) => typeof p === "string" && p.length <= 20) ? (a.picks as string[]) : null;
      return picks ? { type: "diligence", startupId: a.startupId, picks, ...(a.vorOrt === true ? { vorOrt: true } : {}) } : null;
    }
    case "takeover": {
      if (!id(a.startupId) || !["offer", "accept", "leave"].includes(a.move as string)) return null;
      const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined);
      return {
        type: "takeover",
        startupId: a.startupId,
        move: a.move as "offer" | "accept" | "leave",
        price: num(a.price, 0, 10_000_000_000),
        vendor: num(a.vendor, 0, 1),
        earnout: num(a.earnout, 0, 1),
        pledge: a.pledge === true,
        ...(a.warranty === true ? { warranty: true } : {}),
      };
    }
    case "corporateResign":
      return id(a.startupId) ? { type: "corporateResign", startupId: a.startupId } : null;
    case "buyout":
      if (a.payer !== undefined && !id(a.payer)) return null;
      return id(a.startupId) && typeof a.leverage === "boolean" ? { type: "buyout", startupId: a.startupId, leverage: a.leverage, ...(a.payer !== undefined ? { payer: a.payer as string } : {}) } : null;
    case "hire":
      return ROLES.includes(a.role as TeamRole) && id(a.profile) ? { type: "hire", role: a.role as TeamRole, profile: a.profile } : null;
    case "fire":
      return id(a.memberId) ? { type: "fire", memberId: a.memberId } : null;
    case "assign":
      if (!id(a.memberId)) return null;
      if (a.startupId === null) {
        if (a.from !== undefined && !id(a.from)) return null;
        return { type: "assign", memberId: a.memberId, startupId: null, ...(a.from !== undefined ? { from: a.from as string } : {}) };
      }
      return id(a.startupId) ? { type: "assign", memberId: a.memberId, startupId: a.startupId } : null;
    case "stelle":
      return id(a.memberId) && (a.stelle === null || oneOf(["holding", "startup", "mittelstand", "plattform"] as const, a.stelle)) ? { type: "stelle", memberId: a.memberId, stelle: a.stelle as "holding" | "startup" | "mittelstand" | "plattform" | null } : null;
    case "tax":
      return TAX_MOVES.includes(a.move as TaxMove) ? { type: "tax", move: a.move as TaxMove } : null;
    case "holding": {
      if (a.move === "found") {
        if (a.variant === undefined) return { type: "holding", move: "found" };
        return a.variant === "family" || a.variant === "lu" ? { type: "holding", move: "found", variant: a.variant } : null;
      }
      if (!id(a.holdingId)) return null;
      if (a.move === "buyer" || a.move === "family" || a.move === "attach" || a.move === "substance") return { type: "holding", move: a.move, holdingId: a.holdingId };
      if (a.move === "assign") return id(a.startupId) ? { type: "holding", move: "assign", holdingId: a.holdingId, startupId: a.startupId } : null;
      if (a.move === "trade") {
        const amount = Number(a.amount);
        if (!ASSET_IDS.includes(a.assetId as AssetId) || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 500_000_000) return null;
        return { type: "holding", move: "trade", holdingId: a.holdingId, assetId: a.assetId as AssetId, amount: Math.round(amount) };
      }
      if (a.move !== "deposit" && a.move !== "distribute" && a.move !== "transfer") return null;
      const amount = Number(a.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 500_000_000) return null;
      if (a.move === "transfer") return id(a.toId) ? { type: "holding", move: "transfer", holdingId: a.holdingId, toId: a.toId, amount: Math.round(amount) } : null;
      return { type: "holding", move: a.move, holdingId: a.holdingId, amount: Math.round(amount) };
    }
    case "foundFamilyOffice":
    case "holdco":
    case "raiseFund":
    case "seenTrophies":
      return { type: a.type };
    case "buyShares":
      if (a.payer !== undefined && !id(a.payer)) return null;
      return id(a.offerId) ? { type: "buyShares", offerId: a.offerId, ...(a.payer !== undefined ? { payer: a.payer as string } : {}) } : null;
    case "meetContact":
      return id(a.contactId) ? { type: "meetContact", contactId: a.contactId } : null;
    case "introContact":
      return id(a.contactId) && id(a.startupId) ? { type: "introContact", contactId: a.contactId, startupId: a.startupId } : null;
    case "kreis":
      return parseKreis(a);
    case "favor":
      return id(a.favorId) && typeof a.accept === "boolean" ? { type: "favor", favorId: a.favorId, accept: a.accept } : null;
    case "event":
      if (!id(a.eventId) || (a.move !== "accept" && a.move !== "decline")) return null;
      if (a.talk !== undefined && typeof a.talk !== "boolean") return null;
      return { type: "event", eventId: a.eventId, move: a.move, ...(a.talk !== undefined ? { talk: a.talk } : {}) };
    case "specialist":
      if (!id(a.contactId) || (a.targetId !== undefined && !id(a.targetId))) return null;
      return { type: "specialist", contactId: a.contactId, ...(a.targetId !== undefined ? { targetId: a.targetId } : {}) };
    case "contactHint":
      return id(a.contactId) && id(a.itemId) ? { type: "contactHint", contactId: a.contactId, itemId: a.itemId } : null;
    case "question":
      return id(a.itemId) && id(a.questionId) ? { type: "question", itemId: a.itemId, questionId: a.questionId } : null;
    case "cfo":
      return id(a.itemId) ? { type: "cfo", itemId: a.itemId } : null;
    case "pretalk":
      return id(a.itemId) && SEATS.includes(a.seat as SeatId) ? { type: "pretalk", itemId: a.itemId, seat: a.seat as SeatId } : null;
    case "meeting":
      if (!id(a.itemId) || !VOTES.includes(a.vote as Vote)) return null;
      if (a.argument !== null && !id(a.argument)) return null;
      if (a.covenant !== undefined && !COVENANT_IDS.includes(a.covenant as CovenantId)) return null;
      return {
        type: "meeting",
        itemId: a.itemId,
        argument: a.argument as string | null,
        vote: a.vote as Vote,
        ...(a.covenant !== undefined ? { covenant: a.covenant as CovenantId } : {}),
      };
    case "beirat":
      return id(a.startupId) && id(a.kontakt) && (a.move === "berufen" || a.move === "abberufen") ? { type: "beirat", startupId: a.startupId, move: a.move, kontakt: a.kontakt } : null;
    case "followUp":
      return id(a.itemId) ? { type: "followUp", itemId: a.itemId } : null;
    case "readMails":
      return Array.isArray(a.mailIds) && a.mailIds.length <= 100 && a.mailIds.every((m) => id(m)) ? { type: "readMails", mailIds: a.mailIds as string[] } : null;
    case "readMail":
      return id(a.mailId) ? { type: "readMail", mailId: a.mailId } : null;
    case "mandate": {
      if (!id(a.mandateId) || !MANDATE_MOVES.includes(a.move as MandateMove)) return null;
      const dd = modules(a.dd);
      if (dd === null) return null;
      if (a.buyers !== undefined && !BUYER_FOCUS.includes(a.buyers as BuyerFocus)) return null;
      if (a.process !== undefined && !PROCESSES.includes(a.process as ProcessKind)) return null;
      const multiple = a.multiple === undefined ? undefined : share(a.multiple, 15);
      if (multiple === null) return null;
      const facts = a.facts === undefined ? undefined : Array.isArray(a.facts) && a.facts.length <= 12 && a.facts.every((f) => id(f)) ? (a.facts as string[]) : null;
      if (facts === null) return null;
      if (a.lever !== undefined && !MANDATE_LEVERS.includes(a.lever as MandateLever)) return null;
      if (a.bidder !== undefined && (typeof a.bidder !== "string" || a.bidder.length === 0 || a.bidder.length > 80)) return null;
      return {
        type: "mandate",
        mandateId: a.mandateId,
        move: a.move as MandateMove,
        ...(multiple !== undefined ? { multiple } : {}),
        ...(a.buyers !== undefined ? { buyers: a.buyers as BuyerFocus } : {}),
        ...(a.process !== undefined ? { process: a.process as ProcessKind } : {}),
        ...(dd.length > 0 ? { dd } : {}),
        ...(facts !== undefined ? { facts } : {}),
        ...(a.bidder !== undefined ? { bidder: a.bidder as string } : {}),
        ...(a.lever !== undefined ? { lever: a.lever as MandateLever } : {}),
      };
    }
    case "search": {
      if (a.move === "stop") return { type: "search", move: "stop" };
      const candidate = Number(a.candidate ?? 0);
      return a.move === "start" && Number.isInteger(candidate) && candidate >= 0 && candidate <= 2 ? { type: "search", move: "start", candidate } : null;
    }
    case "examine": {
      const dd = modules(a.modules);
      if (a.payer !== undefined && !id(a.payer)) return null;
      return id(a.targetId) && dd && dd.length > 0 ? { type: "examine", targetId: a.targetId, modules: dd, ...(a.payer !== undefined ? { payer: a.payer as string } : {}) } : null;
    }
    case "duel": {
      if (!id(a.targetId) || !["raise", "concept", "hold", "leave"].includes(a.move as string)) return null;
      if (a.size !== undefined && a.size !== "small" && a.size !== "big") return null;
      return { type: "duel", targetId: a.targetId, move: a.move as "raise" | "concept" | "hold" | "leave", ...(a.size !== undefined ? { size: a.size as "small" | "big" } : {}) };
    }
    case "acquire": {
      const bank = share(a.bank, 0.6);
      const vendor = share(a.vendor, 0.2);
      const earnout = share(a.earnout, 0.15);
      if (!id(a.targetId) || (a.bid !== "ask" && a.bid !== "low") || bank === null || vendor === null || earnout === null) return null;
      if (a.integration !== undefined && a.integration !== "fast" && a.integration !== "careful") return null;
      if (a.payer !== undefined && !id(a.payer)) return null;
      return {
        type: "acquire",
        targetId: a.targetId,
        bid: a.bid,
        bank,
        vendor,
        earnout,
        ...(a.integration !== undefined ? { integration: a.integration as "fast" | "careful" } : {}),
        ...(a.noFund === true ? { noFund: true } : {}),
        ...(a.fundLead === true ? { fundLead: true } : {}),
        ...(typeof a.fundAmount === "number" && Number.isInteger(a.fundAmount) && a.fundAmount >= 0 ? { fundAmount: a.fundAmount } : {}),
        ...(a.cover === "warranty" || a.cover === "wi" ? { cover: a.cover } : {}),
        ...(a.payer !== undefined ? { payer: a.payer as string } : {}),
        ...(Array.isArray(a.gefragt) ? { gefragt: KLAUSELN.filter((k) => (a.gefragt as unknown[]).includes(k)).slice(0, NACHFRAGEN) } : {}),
      };
    }
    case "lever":
      return id(a.startupId) && LEVER_IDS.includes(a.lever as LeverId) ? { type: "lever", startupId: a.startupId, lever: a.lever as LeverId } : null;
    case "growthLever":
      return id(a.startupId) && GROWTH_LEVER_IDS.includes(a.lever as GrowthLeverId) ? { type: "growthLever", startupId: a.startupId, lever: a.lever as GrowthLeverId } : null;
    case "platform": {
      if (!id(a.startupId) || !["sell", "cure", "stopSale"].includes(a.move as string)) return null;
      if (a.process !== undefined && !PROCESSES.includes(a.process as ProcessKind)) return null;
      if (a.buyers !== undefined && a.buyers !== "strategic" && a.buyers !== "financial") return null;
      return {
        type: "platform",
        startupId: a.startupId,
        move: a.move as "sell" | "cure" | "stopSale",
        ...(a.process !== undefined ? { process: a.process as ProcessKind } : {}),
        ...(a.buyers !== undefined ? { buyers: a.buyers as "strategic" | "financial" } : {}),
      };
    }
    case "zielsuche":
      return id(a.startupId) && ["wettbewerber", "lieferant", "region"].includes(a.art as string) && ["klein", "mittel", "gross"].includes(a.groesse as string)
        ? { type: "zielsuche", startupId: a.startupId, art: a.art as AddonArt, groesse: a.groesse as AddonSize }
        : null;
    case "boersengang":
      if (!id(a.startupId) || !["start", "wahl", "stop", "teil"].includes(a.move as string)) return null;
      if (a.move === "wahl" || a.move === "teil") return id(a.wahl) ? { type: "boersengang", startupId: a.startupId, move: a.move, wahl: a.wahl } : null;
      return { type: "boersengang", startupId: a.startupId, move: a.move as "start" | "stop" };
    case "notiert":
      if (!id(a.startupId)) return null;
      if (a.move === "kapital") return { type: "notiert", startupId: a.startupId, move: "kapital" };
      if (a.move === "ausblick") return ["vorsichtig", "realistisch", "ehrgeizig"].includes(a.wahl as string) ? { type: "notiert", startupId: a.startupId, move: "ausblick", wahl: a.wahl as Ausblick } : null;
      return a.move === "aktivist" && ["sitz", "rueckkauf", "abwehren"].includes(a.wahl as string) ? { type: "notiert", startupId: a.startupId, move: "aktivist", wahl: a.wahl as AktivistWahl } : null;
    case "vorstandZug":
      if (!id(a.startupId)) return null;
      if (a.move === "pruefen") return { type: "vorstandZug", startupId: a.startupId, move: "pruefen" };
      if (a.move === "auftrag") return oneOf(["ruhig", "anspruchsvoll", "hart"] as const, a.stufe) ? { type: "vorstandZug", startupId: a.startupId, move: "auftrag", stufe: a.stufe } : null;
      return a.move === "vorhaben" && oneOf(["ja", "halb", "nein"] as const, a.wahl) ? { type: "vorstandZug", startupId: a.startupId, move: "vorhaben", wahl: a.wahl } : null;
    case "vorstand":
      return id(a.startupId) && ["wachstum", "ertrag", "zukauf"].includes(a.art as string) ? { type: "vorstand", startupId: a.startupId, art: a.art as VorstandArt } : null;
    case "hype":
      return id(a.startupId) && ["vermitteln", "profi", "laufen", "umbau", "durchhalten", "verkaufen"].includes(a.wahl as string) ? { type: "hype", startupId: a.startupId, wahl: a.wahl as HypeWahl } : null;
    case "teilverkauf":
      return id(a.startupId) && [10, 25, 50].includes(a.teil as number) ? { type: "teilverkauf", startupId: a.startupId, teil: a.teil as number } : null;
    case "konzernhilfe":
      return id(a.startupId) && id(a.von) && (a.art === "kunde" || a.art === "leute") ? { type: "konzernhilfe", startupId: a.startupId, art: a.art, von: a.von } : null;
    case "fondsregel":
      return typeof a.familie === "number" && typeof a.startup === "number" ? { type: "fondsregel", familie: a.familie, startup: a.startup } : null;
    case "suchauftrag":
      if (a.move === "stop") return { type: "suchauftrag", move: "stop" };
      return a.move === "start" && id(a.wer) && id(a.zahlt) && (a.branche === null || id(a.branche)) && ["klein", "mittel", "gross", "riesig"].includes(a.groesse as string) && ["schnell", "normal", "tief"].includes(a.tempo as string)
        ? { type: "suchauftrag", move: "start", ...(a.art === "startup" ? { art: "startup" as const } : {}), wer: a.wer, branche: a.branche as string | null, groesse: a.groesse as AuftragGroesse, tempo: a.tempo as AuftragTempo, zahlt: a.zahlt }
        : null;
    case "scout":
      if (a.move === "stop" || a.move === "besuch") return { type: "scout", move: a.move };
      if (a.move === "wahl") return id(a.id) && ["halten", "nach", "viel", "raus"].includes(a.wahl as string) ? { type: "scout", move: "wahl", id: a.id, wahl: a.wahl as TagWahl } : null;
      return a.move === "start" && id(a.wer) && id(a.zahlt) && oneOf(SCOUT_BUDGETS, a.budget) ? { type: "scout", move: "start", wer: a.wer, budget: a.budget, zahlt: a.zahlt } : null;
    case "fusion":
      return id(a.startupId) && id(a.mit) && (a.modus === "voll" || a.modus === "dach") && (a.leitung === "a" || a.leitung === "b")
        ? { type: "fusion", startupId: a.startupId, mit: a.mit, modus: a.modus, leitung: a.leitung }
        : null;
    case "rivale":
      if (a.payer !== undefined && !id(a.payer)) return null;
      return id(a.startupId) && id(a.rivalId) && (a.pay === "kasse" || a.pay === "anteile" || a.pay === "du")
        ? { type: "rivale", startupId: a.startupId, rivalId: a.rivalId, pay: a.pay, ...(a.payer !== undefined ? { payer: a.payer as string } : {}) }
        : null;
    case "verkauf":
      if (!id(a.startupId) || !["start", "stop"].includes(a.move as string)) return null;
      if (a.move === "stop") return { type: "verkauf", startupId: a.startupId, move: "stop" };
      return PROCESSES.includes(a.process as ProcessKind) && (a.buyers === "strategic" || a.buyers === "financial")
        ? { type: "verkauf", startupId: a.startupId, move: "start", process: a.process as ProcessKind, buyers: a.buyers }
        : null;
    case "fund":
      if (!["launch", "pitch", "concede", "refuse", "close"].includes(a.move as string)) return null;
      if (a.lpId !== undefined && !id(a.lpId)) return null;
      return { type: "fund", move: a.move as FundMove, ...(a.lpId !== undefined ? { lpId: a.lpId as string } : {}) };
    case "lpac":
      return id(a.voteId) && id(a.choice) ? { type: "lpac", voteId: a.voteId, choice: a.choice } : null;
    case "ventureRound": {
      if (!id(a.startupId) || !["prepare", "pitch", "intro", "cancel", "negotiate", "bieter"].includes(a.move as string)) return null;
      const months = a.months === undefined ? undefined : Number(a.months);
      const investor = a.investor === undefined ? undefined : Number(a.investor);
      if (months !== undefined && !(PREP_MONTHS as readonly number[]).includes(months)) return null;
      if (investor !== undefined && !(Number.isInteger(investor) && investor >= 0 && investor < 10)) return null;
      if (a.ambition !== undefined && !["cautious", "market", "bold"].includes(a.ambition as string)) return null;
      if (a.lever !== undefined && !["price", "pref", "seat"].includes(a.lever as string)) return null;
      if (a.ipo !== undefined && typeof a.ipo !== "boolean") return null;
      return {
        type: "ventureRound",
        startupId: a.startupId as string,
        move: a.move as VentureRoundMove,
        ...(months !== undefined ? { months } : {}),
        ...(investor !== undefined ? { investor } : {}),
        ...(a.ambition !== undefined ? { ambition: a.ambition as RoundAmbition } : {}),
        ...(a.lever !== undefined ? { lever: a.lever as "price" | "pref" | "seat" } : {}),
        ...(a.ipo === true ? { ipo: true } : {}),
      };
    }
    case "runde":
      return parseRunde(a);
    case "route":
      if (a.move === "vorschlag") return { type: "route", move: "vorschlag" };
      if (a.move === "heim") return a.weg === undefined || (id(a.weg) && a.weg.length <= 30) ? { type: "route", move: "heim", ...(a.weg ? { weg: a.weg } : {}) } : null;
      if (a.move === "womit") return id(a.id) && id(a.weg) && a.id.length <= 60 && a.weg.length <= 30 ? { type: "route", move: "womit", id: a.id, weg: a.weg } : null;
      return a.move === "plan" && Array.isArray(a.ids) && a.ids.length <= 12 && a.ids.every((x) => typeof x === "string" && x.length <= 60) ? { type: "route", move: "plan", ids: a.ids as string[] } : null;
    case "ruhm": {
      if (a.move === "still") return typeof a.still === "boolean" ? { type: "ruhm", move: "still", still: a.still } : null;
      if (a.move === "schutz") return a.schutz === 0 || a.schutz === 1 ? { type: "ruhm", move: "schutz", schutz: a.schutz } : null;
      if (a.move === "antwort") {
        if (!id(a.wahl) || (a.payer !== undefined && !id(a.payer)) || (a.startupId !== undefined && !id(a.startupId))) return null;
        return { type: "ruhm", move: "antwort", wahl: a.wahl, ...(a.payer !== undefined ? { payer: a.payer } : {}), ...(a.startupId !== undefined ? { startupId: a.startupId } : {}) };
      }
      const w = a.was as Record<string, unknown> | null;
      if (a.move !== "einsatz" || typeof w !== "object" || w === null) return null;
      if (w.art === "empfehlen") return id(w.startupId) ? { type: "ruhm", move: "einsatz", was: { art: "empfehlen", startupId: w.startupId } } : null;
      if (w.art === "thema") return oneOf(["nachfolge", "gruender", "energie"] as const, w.thema) ? { type: "ruhm", move: "einsatz", was: { art: "thema", thema: w.thema } } : null;
      if (w.art === "bremsen") return id(w.storyId) ? { type: "ruhm", move: "einsatz", was: { art: "bremsen", storyId: w.storyId } } : null;
      return w.art === "aktie" && id(w.id) && typeof w.hoch === "boolean" ? { type: "ruhm", move: "einsatz", was: { art: "aktie", id: w.id, hoch: w.hoch } } : null;
    }
    case "privat": {
      const stil = STILE.find((x) => x.id === a.stil)?.id;
      if (a.move === "stil") return stil ? { type: "privat", move: "stil", stil } : null;
      if (a.move === "lohn") return id(a.holdingId) ? { type: "privat", move: "lohn", holdingId: a.holdingId } : null;
      const betrag = Number(a.betrag);
      return a.move === "gehalt" && id(a.holdingId) && Number.isInteger(betrag) && betrag >= 0 && betrag <= GEHALT_MAX ? { type: "privat", move: "gehalt", holdingId: a.holdingId, betrag } : null;
    }
    case "assistenz":
      if (a.move === "entlassen") return { type: "assistenz", move: "entlassen" };
      return a.move === "einstellen" && oneOf(["winkelmann", "rehm", "sommer", "grund"] as const, a.id) ? { type: "assistenz", move: "einstellen", id: a.id } : null;
    case "luxemburg": {
      const wer = (["treuhand", "vorort", "senior"] as const).find((x) => x === a.wer);
      if (!id(a.holdingId)) return null;
      if (a.move === "aufgeben") return { type: "luxemburg", move: "aufgeben", holdingId: a.holdingId };
      return a.move === "leitung" && wer ? { type: "luxemburg", move: "leitung", holdingId: a.holdingId, wer } : null;
    }
    case "standort":
      return parseStandort(a);
    case "studio": {
      const move = a.move as string;
      if (move === "found") {
        const leute = a.leute;
        if (!id(a.ideaId) || !Array.isArray(leute) || leute.length < 2 || leute.length > 3 || !leute.every((l) => id(l)) || !id(a.zahlt)) return null;
        if (![60, 70, 80].includes(a.keep as number) || ![1, 3, 8].includes(a.umfang as number)) return null;
        return { type: "studio", move, ideaId: a.ideaId, leute: leute as string[], keep: a.keep as number, umfang: a.umfang as number, zahlt: a.zahlt };
      }
      if (!id(a.startupId)) return null;
      if (move === "antwort") return id(a.wahl) ? { type: "studio", move, startupId: a.startupId, wahl: a.wahl } : null;
      return move === "hahn" || move === "fundAsk" ? { type: "studio", move, startupId: a.startupId } : null;
    }
    case "estate":
    case "alt":
    case "foundation":
    case "dynasty":
      return parseWealth(a);
    case "lifestyle":
      return parseLifestyle(a);
    case "nacht":
      return parseNacht(a);
    case "ki":
      return parseKi(a);
    case "home":
      return parseHome(a);
    case "toern":
      return parseToern(a);
    case "talent":
      return parseTalent(a);
    case "gipfel":
      if (a.move === "fragen") return { type: "gipfel", move: "fragen" };
      if (a.move === "treffen") return GIPFEL.some((g) => g.id === a.wer) ? { type: "gipfel", move: "treffen", wer: a.wer as "thal", ...(a.kolonne === 3 || a.kolonne === 5 ? { kolonne: a.kolonne } : {}) } : null;
      return a.move === "antwort" && [0, 1, 2].includes(a.wahl as number) && (a.payer === undefined || id(a.payer)) ? { type: "gipfel", move: "antwort", wahl: a.wahl as 0, ...(id(a.payer) ? { payer: a.payer } : {}) } : null;
    case "fuhrpark":
      if (a.move === "passend") return { type: "fuhrpark", move: "passend" };
      if (a.move === "bieten") return [0, 1, 2].includes(a.stufe as number) && (a.payer === undefined || id(a.payer)) ? { type: "fuhrpark", move: "bieten", stufe: a.stufe as 0, payer: (a.payer as string | undefined) ?? "p" } : null;
      if (!id(a.id)) return null;
      if (a.move === "lack") return Object.hasOwn(LACK, String(a.lack)) ? { type: "fuhrpark", move: "lack", id: a.id, lack: a.lack as "silber" } : null;
      if (a.move === "team") return a.wer === null || id(a.wer) ? { type: "fuhrpark", move: "team", id: a.id, wer: a.wer as string | null } : null;
      if (a.move === "vermieten") return typeof a.an === "boolean" ? { type: "fuhrpark", move: "vermieten", id: a.id, an: a.an } : null;
      if (a.move === "warteliste" || a.move === "kontakt") return a.payer === undefined || id(a.payer) ? { type: "fuhrpark", move: a.move, id: a.id, payer: (a.payer as string | undefined) ?? "p" } : null;
      if (a.move === "stellen") return typeof a.nach === "string" && Object.hasOwn(PLATZ, a.nach) ? { type: "fuhrpark", move: "stellen", id: a.id, nach: a.nach as "halle" } : null;
      return ["service", "holen", "halle", "zurueck", "storno", "abholen"].includes(a.move as string) ? { type: "fuhrpark", move: a.move as "service", id: a.id } : null;
    case "marke":
      if (a.move === "gruenden" || a.move === "aendern")
        return typeof a.name === "string" && a.name.length <= 40 && markeGueltig(a.zeichen, a.farbe) && id(a.payer) ? { type: "marke", move: a.move, name: a.name, zeichen: a.zeichen as "bogen", farbe: a.farbe as "petrol", payer: a.payer } : null;
      if (a.move === "firma") return id(a.startupId) && ["voll", "zusatz", "nicht"].includes(a.wie as string) ? { type: "marke", move: "firma", startupId: a.startupId, wie: a.wie as "voll" } : null;
      if (a.move === "haus") return id(a.id) && typeof a.an === "boolean" ? { type: "marke", move: "haus", id: a.id, an: a.an } : null;
      if (a.move === "jet") return typeof a.an === "boolean" && id(a.payer) ? { type: "marke", move: "jet", an: a.an, payer: a.payer } : null;
      if (a.move === "anfrage") return ["pruefen", "ja", "mitsprache", "nein"].includes(a.wahl as string) ? { type: "marke", move: "anfrage", wahl: a.wahl as "ja" } : null;
      return a.move === "skandal" && ["abnehmen", "stellen", "aussitzen"].includes(a.wahl as string) ? { type: "marke", move: "skandal", wahl: a.wahl as "stellen" } : null;
    case "mond":
      if (a.move === "starten") return MONDE.some((m) => m.id === a.id) && CHEFS.some((c) => c.id === a.chef) && id(a.payer) ? { type: "mond", move: "starten", id: a.id as "rakete", chef: a.chef as string, payer: a.payer } : null;
      if (a.move === "weg") return ["gruendlich", "schnell", "partner"].includes(a.weg as string) ? { type: "mond", move: "weg", weg: a.weg as "schnell" } : null;
      if (a.move === "antwort") return [0, 1, 2].includes(a.wahl as number) ? { type: "mond", move: "antwort", wahl: a.wahl as 0 } : null;
      if (a.move === "verkaufen") return [25, 50, 100].includes(a.teil as number) ? { type: "mond", move: "verkaufen", teil: a.teil as 25 } : null;
      return a.move === "nochmal" || a.move === "aufhoeren" ? { type: "mond", move: a.move } : null;
    case "hotelgruppe":
      if (a.move === "dazu") return id(a.id) ? { type: "hotelgruppe", move: "dazu", id: a.id } : null;
      return a.move === "gruenden" && typeof a.name === "string" && id(a.payer) && Array.isArray(a.haeuser) && a.haeuser.length <= 20 && a.haeuser.every((x) => id(x)) ? { type: "hotelgruppe", move: "gruenden", name: a.name.trim().slice(0, 32), haeuser: a.haeuser as string[], payer: a.payer } : null;
    case "hotel": {
      if (!id(a.id)) return null;
      const move = a.move;
      if (move === "uebernehmen" || move === "direktion") return id(a.direktion) ? { type: "hotel", move, id: a.id, direktion: a.direktion } : null;
      if (move === "fuehren") return Number.isInteger(a.hoch) && Number.isInteger(a.ruhig) && Object.hasOwn(SERVICE, String(a.service)) ? { type: "hotel", move, id: a.id, hoch: a.hoch as number, ruhig: a.ruhig as number, service: a.service as Service } : null;
      if (move === "name") return Object.hasOwn(NAMEN, String(a.name)) ? { type: "hotel", move, id: a.id, name: a.name as HotelName } : null;
      if (move === "ausbau") return Object.hasOwn(HOTEL_AUSBAU, String(a.ausbau)) ? { type: "hotel", move, id: a.id, ausbau: a.ausbau as AusbauId } : null;
      if (move === "suchen") return Object.hasOwn(ORT_IM_HAUS, String(a.wo)) ? { type: "hotel", move, id: a.id, wo: a.wo as OrtImHaus } : null;
      if (move === "fall") return [0, 1, 2].includes(a.wahl as number) ? { type: "hotel", move, id: a.id, wahl: a.wahl as 0 } : null;
      return move === "beheben" || move === "besuchen" || move === "verpachten" ? { type: "hotel", move, id: a.id } : null;
    }
    case "villa": {
      const type = "villa" as const;
      if (a.move === "kaufen") return oneOf(EIGEN_IDS, a.haus) && (a.platz === 0 || a.platz === 1) && (a.payer === undefined || id(a.payer)) ? { type, move: "kaufen", haus: a.haus, platz: a.platz, payer: a.payer ?? "p" } : null;
      if (a.move === "planen") return oneOf(["beton", "stein", "weiss"] as const, a.stil) && Array.isArray(a.raeume) && a.raeume.length <= RAUM_IDS.length && a.raeume.every((x) => oneOf(RAUM_IDS, x)) ? { type, move: "planen", stil: a.stil, raeume: a.raeume as RaumExtra[] } : null;
      if (a.move === "fall") return a.wahl === 0 || a.wahl === 1 || a.wahl === 2 ? { type, move: "fall", wahl: a.wahl } : null;
      if (a.move === "sehen") return oneOf(["dach", "fenster", "terrasse", "treppe", "keller"] as const, a.stelle) ? { type, move: "sehen", stelle: a.stelle } : null;
      if (a.move === "einziehen") return typeof a.name === "string" && a.name.length <= 60 && oneOf(["nachbarn", "partner", "presse"] as const, a.fest) ? { type, move: "einziehen", name: a.name, fest: a.fest } : null;
      return a.move === "weiter" || a.move === "aufgeben" ? { type, move: a.move } : null;
    }
    case "bau": {
      if (!id(a.id)) return null;
      const move = a.move;
      if (move === "pruefen") return id(a.payer) ? { type: "bau", move, id: a.id, payer: a.payer } : null;
      if (move === "kaufen") return id(a.payer) && typeof a.mehr === "boolean" ? { type: "bau", move, id: a.id, payer: a.payer, mehr: a.mehr } : null;
      if (move === "antrag") return Number.isInteger(a.etagen) && (a.etagen as number) > 0 && (a.etagen as number) < 200 ? { type: "bau", move, id: a.id, etagen: a.etagen as number } : null;
      if (move === "anhoerung") return Array.isArray(a.zusagen) && a.zusagen.length <= 2 && a.zusagen.every((x) => typeof x === "string" && Object.hasOwn(ZUSAGEN, x)) ? { type: "bau", move, id: a.id, zusagen: a.zusagen as Zusage[] } : null;
      if (move === "starten")
        return Object.hasOwn(NUTZUNG, String(a.nutzung)) && Object.hasOwn(KLASSE, String(a.klasse)) && ARCHITEKTEN.some((x) => x.id === a.architekt) && [0, 30, 60].includes(a.vorverkauf as number) && (a.firma === undefined || id(a.firma))
          ? { type: "bau", move, id: a.id, nutzung: a.nutzung as Nutzung, klasse: a.klasse as Klasse, architekt: a.architekt as ArchitektId, vorverkauf: a.vorverkauf as 0, ...(id(a.firma) ? { firma: a.firma } : {}) }
          : null;
      if (move === "vorfall") return [0, 1, 2].includes(a.wahl as number) ? { type: "bau", move, id: a.id, wahl: a.wahl as 0 } : null;
      if (move === "ausbau") return Object.hasOwn(AUSBAU, String(a.wahl)) ? { type: "bau", move, id: a.id, wahl: a.wahl as Ausbau } : null;
      if (move === "abschluss") {
        const name = typeof a.name === "string" ? a.name.trim().slice(0, 40) : "";
        return ["einzeln", "investor", "behalten"].includes(a.wie as string) ? { type: "bau", move, id: a.id, wie: a.wie as "einzeln", ...(name ? { name } : {}) } : null;
      }
      return move === "erlaubt" || move === "aufgeben" ? { type: "bau", move, id: a.id } : null;
    }
    case "pe":
      if (a.move === "anfragen") return id(a.haus) && id(a.firma) ? { type: "pe", move: "anfragen", haus: a.haus, firma: a.firma } : null;
      if (a.move === "treffen") return id(a.haus) ? { type: "pe", move: "treffen", haus: a.haus } : null;
      if (a.move === "gestrichen") return id(a.firma) ? { type: "pe", move: "gestrichen", firma: a.firma } : null;
      if (a.move === "mit") return id(a.firma) && (a.haus === null || id(a.haus)) && (a.pct === undefined || PE.mit.pct.includes(a.pct as 25)) ? { type: "pe", move: "mit", firma: a.firma, haus: a.haus as string | null, ...(a.pct !== undefined ? { pct: a.pct as number } : {}) } : null;
      if (a.move === "boerse") return id(a.listedId) && (a.haus === undefined || id(a.haus)) && [0, 1, 2].includes(a.aufschlag as number) ? { type: "pe", move: "boerse", listedId: a.listedId, aufschlag: a.aufschlag as 0, ...(id(a.haus) ? { haus: a.haus } : {}) } : null;
      return a.move === "antwort" && id(a.frage) && [0, 1, 2].includes(a.wahl as number) ? { type: "pe", move: "antwort", frage: a.frage, wahl: a.wahl as 0 } : null;
    case "ehemalig":
      return [0, 1, 2].includes(a.wahl as number) && (a.payer === undefined || id(a.payer)) ? { type: "ehemalig", wahl: a.wahl as 0, ...(id(a.payer) ? { payer: a.payer } : {}) } : null;
    case "kunden":
      return id(a.startupId) && [0, 1, 2].includes(a.wahl as number) ? { type: "kunden", startupId: a.startupId, wahl: a.wahl as 0 } : null;
    case "maulwurf":
      if (["gruende", "falle", "fragen", "sorry", "schliessen"].includes(a.move as string)) return { type: "maulwurf", move: a.move as "falle" };
      if (a.payer !== undefined && !id(a.payer)) return null;
      if (a.move === "protokoll") return { type: "maulwurf", move: "protokoll", ...(a.payer !== undefined ? { payer: a.payer as string } : {}) };
      if (a.move === "hin") return id(a.wer) && ["allein", "chef", 3, 5].includes(a.auftritt as string) ? { type: "maulwurf", move: "hin", wer: a.wer, auftritt: a.auftritt as "allein" } : null;
      if (a.move === "zug") return typeof a.zug === "string" && Object.hasOwn(ZUG, a.zug) ? { type: "maulwurf", move: "zug", zug: a.zug as "ruhig" } : null;
      if (a.move === "urteil") return ["bleibt", "beheben", "abfindung", "raus", "umdrehen", "drohen", "beobachten"].includes(a.urteil as string) ? { type: "maulwurf", move: "urteil", urteil: a.urteil as "raus", ...(a.payer !== undefined ? { payer: a.payer as string } : {}) } : null;
      return a.move === "presse" && ["person", "verantwortung", "schweigen", "behaupten", "nennen"].includes(a.presse as string) ? { type: "maulwurf", move: "presse", presse: a.presse as "person" } : null;
    case "krise":
      if (a.move === "beginnen" || a.move === "schliessen") return { type: "krise", move: a.move };
      if (a.move === "fragen") return a.frage === 0 || a.frage === 1 ? { type: "krise", move: "fragen", frage: a.frage } : null;
      if (a.move === "entscheiden") return [0, 1, 2].includes(a.weg as number) ? { type: "krise", move: "entscheiden", weg: a.weg as 0 } : null;
      return a.move === "plan" && ["schuetzen", "halten", "angreifen"].includes(a.plan as string) ? { type: "krise", move: "plan", plan: a.plan as "halten" } : null;
    case "indizes":
      if (!id(a.startupId)) return null;
      if (a.move === "rueckkauf") return { type: "indizes", startupId: a.startupId, move: "rueckkauf" };
      if (a.move === "tag") return ["wachstum", "gewinn", "sicherheit"].includes(a.botschaft as string) ? { type: "indizes", startupId: a.startupId, move: "tag", botschaft: a.botschaft as "gewinn" } : null;
      return a.move === "umzug" && (a.weg === "umzug" || a.weg === "zukauf") ? { type: "indizes", startupId: a.startupId, move: "umzug", weg: a.weg } : null;
    case "haus":
      if (!id(a.startupId)) return null;
      if (a.move === "einladen") return id(a.haus) ? { type: "haus", startupId: a.startupId, move: "einladen", haus: a.haus } : null;
      if (a.move === "yc") return typeof a.ja === "boolean" ? { type: "haus", startupId: a.startupId, move: "yc", ja: a.ja } : null;
      return a.move === "antwort" && ["tempo", "plan", "kaufen", "kunden", "leute", "runde"].includes(a.wahl as string) ? { type: "haus", startupId: a.startupId, move: "antwort", wahl: a.wahl as "plan" } : null;
    case "engpass":
      return id(a.startupId) && Array.isArray(a.antwort) && a.antwort.length >= 1 && a.antwort.length <= 3 && a.antwort.every((n) => Number.isInteger(n) && n >= 0 && n <= 10) ? { type: "engpass", startupId: a.startupId, antwort: a.antwort as number[] } : null;
    case "szene":
      return parseSzene(a);
    case "grossreise":
      return parseGrossreise(a);
    case "depot":
      return parseDepot(a);
    case "gebot":
      return a.move === "annehmen" || a.move === "fordern" ? { type: "gebot", move: a.move } : null;
    case "stake":
      return parseStake(a);
    case "consortium":
      return parseConsortium(a);
    case "gray":
      return parseGray(a);
    case "moment":
      return parseMoment(a);
    case "results":
      return parseResults(a);
    case "press":
      return parsePress(a);
    case "learn":
    case "closeMonth":
      return { type: a.type };
    default:
      return null;
  }
}

const TOPICS = ["kunde", "kasse", "marge", "schulden", "vertrauen", "funde", "wachstum", "prognose"] as const satisfies readonly Topic[];
const small = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 10;

/** Results day and annual accounts (see results.ts). */
function parseResults(a: Record<string, unknown>): ResultsAction | null {
  switch (a.move) {
    case "prepare":
      return a.days === 1 || a.days === 2 ? { type: "results", move: "prepare", days: a.days } : null;
    case "stage":
      if (typeof a.forecast !== "number" || !Number.isFinite(a.forecast) || Math.abs(a.forecast) > 1) return null;
      if (a.named !== undefined && !oneOf(TOPICS, a.named)) return null;
      return { type: "results", move: "stage", forecast: a.forecast, ...(a.named !== undefined ? { named: a.named as Topic } : {}), ...(a.vorOrt === true ? { vorOrt: true } : {}) };
    case "answer":
      return small(a.index) && oneOf(["zahl", "zusage", "ausweichen", "cfo"] as const, a.choice) ? { type: "results", move: "answer", index: a.index, choice: a.choice } : null;
    case "delegate":
      return { type: "results", move: "delegate" };
    case "wechsel":
      return typeof a.id === "string" && a.id.length <= 60 ? { type: "results", move: "wechsel", id: a.id } : null;
    case "audit":
      return oneOf(["correct", "explain", "dig"] as const, a.choice) ? { type: "results", move: "audit", choice: a.choice } : null;
    default:
      return null;
  }
}

/** Press moves (see press.ts). The clock comes from the server, never from the browser. */
function parsePress(a: Record<string, unknown>): PressAction | null {
  switch (a.move) {
    case "handle":
      if (a.to !== undefined && !id(a.to)) return null;
      return id(a.storyId) && oneOf(["bestaetigen", "dementieren", "exklusiv", "schweigen", "gegen"] as const, a.choice)
        ? { type: "press", move: "handle", storyId: a.storyId, choice: a.choice, ...(a.to !== undefined ? { to: a.to as string } : {}) }
        : null;
    case "scrumOpen":
    case "scrumLeave":
      return id(a.storyId) ? { type: "press", move: a.move, storyId: a.storyId } : null;
    case "shout":
      return id(a.storyId) && small(a.index) && oneOf(["fakt", "knapp", "konter"] as const, a.answer) ? { type: "press", move: "shout", storyId: a.storyId, index: a.index, answer: a.answer } : null;
    case "gala":
    case "wand":
    case "talk":
      return id(a.choice) ? { type: "press", move: a.move, choice: a.choice } : null;
    case "galaLeave":
    case "hire":
    case "fire":
      return { type: "press", move: a.move };
    default:
      return null;
  }
}

const POLITICS = ["foerder", "auftrag", "bau", "kartell"] as const;
const LAWYER_IDS = ["local", "network", "top"] as const;

/** Grey-zone moves (see grauzone.ts). */
const WEGE = ["aufbau", "kauf", "partner"] as const;
function parseStandort(a: Record<string, unknown>): StandortAction | null {
  if (a.move === "pruefen") return id(a.startupId) ? { type: "standort", move: "pruefen", startupId: a.startupId } : null;
  if (!id(a.id)) return null;
  if (a.move === "ablehnen" || a.move === "schicken" || a.move === "schliessen") return { type: "standort", move: a.move, id: a.id };
  if (a.move !== "gruenden") return null;
  const land = LAENDER.find((l) => l.id === a.land);
  const stadt = land?.staedte.find((s) => s.id === a.stadt);
  const weg = WEGE.find((w) => w === a.weg);
  if (!land || !stadt || !weg || (a.budget !== 0 && a.budget !== 1 && a.budget !== 2) || (a.leitung !== "intern" && a.leitung !== "lokal")) return null;
  return { type: "standort", move: "gruenden", id: a.id, land: land.id, stadt: stadt.id, weg, budget: a.budget, leitung: a.leitung };
}

function parseGray(a: Record<string, unknown>): GrayAction | null {
  switch (a.move) {
    case "accept":
      if (a.size !== undefined && a.size !== "small" && a.size !== "large") return null;
      return id(a.offerId) ? { type: "gray", move: "accept", offerId: a.offerId, ...(a.size !== undefined ? { size: a.size as "small" | "large" } : {}) } : null;
    case "decline":
      return id(a.offerId) ? { type: "gray", move: "decline", offerId: a.offerId } : null;
    case "politics":
      return oneOf(POLITICS, a.target) && id(a.ref) ? { type: "gray", move: "politics", target: a.target, ref: a.ref, legal: a.legal === true } : null;
    case "offshore":
    case "selfReport":
      return { type: "gray", move: a.move };
    case "dossier":
      return id(a.targetId) ? { type: "gray", move: "dossier", targetId: a.targetId } : null;
    case "lawyer":
      return oneOf(LAWYER_IDS, a.lawyer) ? { type: "gray", move: "lawyer", lawyer: a.lawyer } : null;
    case "compliance":
      return typeof a.on === "boolean" ? { type: "gray", move: "compliance", on: a.on } : null;
    default:
      return null;
  }
}

const TALK_TOPICS = ["dividende", "strategie", "kosten"] as const;

const THESEN_ARTEN = ["wachstum", "bewertung", "dividende", "wende", "uebernahme"] as const;

/** Insurance and loan on a depot (see depotbank.ts). */
function parseDepot(a: Record<string, unknown>): DepotAction | null {
  if (!id(a.owner)) return null;
  const owner = a.owner;
  if (a.move === "einloesen") return { type: "depot", move: "einloesen", owner };
  const zahl = Number(a.move === "schutz" ? a.summe : a.betrag);
  if (!Number.isFinite(zahl) || Math.abs(zahl) > 5_000_000_000 || Math.round(zahl) === 0) return null;
  if (a.move === "schutz") return zahl > 0 ? { type: "depot", move: "schutz", owner, summe: Math.round(zahl) } : null;
  return a.move === "kredit" ? { type: "depot", move: "kredit", owner, betrag: Math.round(zahl) } : null;
}

/** Strategic stakes in listed companies (see stakes.ts). */
function parseStake(a: Record<string, unknown>): StakeAction | null {
  if (!id(a.listedId)) return null;
  const listedId = a.listedId;
  const amount = Number(a.amount);
  const money = Number.isFinite(amount) && amount > 0 && amount <= 2_000_000_000;
  switch (a.move) {
    case "buy":
      if (!money) return null;
      if (a.payer !== undefined && !id(a.payer)) return null;
      if (a.these !== undefined && !oneOf(THESEN_ARTEN, a.these)) return null;
      return { type: "stake", move: "buy", listedId, amount: Math.round(amount), ...(a.payer !== undefined ? { payer: a.payer as string } : {}), ...(a.these !== undefined ? { these: a.these as ThesenArt } : {}) };
    case "these":
      return oneOf(THESEN_ARTEN, a.these) ? { type: "stake", move: "these", listedId, these: a.these } : null;
    case "erhoehen": {
      const preis = Number(a.preis);
      return Number.isFinite(preis) && preis > 0 && preis < 1_000_000 ? { type: "stake", move: "erhoehen", listedId, preis } : null;
    }
    case "sell":
      return money ? { type: "stake", move: "sell", listedId, amount: Math.round(amount) } : null;
    case "watch":
    case "seat":
    case "block":
    case "andienen":
    case "aussteigen":
      return { type: "stake", move: a.move, listedId } as StakeAction;
    case "talk":
      return oneOf(TALK_TOPICS, a.topic) ? { type: "stake", move: "talk", listedId, topic: a.topic } : null;
    case "vote":
      return id(a.itemId) && (a.vote === "yes" || a.vote === "no") ? { type: "stake", move: "vote", listedId, itemId: a.itemId, vote: a.vote } : null;
    case "tender": {
      const premium = share(a.premium, 0.4);
      return premium === null ? null : { type: "stake", move: "tender", listedId, premium };
    }
    default:
      return null;
  }
}

const CLUB_SIMPLE = ["accept", "leave", "decline", "sell"] as const;
const CLUB_CHOICES = ["pay", "skip", "block", "yes", "no", "extern", "intern"] as const;

/** Calls, crises, pitch days, talks and market moments (see moments.ts). The server sets the time, never the browser. */
function parseMoment(a: Record<string, unknown>): MomentAction | null {
  if (a.move === "relax") return typeof a.on === "boolean" ? { type: "moment", move: "relax", on: a.on } : null;
  if (!id(a.momentId)) return null;
  if (a.move === "open" || a.move === "delegate") return { type: "moment", move: a.move, momentId: a.momentId };
  if (a.move === "ask") {
    const pitch = Number(a.pitch);
    return Number.isInteger(pitch) && pitch >= 0 && pitch <= 2 && id(a.choice) ? { type: "moment", move: "ask", momentId: a.momentId, pitch, choice: a.choice } : null;
  }
  if (a.move === "answer") return id(a.choice) ? { type: "moment", move: "answer", momentId: a.momentId, choice: a.choice } : null;
  return null;
}

/** Consortium buyouts (see consortium.ts). */
function parseConsortium(a: Record<string, unknown>): ConsortiumAction | null {
  if (!id(a.dealId)) return null;
  const dealId = a.dealId;
  switch (a.move) {
    case "join": {
      const share = Number(a.share);
      if (!(a.role === "lead" || a.role === "co") || !Number.isInteger(share) || share < 1 || share > 60) return null;
      if (a.payer !== undefined && !id(a.payer)) return null;
      return { type: "consortium", dealId, move: "join", role: a.role, share, fund: a.fund === true, ...(a.payer !== undefined ? { payer: a.payer as string } : {}) };
    }
    case "dd": {
      const list = modules(a.modules);
      return list === null ? null : { type: "consortium", dealId, move: "dd", modules: list };
    }
    case "offer": {
      const price = a.price === undefined ? undefined : Number(a.price);
      if (price !== undefined && !(Number.isFinite(price) && price > 0 && price <= 2_000_000_000)) return null;
      if (a.tone !== undefined && !["follow", "harder", "softer"].includes(a.tone as string)) return null;
      return { type: "consortium", dealId, move: "offer", ...(price !== undefined ? { price: Math.round(price) } : {}), ...(a.tone !== undefined ? { tone: a.tone as "follow" | "harder" | "softer" } : {}) };
    }
    case "sign":
      if (a.payer !== undefined && !id(a.payer)) return null;
      return { type: "consortium", dealId, move: "sign", ...(a.payer !== undefined ? { payer: a.payer as string } : {}) };
    case "decide":
      return oneOf(CLUB_CHOICES, a.choice) ? { type: "consortium", dealId, move: "decide", choice: a.choice } : null;
    case "raise": {
      const pct = Number(a.pct);
      return Number.isFinite(pct) && pct > 0 && pct <= 100 ? { type: "consortium", dealId, move: "raise", pct } : null;
    }
    case "fokus":
      return a.fokus === "wachstum" || a.fokus === "ausgewogen" || a.fokus === "schulden" ? { type: "consortium", dealId, move: "fokus", fokus: a.fokus } : null;
    case "conflict":
      return a.choice === "tag" || a.choice === "buy" || a.choice === "block" ? { type: "consortium", dealId, move: "conflict", choice: a.choice } : null;
    case "exit":
      return a.kind === "sale" || a.kind === "ipo" ? { type: "consortium", dealId, move: "exit", kind: a.kind } : null;
    default:
      return oneOf(CLUB_SIMPLE, a.move) ? { type: "consortium", dealId, move: a.move } : null;
  }
}

const SCOUT_BUDGETS: readonly ScoutBudget[] = ["klein", "mittel", "gross", "sehrgross", "riesig"];
const BUY_ITEMS: readonly string[] = ["yacht-motor", "yacht-super", "winery", "racing-kunden", "racing-werk"];
const EIGEN_IDS = ["elbe", "kueste", "hang"] as const;
const HAUS_IDS: readonly HausId[] = [...HAEUSER.map((h) => h.id), ...EIGEN_IDS];
const RAUM_IDS: readonly RaumExtra[] = RAEUME.map((r) => r.id);
const SELL_ITEMS: readonly SellItem[] = ["yacht", "winery", "racing"];

/** Die Quartalsrunde (runde.ts). */
function parseRunde(a: Record<string, unknown>): RundeAction | null {
  const type = "runde" as const;
  if (a.move === "beginnen") return { type, move: "beginnen", ...(oneOf(["hin", "her"] as const, a.wie) ? { wie: a.wie } : {}) };
  if (oneOf(["einberufen", "leiten", "ende"] as const, a.move)) return { type, move: a.move };
  if (!id(a.wer)) return null;
  if (a.move === "fragen") return small(a.frage) ? { type, move: "fragen", wer: a.wer, frage: a.frage } : null;
  if (a.move !== "antworten" || !id(a.wahl)) return null;
  if (a.ziel === undefined) return { type, move: "antworten", wer: a.wer, wahl: a.wahl };
  return a.ziel === 0 || a.ziel === 1 || a.ziel === 2 ? { type, move: "antworten", wer: a.wer, wahl: a.wahl, ziel: a.ziel } : null;
}

/** Wochenende an Bord (toern.ts). */
function parseKreis(a: Record<string, unknown>): KreisAction | null {
  const type = "kreis" as const;
  switch (a.move) {
    case "hin":
      return oneOf(["luxemburg", "berlin", "mosel", "ring"] as const, a.kreis) ? { type, move: "hin", kreis: a.kreis } : null;
    case "hoeren":
    case "bitten":
      return id(a.person) ? { type, move: a.move, person: a.person } : null;
    case "vorstellen":
    case "verbinden":
      return id(a.a) && id(a.b) ? { type, move: a.move, a: a.a, b: a.b } : null;
    case "gehen":
      return { type, move: "gehen" };
    case "helfen":
      return id(a.person) && oneOf(["geld", "tag", "nein"] as const, a.wie) ? { type, move: "helfen", person: a.person, wie: a.wie } : null;
  }
  return null;
}

/** Junge Talente (talente.ts). */
function parseTalent(a: Record<string, unknown>): TalentAction | null {
  const type = "talent" as const;
  if (!id(a.id)) return null;
  const wer = a.id;
  const drei = [0, 1, 2].includes((a.wahl ?? a.spur) as number);
  switch (a.move) {
    case "merken":
      return { type, move: "merken", id: wer };
    case "spur":
      return drei ? { type, move: "spur", id: wer, spur: a.spur as 0 } : null;
    case "beteiligen":
      return drei && id(a.payer) ? { type, move: "beteiligen", id: wer, wahl: a.wahl as 0, payer: a.payer } : null;
    case "antwort":
      return drei ? { type, move: "antwort", id: wer, wahl: a.wahl as 0 } : null;
    case "holen":
      return id(a.firma) && id(a.payer) && ["ganz", "halb", "kopf"].includes(a.weg as string) && ["bauen", "welt", "sicherheit", "name", "freiheit"].includes(a.argument as string)
        ? { type, move: "holen", id: wer, weg: a.weg as "ganz", firma: a.firma, argument: a.argument as "bauen", payer: a.payer }
        : null;
    default:
      return null;
  }
}

/** Große Startups (szene.ts). */
function parseSzene(a: Record<string, unknown>): SzeneAction | null {
  const type = "szene" as const;
  if (a.move === "verkaufen") return id(a.anteil) && [25, 50, 100].includes(a.teil as number) ? { type, move: "verkaufen", anteil: a.anteil, teil: a.teil as 25 | 50 | 100 } : null;
  if (!id(a.firma)) return null;
  const firma = a.firma;
  switch (a.move) {
    case "merken":
    case "uebernehmen":
      return { type, move: a.move, firma };
    case "pruefen":
      return id(a.payer) && ["wachstum", "kasse", "vorrecht"].includes(a.frage as string) ? { type, move: "pruefen", firma, frage: a.frage as "kasse", payer: a.payer } : null;
    case "zeichnen":
    case "mitarbeiter":
      return id(a.payer) && [0, 1, 2].includes(a.wahl as number) ? { type, move: a.move, firma, wahl: a.wahl as 0 | 1 | 2, payer: a.payer } : null;
    case "rat":
      return a.wahl === "sparen" || a.wahl === "tempo" ? { type, move: "rat", firma, wahl: a.wahl } : null;
    default:
      return null;
  }
}

/** Große Reisen (grossreise.ts). */
function parseGrossreise(a: Record<string, unknown>): GrossreiseAction | null {
  const type = "grossreise" as const;
  const wahl = a.wahl;
  switch (a.move) {
    case "los":
      return oneOf(["newyork", "dubai", "tokio", "singapur"] as const, a.ziel) && id(a.startupId) && id(a.weg) && (a.payer === undefined || id(a.payer)) && (a.mit === undefined || id(a.mit))
        ? { type, move: "los", ziel: a.ziel, startupId: a.startupId, weg: a.weg, ...(a.payer !== undefined ? { payer: a.payer as string } : {}), ...(a.mit !== undefined ? { mit: a.mit as string } : {}) }
        : null;
    case "bord":
      return oneOf(["lesen", "reden", "schlafen"] as const, a.was) ? { type, move: "bord", was: a.was } : null;
    case "vorfall":
    case "treffen":
      return wahl === 0 || wahl === 1 || wahl === 2 ? { type, move: a.move, wahl } : null;
    case "abschluss":
      return oneOf(["ja", "verhandeln", "nein"] as const, wahl) ? { type, move: "abschluss", wahl } : null;
  }
  return null;
}

function parseToern(a: Record<string, unknown>): ToernAction | null {
  const type = "toern" as const;
  const wahl = a.wahl;
  const drei = wahl === 0 || wahl === 1 || wahl === 2;
  switch (a.move) {
    case "los":
      return oneOf(ROUTEN.map((r) => r.id), a.route) && Array.isArray(a.gaeste) && a.gaeste.length >= 1 && a.gaeste.length <= 5 && a.gaeste.every(id) ? { type, move: "los", route: a.route, gaeste: a.gaeste as string[] } : null;
    case "reden":
      return id(a.id) ? { type, move: "reden", id: a.id } : null;
    case "anliegen":
      return id(a.id) && drei ? { type, move: "anliegen", id: a.id, wahl } : null;
    case "zusammen":
      return id(a.a) && id(a.b) ? { type, move: "zusammen", a: a.a, b: a.b } : null;
    case "alle":
      return oneOf(["tauchen", "dinner", "landgang"] as const, a.was) ? { type, move: "alle", was: a.was } : null;
    case "schlichten":
    case "presse":
      return drei ? { type, move: a.move, wahl } : null;
    case "ende":
      return { type, move: "ende" };
    default:
      return null;
  }
}

/** Die eigene KI (ki.ts). */
function parseKi(a: Record<string, unknown>): KiAction | null {
  const type = "ki" as const;
  switch (a.move) {
    case "bauen":
      return typeof a.name === "string" && a.name.length <= 40 && id(a.payer) ? { type, move: "bauen", name: a.name, payer: a.payer } : null;
    case "gruenden":
      return typeof a.name === "string" && a.name.length <= 40 ? { type, move: "gruenden", name: a.name } : null;
    case "konto":
      return id(a.payer) ? { type, move: "konto", payer: a.payer } : null;
    case "frage": {
      const gebiet = oneOf(GEBIET_IDS, a.gebiet) ? a.gebiet : null;
      if (!gebiet || (a.ziel !== undefined && !id(a.ziel))) return null;
      return { type, move: "frage", gebiet, ...(a.ziel !== undefined ? { ziel: a.ziel as string } : {}) };
    }
    case "ausbau":
    case "pause":
      return { type, move: a.move };
    default:
      return null;
  }
}

/** Nächte an der US-Börse (nachtboerse.ts). */
function parseNacht(a: Record<string, unknown>): NachtAction | null {
  const type = "nacht" as const;
  const takt = typeof a.takt === "number" && Number.isInteger(a.takt) && a.takt >= 0 && a.takt < 100 ? a.takt : null;
  switch (a.move) {
    case "start":
      return id(a.firma) ? { type, move: "start", firma: a.firma } : null;
    case "rein":
      if (takt === null || !id(a.owner) || (a.richtung !== 1 && a.richtung !== -1)) return null;
      if ((a.einsatz !== 0 && a.einsatz !== 1 && a.einsatz !== 2) || (a.hebel !== 1 && a.hebel !== 4 && a.hebel !== 10)) return null;
      return { type, move: "rein", takt, richtung: a.richtung, einsatz: a.einsatz, hebel: a.hebel, owner: a.owner };
    case "raus":
      return takt === null ? null : { type, move: "raus", takt };
    case "weiter":
    case "ende":
      return { type, move: a.move };
    default:
      return null;
  }
}

/** Abende zuhause (home-life.ts). */
function parseHome(a: Record<string, unknown>): HomeAction | null {
  const type = "home" as const;
  switch (a.move) {
    case "dinner":
      if (!Array.isArray(a.guests) || a.guests.length < 1 || a.guests.length > 3 || !a.guests.every(id)) return null;
      if (typeof a.menu !== "string" || !Object.hasOwn(MENUS, a.menu)) return null;
      if (a.wine !== undefined && !(typeof a.wine === "string" && wineOf(a.wine))) return null;
      return { type, move: "dinner", guests: a.guests as string[], menu: a.menu as MenuId, ...(a.wine !== undefined ? { wine: a.wine as WineId } : {}) };
    case "answer":
      return small(a.choice) ? { type, move: "answer", choice: a.choice } : null;
    case "solo":
      return oneOf(["sport", "familie"] as const, a.what) ? { type, move: "solo", what: a.what } : null;
    case "akte":
      return id(a.itemId) ? { type, move: "akte", itemId: a.itemId } : null;
    case "anruf":
      return id(a.contactId) ? { type, move: "anruf", contactId: a.contactId } : null;
    case "staff":
      return oneOf(["koch", "haushalt", "trainer"] as const, a.id) ? { type, move: "staff", id: a.id } : null;
    case "wein":
      return typeof a.id === "string" && wineOf(a.id) ? { type, move: "wein", id: a.id as WineId } : null;
    case "nachbar":
      return id(a.id) && (a.choice === 0 || a.choice === 1 || a.choice === 2) ? { type, move: "nachbar", id: a.id, choice: a.choice } : null;
    case "weinWeg":
      return typeof a.index === "number" && Number.isInteger(a.index) && a.index >= 0 && a.index < 100 ? { type, move: "weinWeg", index: a.index } : null;
    default:
      return null;
  }
}

/** Yacht, winery, racing team and home moves (see lifestyle.ts). */
function parseLifestyle(a: Record<string, unknown>): LifestyleAction | null {
  if (a.payer !== undefined && !id(a.payer)) return null;
  const payer = a.payer !== undefined ? { payer: a.payer as string } : {};
  switch (a.move) {
    case "buy":
      return typeof a.item === "string" && BUY_ITEMS.includes(a.item) ? { type: "lifestyle", move: "buy", item: a.item as BuyItem, ...payer } : null;
    case "sell":
      return oneOf(SELL_ITEMS, a.item) ? { type: "lifestyle", move: "sell", item: a.item } : null;
    case "host":
      return (a.place === "yacht" || a.place === "winery") && id(a.contactId) ? { type: "lifestyle", move: "host", place: a.place, contactId: a.contactId } : null;
    case "haus":
      return oneOf(HAUS_IDS, a.id) ? { type: "lifestyle", move: "haus", id: a.id, ...payer } : null;
    case "hausWeg":
      return oneOf(HAUS_IDS, a.id) ? { type: "lifestyle", move: "hausWeg", id: a.id } : null;
    case "umzug":
      return a.id === "penthouse" || oneOf(HAUS_IDS, a.id) ? { type: "lifestyle", move: "umzug", id: a.id } : null;
    case "moebel":
      return typeof a.id === "string" && moebelOf(a.id) ? { type: "lifestyle", move: "moebel", id: a.id } : null;
    default:
      return null;
  }
}

const BINDINGS = [5, 10, 15] as const;
const PURPOSES = ["bildung", "gruenderinnen", "nachfolge"] as const;
const HEIRS = ["kind", "schuetzling"] as const;
const CHARTER = ["ausschuettung", "eintritt", "streit", "werte", "nachfolge"] as const;
const STRATEGIES = ["bewahren", "ausgewogen", "wachstum", "none"] as const;
const oneOf = <T extends string | number>(list: readonly T[], value: unknown): value is T => list.includes(value as T);

/** Property, foundation and dynasty moves (see wealth-types.ts). */
function parseWealth(a: Record<string, unknown>): WealthAction | null {
  if (a.type === "estate") {
    if (a.move === "buy") {
      const ltv = share(a.ltv, 0.8);
      const binding = Number(a.binding);
      if (a.payer !== undefined && !id(a.payer)) return null;
      return id(a.offerId) && ltv !== null && oneOf(BINDINGS, binding)
        ? { type: "estate", move: "buy", offerId: a.offerId, ltv, binding, ...(a.ungesehen === true ? { ungesehen: true } : {}), ...(a.payer !== undefined ? { payer: a.payer as string } : {}) }
        : null;
    }
    if (a.move === "visit") return id(a.offerId) ? { type: "estate", move: "visit", offerId: a.offerId } : null;
    return (a.move === "sell" || a.move === "renovate" || a.move === "relet") && id(a.propertyId) ? { type: "estate", move: a.move, propertyId: a.propertyId } : null;
  }
  if (a.type === "alt") {
    if (a.payer !== undefined && !id(a.payer)) return null;
    if ((a.move === "infra" || a.move === "credit") && id(a.offerId)) return { type: "alt", move: a.move, offerId: a.offerId, ...(a.payer !== undefined ? { payer: a.payer as string } : {}) };
    return a.move === "sellInfra" && id(a.stakeId) ? { type: "alt", move: "sellInfra", stakeId: a.stakeId } : null;
  }
  if (a.type === "foundation") {
    const amount = Number(a.amount);
    if (!Number.isInteger(amount) || amount <= 0 || amount > 100_000_000) return null;
    if (a.move === "found") return oneOf(PURPOSES, a.purpose) ? { type: "foundation", move: "found", amount, purpose: a.purpose } : null;
    return a.move === "give" ? { type: "foundation", move: "give", amount } : null;
  }
  switch (a.move) {
    case "choose":
      return oneOf(HEIRS, a.heir) ? { type: "dynasty", move: "choose", heir: a.heir } : null;
    case "mentor":
    case "handover":
      return { type: "dynasty", move: a.move };
    case "charter":
      return oneOf(CHARTER, a.article) ? { type: "dynasty", move: "charter", article: a.article } : null;
    case "council": {
      const choice = Number(a.choice);
      return choice === 0 || choice === 1 ? { type: "dynasty", move: "council", choice } : null;
    }
    case "strategy":
      return oneOf(STRATEGIES, a.strategy) ? { type: "dynasty", move: "strategy", strategy: a.strategy } : null;
    default:
      return null;
  }
}
