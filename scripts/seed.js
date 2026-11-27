// Wipes the database and loads sample data. Run with: npm run seed
const mongoose = require('mongoose');
const { mongoUri } = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const userService = require('../src/services/userService');
const offerService = require('../src/services/offerService');
const requestService = require('../src/services/requestService');
const tripService = require('../src/services/tripService');

// Most recent weekday (Mon-Fri) on or before today, as YYYY-MM-DD in local time.
function lastWeekday() {
  const d = new Date();
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return d.toLocaleDateString('en-CA');
}

async function seed() {
  await connectDB(mongoUri);
  await mongoose.connection.dropDatabase();
  await mongoose.syncIndexes();

  const [asha, ravi, meera, karan] = await Promise.all([
    userService.createUser({ name: 'Asha Verma', email: 'asha@example.com', phone: '9876543210' }),
    userService.createUser({ name: 'Ravi Kumar', email: 'ravi@example.com' }),
    userService.createUser({ name: 'Meera Nair', email: 'meera@example.com' }),
    userService.createUser({ name: 'Karan Singh', email: 'karan@example.com' }),
  ]);

  const weekdayOffer = await offerService.createOffer({
    driver: asha._id, origin: 'Salt Lake Sector V', destination: 'Park Street', distanceKm: 20,
    departureTime: '08:30', daysOfWeek: ['MON', 'TUE', 'WED', 'THU', 'FRI'], totalSeats: 3,
    costPerKm: 9, extraCostPerTrip: 40, contributionRule: 'distance', driverPays: true,
  });
  const weekendOffer = await offerService.createOffer({
    driver: karan._id, origin: 'Howrah', destination: 'New Town', distanceKm: 25,
    departureTime: '09:00', daysOfWeek: ['SAT'], totalSeats: 2,
    costPerKm: 8, contributionRule: 'fixed', fixedAmount: 60,
  });

  const r1 = await requestService.createRequest(weekdayOffer._id, { rider: ravi._id, pickupPoint: 'Sector V gate', riderDistanceKm: 20 });
  const r2 = await requestService.createRequest(weekdayOffer._id, { rider: meera._id, pickupPoint: 'Bypass', riderDistanceKm: 10 });
  await requestService.createRequest(weekendOffer._id, { rider: meera._id, message: 'Saturdays only please' });
  await requestService.updateStatus(r1._id, { status: 'accepted' });
  await requestService.updateStatus(r2._id, { status: 'accepted' });

  const trip = await tripService.createTrip({ offer: weekdayOffer._id, date: lastWeekday() });

  console.log('Seeded. Copy these ids into your curl commands:');
  console.table({
    ASHA_ID: String(asha._id), RAVI_ID: String(ravi._id), MEERA_ID: String(meera._id), KARAN_ID: String(karan._id),
    WEEKDAY_OFFER_ID: String(weekdayOffer._id), WEEKEND_OFFER_ID: String(weekendOffer._id),
    RAVI_REQUEST_ID: String(r1._id), TRIP_ID: String(trip._id),
  });
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
