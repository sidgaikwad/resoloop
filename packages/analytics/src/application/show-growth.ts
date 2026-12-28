import {
  type Counter,
  growthBetween,
  type ReadingStore,
} from "../domain/growth.ts";

// How one number of one post grew, step by step, the oldest step first.
// It is worked out again each time and never saved, so it cannot disagree with the totals.
export async function showGrowth(store: ReadingStore, counter: Counter) {
  return growthBetween(await store.readings(counter));
}
