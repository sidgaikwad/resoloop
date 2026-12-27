import type { Database } from "@resoloop/db/client";
import { memberships } from "@resoloop/db/schema/memberships";
import { people } from "@resoloop/db/schema/people";
import { socialAccounts } from "@resoloop/db/schema/social-accounts";
import { workspaces } from "@resoloop/db/schema/workspaces";

// Saves a workspace in one line. Pass only the values your test cares about:
//
//   const workspace = await makeWorkspace(db, { name: "Acme" });
export async function makeWorkspace(
  db: Database,
  values: Partial<typeof workspaces.$inferInsert> = {},
) {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: "Test workspace", ...values })
    .returning();

  if (!workspace)
    throw new Error("The database did not return the new workspace.");
  return workspace;
}

export async function makePerson(
  db: Database,
  values: Partial<typeof people.$inferInsert> = {},
) {
  const [person] = await db
    .insert(people)
    .values({ name: "Test person", ...values })
    .returning();

  if (!person) throw new Error("The database did not return the new person.");
  return person;
}

// Puts a person into a workspace. It makes the ones you do not pass:
//
//   await makeMembership(db, { role: "viewer" });
//   await makeMembership(db, { personId: ben.id, role: "owner" });
export async function makeMembership(
  db: Database,
  values: Partial<typeof memberships.$inferInsert> = {},
) {
  const [membership] = await db
    .insert(memberships)
    .values({
      workspaceId: values.workspaceId ?? (await makeWorkspace(db)).id,
      personId: values.personId ?? (await makePerson(db)).id,
      role: "editor",
      ...values,
    })
    .returning();

  if (!membership)
    throw new Error("The database did not return the new membership.");
  return membership;
}

// Connects a pretend Instagram account. Each one gets another number, as on the real Instagram.
let accounts = 0;

export async function makeSocialAccount(
  db: Database,
  values: Partial<typeof socialAccounts.$inferInsert> = {},
) {
  accounts++;
  const [account] = await db
    .insert(socialAccounts)
    .values({
      workspaceId: values.workspaceId ?? (await makeWorkspace(db)).id,
      platform: "instagram",
      platformUserId: `test-account-${accounts}`,
      handle: "test.account",
      scopes: [],
      ...values,
    })
    .returning();

  if (!account) throw new Error("The database did not return the new account.");
  return account;
}
