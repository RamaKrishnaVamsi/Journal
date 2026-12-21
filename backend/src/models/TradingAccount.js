const mongoose = require('mongoose');

const tradingAccountSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Account name is required'],
      trim: true,
      maxlength: 100,
    },
    broker: {
      type: String,
      default: 'Zerodha',
      trim: true,
      maxlength: 80,
    },
    initialCapital: {
      type: Number,
      default: 100000,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    isDefault: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 500,
    },
  },
  { timestamps: true }
);

tradingAccountSchema.index({ user: 1, isDefault: 1 });

module.exports = mongoose.model('TradingAccount', tradingAccountSchema);
