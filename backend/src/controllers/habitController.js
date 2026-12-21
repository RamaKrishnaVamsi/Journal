const Habit = require('../models/Habit');
const HabitCompletion = require('../models/HabitCompletion');
const { getTodayDateKey } = require('../utils/dateHelpers');
const { AppError } = require('../middleware/errorMiddleware');

const prevDateKey = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
};

const computeStreaks = (dateKeysSet, todayKey) => {
  if (!dateKeysSet || dateKeysSet.size === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Current streak: count backwards from todayKey; if today not completed, check from yesterday
  let currentStreak = 0;
  let cursor = dateKeysSet.has(todayKey) ? todayKey : prevDateKey(todayKey);
  while (dateKeysSet.has(cursor)) {
    currentStreak += 1;
    cursor = prevDateKey(cursor);
  }

  // Longest streak across all sorted dates
  const sorted = Array.from(dateKeysSet).sort();
  let longestStreak = 0;
  let run = 0;
  let expectedNext = null;

  for (const key of sorted) {
    if (expectedNext === null || key === expectedNext) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + 1);
    expectedNext = dt.toISOString().slice(0, 10);
  }

  return { currentStreak, longestStreak };
};

const getHabits = async (req, res, next) => {
  try {
    const tz = req.user.preferences?.timezone || 'Asia/Kolkata';
    const todayKey = req.query.todayKey || getTodayDateKey(tz);

    const [habits, completions] = await Promise.all([
      Habit.find({ user: req.user._id }).sort({ createdAt: 1 }).lean(),
      HabitCompletion.find({ user: req.user._id, completed: true }).lean(),
    ]);

    const completionsByHabit = new Map();
    for (const c of completions) {
      const hId = c.habit.toString();
      if (!completionsByHabit.has(hId)) completionsByHabit.set(hId, new Set());
      completionsByHabit.get(hId).add(c.dateKey);
    }

    const enriched = habits.map((h) => {
      const datesSet = completionsByHabit.get(h._id.toString()) || new Set();
      const { currentStreak, longestStreak } = computeStreaks(datesSet, todayKey);
      return {
        ...h,
        completedDates: Array.from(datesSet).sort(),
        completedToday: datesSet.has(todayKey),
        currentStreak,
        longestStreak,
        totalCompletions: datesSet.size,
      };
    });

    res.status(200).json({ success: true, habits: enriched, todayKey });
  } catch (error) {
    next(error);
  }
};

const createHabit = async (req, res, next) => {
  try {
    const habit = await Habit.create({ ...req.body, user: req.user._id });
    res.status(201).json({
      success: true,
      habit: {
        ...habit.toObject(),
        completedDates: [],
        completedToday: false,
        currentStreak: 0,
        longestStreak: 0,
        totalCompletions: 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateHabit = async (req, res, next) => {
  try {
    const habit = await Habit.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!habit) return next(new AppError('Habit not found.', 404));
    res.status(200).json({ success: true, habit });
  } catch (error) {
    next(error);
  }
};

const deleteHabit = async (req, res, next) => {
  try {
    const habit = await Habit.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!habit) return next(new AppError('Habit not found.', 404));
    await HabitCompletion.deleteMany({ user: req.user._id, habit: habit._id });
    res.status(200).json({ success: true, message: 'Habit deleted.' });
  } catch (error) {
    next(error);
  }
};

const toggleHabitCompletion = async (req, res, next) => {
  try {
    const habit = await Habit.findOne({ _id: req.params.id, user: req.user._id });
    if (!habit) return next(new AppError('Habit not found.', 404));

    const tz = req.user.preferences?.timezone || 'Asia/Kolkata';
    const dateKey = req.body.dateKey || getTodayDateKey(tz);

    const existing = await HabitCompletion.findOne({
      user: req.user._id,
      habit: habit._id,
      dateKey,
    });

    let completed = true;
    if (existing) {
      await HabitCompletion.deleteOne({ _id: existing._id });
      completed = false;
    } else {
      await HabitCompletion.create({
        user: req.user._id,
        habit: habit._id,
        dateKey,
        completed: true,
        note: req.body.note || '',
      });
    }

    res.status(200).json({ success: true, dateKey, completed });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  toggleHabitCompletion,
};
