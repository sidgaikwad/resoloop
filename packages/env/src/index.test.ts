import { expect, test } from "vitest";
import { readSettings } from "./index.ts";

const good = {
  DATABASE_URL: "postgres://me:secret@localhost:6432/app",
  DATABASE_DIRECT_URL: "postgres://me:secret@localhost:5432/app",
};

test("use port 4000 when nobody sets one", () => {
  expect(readSettings(good)).toEqual({ ...good, API_PORT: 4000 });
});

test("turn the port from text into a number", () => {
  expect(readSettings({ ...good, API_PORT: "5000" }).API_PORT).toBe(5000);
});

test.each(["banana", "", "0", "80.5", "70000"])(
  "stop when the port is %j",
  (port) => {
    expect(() => readSettings({ ...good, API_PORT: port })).toThrow(
      "API_PORT: Use a whole number from 1 to 65535.",
    );
  },
);

test.each([undefined, "", "localhost:5432", "https://example.com"])(
  "stop when the database address is %j",
  (address) => {
    expect(() => readSettings({ ...good, DATABASE_URL: address })).toThrow(
      "DATABASE_URL: Use an address that starts with postgres://.",
    );
  },
);

test("name every broken setting at once", () => {
  expect(() => readSettings({})).toThrow(
    /DATABASE_URL: .*\n.*DATABASE_DIRECT_URL: /,
  );
});

test("never print the value of a broken setting", () => {
  expect(() =>
    readSettings({ ...good, DATABASE_URL: "my-password" }),
  ).not.toThrow("my-password");
});
