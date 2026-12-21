const mongoose = require('mongoose');

const habitCompletionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    habit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      required: true,
      index: true,
    },
    // Stored as YYYY-MM-DD in the user's local timezone for accurate streak math
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be YYYY-MM-DD'],
    },
    completed: {
      type: Boolean,
      default: true,
    },
    note: {
      type: String,
      default: '',
      maxlength: 300,
    },
  },
  { timestamps: true }
);

habitCompletionSchema.index({ user: 1, habit: 1, dateKey: 1 }, { unique: true });
habitCompletionSchema.index({ user: 1, dateKey: 1 });

module.exports = mongoose.model('HabitCompletion', habitCompletionSchema);
