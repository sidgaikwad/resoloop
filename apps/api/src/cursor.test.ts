import { expect, test } from "vitest";
import { makeCursor, readCursor } from "./cursor.ts";

const ID = "019b5a3e-7c1d-7f2a-9b4c-2d6e8f0a1b3c";

test("a cursor comes back as the id it was made from", () => {
  expect(readCursor(makeCursor(ID))).toEqual({ ok: true, value: ID });
});

test("a cursor is safe to put in an address as it is", () => {
  const cursor = makeCursor(ID);

  expect(cursor).not.toBe(ID);
  expect(encodeURIComponent(cursor)).toBe(cursor);
});

test.each([
  ["a word", "hello"],
  ["an id that was never wrapped", ID],
  ["a wrapped word", makeCursor("hello")],
  ["a wrapped id with something behind it", makeCursor(`${ID}' or 1=1`)],
  ["nothing", ""],
])("refuses %s", (_, cursor) => {
  expect(readCursor(cursor)).toEqual({ ok: false, error: "not-ours" });
});
