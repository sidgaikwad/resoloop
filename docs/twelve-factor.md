# The twelve-factor check

[The twelve factors](https://12factor.net) are twelve rules for an app that runs on servers.
People who ran thousands of apps wrote down what the easy ones had in common.

We went through them once, on 25 December 2026. Resoloop had a website, an API with three
addresses, and no real server. Go through them again before the first real server.

| Word          | What it means here                                                  |
| ------------- | ------------------------------------------------------------------- |
| **Keeps**     | We follow the rule, and we checked it.                              |
| **Bends**     | We do it a little differently, on purpose or in a small way.        |
| **Breaks**    | We do not follow it yet. It is in [the list of shortcuts](debt.md). |
| **Too early** | There is nothing to check until Resoloop runs on a real server.     |

## The result

| #   | The rule, in plain words                                 | Today     |
| --- | -------------------------------------------------------- | --------- |
| 1   | One repository for one app                               | Bends     |
| 2   | Every package the app needs is written down              | Keeps     |
| 3   | Settings come from outside the code                      | Breaks    |
| 4   | The database is only an address in the settings          | Keeps     |
| 5   | Build once, then run exactly that build                  | Too early |
| 6   | The app remembers nothing between requests               | Keeps     |
| 7   | The app opens its own port                               | Breaks    |
| 8   | More visitors? Start more copies of the app              | Keeps     |
| 9   | It starts fast, stops cleanly and survives being killed  | Keeps     |
| 10  | Your computer and the real server are as alike as can be | Too early |
| 11  | Logs are a stream of lines, and the app only writes them | Bends     |
| 12  | One-time jobs use the same code and settings as the app  | Keeps     |

Six kept, two bent, two broken, two too early. None of the breaks hurts on your own computer.
Both would hurt on the first real server.

## 1. Codebase: one repository for one app

**Today: bends.**

**The rule:** each app has its own repository. Code that two apps share becomes a package
that each of them lists.

**Resoloop:** one repository holds two apps, the website and the API. The code they share is
in `packages/`, and each app lists the packages it uses. That half of the rule we keep.

**What it costs:** a server must work out which app a change touches, so it does not build
both every time. Turborepo can tell. We already use that for pull requests, with
`pnpm check:changed`.

## 2. Dependencies: every package is written down

**Today: keeps.**

**The rule:** list every package and its version. Never count on something that happens to be
installed on the computer.

**Resoloop:** each folder's `package.json` lists what it imports, and `pnpm-lock.yaml` fixes
the exact versions. pnpm refuses a package we did not list, which [lab 1](labs.md) shows.
`mise.toml` fixes the Node.js version. We searched the code: the apps start no outside program.

**Watch for:** making a video file will need a program called FFmpeg. It will be the first
outside program, and it must come with the app, not from whatever the server has.

## 3. Config: settings come from outside the code

**Today: breaks, in two small places.**

**The rule:** anything that differs between your computer and a real server is a setting, not
code. The test: could you make the code public today without giving away a password?

**Resoloop:** the code is public. The only passwords in it open the database on your own
computer, and [`compose.yaml`](../infra/compose.yaml) says so. Only `packages/env` reads
settings, a code rule stops every other folder, and a wrong setting stops the app at the start.
Nothing in the code asks "is this development or production?", which the rule warns against.

**Where it breaks:**

1. The website uses `http://localhost:4000` when `API_URL` is not set. On a real server,
   nobody would notice the missing setting.
2. The API opens at most 10 connections to the database, and that number is written in
   [`client.ts`](../packages/db/src/client.ts). A bigger server could not use more without a
   change to the code.

## 4. Backing services: the database is only an address

**Today: keeps.**

**The rule:** the code must not care whether the database runs on this computer or at a
company. Moving it means changing a setting, never the code.

**Resoloop:** the API gets one address, `DATABASE_URL`. For this check we pointed a running
API at a different database by changing only that setting, and it worked. Redis and file
storage get the same treatment when the first code uses them.

## 5. Build, release, run: build once, then run exactly that build

**Today: too early.**

**The rule:** three separate steps. Build: turn the code into something that can run.
Release: add the settings and give it a number. Run: start it. Nobody changes code on a
server that is running.

**Resoloop:** there is no real server, so there is no release. What exists: the website has a
build (`next build`). The API runs its TypeScript files as they are, so its build is only
installing its packages ([decision 2](decisions/0002-packages-without-a-build.md)).
[How a release gets its number](releases.md) is written down.

**Before the first real server:** one image, made by Docker, that holds the code and packages
of one commit. Then the server runs exactly what the checks tested.

## 6. Processes: the app remembers nothing between requests

**Today: keeps.**

**The rule:** whatever must last goes to the database or to file storage. Never to the app's
memory or its disk, because the next request may reach a different copy of the app.

**Resoloop:** we searched the code: the API writes no files and keeps no data in memory. Then
we tested it. Two copies of the API ran on one database, each saved a workspace, and both
workspaces were there.

**Watch for:** login. "Who is signed in" must live in the database or Redis, not in the API's
memory. Uploaded videos go to file storage, not to the API's disk.

## 7. Port binding: the app opens its own port

**Today: breaks, on a real server.**

**The rule:** the app brings its own web server and listens on a port. Nothing has to be
installed around it first.

**Resoloop:** the API does that. Fastify is the web server, and the port is a setting.

**Where it breaks:** the API only listens for requests from the same computer. We measured
it: a request to this computer's address on the network was refused. On your computer that is
right, and safer, because nobody on the same Wi-Fi can reach an API that has no login. Inside
a container on a real server, it would mean nobody can reach the API at all.

**Fix it when:** the API first runs in a container. It needs a setting for the address to
listen on. Most hosting companies also hand over the port in a setting called `PORT`. Ours is
called `API_PORT`.

## 8. Concurrency: more visitors, more copies

**Today: keeps.**

**The rule:** to do more work, start more copies of the app, not one bigger copy. The app
does not hide in the background. A tool outside it starts and stops it.

**Resoloop:** rule 6 makes this possible, and the test with two copies shows it. The API runs
in the foreground. Changing tables is a separate command and not part of starting, so two
copies that start together can never both try to change a table.

**Watch for:** every copy opens up to 10 connections to the database. PgBouncer is there so
that many copies share a few real ones.

## 9. Disposability: fast start, clean stop, safe when killed

**Today: keeps.**

**The rule:** starting takes a few seconds at most. Asked to stop, the app finishes what it
is doing. Killed without warning, it leaves nothing broken.

**Resoloop, measured:**

| What                                 | Result                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| Start, until the first answer        | About 0.55 seconds (5 tries, 0.54 to 0.70)                                                |
| Asked to stop, with nothing going on | About 13 thousandths of a second                                                          |
| Asked to stop, with answers going on | Finishes them, and waits at most 8 seconds ([`stop.ts`](../apps/api/src/plugins/stop.ts)) |
| Killed without warning               | The other copy kept answering, and a new copy answered after 0.55 seconds                 |

**The hole we found, and closed the same day:** a request that was going on when the app was
killed gets no answer, so the caller tries again. That used to make a second workspace. Now
`POST /v1/workspaces` needs an `Idempotency-Key`, and a retry with the same key gets the first
answer. We killed a process halfway through and tried again: one workspace. Jobs will need
the same care, because publishing a post twice must be impossible.

## 10. Dev/prod parity: your computer and the real server are alike

**Today: too early.**

**The rule:** keep three gaps small. Time: code waits weeks before people use it. People: one
person writes it, another runs it. Tools: one database here, a different one there.

**Resoloop:** there is no real server to compare with. Our side is ready. Your computer runs
the real Postgres, PgBouncer and Redis, each at a fixed version. Tests use a real database
([decision 5](decisions/0005-tests-use-a-real-database.md)). GitHub sets itself up with the
same `Makefile` as you do.

**The gap we chose:** files are kept in RustFS here, and will be kept at a storage company
later ([decision 4](decisions/0004-rustfs-for-local-files.md)). Both speak the same language,
but they are not the same program. Try uploads against the real one before people use them.

## 11. Logs: a stream of lines

**Today: bends.**

**The rule:** the app writes one line for each event to its output, and does nothing else
with logs. No log files, and no sending them anywhere. The server collects the lines.

**Resoloop:** the API writes every event as one line of JSON to its output. We searched the
code: nothing opens a log file.

**Where it bends:** when a waiting connection to the database breaks,
[`client.ts`](../packages/db/src/client.ts) writes a plain sentence instead of using the
API's log. A log tool that expects JSON gets one line it cannot read.

## 12. Admin processes: one-time jobs

**Today: keeps.**

**The rule:** a job you run once, such as changing tables, uses the same code and the same
settings as the app, and comes with it.

**Resoloop:** `pnpm db:migrate` and `pnpm db:seed` live in this repository and read their
settings through `packages/env`, the same as the API. The pretend data refuses to go into a
database that is not on your own computer.
