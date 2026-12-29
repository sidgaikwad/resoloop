import { type DayReportStore, newestForEachDay } from "../domain/days.ts";
import type { Counter } from "../domain/growth.ts";

// What each day brought, as far as the platform told us, the oldest day first.
export async function showDays(store: DayReportStore, counter: Counter) {
  return newestForEachDay(await store.dayReports(counter));
}
