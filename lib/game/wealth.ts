import { altMonth, buyInfra, giveCredit, sellInfra } from "./alternatives";
import { visitProperty, buyProperty, estateMonth, reletProperty, renovateProperty, sellProperty } from "./estate";
import { chooseHeir, decideCouncil, dynastyMonth, handover, mentor, setStrategy, signCharter } from "./dynasty";
import { foundationMonth, foundFoundation, giveFoundation, managedAssets, recordLegacy } from "./legacy";
import type { Ctx } from "./mna-core";
import type { IncomeLines } from "./types";
import type { WealthAction } from "./wealth-types";

// Vermögen und Vermächtnis an einer Stelle: die Engine ruft nur playWealth
// für die Züge und wealthMonth beim Monatsabschluss.

export function playWealth(ctx: Ctx, action: WealthAction): void {
  switch (action.type) {
    case "estate":
      if (action.move === "buy") buyProperty(ctx, action.offerId, action.ltv, action.binding, action.payer, action.ungesehen);
      else if (action.move === "visit") visitProperty(ctx, action.offerId);
      else if (action.move === "sell") sellProperty(ctx, action.propertyId);
      else if (action.move === "relet") reletProperty(ctx, action.propertyId);
      else renovateProperty(ctx, action.propertyId);
      return;
    case "alt":
      if (action.move === "sellInfra") sellInfra(ctx, action.stakeId);
      else if (action.move === "infra") buyInfra(ctx, action.offerId, action.payer);
      else giveCredit(ctx, action.offerId, action.payer);
      return;
    case "foundation":
      if (action.move === "found") foundFoundation(ctx, action.amount, action.purpose);
      else giveFoundation(ctx, action.amount);
      return;
    case "dynasty":
      switch (action.move) {
        case "choose":
          return chooseHeir(ctx, action.heir);
        case "mentor":
          return mentor(ctx);
        case "charter":
          return signCharter(ctx, action.article);
        case "council":
          return decideCouncil(ctx, action.choice);
        case "handover":
          return handover(ctx);
        case "strategy":
          return setStrategy(ctx, action.strategy);
      }
  }
}

/** Property, infrastructure and private credit, foundation, family and the legacy chart: once per month close, before the stock market moves. */
export function wealthMonth(ctx: Ctx, month: number, income: IncomeLines, notes: string[], konto?: (was: string) => void): void {
  estateMonth(ctx, month, income, notes);
  konto?.("Immobilien: Miete, Zinsen und Tilgung");
  altMonth(ctx, month, income, notes);
  konto?.("Infrastruktur und Private Credit");
  foundationMonth(ctx, month, income, notes);
  konto?.("Stiftung");
  dynastyMonth(ctx, month, income, notes);
  konto?.("Nachfolge");
  const worth = ctx.worth();
  recordLegacy(ctx.state, month + 1, worth);
  const aum = managedAssets(ctx.state, worth).total;
  if (aum > (ctx.state.wealth?.aumPeak ?? 0)) {
    ctx.state.wealth = ctx.state.wealth ?? {};
    ctx.state.wealth.aumPeak = Math.round(aum);
  }
}
