const toPaise = (val) => Math.round((Number(val) || 0) * 100);
const fromPaise = (paise) => Math.round(paise) / 100;
const round2 = (val) => Math.round((Number(val) || 0) * 100) / 100;

/**
 * Compute total charges, gross P&L, and net P&L for a trade using integer paise math.
 * Open trades always have realized grossPnl = 0 and netPnl = 0 unless partialExits exist.
 */
const calculateTradeFinancials = (tradeInput) => {
  const brokerageP = toPaise(tradeInput.brokerage);
  const exchangeP = toPaise(tradeInput.exchangeCharges);
  const taxesP = toPaise(tradeInput.taxes);
  const otherP = toPaise(tradeInput.otherCharges);
  const totalChargesP = brokerageP + exchangeP + taxesP + otherP;

  const entryPrice = Number(tradeInput.entryPrice) || 0;
  const quantity = Number(tradeInput.quantity) || 0;
  const direction = tradeInput.direction === 'Short' ? 'Short' : 'Long';
  const status = tradeInput.status === 'Open' ? 'Open' : 'Closed';

  let grossPnlP = 0;

  if (Array.isArray(tradeInput.partialExits) && tradeInput.partialExits.length > 0) {
    let exitedQty = 0;
    for (const part of tradeInput.partialExits) {
      const pQty = Number(part.quantity) || 0;
      const pExit = Number(part.exitPrice) || 0;
      const diff = direction === 'Long' ? pExit - entryPrice : entryPrice - pExit;
      grossPnlP += Math.round(diff * pQty * 100);
      exitedQty += pQty;
    }
    if (status === 'Closed' && tradeInput.exitPrice !== null && tradeInput.exitPrice !== undefined && tradeInput.exitPrice !== '') {
      const remainingQty = Math.max(0, quantity - exitedQty);
      if (remainingQty > 0) {
        const exitPrice = Number(tradeInput.exitPrice) || 0;
        const diff = direction === 'Long' ? exitPrice - entryPrice : entryPrice - exitPrice;
        grossPnlP += Math.round(diff * remainingQty * 100);
      }
    }
  } else if (status === 'Closed' && tradeInput.exitPrice !== null && tradeInput.exitPrice !== undefined && tradeInput.exitPrice !== '') {
    const exitPrice = Number(tradeInput.exitPrice) || 0;
    const diff = direction === 'Long' ? exitPrice - entryPrice : entryPrice - exitPrice;
    grossPnlP = Math.round(diff * quantity * 100);
  }

  // Realized net P&L only subtracts charges when there is a realized exit (Closed or partialExits)
  const hasRealizedExit = status === 'Closed' || (Array.isArray(tradeInput.partialExits) && tradeInput.partialExits.length > 0);
  const netPnlP = hasRealizedExit ? grossPnlP - totalChargesP : 0;

  return {
    totalCharges: fromPaise(totalChargesP),
    grossPnl: fromPaise(grossPnlP),
    netPnl: fromPaise(netPnlP),
  };
};

/**
 * Compute comprehensive trading analytics from an array of trade documents.
 * Only Closed trades are included in realized win/loss/P&L metrics.
 */
const calculateTradingMetrics = (trades = []) => {
  const closedTrades = trades
    .filter((t) => t.status === 'Closed')
    .sort((a, b) => new Date(a.tradingDate) - new Date(b.tradingDate));

  const openTradesCount = trades.filter((t) => t.status === 'Open').length;
  const totalTrades = closedTrades.length;

  let winningTrades = 0;
  let losingTrades = 0;
  let breakevenTrades = 0;

  let grossProfitP = 0;
  let grossLossAbsP = 0;
  let totalChargesP = 0;
  let totalNetPnlP = 0;
  let totalWinningNetP = 0;
  let totalLosingNetP = 0;

  let runningEquityP = 0;
  let peakEquityP = 0;
  let maxDrawdownP = 0;

  const dailyMap = new Map();
  const equityCurve = [];

  for (const t of closedTrades) {
    const gP = toPaise(t.grossPnl);
    const cP = toPaise(t.totalCharges);
    const nP = toPaise(t.netPnl);

    totalChargesP += cP;
    totalNetPnlP += nP;

    if (gP > 0) grossProfitP += gP;
    else if (gP < 0) grossLossAbsP += Math.abs(gP);

    if (nP > 0) {
      winningTrades += 1;
      totalWinningNetP += nP;
    } else if (nP < 0) {
      losingTrades += 1;
      totalLosingNetP += nP;
    } else {
      breakevenTrades += 1;
    }

    runningEquityP += nP;
    if (runningEquityP > peakEquityP) peakEquityP = runningEquityP;
    const ddP = peakEquityP - runningEquityP;
    if (ddP > maxDrawdownP) maxDrawdownP = ddP;

    const dKey = t.dateKey || new Date(t.tradingDate).toISOString().slice(0, 10);
    dailyMap.set(dKey, (dailyMap.get(dKey) || 0) + nP);

    equityCurve.push({
      date: dKey,
      symbol: t.symbol,
      netPnl: fromPaise(nP),
      cumulativePnl: fromPaise(runningEquityP),
    });
  }

  let bestDay = { date: null, pnl: 0 };
  let worstDay = { date: null, pnl: 0 };
  if (dailyMap.size > 0) {
    let first = true;
    for (const [date, pnlP] of dailyMap.entries()) {
      const pnl = fromPaise(pnlP);
      if (first) {
        bestDay = { date, pnl };
        worstDay = { date, pnl };
        first = false;
      } else {
        if (pnl > bestDay.pnl) bestDay = { date, pnl };
        if (pnl < worstDay.pnl) worstDay = { date, pnl };
      }
    }
  }

  const winRate = totalTrades > 0 ? round2((winningTrades / totalTrades) * 100) : 0;
  const averageWin = winningTrades > 0 ? fromPaise(Math.round(totalWinningNetP / winningTrades)) : 0;
  const averageLoss = losingTrades > 0 ? fromPaise(Math.round(totalLosingNetP / losingTrades)) : 0;
  const profitFactor =
    grossLossAbsP > 0
      ? round2(grossProfitP / grossLossAbsP)
      : grossProfitP > 0
      ? null
      : 0;

  const tradingDays = dailyMap.size;
  const averageTradesPerDay = tradingDays > 0 ? round2(totalTrades / tradingDays) : 0;

  return {
    totalTrades,
    openTradesCount,
    winningTrades,
    losingTrades,
    breakevenTrades,
    winRate,
    grossProfit: fromPaise(grossProfitP),
    grossLoss: fromPaise(-grossLossAbsP),
    totalCharges: fromPaise(totalChargesP),
    netPnl: fromPaise(totalNetPnlP),
    averageWin,
    averageLoss,
    profitFactor,
    profitFactorInfinite: grossLossAbsP === 0 && grossProfitP > 0,
    maxDrawdown: fromPaise(maxDrawdownP),
    bestTradingDay: bestDay,
    worstTradingDay: worstDay,
    tradingDays,
    averageTradesPerDay,
    equityCurve,
  };
};

module.exports = {
  calculateTradeFinancials,
  calculateTradingMetrics,
  round2,
};
