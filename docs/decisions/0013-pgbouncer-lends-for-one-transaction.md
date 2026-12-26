# 13. PgBouncer lends a connection for one transaction

Decided on 27 December 2026.

**What:** PgBouncer lends us a connection for one transaction, and then gives it to the next one in
line. This is called transaction mode. So we never use `SET`, and never take a lock, outside a
transaction.

**Why:** a few connections are enough for many programs. The other way, session mode, lends a
connection for as long as a program stays connected. Our API stays connected all day.

**What we tried:** three copies of the API, each with its pool of 10, so 30 connections. PgBouncer
has 20 to lend. 300 people ask one small question. On a throwaway Postgres:

| Mode            | Got an answer | Got an error | Done after |
| --------------- | ------------- | ------------ | ---------- |
| **Transaction** | **300**       | **0**        | **0.1 s**  |
| Session         | 290           | 10           | 5 s        |

In session mode, the first 20 connections kept what they got. The other 10 waited for one that never
came back, until our limit of 5 seconds.

**What it costs:** Postgres remembers some things on the connection, and here the next question may
go over another one. In [lab 8](../labs.md#8-someone-elses-posts), 927 of 1,000 people got a
stranger's posts, and 864 of 1,000 locks stayed behind. Nothing gave an error.

| We want to                          | Do not use         | Use, inside a transaction            |
| ----------------------------------- | ------------------ | ------------------------------------ |
| Say something for the next question | `SET`              | `select set_config('...', $1, true)` |
| Let only one of us work on a thing  | `pg_advisory_lock` | `pg_advisory_xact_lock`              |

`set_config` with `true` does the same as `SET LOCAL`, and it can take a value from outside safely,
as `$1`.

**What goes around PgBouncer:** changing the tables, and the tests. They use `DATABASE_DIRECT_URL`,
which is Postgres itself.

**Today** our code uses neither `SET` nor these locks. We need them when Postgres itself keeps the
workspaces apart, and when only one program may renew an account's key.

**What we said no to:**

- **Session mode.** See the table. It only works with at most 20 connections in all.
- **No PgBouncer.** Then every copy of the API opens its own connections in Postgres, which allows 100
  for everybody.

**Look again when:** we need something from
[PgBouncer's list](https://www.pgbouncer.org/features.html) that only works in session mode, such as
`LISTEN`. That one program can then use `DATABASE_DIRECT_URL`.
