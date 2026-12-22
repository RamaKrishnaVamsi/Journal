const mongoose = require('mongoose');

const subTopicSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
    weight: { type: Number, default: 1, min: 0 },
  },
  { _id: true }
);

const topicSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    weight: { type: Number, default: 1, min: 0 },
    subTopics: [subTopicSchema],
  },
  { _id: true }
);

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
    dueDate: { type: Date, default: null },
  },
  { _id: true }
);

const progressLogSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, trim: true, maxlength: 1000 },
    value: { type: Number, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const goalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 3000,
    },
    plan: {
      type: String,
      default: '',
      trim: true,
      maxlength: 5000,
    },
    timeframe: {
      type: String,
      enum: ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Long-Term'],
      default: 'Weekly',
    },
    category: {
      type: String,
      enum: ['Productivity', 'Learning', 'Trading Discipline', 'Personal', 'Career', 'Finance'],
      default: 'Productivity',
    },
    targetValue: {
      type: Number,
      default: 100,
      min: 1,
    },
    currentValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    unit: {
      type: String,
      default: '%',
      trim: true,
      maxlength: 20,
    },
    deadline: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['Active', 'Completed', 'Paused'],
      default: 'Active',
    },
    milestones: [milestoneSchema],
    topics: [topicSchema],
    progressLogs: [progressLogSchema],
  },
  { timestamps: true }
);

goalSchema.index({ user: 1, timeframe: 1, status: 1 });

module.exports = mongoose.model('Goal', goalSchema);
