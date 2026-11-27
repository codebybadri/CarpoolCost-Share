const RideOffer = require('../models/RideOffer');
const SeatRequest = require('../models/SeatRequest');
const HttpError = require('../utils/httpError');
const { getUser, pick } = require('./userService');
const { calculateShares } = require('./costService');

const EDITABLE = ['origin', 'destination', 'distanceKm', 'departureTime', 'daysOfWeek', 'totalSeats',
  'costPerKm', 'extraCostPerTrip', 'contributionRule', 'fixedAmount', 'driverPays', 'active'];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function createOffer(body) {
  if (body.driver) await getUser(body.driver); // 404 if the driver does not exist (missing driver → 400 from schema)
  return RideOffer.create(pick(body, ['driver', ...EDITABLE.filter((k) => k !== 'active')]));
}

// Filters: origin / destination (partial, case-insensitive), day, driver, hasSeats=true, includeInactive=true
// Every query value is forced to a string, so a client can't inject Mongo operators.
async function listOffers(q) {
  const filter = {};
  if (q.includeInactive !== 'true') filter.active = true;
  if (q.origin) filter.origin = new RegExp(escapeRegex(String(q.origin)), 'i');
  if (q.destination) filter.destination = new RegExp(escapeRegex(String(q.destination)), 'i');
  if (q.day) filter.daysOfWeek = String(q.day).toUpperCase();
  if (q.driver) filter.driver = String(q.driver);
  if (q.hasSeats === 'true') filter.$expr = { $lt: ['$seatsTaken', '$totalSeats'] };
  return RideOffer.find(filter).populate('driver', 'name email').sort({ createdAt: -1 });
}

async function getOffer(id) {
  const offer = await RideOffer.findById(id).populate('driver', 'name email phone');
  if (!offer) throw new HttpError(404, 'Ride offer not found');
  return offer;
}

async function updateOffer(id, body) {
  const offer = await RideOffer.findById(id);
  if (!offer) throw new HttpError(404, 'Ride offer not found');
  Object.assign(offer, pick(body, EDITABLE));
  return offer.save(); // full schema validation, including the seatsTaken <= totalSeats check
}

// Soft delete: keeps trip history intact; pending requests are auto-rejected.
async function deactivateOffer(id) {
  const offer = await RideOffer.findByIdAndUpdate(id, { active: false }, { returnDocument: 'after' });
  if (!offer) throw new HttpError(404, 'Ride offer not found');
  await SeatRequest.updateMany({ offer: offer._id, status: 'pending' }, { status: 'rejected' });
  return offer;
}

// Preview the split for current accepted riders, optionally plus one prospective rider (?riderDistanceKm=12).
async function estimateOffer(id, q) {
  const offer = await getOffer(id);
  const accepted = await SeatRequest.find({ offer: offer._id, status: 'accepted' }).populate('rider', 'name');
  const riders = accepted.map((r) => ({ user: r.rider, distanceKm: r.riderDistanceKm }));

  if (q.riderDistanceKm !== undefined) {
    const km = Number(q.riderDistanceKm);
    if (!(km > 0 && km <= offer.distanceKm)) {
      throw new HttpError(400, `riderDistanceKm must be greater than 0 and at most ${offer.distanceKm}`);
    }
    if (offer.seatsTaken >= offer.totalSeats) throw new HttpError(409, 'Offer is full');
    riders.push({ user: 'prospective rider', distanceKm: km });
  }

  const result = calculateShares({
    distanceKm: offer.distanceKm,
    costPerKm: offer.costPerKm,
    extraCost: offer.extraCostPerTrip,
    rule: offer.contributionRule,
    fixedAmount: offer.fixedAmount,
    driverPays: offer.driverPays,
    riders,
  });
  return { offer: offer._id, contributionRule: offer.contributionRule, driver: offer.driver, ...result };
}

module.exports = { createOffer, listOffers, getOffer, updateOffer, deactivateOffer, estimateOffer };
