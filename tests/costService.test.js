const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateShares } = require('../src/services/costService');

const sum = (r) => Math.round((r.driverAmount + r.riderShares.reduce((s, x) => s + x.amount, 0)) * 100) / 100;

test('equal split includes the driver when driverPays is true', () => {
  const r = calculateShares({ distanceKm: 20, costPerKm: 9, rule: 'equal', driverPays: true, riders: [{ distanceKm: 20 }, { distanceKm: 20 }] });
  assert.equal(r.totalCost, 180);
  assert.deepEqual(r.riderShares.map((s) => s.amount), [60, 60]);
  assert.equal(r.driverAmount, 60);
});

test('equal split among riders only when driverPays is false', () => {
  const r = calculateShares({ distanceKm: 20, costPerKm: 9, rule: 'equal', driverPays: false, riders: [{ distanceKm: 20 }, { distanceKm: 20 }] });
  assert.deepEqual(r.riderShares.map((s) => s.amount), [90, 90]);
  assert.equal(r.driverAmount, 0);
});

test('distance rule charges a shorter rider less', () => {
  const r = calculateShares({ distanceKm: 20, costPerKm: 10, rule: 'distance', driverPays: true, riders: [{ distanceKm: 20 }, { distanceKm: 10 }] });
  // weights 20 (driver) + 20 + 10 = 50 → 200 * 20/50 = 80, 200 * 10/50 = 40
  assert.deepEqual(r.riderShares.map((s) => s.amount), [80, 40]);
  assert.equal(r.driverAmount, 80);
});

test('fixed rule is capped so riders never pay more than the trip cost', () => {
  const r = calculateShares({ distanceKm: 10, costPerKm: 5, rule: 'fixed', fixedAmount: 100, riders: [{ distanceKm: 10 }, { distanceKm: 10 }] });
  assert.deepEqual(r.riderShares.map((s) => s.amount), [25, 25]);
  assert.equal(r.driverAmount, 0);
});

test('extra costs are added and shares always sum to the total (no lost paise)', () => {
  const r = calculateShares({ distanceKm: 17.3, costPerKm: 7.7, extraCost: 35, rule: 'equal', riders: [{ distanceKm: 1 }, { distanceKm: 1 }] });
  assert.equal(r.totalCost, 168.21);
  assert.equal(sum(r), r.totalCost);
});

test('with no riders the driver pays everything', () => {
  const r = calculateShares({ distanceKm: 10, costPerKm: 10, rule: 'distance', riders: [] });
  assert.equal(r.driverAmount, 100);
  assert.deepEqual(r.riderShares, []);
});
