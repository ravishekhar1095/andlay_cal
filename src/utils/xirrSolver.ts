/**
 * XIRR (Extended Internal Rate of Return) Newton-Raphson Solver
 */

/**
 * XIRR (Extended Internal Rate of Return) Robust Solver
 * Uses chronological sorting, Newton-Raphson iterations, and Bisection fallback.
 */

export function calculateXIRR(cashFlows: number[], dates: Date[]): number {
  if (!cashFlows || !dates || cashFlows.length < 2 || cashFlows.length !== dates.length) {
    return 0;
  }

  // Filter out invalid numbers or dates
  const validPairs: { cf: number; date: Date }[] = [];
  for (let i = 0; i < cashFlows.length; i++) {
    const cf = Number(cashFlows[i]);
    const d = dates[i];
    if (!isNaN(cf) && cf !== 0 && d instanceof Date && !isNaN(d.getTime())) {
      validPairs.push({ cf, date: d });
    }
  }

  if (validPairs.length < 2) return 0;

  // Must have at least one negative (outflow/investment) and one positive (inflow/realization)
  const hasNegative = validPairs.some((p) => p.cf < 0);
  const hasPositive = validPairs.some((p) => p.cf > 0);
  if (!hasNegative || !hasPositive) return 0;

  // Sort chronologically ascending
  validPairs.sort((a, b) => a.date.getTime() - b.date.getTime());

  const d0 = validPairs[0].date.getTime();
  const times = validPairs.map((p) => Math.max(0, (p.date.getTime() - d0) / (1000 * 60 * 60 * 24 * 365)));
  const flows = validPairs.map((p) => p.cf);

  const npv = (rate: number): number => {
    if (rate <= -1) return Infinity;
    let sum = 0;
    for (let i = 0; i < flows.length; i++) {
      sum += flows[i] / Math.pow(1 + rate, times[i]);
    }
    return sum;
  };

  const dNpv = (rate: number): number => {
    if (rate <= -1) return 0;
    let sum = 0;
    for (let i = 0; i < flows.length; i++) {
      sum -= (times[i] * flows[i]) / Math.pow(1 + rate, times[i] + 1);
    }
    return sum;
  };

  // 1. Try Newton-Raphson
  let r = 0.1; // 10% initial guess
  const maxNewton = 80;
  const tol = 1e-7;
  let converged = false;

  for (let i = 0; i < maxNewton; i++) {
    const fVal = npv(r);
    const dfVal = dNpv(r);

    if (Math.abs(dfVal) < 1e-12 || isNaN(fVal) || isNaN(dfVal)) break;

    const nextR = r - fVal / dfVal;
    if (isNaN(nextR) || !isFinite(nextR) || nextR <= -0.999) break;

    if (Math.abs(nextR - r) < tol) {
      r = nextR;
      converged = true;
      break;
    }
    r = nextR;
  }

  if (converged && !isNaN(r) && isFinite(r)) {
    return r;
  }

  // 2. Fallback: Bisection Method with wide search bracket
  let low = -0.99;
  let high = 10.0; // 1000%
  let fLow = npv(low);
  let fHigh = npv(high);

  if (fLow * fHigh > 0) {
    for (const testHigh of [25.0, 50.0, 100.0, 250.0]) {
      const fTest = npv(testHigh);
      if (fLow * fTest <= 0) {
        high = testHigh;
        fHigh = fTest;
        break;
      }
    }
  }

  if (fLow * fHigh <= 0) {
    for (let i = 0; i < 90; i++) {
      const mid = (low + high) / 2;
      const fMid = npv(mid);
      if (Math.abs(fMid) < tol || (high - low) < tol) {
        return mid;
      }
      if (fLow * fMid <= 0) {
        high = mid;
        fHigh = fMid;
      } else {
        low = mid;
        fLow = fMid;
      }
    }
    return (low + high) / 2;
  }

  return !isNaN(r) && isFinite(r) ? r : 0;
}

export function calculateRequiredSalePriceForXIRR(
  targetRateDecimal: number,
  possessionDate: Date,
  milestones: { amount: number; dateStr: string }[]
): number {
  let requiredSalePrice = 0;
  milestones.forEach((m) => {
    if (m.dateStr && m.amount > 0) {
      const milestoneDate = new Date(m.dateStr);
      if (!isNaN(milestoneDate.getTime())) {
        const dayDifference = Math.round((possessionDate.getTime() - milestoneDate.getTime()) / (1000 * 60 * 60 * 24));
        const t = Math.max(0, dayDifference / 365);
        requiredSalePrice += m.amount * Math.pow(1 + targetRateDecimal, t);
      }
    }
  });
  return requiredSalePrice;
}
