import { expect, test } from "vitest";
import { fail, ok, type Result } from "./result.ts";

// A small example of something that can fail.
function readLikes(text: string): Result<number, string> {
  const likes = Number(text);
  return Number.isInteger(likes)
    ? ok(likes)
    : fail(`"${text}" is not a whole number`);
}

test("gives the value when it worked", () => {
  expect(readLikes("120")).toEqual({ ok: true, value: 120 });
});

test("gives the reason when it failed", () => {
  expect(readLikes("lots")).toEqual({
    ok: false,
    error: '"lots" is not a whole number',
  });
});

test("makes you check before you use the value", () => {
  const result = readLikes("120");

  // @ts-expect-error TypeScript refuses this line, because it may have failed.
  void result.value;

  if (result.ok) {
    expect(result.value + 1).toBe(121);
  }
  expect(result.ok).toBe(true);
});
