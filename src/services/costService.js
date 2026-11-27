/**
 * Pure cost-share calculator (no database), so it is easy to unit test.
 *
 * Trip cost = distanceKm * costPerKm + extraCost (tolls, parking).
 * Rules:
 *   equal    - everyone sharing pays the same; the driver is a sharer if driverPays is true.
 *   distance - each person pays in proportion to the km they ride; the driver's km count if driverPays.
 *   fixed    - each rider pays fixedAmount, capped so riders never pay more than the trip costs.
 * The driver's amount is whatever the riders don't cover.
 * Maths is done in paise (integers) so the shares always add up exactly to the total.
 */
function calculateShares({ distanceKm, costPerKm, extraCost = 0, rule, fixedAmount = 0, driverPays = true, riders }) {
  const total = Math.round((distanceKm * costPerKm + extraCost) * 100);
  let riderPaise = [];

  if (riders.length > 0) {
    if (rule === 'equal') {
      const sharers = riders.length + (driverPays ? 1 : 0);
      riderPaise = riders.map(() => Math.round(total / sharers));
    } else if (rule === 'distance') {
      const weightSum = riders.reduce((sum, r) => sum + r.distanceKm, 0) + (driverPays ? distanceKm : 0);
      riderPaise = riders.map((r) => Math.round((total * r.distanceKm) / weightSum));
    } else if (rule === 'fixed') {
      const each = Math.min(Math.round(fixedAmount * 100), Math.floor(total / riders.length));
      riderPaise = riders.map(() => each);
    } else {
      throw new Error(`Unknown contribution rule: ${rule}`);
    }
  }

  const ridersTotal = riderPaise.reduce((a, b) => a + b, 0);
  return {
    totalCost: total / 100,
    driverAmount: (total - ridersTotal) / 100,
    riderShares: riders.map((r, i) => ({ ...r, amount: riderPaise[i] / 100 })),
  };
}

module.exports = { calculateShares };
