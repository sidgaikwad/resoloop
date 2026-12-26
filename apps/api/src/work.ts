import type { Work } from "@resoloop/jobs";
import { newWorkspaceSchema } from "@resoloop/validators/workspace";
import { workspacesOn } from "@resoloop/workspaces";

// Every kind of job, and what to do with one item of it.
// A new kind of long work starts with a line here.
export const WORK = {
  // One name becomes one workspace. The item comes out of a table, where TypeScript
  // cannot see what it is, so it passes the same rule again on its way out.
  "import-workspaces": (item, db) =>
    workspacesOn(db).create(newWorkspaceSchema.parse(item)),
} satisfies Work;

// So a route cannot start a kind of job that nobody knows how to do.
export type JobKind = keyof typeof WORK;
