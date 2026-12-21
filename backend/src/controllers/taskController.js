const Task = require('../models/Task');
const { AppError } = require('../middleware/errorMiddleware');

const getTasks = async (req, res, next) => {
  try {
    const {
      view = 'all',
      status,
      priority,
      category,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 100,
    } = req.query;

    const query = { user: req.user._id };

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (view === 'today') {
      query.dueDate = { $gte: startOfToday, $lte: endOfToday };
    } else if (view === 'upcoming') {
      query.dueDate = { $gt: endOfToday };
      query.status = { $ne: 'Completed' };
    } else if (view === 'overdue') {
      query.dueDate = { $lt: startOfToday };
      query.status = { $ne: 'Completed' };
    } else if (view === 'completed') {
      query.status = 'Completed';
    }

    if (status && status !== 'all') query.status = status;
    if (priority && priority !== 'all') query.priority = priority;
    if (category && category !== 'all') query.category = category;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
      ];
    }

    const allowedSort = ['createdAt', 'dueDate', 'priority', 'title', 'order', 'updatedAt'];
    const sortField = allowedSort.includes(sortBy) ? sortBy : 'createdAt';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(200, Math.max(1, Number(limit)));
    const maxLimit = Math.min(200, Math.max(1, Number(limit)));

    const [tasks, total] = await Promise.all([
      Task.find(query).sort({ [sortField]: sortDir, createdAt: -1 }).skip(skip).limit(maxLimit),
      Task.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      tasks,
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

const createTask = async (req, res, next) => {
  try {
    const payload = { ...req.body, user: req.user._id };
    if (payload.status === 'Completed' && !payload.completedAt) {
      payload.completedAt = new Date();
    }
    const task = await Task.create(payload);
    res.status(201).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) return next(new AppError('Task not found.', 404));

    const prevStatus = task.status;
    Object.assign(task, req.body);

    if (task.status === 'Completed' && prevStatus !== 'Completed') {
      task.completedAt = new Date();

      // If recurring task is completed, automatically create next occurrence
      if (task.recurring?.enabled && task.recurring.frequency !== 'none') {
        const nextDue = task.dueDate ? new Date(task.dueDate) : new Date();
        if (task.recurring.frequency === 'daily') nextDue.setDate(nextDue.getDate() + 1);
        else if (task.recurring.frequency === 'weekly') nextDue.setDate(nextDue.getDate() + 7);
        else if (task.recurring.frequency === 'monthly') nextDue.setMonth(nextDue.getMonth() + 1);

        await Task.create({
          user: req.user._id,
          title: task.title,
          description: task.description,
          category: task.category,
          priority: task.priority,
          status: 'Pending',
          dueDate: nextDue,
          recurring: task.recurring,
          tags: task.tags,
          subtasks: task.subtasks.map((s) => ({ title: s.title, completed: false })),
        });
      }
    } else if (task.status !== 'Completed') {
      task.completedAt = null;
    }

    await task.save();
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!task) return next(new AppError('Task not found.', 404));
    res.status(200).json({ success: true, message: 'Task deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getTasks, createTask, updateTask, deleteTask };
