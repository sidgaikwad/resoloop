import { expect, test } from "vitest";
import { draftSchema } from "./draft.ts";

test("refuse a draft of only spaces", () => {
  const result = draftSchema.safeParse({ text: "  " });

  expect(result.success).toBe(false);
});
