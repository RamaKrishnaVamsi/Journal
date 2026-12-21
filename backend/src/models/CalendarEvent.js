const mongoose = require('mongoose');

const calendarEventSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      enum: ['Personal', 'Work', 'Study', 'Trading', 'Important'],
      default: 'Personal',
    },
    start: {
      type: Date,
      required: [true, 'Start date/time is required'],
      index: true,
    },
    end: {
      type: Date,
      required: [true, 'End date/time is required'],
    },
    allDay: {
      type: Boolean,
      default: false,
    },
    reminder: {
      type: Date,
      default: null,
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    externalSync: {
      provider: { type: String, enum: ['internal', 'google'], default: 'internal' },
      externalId: { type: String, default: null },
      lastSyncedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

calendarEventSchema.index({ user: 1, start: 1, end: 1 });

module.exports = mongoose.model('CalendarEvent', calendarEventSchema);
