# What is new since the first tour

The first tour had seven stops. Since then, two things were added. This page tells you what
they are, and then shows you both. It takes about 12 minutes.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                             | At the first tour              | Now                                                 |
| ---------------------------------------------------- | ------------------------------ | --------------------------------------------------- |
| What if a route could send out a secret by mistake?  | Nothing looked for that        | The API refuses to start, and says which route      |
| What if the work takes longer than anyone will wait? | The API could not do such work | You get a ticket at once, and a crash loses nothing |
| How many things can the API do?                      | 4                              | 6                                                   |
| How many tables are in the database?                 | 2                              | 3: `jobs` is new                                    |

**Added:** the check on secrets, the folder `packages/jobs`, the table `jobs`, and two routes:
`POST /workspaces/imports` and `GET /jobs/{id}`.

**Changed:** the list of plugins and routes in `app.ts`, and the lists of what may go in and
come out.

**Not changed:** everything you saw at the first seven stops works as it did. Only the list of
routes at stop 1 is longer.

## Before you start

Have `make` running in one terminal window, and type the commands in a second one. Guess
before you run.

## Stop 1. Ask git what changed

You do not have to believe the table above. Git remembers every version, so it can compare two.

**Guess first.** The file `app.ts` puts the API together. How many new lines did it need for
both pieces?

**Run it.** The first command lists the new files. The second shows what changed in
`app.ts`. `2240d5d` is the version of the first tour, `b4e7065` the one after
both pieces.

```bash
git --no-pager diff --stat --diff-filter=A 2240d5d b4e7065
```

```bash
git --no-pager diff 2240d5d b4e7065 -- apps/api/src/app.ts
```

<details>
<summary>What you should see</summary>

17 new files. Four of them are tests, and two were made by a tool.

In `app.ts`, lines with a `+` are new. There are six:

```
+import { addAllowLists } from "./plugins/allow-lists.ts";
+import { addJobs } from "./plugins/jobs.ts";
+import { jobRoutes } from "./routes/jobs.ts";
+  addJobs(app);
+  addAllowLists(app);
+  app.register(jobRoutes);
```

Three lines fetch the new parts, and three switch them on. Nothing was taken out. New things
sit next to the old ones, so the old ones keep working.

</details>

## Stop 2. A secret tries to leave

One day the database holds the key to someone's Instagram account. A **shape** is the list of
fields a route may send. What if someone adds that key to the list by mistake?

**Guess first.** Who notices?

- **a.** The user whose key leaked.
- **b.** The API, before it answers anyone.

**Do it.**

1. Open [`packages/validators/src/workspace.ts`](../packages/validators/src/workspace.ts).
2. Find the line that starts with `export const workspaceSchema`. Change `name: z.string()` to
   `name: z.string(), accessToken: z.string()`. Save.
3. Look at the window where `make` runs.

<details>
<summary>What you should see</summary>

The API starts again after you save, and refuses:

```
A route lets too much through:
POST /workspaces sends accessToken, which sounds like a secret
GET /workspaces sends items.(each item).accessToken, which sounds like a secret
```

In the window it is one long line, with `\n` where a new line should be.

**b.** It looks at every shape when it starts, and a field with "token", "password" or
"secret" in its name may not go out.

</details>

**Put it back.** Take `, accessToken: z.string()` out again and save. The API starts.

**Where it is written.** [`apps/api/src/plugins/allow-lists.ts`](../apps/api/src/plugins/allow-lists.ts)

## Stop 3. One click, 1,000 workspaces

**Guess first.** Making 1,000 workspaces takes a few seconds. How long until the API answers?

**Run it.** The first line asks for them and prints the time. The rest asks how far it is, and
draws a bar.

```bash
ANSWER=$(curl -s -w "\n%{http_code} after %{time_total} seconds" -X POST http://localhost:4000/workspaces/imports -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d "$(jq -nc '{names: [range(1000) | "Client \(.)"]}')"); echo "$ANSWER"
JOB=$(echo "$ANSWER" | head -1 | jq -r .id)
for i in {1..12}; do curl -s http://localhost:4000/jobs/$JOB | jq -r '"\("#" * (.done / 25 | floor) // "") \(.done) of \(.total), \(.status)"'; sleep 0.3; done
```

<details>
<summary>What you should see</summary>

Your numbers will differ a little.

```
{"id":"01a2b13d-9844-793d-9ad2-07e14215c00f","status":"waiting","done":0,"total":1000}
202 after 0.021400 seconds
 5 of 1000, working
##### 126 of 1000, working
########## 262 of 1000, working
...
##################################### 947 of 1000, working
######################################## 1000 of 1000, finished
```

The answer took 0.02 seconds, and the work about 2.5. The answer is a **job**: a ticket with
an id. `202` means "accepted, and not done yet".

</details>

**Now look where it is kept.** This is the new table:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select kind, status, done, total from jobs order by id desc limit 1"
```

<details>
<summary>What you should see</summary>

```
       kind        |  status  | done | total
-------------------+----------+------+-------
 import-workspaces | finished | 1000 |  1000
(1 row)
```

The ticket is a row in the database, not something the API keeps in its head. That matters at
the next stop.

</details>

**Where it is written.**

- [`apps/api/src/routes/workspaces.ts`](../apps/api/src/routes/workspaces.ts): the route that
  answers with a ticket.
- [`packages/jobs/src/index.ts`](../packages/jobs/src/index.ts): `start` writes the job down,
  `doNextStep` does one item of it.

## Stop 4. Pull the plug

**Guess first.** The API dies in the middle of the work. How many of the 1,000 exist at the end?

- **a.** Fewer: the rest is lost.
- **b.** More: it starts again, so some are made twice.
- **c.** Exactly 1,000.

**Do it.** This starts another 1,000, and kills the API after one second.

```bash
JOB=$(curl -s -X POST http://localhost:4000/workspaces/imports -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d "$(jq -nc '{names: [range(1000) | "Guest \(.)"]}')" | jq -r .id)
sleep 1; kill -9 $(lsof -ti tcp:4000 -sTCP:LISTEN)
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select status, done, total from jobs order by id desc limit 1"
```

Bring it back, wait four seconds, and count:

```bash
touch apps/api/src/server.ts; sleep 4; curl -s http://localhost:4000/jobs/$JOB; echo
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select count(*), count(distinct name) from workspaces where name like 'Guest %'"
```

<details>
<summary>What you should see</summary>

Right after the kill. Your number will be different:

```
 status  | done | total
---------+------+-------
 working |  419 |  1000
(1 row)
```

After it is back:

```
{"id":"01a2b13d-a9ed-726b-9efb-cdedf0c5c31f","status":"finished","done":1000,"total":1000}
 count | count
-------+-------
  1000 |  1000
(1 row)
```

**c.** 1,000 workspaces with 1,000 different names. Each workspace and the note "this one is
done" are saved together, or not at all. So the API reads the note and goes on from there.

</details>

**Clean up.** This removes the 2,000 workspaces of this page, and no others.

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "delete from workspaces where name like 'Client %' or name like 'Guest %'"
```

**Where it is written.** [`apps/api/src/plugins/jobs.ts`](../apps/api/src/plugins/jobs.ts):
`addJobs` looks for unfinished work when the API starts.

## What you cannot see yet

- **A progress bar on the website.** The API can say how far a job is, and no page asks it yet.
- **Other kinds of long work.** Making many workspaces is the only one today. Videos and posts
  will use the same table.

The shortcuts we took are in [the list of shortcuts](debt.md).
