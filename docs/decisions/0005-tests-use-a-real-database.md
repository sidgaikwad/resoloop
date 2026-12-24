# 5. Tests use a real database

Decided on 24 December 2026.

**What:** each test file that needs data gets its own empty Postgres database. It is made
before the tests and removed after them.

**Why:** a pretend database agrees with whatever we believe. The real one refuses an empty name
or a repeated id, and that is what we want to test.

**What we said no to:** Testcontainers, which starts a separate Postgres for the tests. We
already have one running, and we can make a new database inside it.

**What it costs:** the database must be running before `pnpm check`.

**Look again when:** tests need different versions of Postgres.
