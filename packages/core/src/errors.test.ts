import { expect, test } from "vitest";
import { canRetry } from "./errors.ts";

test("tries again after being told to slow down", () => {
  expect(
    canRetry({
      code: "RATE_LIMITED",
      message: "Too many requests.",
      retryAfterSeconds: 60,
    }),
  ).toBe(true);
});

test.each(["NOT_FOUND", "KEY_EXPIRED", "VIDEO_REJECTED"] as const)(
  "does not try again after %s",
  (code) => {
    expect(canRetry({ code, message: "Someone has to act first." })).toBe(
      false,
    );
  },
);
