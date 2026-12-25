import { expect, test } from "vitest";
import { z } from "zod";
import { pageOf, pageQuerySchema } from "./page.ts";

test("gives 20 at a time when you do not say how many", () => {
  expect(pageQuerySchema.parse({})).toEqual({ limit: 20 });
});

test("reads the number from the text of an address", () => {
  const asked = { limit: "5", cursor: "abc" };

  expect(pageQuerySchema.parse(asked)).toEqual({ limit: 5, cursor: "abc" });
});

test.each([
  ["a word", { limit: "many" }, "Write a number."],
  ["half a row", { limit: "2.5" }, "Write a whole number."],
  ["zero", { limit: "0" }, "Ask for at least 1."],
  ["nothing after the equals sign", { limit: "" }, "Ask for at least 1."],
  ["more than the top", { limit: "101" }, "Ask for at most 100 at a time."],
  [
    "a cursor that is far too long",
    { cursor: "x".repeat(201) },
    "This cursor is not one of ours.",
  ],
])("refuses %s", (_, asked, message) => {
  const result = pageQuerySchema.safeParse(asked);

  expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
});

test("a page is some items and the bookmark for the next page", () => {
  const pageOfNames = pageOf(z.object({ name: z.string() }));
  const lastPage = { items: [{ name: "Acme" }], nextCursor: null };

  expect(pageOfNames.parse(lastPage)).toEqual(lastPage);
  // A page that forgets to say whether there is more is not a page.
  expect(pageOfNames.safeParse({ items: [] }).success).toBe(false);
});
