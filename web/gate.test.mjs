import { test } from "node:test";
import assert from "node:assert/strict";
import { remainingToday, settleTrip, startTrip, tripSummary, waitSeconds } from "./gate.js";

test("trip within allowance has no penalty", () => {
  const trip = startTrip({ sticks: 130 }, 6, 0);
  const s = settleTrip(trip, { sticks: 135 });
  assert.deepEqual(s, { used: 5, allowance: 6, over: 0, penaltySec: 0 });
  assert.match(tripSummary(s), /В рамках/);
});

test("overage turns into a wait penalty", () => {
  const s = settleTrip(startTrip({ sticks: 130 }, 6), { sticks: 140 });
  assert.equal(s.over, 4);
  assert.equal(s.penaltySec, 1200);
  assert.match(tripSummary(s), /перерасход 4.*\+20 мин/);
});

test("allowance is what is left of the daily limit", () => {
  assert.equal(remainingToday(30, 12), 18);
  assert.equal(remainingToday(30, 35), 0);
});

test("zero allowance: every stick is overage", () => {
  const s = settleTrip(startTrip({ sticks: 100 }, 0), { sticks: 102 });
  assert.equal(s.over, 2);
});

test("allowance must be a non-negative integer", () => {
  assert.throws(() => startTrip({ sticks: 1 }, -1));
  assert.throws(() => startTrip({ sticks: 1 }, 2.5));
});

test("wait grows with limit usage and penalty", () => {
  assert.equal(waitSeconds(0.2), 0);
  assert.equal(waitSeconds(0.7), 60);
  assert.equal(waitSeconds(1.2), 600);
  assert.equal(waitSeconds(0.2, 300), 300);
});
