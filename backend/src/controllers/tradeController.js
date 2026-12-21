const Trade = require('../models/Trade');
const TradeAttachment = require('../models/TradeAttachment');
const { deleteFile } = require('../services/storageService');
const { calculateTradeFinancials } = require('../utils/tradeCalculations');
const { toDateKey } = require('../utils/dateHelpers');
const { AppError } = require('../middleware/errorMiddleware');

const buildTradeQuery = (userId, queryParams) => {
  const { search, startDate, endDate, strategy, direction, status, pnl, exchange, segment, dateKey } = queryParams;
  const query = { user: userId };

  if (search) {
    query.$or = [
      { symbol: { $regex: search, $options: 'i' } },
      { instrumentName: { $regex: search, $options: 'i' } },
    ];
  }
  if (dateKey) {
    query.dateKey = dateKey;
  } else if (startDate || endDate) {
    query.tradingDate = {};
    if (startDate) query.tradingDate.$gte = new Date(`${startDate}T00:00:00.000Z`);
    if (endDate) query.tradingDate.$lte = new Date(`${endDate}T23:59:59.999Z`);
  }
  if (strategy && strategy !== 'all') query.strategy = strategy;
  if (direction && direction !== 'all') query.direction = direction;
  if (status && status !== 'all') query.status = status;
  if (exchange && exchange !== 'all') query.exchange = exchange;
  if (segment && segment !== 'all') query.segment = segment;

  if (pnl === 'profit') {
    query.status = 'Closed';
    query.netPnl = { $gt: 0 };
  } else if (pnl === 'loss') {
    query.status = 'Closed';
    query.netPnl = { $lt: 0 };
  }

  return query;
};

const getTrades = async (req, res, next) => {
  try {
    const { sortBy = 'tradingDate', sortOrder = 'desc', page = 1, limit = 50 } = req.query;
    const query = buildTradeQuery(req.user._id, req.query);

    const allowedSort = ['tradingDate', 'netPnl', 'grossPnl', 'symbol', 'createdAt'];
    const sortField = allowedSort.includes(sortBy) ? sortBy : 'tradingDate';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const maxLimit = Math.min(200, Math.max(1, Number(limit)));
    const skip = (Math.max(1, Number(page)) - 1) * maxLimit;

    const [trades, total] = await Promise.all([
      Trade.find(query)
        .populate('strategy', 'name')
        .sort({ [sortField]: sortDir, createdAt: -1 })
        .skip(skip)
        .limit(maxLimit)
        .lean(),
      Trade.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      trades,
      pagination: {
        total,
        page: Number(page),
        limit: maxLimit,
        pages: Math.ceil(total / maxLimit),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getTradeById = async (req, res, next) => {
  try {
    const trade = await Trade.findOne({ _id: req.params.id, user: req.user._id })
      .populate('strategy', 'name')
      .populate('account', 'name broker');
    if (!trade) return next(new AppError('Trade not found.', 404));

    const attachments = await TradeAttachment.find({ trade: trade._id, user: req.user._id }).lean();
    res.status(200).json({ success: true, trade, attachments });
  } catch (error) {
    next(error);
  }
};

const createTrade = async (req, res, next) => {
  try {
    const tz = req.user.preferences?.timezone || 'Asia/Kolkata';
    const body = { ...req.body };

    if (!body.strategy) body.strategy = null;
    if (!body.account) body.account = null;

    if (body.status === 'Closed' && (body.exitPrice === null || body.exitPrice === undefined || body.exitPrice === '')) {
      if (!Array.isArray(body.partialExits) || body.partialExits.length === 0) {
        return next(new AppError('Exit price is required for a Closed trade.', 400));
      }
    }

    const tradingDate = new Date(body.tradingDate);
    const dateKey = body.dateKey || toDateKey(tradingDate, tz);
    const financials = calculateTradeFinancials(body);

    const trade = await Trade.create({
      ...body,
      user: req.user._id,
      tradingDate,
      dateKey,
      ...financials,
    });

    const populated = await Trade.findById(trade._id).populate('strategy', 'name');
    res.status(201).json({ success: true, trade: populated });
  } catch (error) {
    next(error);
  }
};

const updateTrade = async (req, res, next) => {
  try {
    const trade = await Trade.findOne({ _id: req.params.id, user: req.user._id });
    if (!trade) return next(new AppError('Trade not found.', 404));

    const tz = req.user.preferences?.timezone || 'Asia/Kolkata';
    const updates = { ...req.body };
    if (updates.strategy === '') updates.strategy = null;
    if (updates.account === '') updates.account = null;

    Object.assign(trade, updates);

    if (updates.tradingDate && !updates.dateKey) {
      trade.dateKey = toDateKey(new Date(updates.tradingDate), tz);
    }

    const financials = calculateTradeFinancials(trade);
    trade.totalCharges = financials.totalCharges;
    trade.grossPnl = financials.grossPnl;
    trade.netPnl = financials.netPnl;

    await trade.save();
    const populated = await Trade.findById(trade._id).populate('strategy', 'name');
    res.status(200).json({ success: true, trade: populated });
  } catch (error) {
    next(error);
  }
};

const deleteTrade = async (req, res, next) => {
  try {
    const trade = await Trade.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!trade) return next(new AppError('Trade not found.', 404));

    const attachments = await TradeAttachment.find({ trade: trade._id, user: req.user._id });
    for (const att of attachments) {
      await deleteFile(att.fileId);
    }
    await TradeAttachment.deleteMany({ trade: trade._id, user: req.user._id });

    res.status(200).json({ success: true, message: 'Trade deleted.' });
  } catch (error) {
    next(error);
  }
};

const exportTradesCsv = async (req, res, next) => {
  try {
    const query = buildTradeQuery(req.user._id, req.query);
    const trades = await Trade.find(query)
      .populate('strategy', 'name')
      .sort({ tradingDate: -1 })
      .lean();

    const headers = [
      'Date',
      'Symbol',
      'Instrument',
      'Exchange',
      'Segment',
      'Trade Type',
      'Direction',
      'Status',
      'Entry Price',
      'Exit Price',
      'Quantity',
      'Gross PnL',
      'Charges',
      'Net PnL',
      'Strategy',
    ];

    const escapeCsv = (val) => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = trades.map((t) =>
      [
        t.dateKey,
        t.symbol,
        t.instrumentName,
        t.exchange,
        t.segment,
        t.tradeType,
        t.direction,
        t.status,
        t.entryPrice,
        t.exitPrice ?? '',
        t.quantity,
        t.grossPnl,
        t.totalCharges,
        t.netPnl,
        t.strategy?.name || '',
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="tradeflow-trades.csv"');
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTrades,
  getTradeById,
  createTrade,
  updateTrade,
  deleteTrade,
  exportTradesCsv,
};
