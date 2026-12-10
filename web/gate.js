// Pure gate rules, kept separate from the page so they can be tested with node.

export const PENALTY_SEC_PER_STICK = 300;

// Wait before an unlock, by share of the daily limit already used, plus any penalty.
export function waitSeconds(level, penaltySec = 0) {
  const base = level < 0.5 ? 0 : level < 1 ? 60 : 600;
  return base + penaltySec;
}

// startTrip records the counter when leaving home; allowance is what is left of the daily limit.
export function startTrip(counters, allowance, now = Date.now()) {
  if (!Number.isInteger(allowance) || allowance < 0) throw new Error("allowance must be a non-negative integer");
  return { startSticks: counters.sticks, allowance, startedAt: now };
}

// settleTrip compares sticks used since leaving with the allowance.
export function settleTrip(trip, counters) {
  const used = counters.sticks - trip.startSticks;
  const over = Math.max(0, used - trip.allowance);
  return { used, allowance: trip.allowance, over, penaltySec: over * PENALTY_SEC_PER_STICK };
}

// remainingToday is the trip allowance: what is left of the daily limit, never negative.
export function remainingToday(limit, smokedToday) {
  return Math.max(0, limit - smokedToday);
}

// tripSummary is the line shown after coming back.
export function tripSummary(s) {
  if (s.over === 0) return `Вне дома: ${s.used} из ${s.allowance}. В рамках.`;
  return `Вне дома: ${s.used} из ${s.allowance}, перерасход ${s.over}. Следующая разблокировка +${Math.round(s.penaltySec / 60)} мин.`;
}
