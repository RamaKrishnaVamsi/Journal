const mongoose = require('mongoose');

const MISTAKE_CATEGORIES = [
  'Overtrading',
  'Revenge trading',
  'Emotional trading',
  'Early exit',
  'Late entry',
  'Ignoring stop loss',
  'Excessive risk',
  'Breaking trading rules',
  'Poor market analysis',
  'Other',
];

const tradingMistakeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      index: true,
    },
    category: {
      type: String,
      enum: MISTAKE_CATEGORIES,
      required: [true, 'Mistake category is required'],
      index: true,
    },
    relatedTrade: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trade',
      default: null,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 1500,
    },
    reason: { type: String, default: '', trim: true, maxlength: 1000 },
    impact: { type: String, default: '', trim: true, maxlength: 500 },
    financialImpact: { type: Number, default: 0 },
    improvementPlan: { type: String, default: '', trim: true, maxlength: 1500 },
  },
  { timestamps: true }
);

tradingMistakeSchema.index({ user: 1, date: -1 });

module.exports = {
  TradingMistake: mongoose.model('TradingMistake', tradingMistakeSchema),
  MISTAKE_CATEGORIES,
};
