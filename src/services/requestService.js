const RideOffer = require('../models/RideOffer');
const SeatRequest = require('../models/SeatRequest');
const { STATUSES } = require('../models/SeatRequest');
const HttpError = require('../utils/httpError');
const { getUser } = require('./userService');

// Which status changes are allowed. Anything else is a 409 Conflict.
const TRANSITIONS = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['cancelled'],
  rejected: [],
  cancelled: [],
};

async function createRequest(offerId, body) {
  const offer = await RideOffer.findById(offerId);
  if (!offer) throw new HttpError(404, 'Ride offer not found');
  if (!offer.active) throw new HttpError(409, 'This ride offer is no longer active');
  if (!body.rider) throw new HttpError(400, 'rider is required');
  await getUser(body.rider);
  if (offer.driver.equals(body.rider)) throw new HttpError(400, 'A driver cannot request a seat on their own offer');
  if (offer.seatsTaken >= offer.totalSeats) throw new HttpError(409, 'No seats left on this offer');

  const km = body.riderDistanceKm ?? offer.distanceKm;
  if (!(Number(km) > 0 && Number(km) <= offer.distanceKm)) {
    throw new HttpError(400, `riderDistanceKm must be greater than 0 and at most the route distance (${offer.distanceKm} km)`);
  }

  // shortcut: check-then-insert can let two simultaneous duplicate requests through; add a unique partial index if that matters.
  const open = await SeatRequest.exists({ offer: offer._id, rider: body.rider, status: { $in: ['pending', 'accepted'] } });
  if (open) throw new HttpError(409, 'You already have a pending or accepted request for this offer');

  return SeatRequest.create({
    offer: offer._id,
    rider: body.rider,
    pickupPoint: body.pickupPoint,
    riderDistanceKm: km,
    message: body.message,
  });
}

function statusFilter(status) {
  if (status === undefined) return {};
  if (!STATUSES.includes(status)) throw new HttpError(400, `status must be one of: ${STATUSES.join(', ')}`);
  return { status };
}

async function listForOffer(offerId, q) {
  if (!(await RideOffer.exists({ _id: offerId }))) throw new HttpError(404, 'Ride offer not found');
  return SeatRequest.find({ offer: offerId, ...statusFilter(q.status) }).populate('rider', 'name email').sort({ createdAt: 1 });
}

// GET /api/requests?rider=<id>&status=pending  → "my requests"
async function listRequests(q) {
  const filter = statusFilter(q.status);
  if (q.rider) filter.rider = String(q.rider);
  if (q.offer) filter.offer = String(q.offer);
  return SeatRequest.find(filter)
    .populate('rider', 'name email')
    .populate('offer', 'origin destination departureTime daysOfWeek')
    .sort({ createdAt: -1 });
}

// Seat counter changes are atomic, so two drivers' clicks can never overbook the car.
const takeSeat = (offerId) => RideOffer.findOneAndUpdate(
  { _id: offerId, active: true, $expr: { $lt: ['$seatsTaken', '$totalSeats'] } },
  { $inc: { seatsTaken: 1 } }
);
const releaseSeat = (offerId) => RideOffer.updateOne({ _id: offerId, seatsTaken: { $gt: 0 } }, { $inc: { seatsTaken: -1 } });

async function updateStatus(id, body) {
  const next = body.status;
  if (!['accepted', 'rejected', 'cancelled'].includes(next)) {
    throw new HttpError(400, 'status must be one of: accepted, rejected, cancelled');
  }
  const request = await SeatRequest.findById(id);
  if (!request) throw new HttpError(404, 'Seat request not found');
  if (!TRANSITIONS[request.status].includes(next)) {
    throw new HttpError(409, `Cannot change a request from ${request.status} to ${next}`);
  }

  if (next === 'accepted' && !(await takeSeat(request.offer))) {
    throw new HttpError(409, 'Cannot accept: the offer is full or no longer active');
  }

  // Only update if nobody changed the status since we read it.
  const updated = await SeatRequest.findOneAndUpdate({ _id: id, status: request.status }, { status: next }, { returnDocument: 'after' });
  if (!updated) {
    if (next === 'accepted') await releaseSeat(request.offer);
    throw new HttpError(409, 'The request was changed by someone else; reload and try again');
  }
  if (request.status === 'accepted' && next === 'cancelled') await releaseSeat(request.offer);

  return updated.populate('rider', 'name email');
}

module.exports = { createRequest, listForOffer, listRequests, updateStatus };
