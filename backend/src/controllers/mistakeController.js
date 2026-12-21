const { TradingMistake, MISTAKE_CATEGORIES } = require('../models/TradingMistake');
const { AppError } = require('../middleware/errorMiddleware');

const getMistakes = async (req, res, next) => {
  try {
    const { category, startDate, endDate } = req.query;
    const query = { user: req.user._id };

    if (category && category !== 'all') query.category = category;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(`${startDate}T00:00:00.000Z`);
      if (endDate) query.date.$lte = new Date(`${endDate}T23:59:59.999Z`);
    }

    const mistakes = await TradingMistake.find(query)
      .populate('relatedTrade', 'symbol dateKey netPnl direction')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const frequencyMap = new Map();
    for (const cat of MISTAKE_CATEGORIES) frequencyMap.set(cat, { category: cat, count: 0, totalImpact: 0 });

    for (const m of mistakes) {
      const entry = frequencyMap.get(m.category) || { category: m.category, count: 0, totalImpact: 0 };
      entry.count += 1;
      entry.totalImpact += Number(m.financialImpact) || 0;
      frequencyMap.set(m.category, entry);
    }

    const frequency = Array.from(frequencyMap.values())
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);

    res.status(200).json({ success: true, mistakes, frequency, categories: MISTAKE_CATEGORIES });
  } catch (error) {
    next(error);
  }
};

const createMistake = async (req, res, next) => {
  try {
    const payload = { ...req.body, user: req.user._id };
    if (!payload.relatedTrade) payload.relatedTrade = null;
    const mistake = await TradingMistake.create(payload);
    const populated = await TradingMistake.findById(mistake._id).populate(
      'relatedTrade',
      'symbol dateKey netPnl direction'
    );
    res.status(201).json({ success: true, mistake: populated });
  } catch (error) {
    next(error);
  }
};

const updateMistake = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (updates.relatedTrade === '') updates.relatedTrade = null;
    const mistake = await TradingMistake.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      updates,
      { new: true, runValidators: true }
    ).populate('relatedTrade', 'symbol dateKey netPnl direction');

    if (!mistake) return next(new AppError('Mistake record not found.', 404));
    res.status(200).json({ success: true, mistake });
  } catch (error) {
    next(error);
  }
};

const deleteMistake = async (req, res, next) => {
  try {
    const mistake = await TradingMistake.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!mistake) return next(new AppError('Mistake record not found.', 404));
    res.status(200).json({ success: true, message: 'Mistake record deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getMistakes, createMistake, updateMistake, deleteMistake };
