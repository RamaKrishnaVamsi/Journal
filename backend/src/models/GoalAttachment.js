const mongoose = require('mongoose');

const goalAttachmentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    goal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      required: true,
      index: true,
    },
    label: {
      type: String,
      default: 'Reference Document',
      trim: true,
      maxlength: 120,
    },
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    storageProvider: {
      type: String,
      enum: ['gridfs', 'cloudinary'],
      default: 'gridfs',
    },
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GoalAttachment', goalAttachmentSchema);
