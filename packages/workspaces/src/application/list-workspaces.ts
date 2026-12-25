import type { WorkspaceId } from "@resoloop/core/ids";
import { pageSizeSchema } from "@resoloop/validators/page";
import type { WorkspaceStore } from "../domain/workspace.ts";

// One page of workspaces, the newest first.
//
// "after" is the bookmark: the last workspace of the page before this one.
// Leave it out to start at the top. It may be null, so the "next" of one page
// can be handed straight back as the "after" of the following one.
export async function listWorkspaces(
  store: WorkspaceStore,
  input: { limit?: number; after?: WorkspaceId | null } = {},
) {
  // The same top as at the API's door, for a caller that does not come through
  // that door, such as a job. Nobody gets a million rows at once.
  const limit = pageSizeSchema.parse(input.limit);

  // Ask for one more than a page. If it comes, there is a next page, and we know
  // that without counting the whole table, which gets slow when the table is big.
  const found = await store.list(limit + 1, input.after ?? undefined);
  const items = found.slice(0, limit);
  const last = items.at(-1);

  return {
    items,
    // The bookmark for the next page, or null when this was the last page.
    next: found.length > limit && last ? last.id : null,
  };
}
