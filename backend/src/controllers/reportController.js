const Task = require('../models/Task');
const Habit = require('../models/Habit');
const HabitCompletion = require('../models/HabitCompletion');
const Trade = require('../models/Trade');
const TradingStrategy = require('../models/TradingStrategy');
const { TradingMistake } = require('../models/TradingMistake');
const { calculateTradingMetrics, round2 } = require('../utils/tradeCalculations');

const getDateRange = (period, startDate, endDate) => {
  const now = new Date();
  let start;
  let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (startDate && endDate) {
    start = new Date(`${startDate}T00:00:00.000Z`);
    end = new Date(`${endDate}T23:59:59.999Z`);
    return { start, end };
  }

  if (period === 'daily') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  } else if (period === 'weekly') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
  } else {
    // monthly default
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  }
  return { start, end };
};

const getProductivityReport = async (req, res, next) => {
  try {
    const { period = 'weekly', startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);

    const [tasks, habits, completions] = await Promise.all([
      Task.find({ user: req.user._id, createdAt: { $lte: end } }).lean(),
      Habit.find({ user: req.user._id, isActive: true }).lean(),
      HabitCompletion.find({
        user: req.user._id,
        dateKey: {
          $gte: start.toISOString().slice(0, 10),
          $lte: end.toISOString().slice(0, 10),
        },
      }).lean(),
    ]);

    const completedInPeriod = tasks.filter(
      (t) => t.completedAt && new Date(t.completedAt) >= start && new Date(t.completedAt) <= end
    );
    const createdInPeriod = tasks.filter(
      (t) => new Date(t.createdAt) >= start && new Date(t.createdAt) <= end
    );

    const byCategory = {};
    for (const t of tasks) {
      const cat = t.category || 'General';
      if (!byCategory[cat]) byCategory[cat] = { category: cat, total: 0, completed: 0 };
      byCategory[cat].total += 1;
      if (t.status === 'Completed') byCategory[cat].completed += 1;
    }

    res.status(200).json({
      success: true,
      period,
      range: { start, end },
      summary: {
        totalTasks: tasks.length,
        createdInPeriod: createdInPeriod.length,
        completedInPeriod: completedInPeriod.length,
        pendingTasks: tasks.filter((t) => t.status !== 'Completed').length,
        activeHabits: habits.length,
        habitCheckinsInPeriod: completions.length,
      },
      byCategory: Object.values(byCategory),
      completedTasks: completedInPeriod,
    });
  } catch (error) {
    next(error);
  }
};

const getTradingReport = async (req, res, next) => {
  try {
    const { period = 'monthly', startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);

    const trades = await Trade.find({
      user: req.user._id,
      tradingDate: { $gte: start, $lte: end },
    })
      .populate('strategy', 'name')
      .sort({ tradingDate: -1 })
      .lean();

    const metrics = calculateTradingMetrics(trades);
    res.status(200).json({ success: true, period, range: { start, end }, metrics, trades });
  } catch (error) {
    next(error);
  }
};

const getStrategyReport = async (req, res, next) => {
  try {
    const [strategies, trades] = await Promise.all([
      TradingStrategy.find({ user: req.user._id }).lean(),
      Trade.find({ user: req.user._id, strategy: { $ne: null } }).lean(),
    ]);

    const rows = strategies.map((s) => {
      const sTrades = trades.filter((t) => t.strategy.toString() === s._id.toString());
      const m = calculateTradingMetrics(sTrades);
      return {
        _id: s._id,
        name: s.name,
        totalTrades: m.totalTrades,
        winningTrades: m.winningTrades,
        losingTrades: m.losingTrades,
        winRate: m.winRate,
        netPnl: m.netPnl,
        averageReturn: m.totalTrades > 0 ? round2(m.netPnl / m.totalTrades) : 0,
        profitFactor: m.profitFactor,
      };
    });

    res.status(200).json({ success: true, strategies: rows });
  } catch (error) {
    next(error);
  }
};

const getMistakeReport = async (req, res, next) => {
  try {
    const mistakes = await TradingMistake.find({ user: req.user._id })
      .populate('relatedTrade', 'symbol dateKey netPnl')
      .sort({ date: -1 })
      .lean();

    const byCategory = {};
    for (const m of mistakes) {
      if (!byCategory[m.category]) {
        byCategory[m.category] = { category: m.category, count: 0, financialImpact: 0 };
      }
      byCategory[m.category].count += 1;
      byCategory[m.category].financialImpact = round2(
        byCategory[m.category].financialImpact + (Number(m.financialImpact) || 0)
      );
    }

    res.status(200).json({
      success: true,
      totalMistakes: mistakes.length,
      byCategory: Object.values(byCategory).sort((a, b) => b.count - a.count),
      mistakes,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProductivityReport,
  getTradingReport,
  getStrategyReport,
  getMistakeReport,
};
