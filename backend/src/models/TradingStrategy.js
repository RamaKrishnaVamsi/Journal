const mongoose = require('mongoose');

const tradingStrategySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Strategy name is required'],
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    entryRules: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    exitRules: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    riskManagementRules: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

tradingStrategySchema.index({ user: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('TradingStrategy', tradingStrategySchema);
