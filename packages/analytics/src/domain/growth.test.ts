import { expect, test } from "vitest";
import { growthBetween } from "./growth.ts";

const day = (number: number) => new Date(Date.UTC(2026, 11, number, 18));
const look = (number: number, total: number) => ({
  measuredAt: day(number),
  total,
});

test("takes the total before away from each total", () => {
  const steps = growthBetween([look(1, 1944), look(2, 3110), look(3, 3809)]);

  expect(steps).toEqual([
    { from: day(1), to: day(2), added: 1166 },
    { from: day(2), to: day(3), added: 699 },
  ]);
});

test("a missed look makes one longer step, and loses nothing", () => {
  const steps = growthBetween([look(1, 1944), look(3, 3809)]);

  expect(steps).toEqual([{ from: day(1), to: day(3), added: 1865 }]);
});

test("a total that went down gives a step below zero", () => {
  const steps = growthBetween([look(1, 500), look(2, 420), look(3, 450)]);

  expect(steps.map(({ added }) => added)).toEqual([-80, 30]);
});

test("a day without anything new is a step of 0, and not a gap", () => {
  const steps = growthBetween([look(1, 500), look(2, 500)]);

  expect(steps).toEqual([{ from: day(1), to: day(2), added: 0 }]);
});

test.each([
  ["no reading", []],
  ["one reading", [look(1, 50_000)]],
])("%s gives no step", (_, readings) => {
  expect(growthBetween(readings)).toEqual([]);
});
