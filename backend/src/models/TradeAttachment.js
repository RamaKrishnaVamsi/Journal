const mongoose = require('mongoose');

const tradeAttachmentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    trade: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trade',
      required: true,
      index: true,
    },
    attachmentType: {
      type: String,
      enum: ['entry', 'exit', 'chart', 'other'],
      default: 'chart',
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

module.exports = mongoose.model('TradeAttachment', tradeAttachmentSchema);
