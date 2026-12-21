const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    profileImage: {
      type: String,
      default: '',
    },
    preferences: {
      theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
      currency: { type: String, default: 'INR' },
      timezone: { type: String, default: 'Asia/Kolkata' },
      dateFormat: { type: String, default: 'DD/MM/YYYY' },
      notifications: {
        taskReminders: { type: Boolean, default: true },
        habitReminders: { type: Boolean, default: true },
        calendarReminders: { type: Boolean, default: true },
        browserNotifications: { type: Boolean, default: false },
      },
    },
    tradingPreferences: {
      defaultExchange: {
        type: String,
        enum: ['NSE', 'BSE', 'Binance', 'Coinbase', 'Bybit', 'CoinDCX', 'WazirX', 'Delta Exchange', 'Other'],
        default: 'NSE',
      },
      defaultSegment: {
        type: String,
        enum: ['Equity', 'F&O', 'Crypto Spot', 'Crypto Futures', 'Crypto Options', 'Commodity', 'Currency'],
        default: 'Equity',
      },
      defaultTradeType: { type: String, enum: ['Intraday', 'Delivery', 'Swing', 'Positional'], default: 'Intraday' },
      defaultBrokerage: { type: Number, default: 20, min: 0 },
      defaultExchangeCharges: { type: Number, default: 0, min: 0 },
      defaultTaxes: { type: Number, default: 0, min: 0 },
    },
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
