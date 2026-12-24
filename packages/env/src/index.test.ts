import { expect, test } from "vitest";
import { readSettings } from "./index.ts";

test("use port 4000 when nobody sets one", () => {
  expect(readSettings({})).toEqual({ API_PORT: 4000 });
});

test("turn the port from text into a number", () => {
  expect(readSettings({ API_PORT: "5000" })).toEqual({ API_PORT: 5000 });
});

test.each(["banana", "", "0", "80.5", "70000"])(
  "stop when the port is %j",
  (port) => {
    expect(() => readSettings({ API_PORT: port })).toThrow(
      "API_PORT: Use a whole number from 1 to 65535.",
    );
  },
);

test("never print the value of a broken setting", () => {
  expect(() => readSettings({ API_PORT: "my-password" })).not.toThrow(
    "my-password",
  );
});
