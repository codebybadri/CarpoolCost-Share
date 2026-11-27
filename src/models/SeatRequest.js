const mongoose = require('mongoose');

const STATUSES = ['pending', 'accepted', 'rejected', 'cancelled'];

const seatRequestSchema = new mongoose.Schema(
  {
    offer: { type: mongoose.Schema.Types.ObjectId, ref: 'RideOffer', required: true },
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pickupPoint: { type: String, trim: true, maxlength: 100 },
    // How far this rider travels; used by the "distance" contribution rule.
    riderDistanceKm: { type: Number, required: true, min: 0.1 },
    message: { type: String, trim: true, maxlength: 200 },
    status: { type: String, enum: STATUSES, default: 'pending' },
  },
  { timestamps: true }
);

seatRequestSchema.index({ offer: 1, status: 1 });

module.exports = mongoose.model('SeatRequest', seatRequestSchema);
module.exports.STATUSES = STATUSES;
