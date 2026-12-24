# 3. Postgres 18 and Drizzle 0.45

Decided on 24 December 2026.

**What:** the data lives in Postgres 18. We write tables in TypeScript with Drizzle, and it
writes the SQL.

**Why:** Postgres can do nearly everything we have planned, so there is one database to learn.
Drizzle stays close to SQL and lets us read every change before it runs.

**What we said no to:** Postgres 19, because it is new and hosting companies take time to
support it. Drizzle 1.0, because it was still a release candidate.

**What it costs:** Drizzle 1.0 changes how migrations are stored, so we will have to move once.

**Look again when:** Drizzle 1.0 is finished.
