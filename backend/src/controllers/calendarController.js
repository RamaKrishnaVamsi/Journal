const CalendarEvent = require('../models/CalendarEvent');
const Task = require('../models/Task');
const { AppError } = require('../middleware/errorMiddleware');

const getEvents = async (req, res, next) => {
  try {
    const { start, end, category, includeTasks = 'true' } = req.query;
    const query = { user: req.user._id };

    if (start && end) {
      query.start = { $lte: new Date(end) };
      query.end = { $gte: new Date(start) };
    }
    if (category && category !== 'all') {
      query.category = category;
    }

    const events = await CalendarEvent.find(query).sort({ start: 1 }).lean();

    let taskEvents = [];
    if (includeTasks === 'true') {
      const taskQuery = { user: req.user._id, dueDate: { $ne: null } };
      if (start && end) {
        taskQuery.dueDate = { $gte: new Date(start), $lte: new Date(end) };
      }
      const tasks = await Task.find(taskQuery).lean();
      taskEvents = tasks.map((t) => ({
        _id: `task_${t._id}`,
        taskId: t._id,
        title: `Task: ${t.title}`,
        description: t.description,
        category: 'Work',
        start: t.dueDate,
        end: t.dueDate,
        allDay: true,
        isTaskDeadline: true,
        taskStatus: t.status,
        priority: t.priority,
      }));
    }

    res.status(200).json({ success: true, events, taskEvents });
  } catch (error) {
    next(error);
  }
};

const createEvent = async (req, res, next) => {
  try {
    const event = await CalendarEvent.create({
      ...req.body,
      user: req.user._id,
    });
    res.status(201).json({ success: true, event });
  } catch (error) {
    next(error);
  }
};

const updateEvent = async (req, res, next) => {
  try {
    const event = await CalendarEvent.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!event) return next(new AppError('Calendar event not found.', 404));
    res.status(200).json({ success: true, event });
  } catch (error) {
    next(error);
  }
};

const deleteEvent = async (req, res, next) => {
  try {
    const event = await CalendarEvent.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!event) return next(new AppError('Calendar event not found.', 404));
    res.status(200).json({ success: true, message: 'Event deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getEvents, createEvent, updateEvent, deleteEvent };
