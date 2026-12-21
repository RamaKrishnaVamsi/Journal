const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Note title is required'],
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['Personal Notes', 'Programming Notes', 'Trading Notes', 'Ideas', 'Important Information'],
      default: 'Personal Notes',
      index: true,
    },
    tags: [{ type: String, trim: true, maxlength: 40 }],
    isPinned: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

noteSchema.index({ user: 1, isPinned: -1, updatedAt: -1 });

module.exports = mongoose.model('Note', noteSchema);
