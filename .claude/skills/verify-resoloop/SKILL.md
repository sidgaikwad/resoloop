---
name: verify-resoloop
description: Proves that Resoloop really works. Starts a private copy of the API with its own throwaway database, uses it and the website like a person would, and saves proof. Use after a change in apps/ or packages/, before saying it is done, or when the owner asks "does it work?" or types /verify-resoloop.
---

# Verify Resoloop

`pnpm check` runs the tests. This runs the real app: real requests, a real database, a real browser.

Work from the top of the project. Every command starts the same way, because the script needs
the Node.js version in `mise.toml`:

```bash
mise exec -- node .claude/skills/verify-resoloop/verify.mjs <start | doctor | drive | stop>
```

The whole run takes about a minute. Do the steps in this order. Always do the last one, also when
something failed.

## 1. Launch

```bash
mise exec -- node .claude/skills/verify-resoloop/verify.mjs start
```

Docker must be open, and `pnpm install` done. It is ready when it prints three lines: `API`,
`Website` and `Evidence`. Before that, it:

- starts a `postgres:18.7` container named `resoloop-verify-<time>`, which keeps its data in memory
- makes the tables and adds the pretend data, with the project's own `migrate.ts` and `seed.ts`
- starts the API on a free port, and waits until `/ready` says yes
- finds the website: the owner's own when it runs from this folder, or else one that it starts

**The owner's own app is not ours.** They often have `make` running, on ports 3000 and 4000. Never
stop it. Send it nothing that changes data: only open pages of the website. Our API and our
database are always separate, so making things there is fine.

One run at a time. If `start` says a run is already open, another session may be using it. Ask
before you stop it.

## 2. Doctor

```bash
mise exec -- node .claude/skills/verify-resoloop/verify.mjs doctor
```

Only looks, changes nothing. Do it before the first drive, and again when anything seems strange.
If it says the code changed since we started, `stop` and `start` again: our API does not restart
by itself, so it still runs the old code.

## 3. Drive

Read [the feature map](features/README.md) and pick what your change touches:

```bash
mise exec -- node .claude/skills/verify-resoloop/verify.mjs drive workspaces
```

| Name         | What it uses                                               |
| ------------ | ---------------------------------------------------------- |
| `pages`      | [The home page and the API page](features/pages.md)        |
| `workspaces` | [Making and listing workspaces](features/workspaces.md)    |
| `import-job` | [Importing many at once, as a job](features/import-job.md) |

For something these do not cover, send your own request with `curl` to the API address that `start`
printed, and save the output in the evidence folder. If the feature is here to stay, add a page in
`features/` and a function with the same name in `verify.mjs`.

## 4. Evidence

Everything goes to `.claude/skills/verify-resoloop/evidence/<time>/`. Git ignores it.

- `<feature>.txt`: each request, each answer, and a `PASS` or `FAIL` for each check
- `home.png`, `docs.png`: pictures. Open them and look. A check cannot see that a page is ugly
- `api.log`, `web.log`, `database.log`: what the programs said

What counts as proof:

- Use the app from outside, over HTTP or in the browser. Calling our functions is a test, not proof.
- Show what you did and what came of it. For anything that saves, also look in the database.
- Report a `FAIL` as it is. Never make a check easier so that it passes.
- Say which features you did not drive.

## 5. Cleanup

```bash
mise exec -- node .claude/skills/verify-resoloop/verify.mjs stop
```

Stops only what `start` started, by its process number and container name. The evidence stays.
Delete old folders in `evidence/` when you do not need them any more.

## What this does not prove

- **PgBouncer.** Our API talks to Postgres directly. The real one goes through PgBouncer, so try a
  change with `SET`, locks or connections with `pnpm lab:bouncer` too.
- **Redis and file storage.** No route uses them yet, so we do not start them.
- **The website together with our API.** The page does not ask the API for anything yet. When it
  does, the owner's website will ask the owner's API on port 4000, not ours.
- **The website built for real visitors.** This is `next dev`. `pnpm check` builds the real one.
