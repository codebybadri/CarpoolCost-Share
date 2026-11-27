const mongoose = require('mongoose');

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const RULES = ['equal', 'distance', 'fixed'];

const rideOfferSchema = new mongoose.Schema(
  {
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    origin: { type: String, required: true, trim: true, maxlength: 100 },
    destination: { type: String, required: true, trim: true, maxlength: 100 },
    distanceKm: { type: Number, required: true, min: 0.1, max: 1000 },
    departureTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'departureTime must be HH:MM (24-hour)'],
    },
    // The recurring part: which weekdays this commute runs.
    daysOfWeek: {
      type: [{ type: String, uppercase: true, enum: DAYS }],
      validate: {
        validator: (days) => days.length > 0 && new Set(days).size === days.length,
        message: 'daysOfWeek must be a non-empty list of unique days (MON..SUN)',
      },
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
      validate: { validator: Number.isInteger, message: 'totalSeats must be a whole number' },
    },
    seatsTaken: { type: Number, default: 0, min: 0 },
    // Agreed contribution rule inputs.
    costPerKm: { type: Number, required: true, min: 0, max: 1000 },
    extraCostPerTrip: { type: Number, default: 0, min: 0 },
    contributionRule: { type: String, enum: RULES, default: 'equal' },
    fixedAmount: {
      type: Number,
      min: 0,
      required: [function () { return this.contributionRule === 'fixed'; }, 'fixedAmount is required when contributionRule is "fixed"'],
    },
    driverPays: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

rideOfferSchema.pre('validate', function () {
  if (this.seatsTaken > this.totalSeats) {
    this.invalidate('totalSeats', `totalSeats cannot be below the ${this.seatsTaken} seats already taken`);
  }
});

rideOfferSchema.index({ origin: 1, destination: 1 });

module.exports = mongoose.model('RideOffer', rideOfferSchema);
module.exports.DAYS = DAYS;
module.exports.RULES = RULES;
