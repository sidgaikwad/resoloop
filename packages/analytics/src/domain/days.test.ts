import { expect, test } from "vitest";
import { newestForEachDay } from "./days.ts";

const said = (day: string, added: number, askedOn: number) => ({
  day,
  added,
  measuredAt: new Date(Date.UTC(2026, 9, askedOn, 18)),
});

test("the newest answer about a day counts, and they are never added up", () => {
  const days = newestForEachDay([
    said("2026-10-01", 650, 4),
    said("2026-10-01", 699, 6),
  ]);

  expect(days).toEqual([said("2026-10-01", 699, 6)]);
});

test("an old answer that comes in last does not win", () => {
  const days = newestForEachDay([
    said("2026-10-01", 699, 6),
    said("2026-10-01", 650, 4),
  ]);

  expect(days.map(({ added }) => added)).toEqual([699]);
});

test("a correction can also go down", () => {
  const days = newestForEachDay([
    said("2026-10-01", 699, 4),
    said("2026-10-01", 640, 6),
  ]);

  expect(days.map(({ added }) => added)).toEqual([640]);
});

test("gives the oldest day first, and leaves out a day nobody told us about", () => {
  const days = newestForEachDay([
    said("2026-10-03", 252, 6),
    said("2026-09-30", 1166, 3),
    said("2026-10-01", 699, 6),
  ]);

  expect(days.map(({ day }) => day)).toEqual([
    "2026-09-30",
    "2026-10-01",
    "2026-10-03",
  ]);
});

test("no answers give no days", () => {
  expect(newestForEachDay([])).toEqual([]);
});
