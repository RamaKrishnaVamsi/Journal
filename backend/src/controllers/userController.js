const User = require('../models/User');
const Task = require('../models/Task');
const CalendarEvent = require('../models/CalendarEvent');
const Habit = require('../models/Habit');
const HabitCompletion = require('../models/HabitCompletion');
const Note = require('../models/Note');
const Goal = require('../models/Goal');
const Trade = require('../models/Trade');
const TradingStrategy = require('../models/TradingStrategy');
const { TradingMistake } = require('../models/TradingMistake');
const TradeAttachment = require('../models/TradeAttachment');
const TradingAccount = require('../models/TradingAccount');
const { deleteFile } = require('../services/storageService');
const { AppError } = require('../middleware/errorMiddleware');

const updateProfile = async (req, res, next) => {
  try {
    const { name, email, profileImage } = req.body;
    const user = await User.findById(req.user._id);

    if (email && email.toLowerCase() !== user.email) {
      const exists = await User.findOne({ email: email.toLowerCase() });
      if (exists) return next(new AppError('Email already in use.', 409));
      user.email = email.toLowerCase();
    }
    if (name !== undefined) user.name = name;
    if (profileImage !== undefined) user.profileImage = profileImage;

    await user.save();
    res.status(200).json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!(await user.comparePassword(currentPassword))) {
      return next(new AppError('Current password is incorrect.', 401));
    }

    user.password = newPassword;
    await user.save();
    res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
};

const updatePreferences = async (req, res, next) => {
  try {
    const { preferences, tradingPreferences } = req.body;
    const user = await User.findById(req.user._id);

    if (preferences) {
      user.preferences = {
        ...user.preferences.toObject(),
        ...preferences,
        notifications: {
          ...(user.preferences.notifications?.toObject?.() || user.preferences.notifications || {}),
          ...(preferences.notifications || {}),
        },
      };
    }

    if (tradingPreferences) {
      user.tradingPreferences = {
        ...user.tradingPreferences.toObject(),
        ...tradingPreferences,
      };
    }

    await user.save();
    res.status(200).json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

const getTradingAccounts = async (req, res, next) => {
  try {
    const accounts = await TradingAccount.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: 1 });
    res.status(200).json({ success: true, accounts });
  } catch (error) {
    next(error);
  }
};

const createTradingAccount = async (req, res, next) => {
  try {
    if (req.body.isDefault) {
      await TradingAccount.updateMany({ user: req.user._id }, { isDefault: false });
    }
    const account = await TradingAccount.create({ ...req.body, user: req.user._id });
    res.status(201).json({ success: true, account });
  } catch (error) {
    next(error);
  }
};

const updateTradingAccount = async (req, res, next) => {
  try {
    const account = await TradingAccount.findOne({ _id: req.params.id, user: req.user._id });
    if (!account) return next(new AppError('Trading account not found.', 404));

    if (req.body.isDefault) {
      await TradingAccount.updateMany({ user: req.user._id }, { isDefault: false });
    }

    Object.assign(account, req.body);
    await account.save();
    res.status(200).json({ success: true, account });
  } catch (error) {
    next(error);
  }
};

const deleteTradingAccount = async (req, res, next) => {
  try {
    const account = await TradingAccount.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!account) return next(new AppError('Trading account not found.', 404));
    res.status(200).json({ success: true, message: 'Trading account deleted.' });
  } catch (error) {
    next(error);
  }
};

const exportBackup = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [tasks, events, habits, completions, notes, goals, trades, strategies, mistakes, accounts] =
      await Promise.all([
        Task.find({ user: userId }).lean(),
        CalendarEvent.find({ user: userId }).lean(),
        Habit.find({ user: userId }).lean(),
        HabitCompletion.find({ user: userId }).lean(),
        Note.find({ user: userId }).lean(),
        Goal.find({ user: userId }).lean(),
        Trade.find({ user: userId }).lean(),
        TradingStrategy.find({ user: userId }).lean(),
        TradingMistake.find({ user: userId }).lean(),
        TradingAccount.find({ user: userId }).lean(),
      ]);

    res.status(200).json({
      success: true,
      exportedAt: new Date().toISOString(),
      data: {
        tasks,
        events,
        habits,
        habitCompletions: completions,
        notes,
        goals,
        trades,
        strategies,
        mistakes,
        tradingAccounts: accounts,
      },
    });
  } catch (error) {
    next(error);
  }
};

const deleteAccount = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const attachments = await TradeAttachment.find({ user: userId });
    for (const att of attachments) {
      await deleteFile(att.fileId);
    }

    await Promise.all([
      Task.deleteMany({ user: userId }),
      CalendarEvent.deleteMany({ user: userId }),
      Habit.deleteMany({ user: userId }),
      HabitCompletion.deleteMany({ user: userId }),
      Note.deleteMany({ user: userId }),
      Goal.deleteMany({ user: userId }),
      Trade.deleteMany({ user: userId }),
      TradingStrategy.deleteMany({ user: userId }),
      TradingMistake.deleteMany({ user: userId }),
      TradeAttachment.deleteMany({ user: userId }),
      TradingAccount.deleteMany({ user: userId }),
      User.findByIdAndDelete(userId),
    ]);

    res.clearCookie('token');
    res.status(200).json({ success: true, message: 'Account and all associated data deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  updateProfile,
  updatePassword,
  updatePreferences,
  getTradingAccounts,
  createTradingAccount,
  updateTradingAccount,
  deleteTradingAccount,
  exportBackup,
  deleteAccount,
};
