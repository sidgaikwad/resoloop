// Anything that needs the time asks a clock, instead of calling new Date() itself.
// The app gets the real clock. Tests get one they can move.
export type Clock = { now(): Date };

export const realClock: Clock = { now: () => new Date() };

// Stands still until a test moves it.
export function createTestClock(start: Date) {
  let time = start.getTime();

  return {
    now: () => new Date(time),
    moveForward(seconds: number) {
      time += seconds * 1000;
    },
  };
}
