const Goal = require('../models/Goal');
const GoalAttachment = require('../models/GoalAttachment');
const { deleteFile } = require('../services/storageService');
const { AppError } = require('../middleware/errorMiddleware');

const getGoals = async (req, res, next) => {
  try {
    const { timeframe, category, status } = req.query;
    const query = { user: req.user._id };

    if (timeframe && timeframe !== 'all') query.timeframe = timeframe;
    if (category && category !== 'all') query.category = category;
    if (status && status !== 'all') query.status = status;

    const [goals, attachments] = await Promise.all([
      Goal.find(query).sort({ createdAt: -1 }).lean(),
      GoalAttachment.find({ user: req.user._id }).sort({ createdAt: -1 }).lean(),
    ]);

    const attByGoal = new Map();
    for (const att of attachments) {
      const key = String(att.goal);
      if (!attByGoal.has(key)) attByGoal.set(key, []);
      attByGoal.get(key).push(att);
    }

    const enriched = goals.map((g) => ({
      ...g,
      attachments: attByGoal.get(String(g._id)) || [],
    }));

    res.status(200).json({ success: true, goals: enriched });
  } catch (error) {
    next(error);
  }
};

const createGoal = async (req, res, next) => {
  try {
    const payload = { ...req.body, user: req.user._id };
    if (payload.currentValue >= payload.targetValue) {
      payload.status = 'Completed';
    }
    const goal = await Goal.create(payload);
    res.status(201).json({ success: true, goal: { ...goal.toObject(), attachments: [] } });
  } catch (error) {
    next(error);
  }
};

const updateGoal = async (req, res, next) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) return next(new AppError('Goal not found.', 404));

    Object.assign(goal, req.body);
    if (goal.currentValue >= goal.targetValue && goal.status === 'Active') {
      goal.status = 'Completed';
    }
    await goal.save();
    const attachments = await GoalAttachment.find({ user: req.user._id, goal: goal._id }).lean();
    res.status(200).json({ success: true, goal: { ...goal.toObject(), attachments } });
  } catch (error) {
    next(error);
  }
};

const deleteGoal = async (req, res, next) => {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!goal) return next(new AppError('Goal not found.', 404));

    const attachments = await GoalAttachment.find({ user: req.user._id, goal: goal._id });
    for (const att of attachments) {
      await deleteFile(att.fileId);
    }
    await GoalAttachment.deleteMany({ user: req.user._id, goal: goal._id });

    res.status(200).json({ success: true, message: 'Goal deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getGoals, createGoal, updateGoal, deleteGoal };
