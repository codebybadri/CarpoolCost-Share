const RideOffer = require('../models/RideOffer');
const SeatRequest = require('../models/SeatRequest');
const Trip = require('../models/Trip');
const { DAYS } = require('../models/RideOffer');
const HttpError = require('../utils/httpError');
const { calculateShares } = require('./costService');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Rejects junk like "2026-02-30" that new Date() would silently roll over to March 2.
function parseDate(value, field) {
  const s = String(value);
  const d = new Date(`${s}T00:00:00Z`);
  if (!DATE_RE.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    throw new HttpError(400, `${field} must be a real date in YYYY-MM-DD format`);
  }
  return d;
}

/**
 * Record a trip that happened. Body: { offer, date, riders?: [userId], distanceKm?, extraCost? }
 * riders defaults to every accepted rider; distanceKm / extraCost default to the offer's values.
 */
async function createTrip(body) {
  if (!body.offer) throw new HttpError(400, 'offer is required');
  const offer = await RideOffer.findById(body.offer);
  if (!offer) throw new HttpError(404, 'Ride offer not found');

  if (!body.date) throw new HttpError(400, 'date is required');
  const date = parseDate(body.date, 'date');
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the server's timezone
  if (String(body.date) > today) throw new HttpError(400, 'A trip record cannot be in the future');
  const day = DAYS[(date.getUTCDay() + 6) % 7]; // getUTCDay: 0 = Sunday
  if (!offer.daysOfWeek.includes(day)) {
    throw new HttpError(400, `This offer does not run on ${day} (runs on ${offer.daysOfWeek.join(', ')})`);
  }

  const distanceKm = body.distanceKm ?? offer.distanceKm;
  const extraCost = body.extraCost ?? offer.extraCostPerTrip;
  if (!(Number(distanceKm) > 0)) throw new HttpError(400, 'distanceKm must be greater than 0');
  if (!(Number(extraCost) >= 0)) throw new HttpError(400, 'extraCost cannot be negative');

  const accepted = await SeatRequest.find({ offer: offer._id, status: 'accepted' });
  let chosen = accepted;
  if (body.riders !== undefined) {
    if (!Array.isArray(body.riders)) throw new HttpError(400, 'riders must be an array of user ids');
    const ids = [...new Set(body.riders.map(String))];
    chosen = ids.map((id) => {
      const req = accepted.find((r) => r.rider.equals(id));
      if (!req) throw new HttpError(400, `User ${id} is not an accepted rider on this offer`);
      return req;
    });
  }

  const riders = chosen.map((r) => ({ user: r.rider, distanceKm: Math.min(r.riderDistanceKm, Number(distanceKm)) }));
  const result = calculateShares({
    distanceKm: Number(distanceKm),
    costPerKm: offer.costPerKm,
    extraCost: Number(extraCost),
    rule: offer.contributionRule,
    fixedAmount: offer.fixedAmount,
    driverPays: offer.driverPays,
    riders,
  });

  const trip = await Trip.create({
    offer: offer._id,
    driver: offer.driver,
    date,
    distanceKm: Number(distanceKm),
    costPerKm: offer.costPerKm,
    extraCost: Number(extraCost),
    contributionRule: offer.contributionRule,
    totalCost: result.totalCost,
    shares: [
      { user: offer.driver, role: 'driver', distanceKm: Number(distanceKm), amount: result.driverAmount },
      ...result.riderShares.map((s) => ({ user: s.user, role: 'rider', distanceKm: s.distanceKm, amount: s.amount })),
    ],
  });
  return trip.populate('shares.user', 'name email');
}

// GET /api/trips?offer=<id>&user=<id>&from=YYYY-MM-DD&to=YYYY-MM-DD
async function listTrips(q) {
  const filter = {};
  if (q.offer) filter.offer = String(q.offer);
  if (q.user) filter['shares.user'] = String(q.user); // driver is also stored in shares
  if (q.from || q.to) {
    filter.date = {};
    if (q.from) filter.date.$gte = parseDate(String(q.from), 'from');
    if (q.to) filter.date.$lte = parseDate(String(q.to), 'to');
  }
  const trips = await Trip.find(filter).populate('shares.user', 'name').sort({ date: -1 });

  // Per-user totals: what each person paid across the listed trips.
  const totals = {};
  for (const t of trips) {
    for (const s of t.shares) {
      const key = String(s.user._id);
      totals[key] ??= { user: s.user, trips: 0, amount: 0 };
      totals[key].trips += 1;
      totals[key].amount = Math.round((totals[key].amount + s.amount) * 100) / 100;
    }
  }
  return { count: trips.length, totals: Object.values(totals), trips };
}

async function getTrip(id) {
  const trip = await Trip.findById(id).populate('shares.user', 'name email').populate('offer', 'origin destination');
  if (!trip) throw new HttpError(404, 'Trip not found');
  return trip;
}

module.exports = { createTrip, listTrips, getTrip };
