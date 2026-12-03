/**
 * Compute rental duration in whole days (minimum 1).
 */
export function computeDurationDays(startAt, endAt) {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const ms = end.getTime() - start.getTime();
  // Small tolerance so seconds/minutes of clock drift past a day boundary
  // (e.g. browser vs server time) do not bill a whole extra day.
  const toleranceMs = 15 * 60 * 1000;
  const days = Math.ceil((ms - toleranceMs) / (1000 * 60 * 60 * 24));
  return Math.max(1, days);
}

export function resolveUnitRate(pricing = {}, rateType = 'daily') {
  if (!pricing) return 0;
  const p =
    pricing.individual || pricing.combo ? pricing.individual || pricing.combo : pricing;
  switch (rateType) {
    case 'weekly':
      return p.weeklyRate ?? (p.dailyRate ? p.dailyRate * 7 : 0);
    case 'monthly':
      return p.monthlyRate ?? (p.dailyRate ? p.dailyRate * 30 : 0);
    case 'flat':
      return p.dailyRate ?? 0;
    case 'daily':
    default:
      return p.dailyRate ?? 0;
  }
}
