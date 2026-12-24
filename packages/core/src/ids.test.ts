import { expectTypeOf, test } from "vitest";
import type { Id, WorkspaceId } from "./ids.ts";

test("ids of different things cannot be mixed up", () => {
  expectTypeOf<Id<"post">>().not.toExtend<WorkspaceId>();
  expectTypeOf<string>().not.toExtend<WorkspaceId>();
});

test("an id can still be used as plain text", () => {
  expectTypeOf<WorkspaceId>().toExtend<string>();
});
