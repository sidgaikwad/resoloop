// Lab 8: 1,000 people each say "I am in workspace 42", and then ask for their posts. Does
// everybody get their own when PgBouncer stands in between?
//
//   pnpm lab:bouncer
//
// It needs the database, so type "make" first. It makes a database of its own and removes it at
// the end, so yours is not touched.
import { randomUUID } from "node:crypto";
import { readSettings } from "@resoloop/env";
import { Pool, type PoolClient } from "pg";

const PEOPLE = 1000;

// The same number as in our API.
const CONNECTIONS = 10;

// It never says whose posts. It trusts what was said before, on the same connection.
const MY_POSTS = `
  select workspace from posts
  where workspace = current_setting('app.workspace', true)`;

const settings = readSettings();
for (const url of [settings.DATABASE_URL, settings.DATABASE_DIRECT_URL]) {
  if (new URL(url).hostname !== "localhost") {
    throw new Error(
      "This lab leaves locks behind. Only use your own database.",
    );
  }
}

const name = `lab_${randomUUID().replaceAll("-", "")}`;
const direct = inOurDatabase(settings.DATABASE_DIRECT_URL);
const pgbouncer = inOurDatabase(settings.DATABASE_URL);

await ask(settings.DATABASE_DIRECT_URL, `create database ${name}`);
try {
  // One post for each workspace, from 1 to 1,000.
  await ask(
    direct,
    `create table posts as
     select i::text as workspace from generate_series(1, ${PEOPLE}) as i`,
  );

  console.log(`\n${PEOPLE} people say who they are, and ask for "my posts":\n`);
  await showPosts("straight to Postgres", direct, separately);
  await showPosts("through PgBouncer", pgbouncer, separately);
  await showPosts("the same, in one transaction", pgbouncer, inOneTransaction);

  // We measure the good way before the bad one, because the bad one leaves its locks behind.
  const straight = await locksLeft(direct, lockAndUnlock);
  const together = await locksLeft(pgbouncer, lockUntilCommit);
  const apart = await locksLeft(pgbouncer, lockAndUnlock);

  console.log(`\n${PEOPLE} people lock something, and unlock it again:\n`);
  showLocks("straight to Postgres", straight);
  showLocks("through PgBouncer", apart);
  showLocks("the same, in one transaction", together);
  console.log();
} finally {
  // "force" closes the lines that PgBouncer still has open. The locks go with them.
  await ask(settings.DATABASE_DIRECT_URL, `drop database ${name} with (force)`);
}

// Two questions. Postgres keeps the first one in mind on this connection, not for this person.
async function separately(connection: PoolClient, me: string) {
  await connection.query(`set app.workspace = '${me}'`);
  return await myPosts(connection);
}

// From "begin" to "commit", PgBouncer leaves us the same connection. And "local" means that
// Postgres forgets it at the end, so nothing stays behind for the next person.
//
// We put "me" into the text only because we made these numbers ourselves. For anything that comes
// from a person, it is: select set_config('app.workspace', $1, true)
async function inOneTransaction(connection: PoolClient, me: string) {
  await connection.query("begin");
  await connection.query(`set local app.workspace = '${me}'`);
  const posts = await myPosts(connection);
  await connection.query("commit");
  return posts;
}

async function myPosts(connection: PoolClient) {
  const { rows } = await connection.query<{ workspace: string }>(MY_POSTS);
  return rows[0]?.workspace;
}

// Only the connection that took a lock can give it back.
async function lockAndUnlock(connection: PoolClient, thing: string) {
  await connection.query("select pg_try_advisory_lock($1)", [thing]);
  await connection.query("select pg_advisory_unlock($1)", [thing]);
}

// This kind has no unlock. Postgres gives it back at "commit".
async function lockUntilCommit(connection: PoolClient, thing: string) {
  await connection.query("begin");
  await connection.query("select pg_try_advisory_xact_lock($1)", [thing]);
  await connection.query("commit");
}

async function showPosts(
  how: string,
  url: string,
  work: (connection: PoolClient, me: string) => Promise<string | undefined>,
) {
  let own = 0;
  let nobodys = 0;
  await everybody(url, async (connection, me) => {
    const got = await work(connection, me);
    if (got === me) own++;
    else if (got === undefined) nobodys++;
  });
  console.log(
    `  ${how.padEnd(30)}${count(own)} their own` +
      `${count(PEOPLE - own - nobodys)} someone else's${count(nobodys)} nothing`,
  );
}

function showLocks(how: string, left: number) {
  console.log(
    `  ${how.padEnd(30)}${count(left)} still locked after everybody left`,
  );
}

async function locksLeft(
  url: string,
  work: (connection: PoolClient, thing: string) => Promise<void>,
) {
  await everybody(url, work);
  const [row] = await ask<{ left: number }>(
    direct,
    `select count(*)::int as left from pg_locks
     join pg_database on pg_database.oid = pg_locks.database
     where locktype = 'advisory' and datname = '${name}'`,
  );
  return row?.left ?? 0;
}

// All the people come at once. Each one keeps a connection of our own pool until they are done,
// so our pool is not what mixes them up.
async function everybody(
  url: string,
  work: (connection: PoolClient, me: string) => Promise<void>,
) {
  const pool = new Pool({ connectionString: url, max: CONNECTIONS });
  await Promise.all(
    Array.from({ length: PEOPLE }, async (_, i) => {
      const connection = await pool.connect();
      try {
        await work(connection, String(i + 1));
      } finally {
        connection.release();
      }
    }),
  );
  await pool.end();
}

async function ask<Row extends object>(url: string, question: string) {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    return (await pool.query<Row>(question)).rows;
  } finally {
    await pool.end();
  }
}

function inOurDatabase(address: string) {
  const url = new URL(address);
  url.pathname = `/${name}`;
  return url.href;
}

function count(number: number) {
  return String(number).padStart(6);
}
