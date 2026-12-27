import { memberships } from "@resoloop/db/schema/memberships";
import { people } from "@resoloop/db/schema/people";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import { makeMembership, makePerson, makeWorkspace } from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

test("one person has another role in each workspace", async () => {
  const { db } = testDatabase;
  const ben = await makePerson(db, { name: "Ben" });
  const acme = await makeWorkspace(db, { name: "Acme" });
  const own = await makeWorkspace(db, { name: "Ben's own" });
  const values = { personId: ben.id };
  await makeMembership(db, { ...values, workspaceId: acme.id, role: "editor" });
  await makeMembership(db, { ...values, workspaceId: own.id, role: "owner" });

  const roles = await db
    .select({ workspace: workspaces.name, role: memberships.role })
    .from(memberships)
    .innerJoin(workspaces, eq(workspaces.id, memberships.workspaceId))
    .where(eq(memberships.personId, ben.id))
    .orderBy(workspaces.name);

  expect(roles).toEqual([
    { workspace: "Acme", role: "editor" },
    { workspace: "Ben's own", role: "owner" },
  ]);
});

test("nobody is in the same workspace twice", async () => {
  const { workspaceId, personId } = await makeMembership(testDatabase.db);

  await expect(
    makeMembership(testDatabase.db, { workspaceId, personId, role: "owner" }),
  ).rejects.toMatchObject({
    cause: { constraint: "memberships_workspace_id_person_id_pk" },
  });
});

test("the database refuses a role we do not have", async () => {
  await expect(
    // TypeScript refuses it too. Here we act as if somebody got around that.
    makeMembership(testDatabase.db, { role: "boss" as "owner" }),
  ).rejects.toMatchObject({
    cause: { constraint: "memberships_role_known" },
  });
});

test("the database refuses a person with an empty name", async () => {
  await expect(
    makePerson(testDatabase.db, { name: "  " }),
  ).rejects.toMatchObject({ cause: { constraint: "people_name_not_empty" } });
});

test("a deleted workspace takes its memberships along, and leaves the people", async () => {
  const { db } = testDatabase;
  const { workspaceId, personId } = await makeMembership(db);

  await db.delete(workspaces).where(eq(workspaces.id, workspaceId));

  const left = eq(memberships.workspaceId, workspaceId);
  expect(await db.select().from(memberships).where(left)).toEqual([]);
  expect(
    await db.select().from(people).where(eq(people.id, personId)),
  ).toHaveLength(1);
});

test("a person who is still in a workspace cannot be deleted", async () => {
  const { db } = testDatabase;
  const { personId } = await makeMembership(db, { role: "owner" });

  await expect(
    db.delete(people).where(eq(people.id, personId)),
  ).rejects.toMatchObject({
    cause: { constraint: "memberships_person_id_people_id_fk" },
  });
});
