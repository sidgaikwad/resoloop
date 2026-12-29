import type { Counter } from "./growth.ts";

// What the platform said about one day, and when it said so. YouTube on 4 October: "1 October had 650 views."
export type DayReport = {
  // The day as the platform counts it, such as "2026-10-01".
  day: string;
  added: number;
  measuredAt: Date;
};

// What this topic needs from the outside.
export type DayReportStore = {
  // Everything the platform ever said about the days of this counter, in any order.
  dayReports(counter: Counter): Promise<DayReport[]>;
};

// A platform can correct a day later: "1 October had 699 views, and not 650." Both answers are saved, and
// only the newest one counts. Never add them up: 650 and 699 are about the same people, so 1,349 is wrong.
//
// Newest means asked last, and not saved last. When a job gets stuck, it can save its old answer after the
// correction is there already.
//
// A day the platform did not tell us about is not in the list. We do not put a 0 there.
export function newestForEachDay(reports: DayReport[]): DayReport[] {
  const newest = new Map<string, DayReport>();

  for (const report of reports) {
    const known = newest.get(report.day);
    if (!known || report.measuredAt > known.measuredAt)
      newest.set(report.day, report);
  }
  return [...newest.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}
