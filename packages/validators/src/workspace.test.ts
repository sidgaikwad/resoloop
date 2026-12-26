import { expect, test } from "vitest";
import { newWorkspaceSchema, workspaceImportSchema } from "./workspace.ts";

test("removes the spaces around a name", () => {
  expect(newWorkspaceSchema.parse({ name: "  Acme  " })).toEqual({
    name: "Acme",
  });
});

test.each([
  ["no name", {}, "Write a name."],
  ["a number", { name: 42 }, "Write a name."],
  ["only spaces and a tab", { name: " \t " }, "Write a name."],
  ["81 letters", { name: "x".repeat(81) }, "Use at most 80 letters."],
  ["a hidden zero", { name: "Ac\u0000me" }, "Remove the hidden characters."],
  ["two lines", { name: "Ac\nme" }, "Remove the hidden characters."],
])("refuses %s", (_, input, message) => {
  const result = newWorkspaceSchema.safeParse(input);

  expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
});

test.each(["Café Zoë", "क्‍ष स्टूडियो", "株式会社", "Team 👩‍💻", "O'Brien & Sons"])(
  "accepts %s",
  (name) => {
    expect(newWorkspaceSchema.parse({ name })).toEqual({ name });
  },
);

test("drops everything we did not ask for", () => {
  const input = { name: "Acme", id: "picked-by-me", createdAt: "1999-01-01" };

  expect(newWorkspaceSchema.parse(input)).toEqual({ name: "Acme" });
});

test("takes a list of names, and cleans each one", () => {
  const input = { names: [" Acme ", "Bolt"] };

  expect(workspaceImportSchema.parse(input)).toEqual({
    names: ["Acme", "Bolt"],
  });
});

test.each([
  ["no list", {}, [], "Write a list of names."],
  ["an empty list", { names: [] }, [], "Write at least one name."],
  [
    "1,001 names",
    { names: Array<string>(1001).fill("Acme") },
    [],
    "Send at most 1000 names at a time.",
  ],
  // The place in the list comes along, so you know which one to fix.
  ["one empty name", { names: ["Acme", " "] }, [1], "Write a name."],
])("refuses an import with %s", (_, input, place, message) => {
  const result = workspaceImportSchema.safeParse(input);

  expect(result.error?.issues).toMatchObject([
    { path: ["names", ...place], message },
  ]);
});
