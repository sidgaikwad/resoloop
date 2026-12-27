import { socialAccounts } from "@resoloop/db/schema/social-accounts";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import { makeSocialAccount, makeWorkspace } from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

// JavaScript would turn this one into ...916 if we saved it as a number.
const NUMBER = "17841405822304915";

test("an account with a new name is still the same row", async () => {
  const { db } = testDatabase;
  const before = await makeSocialAccount(db, {
    platformUserId: NUMBER,
    handle: "acme",
  });

  // What connecting it again will do: add it, and when it is there already, only change the name.
  const [after] = await db
    .insert(socialAccounts)
    .values({
      workspaceId: before.workspaceId,
      platform: "instagram",
      platformUserId: NUMBER,
      handle: "acme.app",
      scopes: [],
    })
    .onConflictDoUpdate({
      target: [
        socialAccounts.workspaceId,
        socialAccounts.platform,
        socialAccounts.platformUserId,
      ],
      set: { handle: "acme.app" },
    })
    .returning();

  expect(after).toEqual({ ...before, handle: "acme.app" });
  expect(after?.platformUserId).toBe(NUMBER);
});

test("the same account is not twice in one workspace", async () => {
  const { db } = testDatabase;
  const { workspaceId, platformUserId } = await makeSocialAccount(db);

  await expect(
    makeSocialAccount(db, { workspaceId, platformUserId }),
  ).rejects.toMatchObject({
    cause: { constraint: "social_accounts_once_per_workspace" },
  });
});

test("another workspace, or another platform, may have the same number", async () => {
  const { db } = testDatabase;
  const { workspaceId, platformUserId } = await makeSocialAccount(db);
  const other = await makeWorkspace(db);

  await makeSocialAccount(db, { workspaceId: other.id, platformUserId });
  await makeSocialAccount(db, { workspaceId, platformUserId, platform: "x" });

  const same = eq(socialAccounts.platformUserId, platformUserId);
  expect(await db.select().from(socialAccounts).where(same)).toHaveLength(3);
});

test.each([
  // TypeScript refuses the first two as well. Here we act as if somebody got around that.
  [{ platform: "myspace" as "x" }, "social_accounts_platform_known"],
  [{ status: "fine" as "healthy" }, "social_accounts_status_known"],
  [{ platformUserId: " " }, "social_accounts_user_id_not_empty"],
])("the database refuses %o", async (values, constraint) => {
  await expect(
    makeSocialAccount(testDatabase.db, values),
  ).rejects.toMatchObject({ cause: { constraint } });
});

test("a workspace with a connected account cannot be deleted", async () => {
  const { db } = testDatabase;
  const { workspaceId } = await makeSocialAccount(db);

  await expect(
    db.delete(workspaces).where(eq(workspaces.id, workspaceId)),
  ).rejects.toMatchObject({
    cause: { constraint: "social_accounts_workspace_id_workspaces_id_fk" },
  });
});
