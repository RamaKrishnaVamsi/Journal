const TradingStrategy = require('../models/TradingStrategy');
const Trade = require('../models/Trade');
const { calculateTradingMetrics, round2 } = require('../utils/tradeCalculations');
const { AppError } = require('../middleware/errorMiddleware');

const getStrategies = async (req, res, next) => {
  try {
    const [strategies, trades] = await Promise.all([
      TradingStrategy.find({ user: req.user._id }).sort({ createdAt: -1 }).lean(),
      Trade.find({ user: req.user._id, strategy: { $ne: null } }).lean(),
    ]);

    const tradesByStrategy = new Map();
    for (const t of trades) {
      const sId = t.strategy.toString();
      if (!tradesByStrategy.has(sId)) tradesByStrategy.set(sId, []);
      tradesByStrategy.get(sId).push(t);
    }

    const enriched = strategies.map((s) => {
      const sTrades = tradesByStrategy.get(s._id.toString()) || [];
      const metrics = calculateTradingMetrics(sTrades);
      const averageReturn = metrics.totalTrades > 0 ? round2(metrics.netPnl / metrics.totalTrades) : 0;

      return {
        ...s,
        stats: {
          totalTrades: metrics.totalTrades,
          openTradesCount: metrics.openTradesCount,
          winningTrades: metrics.winningTrades,
          losingTrades: metrics.losingTrades,
          winRate: metrics.winRate,
          netPnl: metrics.netPnl,
          averageReturn,
          profitFactor: metrics.profitFactor,
          profitFactorInfinite: metrics.profitFactorInfinite,
        },
      };
    });

    res.status(200).json({ success: true, strategies: enriched });
  } catch (error) {
    next(error);
  }
};

const createStrategy = async (req, res, next) => {
  try {
    const strategy = await TradingStrategy.create({ ...req.body, user: req.user._id });
    res.status(201).json({ success: true, strategy });
  } catch (error) {
    next(error);
  }
};

const updateStrategy = async (req, res, next) => {
  try {
    const strategy = await TradingStrategy.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!strategy) return next(new AppError('Strategy not found.', 404));
    res.status(200).json({ success: true, strategy });
  } catch (error) {
    next(error);
  }
};

const deleteStrategy = async (req, res, next) => {
  try {
    const strategy = await TradingStrategy.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!strategy) return next(new AppError('Strategy not found.', 404));
    await Trade.updateMany({ user: req.user._id, strategy: strategy._id }, { strategy: null });
    res.status(200).json({ success: true, message: 'Strategy deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getStrategies, createStrategy, updateStrategy, deleteStrategy };
