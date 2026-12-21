const mongoose = require('mongoose');

const partialExitSchema = new mongoose.Schema(
  {
    exitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0.0001 },
    exitTime: { type: String, default: '' },
    charges: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const tradeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    account: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TradingAccount',
      default: null,
    },
    tradingDate: {
      type: Date,
      required: [true, 'Trading date is required'],
      index: true,
    },
    // YYYY-MM-DD in Asia/Kolkata (or user's timezone) for exact daily grouping
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be YYYY-MM-DD'],
      index: true,
    },
    entryTime: { type: String, default: '' },
    exitTime: { type: String, default: '' },
    instrumentName: {
      type: String,
      required: [true, 'Instrument name is required'],
      trim: true,
      maxlength: 120,
    },
    symbol: {
      type: String,
      required: [true, 'Trading symbol is required'],
      uppercase: true,
      trim: true,
      maxlength: 40,
      index: true,
    },
    exchange: {
      type: String,
      enum: ['NSE', 'BSE', 'Binance', 'Coinbase', 'Bybit', 'CoinDCX', 'WazirX', 'Delta Exchange', 'Other'],
      default: 'NSE',
    },
    segment: {
      type: String,
      enum: ['Equity', 'F&O', 'Crypto Spot', 'Crypto Futures', 'Crypto Options', 'Commodity', 'Currency'],
      default: 'Equity',
    },
    tradeType: {
      type: String,
      enum: ['Intraday', 'Delivery', 'Swing', 'Positional'],
      default: 'Intraday',
    },
    direction: {
      type: String,
      enum: ['Long', 'Short'],
      required: [true, 'Direction is required'],
    },
    status: {
      type: String,
      enum: ['Open', 'Closed'],
      default: 'Closed',
      index: true,
    },
    entryPrice: {
      type: Number,
      required: [true, 'Entry price is required'],
      min: [0.0001, 'Entry price must be positive'],
    },
    exitPrice: {
      type: Number,
      default: null,
      min: [0, 'Exit price cannot be negative'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0.0001, 'Quantity must be positive'],
    },
    stopLoss: { type: Number, default: null, min: 0 },
    targetPrice: { type: Number, default: null, min: 0 },
    partialExits: [partialExitSchema],

    // Expenses
    brokerage: { type: Number, default: 0, min: 0 },
    exchangeCharges: { type: Number, default: 0, min: 0 },
    taxes: { type: Number, default: 0, min: 0 },
    otherCharges: { type: Number, default: 0, min: 0 },
    totalCharges: { type: Number, default: 0, min: 0 },

    // Calculated realized P&L (0 when Open)
    grossPnl: { type: Number, default: 0 },
    netPnl: { type: Number, default: 0 },

    // Analysis
    strategy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TradingStrategy',
      default: null,
      index: true,
    },
    entryReason: { type: String, default: '', trim: true, maxlength: 1500 },
    exitReason: { type: String, default: '', trim: true, maxlength: 1500 },
    marketConditions: { type: String, default: '', trim: true, maxlength: 500 },
    emotionalState: { type: String, default: '', trim: true, maxlength: 200 },
    confidenceLevel: { type: Number, default: 3, min: 1, max: 5 },
    riskManagementNotes: { type: String, default: '', trim: true, maxlength: 1500 },

    // Post-trade review
    followedRules: { type: Boolean, default: true },
    followedStopLoss: { type: Boolean, default: true },
    exitedAsPlanned: { type: Boolean, default: true },
    whatWentRight: { type: String, default: '', trim: true, maxlength: 1500 },
    whatWentWrong: { type: String, default: '', trim: true, maxlength: 1500 },
    lessonsLearned: { type: String, default: '', trim: true, maxlength: 1500 },
    additionalNotes: { type: String, default: '', trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

tradeSchema.index({ user: 1, tradingDate: -1 });
tradeSchema.index({ user: 1, dateKey: -1 });
tradeSchema.index({ user: 1, status: 1, tradingDate: -1 });

module.exports = mongoose.model('Trade', tradeSchema);
