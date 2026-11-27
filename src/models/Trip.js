const mongoose = require('mongoose');

const shareSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['driver', 'rider'], required: true },
    distanceKm: { type: Number, required: true },
    amount: { type: Number, required: true },
  },
  { _id: false }
);

// A trip record is a snapshot: the costs and rule are copied so later offer edits don't rewrite history.
const tripSchema = new mongoose.Schema(
  {
    offer: { type: mongoose.Schema.Types.ObjectId, ref: 'RideOffer', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, required: true },
    distanceKm: { type: Number, required: true, min: 0.1 },
    costPerKm: { type: Number, required: true, min: 0 },
    extraCost: { type: Number, default: 0, min: 0 },
    contributionRule: { type: String, required: true },
    totalCost: { type: Number, required: true },
    shares: [shareSchema],
  },
  { timestamps: true }
);

// One trip record per offer per day.
tripSchema.index({ offer: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Trip', tripSchema);
