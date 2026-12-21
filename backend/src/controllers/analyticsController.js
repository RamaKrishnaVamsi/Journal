const Task = require('../models/Task');
const CalendarEvent = require('../models/CalendarEvent');
const Habit = require('../models/Habit');
const HabitCompletion = require('../models/HabitCompletion');
const Trade = require('../models/Trade');
const TradingStrategy = require('../models/TradingStrategy');
const { calculateTradingMetrics, round2 } = require('../utils/tradeCalculations');
const { getTodayDateKey } = require('../utils/dateHelpers');

const getDashboardOverview = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const tz = req.user.preferences?.timezone || 'Asia/Kolkata';
    const todayKey = req.query.todayKey || getTodayDateKey(tz);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const [tasks, upcomingEvents, habits, todayHabitCompletions, allTrades] = await Promise.all([
      Task.find({ user: userId }).lean(),
      CalendarEvent.find({ user: userId, start: { $gte: startOfToday } })
        .sort({ start: 1 })
        .limit(6)
        .lean(),
      Habit.find({ user: userId, isActive: true }).lean(),
      HabitCompletion.find({ user: userId, dateKey: todayKey, completed: true }).lean(),
      Trade.find({ user: userId }).populate('strategy', 'name').sort({ tradingDate: -1 }).lean(),
    ]);

    // Productivity overview
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
    const pendingTasks = tasks.filter((t) => t.status !== 'Completed').length;
    const overdueTasks = tasks.filter(
      (t) => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < startOfToday
    ).length;

    const todaysTasks = tasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) >= startOfToday && new Date(t.dueDate) <= endOfToday
    );
    const todaysCompleted = todaysTasks.filter((t) => t.status === 'Completed').length;
    const dailyCompletionPct =
      todaysTasks.length > 0
        ? Math.round((todaysCompleted / todaysTasks.length) * 100)
        : totalTasks > 0
        ? Math.round((completedTasks / totalTasks) * 100)
        : 0;

    // Weekly productivity chart (last 7 days completed tasks)
    const weeklyProductivity = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() - i);
      const dEnd = new Date(d);
      dEnd.setHours(23, 59, 59, 999);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const completedOnDay = tasks.filter(
        (t) => t.completedAt && new Date(t.completedAt) >= d && new Date(t.completedAt) <= dEnd
      ).length;
      weeklyProductivity.push({ day: label, date: d.toISOString().slice(0, 10), completed: completedOnDay });
    }

    // Upcoming deadlines
    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) >= startOfToday)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 5);

    // Habit summary
    const habitCompletedSet = new Set(todayHabitCompletions.map((c) => c.habit.toString()));
    const habitSummary = {
      totalHabits: habits.length,
      completedToday: habits.filter((h) => habitCompletedSet.has(h._id.toString())).length,
    };

    // Trading overview (overall + today)
    const overallMetrics = calculateTradingMetrics(allTrades);
    const todayTrades = allTrades.filter((t) => t.dateKey === todayKey);
    const todayMetrics = calculateTradingMetrics(todayTrades);

    // Monthly trading performance (last 6 months)
    const monthlyMap = new Map();
    for (const t of allTrades) {
      if (t.status !== 'Closed') continue;
      const monthKey = (t.dateKey || '').slice(0, 7);
      if (!monthKey) continue;
      monthlyMap.set(monthKey, round2((monthlyMap.get(monthKey) || 0) + (t.netPnl || 0)));
    }
    const monthlyTrading = Array.from(monthlyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([month, netPnl]) => ({ month, netPnl }));

    res.status(200).json({
      success: true,
      todayKey,
      productivity: {
        totalTasks,
        completedTasks,
        pendingTasks,
        overdueTasks,
        dailyCompletionPct,
        todaysTasks: todaysTasks.slice(0, 6),
        upcomingDeadlines,
        weeklyProductivity,
      },
      trading: {
        todayNetPnl: todayMetrics.netPnl,
        totalTrades: overallMetrics.totalTrades,
        openTradesCount: overallMetrics.openTradesCount,
        winningTrades: overallMetrics.winningTrades,
        losingTrades: overallMetrics.losingTrades,
        winRate: overallMetrics.winRate,
        netPnl: overallMetrics.netPnl,
        recentTrades: allTrades.slice(0, 6),
        monthlyTrading,
      },
      habits: habitSummary,
      upcomingEvents,
    });
  } catch (error) {
    next(error);
  }
};

const getTradingAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate, strategy, direction } = req.query;
    const query = { user: req.user._id };

    if (startDate || endDate) {
      query.tradingDate = {};
      if (startDate) query.tradingDate.$gte = new Date(`${startDate}T00:00:00.000Z`);
      if (endDate) query.tradingDate.$lte = new Date(`${endDate}T23:59:59.999Z`);
    }
    if (strategy && strategy !== 'all') query.strategy = strategy;
    if (direction && direction !== 'all') query.direction = direction;

    const [trades, strategies] = await Promise.all([
      Trade.find(query).populate('strategy', 'name').sort({ tradingDate: 1 }).lean(),
      TradingStrategy.find({ user: req.user._id }).lean(),
    ]);

    const summary = calculateTradingMetrics(trades);

    // Daily P&L series
    const dailyMap = new Map();
    const monthlyMap = new Map();
    const weeklyMap = new Map();

    const closedTrades = trades.filter((t) => t.status === 'Closed');
    for (const t of closedTrades) {
      const dKey = t.dateKey;
      const mKey = dKey.slice(0, 7);

      // ISO week key YYYY-Www
      const dt = new Date(`${dKey}T00:00:00Z`);
      const dayNum = dt.getUTCDay() || 7;
      dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
      const wKey = `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

      if (!dailyMap.has(dKey)) dailyMap.set(dKey, { date: dKey, netPnl: 0, trades: 0, wins: 0, losses: 0 });
      const dObj = dailyMap.get(dKey);
      dObj.netPnl = round2(dObj.netPnl + t.netPnl);
      dObj.trades += 1;
      if (t.netPnl > 0) dObj.wins += 1;
      else if (t.netPnl < 0) dObj.losses += 1;

      if (!monthlyMap.has(mKey)) monthlyMap.set(mKey, { month: mKey, netPnl: 0, trades: 0 });
      const mObj = monthlyMap.get(mKey);
      mObj.netPnl = round2(mObj.netPnl + t.netPnl);
      mObj.trades += 1;

      if (!weeklyMap.has(wKey)) weeklyMap.set(wKey, { week: wKey, netPnl: 0, trades: 0 });
      const wObj = weeklyMap.get(wKey);
      wObj.netPnl = round2(wObj.netPnl + t.netPnl);
      wObj.trades += 1;
    }

    const dailyPnl = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const monthlyPnl = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));
    const weeklyPnl = Array.from(weeklyMap.values()).sort((a, b) => a.week.localeCompare(b.week));

    // Long vs Short performance
    const longMetrics = calculateTradingMetrics(trades.filter((t) => t.direction === 'Long'));
    const shortMetrics = calculateTradingMetrics(trades.filter((t) => t.direction === 'Short'));

    // Strategy performance breakdown
    const strategyBreakdown = strategies
      .map((s) => {
        const sTrades = trades.filter((t) => t.strategy && t.strategy._id.toString() === s._id.toString());
        const m = calculateTradingMetrics(sTrades);
        return {
          _id: s._id,
          name: s.name,
          totalTrades: m.totalTrades,
          winningTrades: m.winningTrades,
          losingTrades: m.losingTrades,
          winRate: m.winRate,
          netPnl: m.netPnl,
          profitFactor: m.profitFactor,
        };
      })
      .filter((s) => s.totalTrades > 0)
      .sort((a, b) => b.netPnl - a.netPnl);

    // Consistency: % of profitable trading days + rule adherence rate
    const profitableDays = dailyPnl.filter((d) => d.netPnl > 0).length;
    const profitableDayRate = dailyPnl.length > 0 ? round2((profitableDays / dailyPnl.length) * 100) : 0;
    const followedRulesCount = closedTrades.filter((t) => t.followedRules).length;
    const ruleAdherenceRate = closedTrades.length > 0 ? round2((followedRulesCount / closedTrades.length) * 100) : 0;

    res.status(200).json({
      success: true,
      summary,
      dailyPnl,
      weeklyPnl,
      monthlyPnl,
      longVsShort: {
        long: {
          totalTrades: longMetrics.totalTrades,
          winRate: longMetrics.winRate,
          netPnl: longMetrics.netPnl,
          profitFactor: longMetrics.profitFactor,
        },
        short: {
          totalTrades: shortMetrics.totalTrades,
          winRate: shortMetrics.winRate,
          netPnl: shortMetrics.netPnl,
          profitFactor: shortMetrics.profitFactor,
        },
      },
      strategyBreakdown,
      consistency: {
        profitableDays,
        totalTradingDays: dailyPnl.length,
        profitableDayRate,
        ruleAdherenceRate,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboardOverview, getTradingAnalytics };
