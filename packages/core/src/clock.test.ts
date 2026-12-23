import { expect, test } from "vitest";
import { type Clock, createTestClock, realClock } from "./clock.ts";

const nineAm = new Date("2027-01-04T09:00:00Z");

// A small example of code that needs the time.
function isDue(postAt: Date, clock: Clock) {
  return clock.now() >= postAt;
}

test("a post planned for next week becomes due without waiting a week", () => {
  const clock = createTestClock(nineAm);
  const nextWeek = new Date("2027-01-11T09:00:00Z");

  expect(isDue(nextWeek, clock)).toBe(false);
  clock.moveForward(7 * 24 * 60 * 60);
  expect(isDue(nextWeek, clock)).toBe(true);
});

test("the test clock stands still until it is moved", () => {
  const clock = createTestClock(nineAm);

  expect(clock.now()).toEqual(nineAm);
  clock.moveForward(60);
  expect(clock.now()).toEqual(new Date("2027-01-04T09:01:00Z"));
});

test("the real clock tells the real time", () => {
  const before = Date.now();
  const now = realClock.now().getTime();

  expect(now).toBeGreaterThanOrEqual(before);
  expect(now).toBeLessThanOrEqual(Date.now());
});
