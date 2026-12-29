# The tour: see that it is really there

Twenty-seven stops through what is built today. At each stop you guess, run one command, and see
where it is written. It takes about an hour.

Guess before you run. A wrong guess teaches more than a right answer that you only read.

Nothing here can break anything. The tour adds a few workspaces to the database on your
computer, and at stops 7, 8, 10 and 11 you change something and put it back. Stops 9 and 13
add more, and remove them again.

When something new is built, it gets a stop here.

## Before you start

You need two terminal windows, both in the folder of the project.

In the first one, start everything and leave it running:

```bash
make
```

Wait for the line `API: http://localhost:4000/docs`. From now on, every request you send
shows up in this window as a line with `"url"` in it. Keep an eye on it.

The second window is for the commands below.

## The road one request takes

When you ask the API to make a workspace, the request goes down this road. The stops follow it.

```
you                                          a command now, the website later
└─ apps/api/src/routes/workspaces.ts         the route: only the web part
   ├─ packages/validators                    is what you sent allowed?        stop 2
   ├─ packages/idempotency                   did this click come before?      stop 3
   └─ packages/workspaces                    everything about workspaces
      ├─ src/application                     the steps, in order
      ├─ src/domain                          the rules
      └─ src/adapters                        the SQL
         └─ Postgres, table "workspaces"     where it is kept                 stop 4
```

## Stop 1. The map

**Guess first.** How many things can the API do today?

**Look.** Open http://localhost:4000/docs in a browser. In the list on the left, count the
entries that say `GET` or `POST`. In a narrow window, that list is behind the button with three
lines.

<details>
<summary>What you should see</summary>

Seven:

| Entry                             | Address                       |
| --------------------------------- | ----------------------------- |
| Is the API alive?                 | `GET /health`                 |
| Can the API do real work?         | `GET /ready`                  |
| Make a workspace                  | `POST /v1/workspaces`         |
| List workspaces, the newest first | `GET /v1/workspaces`          |
| Make many workspaces at once      | `POST /v1/workspaces/imports` |
| See how far a job is              | `GET /v1/jobs/{id}`           |
| Stop a job                        | `POST /v1/jobs/{id}/cancel`   |

Nobody wrote this page. Each route says which shapes it takes and gives back, and the page is
made from those shapes every time the API starts. A route that does not say what it sends
back stops the API from starting.

</details>

**Where it is written.**

- [`apps/api/src/routes/`](../apps/api/src/routes): one file for each group of routes.
- [`apps/api/src/plugins/docs.ts`](../apps/api/src/plugins/docs.ts): `addDocs` makes the page.

## Stop 2. The check at the door

**Guess first.** You ask for a workspace whose name is three spaces. What comes back?

- **a.** `201`: it is made.
- **b.** `400`: "you sent something wrong".
- **c.** `500`: "something went wrong on our side".

**Run it.**

```bash
curl -si -X POST http://localhost:4000/v1/workspaces -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d '{"name":"   "}'
```

<details>
<summary>What you should see</summary>

```
HTTP/1.1 400 Bad Request
cache-control: no-store
content-type: application/problem+json; charset=utf-8

{"type":"/problems/invalid-input","title":"Something you sent needs a change.","status":400,"fields":[{"field":"name","message":"Write a name."}]}
```

**b.** The name was checked at the door, before any of our own code ran, so nothing reached
the database. The answer names the field, so a form can show the message next to the right
box. Every "no" from the API has this same shape.

</details>

**Where it is written.**

- [`packages/validators/src/workspace.ts`](../packages/validators/src/workspace.ts):
  `newWorkspaceSchema` is the rule about names.
- [`apps/api/src/plugins/errors.ts`](../apps/api/src/plugins/errors.ts): `addErrorFormat`
  turns a broken rule into that answer.
- [`apps/api/src/problems.ts`](../apps/api/src/problems.ts): `PROBLEMS` lists every "no"
  the API can say.

## Stop 3. A double click

**Guess first.** The same request arrives twice, as after a double click. Both carry the same
`Idempotency-Key`. How many workspaces named Acme exist afterwards?

**Run it.**

```bash
KEY=$(uuidgen); for click in 1 2; do curl -si -X POST http://localhost:4000/v1/workspaces -H "content-type: application/json" -H "idempotency-key: $KEY" -d '{"name":"Acme"}' | grep -iE "^HTTP|^idempotent|Acme"; done
```

<details>
<summary>What you should see</summary>

```
HTTP/1.1 201 Created
{"id":"01a2aedd-bfe9-7b1b-a7e4-7279b390ac0e","name":"Acme"}
HTTP/1.1 201 Created
idempotent-replayed: true
{"id":"01a2aedd-bfe9-7b1b-a7e4-7279b390ac0e","name":"Acme"}
```

One. Your id will be different, but it is the same id both times. The second answer is the
first one, given again, and `idempotent-replayed: true` says so.

</details>

**Where it is written.**

- [`packages/idempotency/src/index.ts`](../packages/idempotency/src/index.ts): `doOnce`
  remembers each key together with the answer it gave.
- [`apps/api/src/routes/workspaces.ts`](../apps/api/src/routes/workspaces.ts): the route
  hands the work to `doOnce`.

## Stop 4. Look in the database yourself

So far the API told you what it did. Now do not ask the API. Ask Postgres.

**Guess first.** Where does the API remember that it has seen a key: in its own memory, or in
the database?

**Run it.**

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select id, name from workspaces order by id desc"
```

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select key, answer from idempotency_keys"
```

<details>
<summary>What you should see</summary>

```
                  id                  |    name
--------------------------------------+-------------
 01a2aedd-bfe9-7b1b-a7e4-7279b390ac0e | Acme
 01900000-0000-7000-8000-000000000002 | Ben's own
 01900000-0000-7000-8000-000000000001 | Demo Studio
(3 rows)

                 key                  |                             answer
--------------------------------------+----------------------------------------------------------------
 d8785187-6195-4343-8464-58838d5e96b2 | {"id": "01a2aedd-bfe9-7b1b-a7e4-7279b390ac0e", "name": "Acme"}
(1 row)
```

In the database. Acme is there once, next to the two pretend workspaces that `make` added. The
second table holds your key and the answer that was given for it, so a repeat still gets the
same answer after the API has restarted. The request with three spaces left nothing behind.

</details>

**Where it is written.**

- [`packages/workspaces/src/adapters/workspace-table.ts`](../packages/workspaces/src/adapters/workspace-table.ts):
  the only file that reads and writes the `workspaces` table.
- [`packages/db/src/schema/`](../packages/db/src/schema): what each table looks like.
- [`packages/db/migrations/`](../packages/db/migrations): the SQL that made them.

## Stop 5. The list, one page at a time

First make three more:

```bash
for name in One Two Three; do curl -s -X POST http://localhost:4000/v1/workspaces -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d "{\"name\":\"$name\"}"; echo; done
```

**Guess first.** There are six workspaces now. You ask for two. How does the API tell you
where to go on?

**Run it.**

```bash
curl -s "http://localhost:4000/v1/workspaces?limit=2" | jq
```

<details>
<summary>What you should see</summary>

```json
{
  "items": [
    {
      "id": "01a2aedd-e3d0-77e5-9997-67f34a85c5cf",
      "name": "Three"
    },
    {
      "id": "01a2aedd-e3b9-7435-bf1f-2de609a37c4b",
      "name": "Two"
    }
  ],
  "nextCursor": "MDFhMmFlZGQtZTNiOS03NDM1LWJmMWYtMmRlNjA5YTM3YzRi"
}
```

The newest two, and `nextCursor`: a bookmark that says where this page stopped. There are no
page numbers.

</details>

**Now hand the bookmark back.** This asks for the first page, takes its `nextCursor`, and
asks again with it:

```bash
CURSOR=$(curl -s "http://localhost:4000/v1/workspaces?limit=2" | jq -r .nextCursor); curl -s "http://localhost:4000/v1/workspaces?limit=2&cursor=$CURSOR" | jq -c
```

**Guess first.** What is inside a cursor? Unwrap one:

```bash
curl -s "http://localhost:4000/v1/workspaces?limit=2" | jq -r .nextCursor | base64 -d; echo
```

<details>
<summary>What you should see</summary>

The second page holds One and Acme, and its own `nextCursor` for the third page.

Unwrapped, the cursor is the id of the last workspace on the page: the id of Two. The next
page means "go on behind this one". It is wrapped so that callers hand it back as it is and
do not build their own.

</details>

**Where it is written.**

- [`packages/workspaces/src/adapters/workspace-table.ts`](../packages/workspaces/src/adapters/workspace-table.ts):
  `list` is the query. "Older than the bookmark, the newest first."
- [`packages/workspaces/src/application/list-workspaces.ts`](../packages/workspaces/src/application/list-workspaces.ts):
  `listWorkspaces` asks for one row more than a page, to know whether there is a next page.
- [`apps/api/src/cursor.ts`](../apps/api/src/cursor.ts): `makeCursor` wraps the id and
  `readCursor` unwraps it.
- [Decision 9](decisions/0009-lists-use-a-cursor.md): why not page numbers, with what we measured.

## Stop 6. Who may keep a copy

A browser may keep a copy of an answer and show it again later without asking. That is fast,
and wrong when the answer has changed.

**Guess first.** May a browser keep the answer of `/health`?

**Run it.**

```bash
curl -si http://localhost:4000/health | grep -i cache-control
```

<details>
<summary>What you should see</summary>

```
cache-control: no-store
```

No. `no-store` means "do not keep this". Every answer of the API starts with it. Scroll up:
the answers at stop 2 had it too.

</details>

One thing may be kept: the program behind the page at `/docs`, which is almost 5 MB.

**Guess first.** You download it twice. The second time you show the API the fingerprint of
your copy. How many bytes travel the second time?

**Run it.** The first command downloads the program and saves its fingerprint. The second
one sends the fingerprint along.

```bash
curl -s -o /dev/null --etag-save /tmp/resoloop-etag -w "%{http_code}, %{size_download} bytes\n" http://localhost:4000/docs/js/scalar.js
```

```bash
curl -s -o /dev/null --etag-compare /tmp/resoloop-etag -w "%{http_code}, %{size_download} bytes\n" http://localhost:4000/docs/js/scalar.js
```

<details>
<summary>What you should see</summary>

```
200, 4904677 bytes
304, 0 bytes
```

None. `304` means "your copy is still right", and nothing more is sent. The number of bytes
in the first line can differ a little.

</details>

**Where it is written.**

- [`apps/api/src/plugins/cache.ts`](../apps/api/src/plugins/cache.ts): `addCacheRule` says
  "do not keep" for every answer, and `letBrowsersKeep` makes the fingerprint and answers `304`.

## Stop 7. Break it on purpose

The website does not write its calls to the API by hand. It uses a client that is made from
the API's description of itself. So what happens when someone changes a route and forgets
the client?

**Guess first.** You change one line of a route. What notices?

- **a.** Nothing, until a user complains.
- **b.** A test.

**Do it.**

1. Open [`apps/api/src/routes/workspaces.ts`](../apps/api/src/routes/workspaces.ts).
2. Find `List workspaces, the newest first` and change it to `List the workspaces`. Save.
3. Run the API's tests:

```bash
pnpm --filter api test
```

<details>
<summary>What you should see</summary>

```
FAIL  src/describe.test.ts > the saved description still matches the routes
AssertionError: A route changed, but the saved description did not. Run: pnpm api:client

Tests  1 failed
```

**b.** The description that the client was made from no longer matches the routes, and a
test says so, with the command that fixes it. `pnpm check` runs this test, and so does GitHub.

</details>

**Put it back.** Change the words back to `List workspaces, the newest first` and save. Run
the tests again and they pass. `git status` should say that nothing changed.

For a change you want to keep, you would run `pnpm api:client` and commit what it makes.

**Where it is written.**

- [`apps/api/src/describe.test.ts`](../apps/api/src/describe.test.ts): the test that noticed.
- [`packages/api-client/openapi.json`](../packages/api-client/openapi.json): the saved description.
- [`packages/api-client/src/routes.d.ts`](../packages/api-client/src/routes.d.ts): the types
  made from it.
- [`apps/web/lib/api-client.ts`](../apps/web/lib/api-client.ts): where the website gets its client.

## Stop 8. What may go in, and what may come out

An allow-list names what may pass, and everything else stays behind. Every shape of a route
is one. Later there will be secrets in the database, such as the key to someone's Instagram
account, and this is what keeps them there.

**Guess first.** You send a name, and also an id, a date and `isAdmin`. What happens to those three?

**Run it.**

```bash
curl -s -X POST http://localhost:4000/v1/workspaces -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d '{"name":"Mine","id":"00000000-0000-4000-8000-000000000001","createdAt":"1999-01-01","isAdmin":true}'; echo
```

**Now the way out.** Ask Postgres for the whole row, then ask the API for the same one:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select * from workspaces order by id desc limit 1"
```

```bash
curl -s "http://localhost:4000/v1/workspaces?limit=1" | jq -c .items
```

<details>
<summary>What you should see</summary>

```
{"id":"01a2af2e-7395-759f-800d-9e2817b05a25","name":"Mine"}
```

```
                  id                  | name |          created_at
--------------------------------------+------+-------------------------------
 01a2af2e-7395-759f-800d-9e2817b05a25 | Mine | 2026-12-25 21:49:46.769494+00
(1 row)
```

```
[{"id":"01a2af2e-7395-759f-800d-9e2817b05a25","name":"Mine"}]
```

They were dropped. The id is not the one you sent, and neither is the date. On the way out,
the table has three columns and the API sends two, because the shape names two.

</details>

**Guess first.** Someone changes the shape so that it lets everything through. What notices?

**Do it.**

1. Open [`packages/validators/src/workspace.ts`](../packages/validators/src/workspace.ts).
2. In the line that starts with `export const workspaceSchema`, change `z.object` to
   `z.looseObject`. Save.
3. Look at the first window, where `make` runs.

<details>
<summary>What you should see</summary>

The API starts again by itself after you save, and this time it refuses. In the long line:

```
A route lets too much through:
POST /v1/workspaces sends anything as (any other field)
GET /v1/workspaces sends anything as items.(each item).(any other field)
```

After it: `Failed running 'src/server.ts'. Waiting for file changes before restarting...`

It looks at every shape when it starts. It also refuses an answer with a field whose name
sounds like a secret, such as `accessToken`.

</details>

**Put it back.** Change it to `z.object` again and save. The API starts, and `git status`
should say that nothing changed.

**Where it is written.**

- [`packages/validators/src/workspace.ts`](../packages/validators/src/workspace.ts):
  `newWorkspaceSchema` is what may go in, `workspaceSchema` what may come out.
- [`apps/api/src/plugins/allow-lists.ts`](../apps/api/src/plugins/allow-lists.ts):
  `addAllowLists` looks at every shape when the API starts.

## Stop 9. Work that takes too long to wait for

Making 1,000 workspaces takes a few seconds. A video will take minutes. So the API writes
down what you want, and answers at once with a **job**: a ticket you use to ask how far it is.

**Guess first.** You ask for 1,000 workspaces. What does the first answer say?

**Run it.** The last line asks for the ticket eight times, twice a second.

```bash
ANSWER=$(curl -s -X POST http://localhost:4000/v1/workspaces/imports -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d "$(jq -nc '{names: [range(1000) | "Client \(.)"]}')"); echo "$ANSWER"
JOB=$(echo "$ANSWER" | jq -r .id)
for i in {1..8}; do curl -s http://localhost:4000/v1/jobs/$JOB; echo; sleep 0.5; done
```

<details>
<summary>What you should see</summary>

The numbers in the middle differ each time.

```
{"id":"01a2b09a-9aeb-790c-8fff-da7cbb5611c4","status":"waiting","done":0,"total":1000}
{"id":"01a2b09a-9aeb-790c-8fff-da7cbb5611c4","status":"working","done":4,"total":1000}
{"id":"01a2b09a-9aeb-790c-8fff-da7cbb5611c4","status":"working","done":198,"total":1000}
...
{"id":"01a2b09a-9aeb-790c-8fff-da7cbb5611c4","status":"finished","done":1000,"total":1000}
```

The first answer came before any workspace was made. That is what `202` means: accepted, and
not done yet. A page can draw a progress bar from `done` and `total`.

</details>

**Guess first.** The power goes out in the middle of the work. What happens to the job?

- **a.** It is lost, and you have to ask again.
- **b.** It starts from the beginning, so some workspaces are made twice.
- **c.** It goes on where it was.

**Do it.** This starts a second import, and one second later it kills the API, with no time to
clean up. Then it asks Postgres what is left.

```bash
JOB=$(curl -s -X POST http://localhost:4000/v1/workspaces/imports -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d "$(jq -nc '{names: [range(1000) | "Guest \(.)"]}')" | jq -r .id)
sleep 1; kill -9 $(lsof -ti tcp:4000 -sTCP:LISTEN)
curl -s http://localhost:4000/v1/jobs/$JOB || echo "The API is dead."
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select status, done, total from jobs order by id desc limit 1"
```

Now bring it back. The first window waits for a file to change, and `touch` makes it look as
if one did.

```bash
touch apps/api/src/server.ts; sleep 4; curl -s http://localhost:4000/v1/jobs/$JOB; echo
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select count(*), count(distinct name) from workspaces where name like 'Guest %'"
```

<details>
<summary>What you should see</summary>

```
The API is dead.
 status  | done | total
---------+------+-------
 working |  360 |  1000
(1 row)
```

```
{"id":"01a2b09a-ab65-77b3-804d-f76597960524","status":"finished","done":1000,"total":1000}
 count | count
-------+-------
  1000 |  1000
(1 row)
```

It is **c**. Your number in the middle will be different. At the end there are 1,000 workspaces
with 1,000 different names, so nothing was lost and nothing was made twice. Each workspace and
the note "this one is done" are saved together, or not at all.

</details>

**Clean up.** This removes the workspaces of this stop, and no others.

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "delete from workspaces where name like 'Client %' or name like 'Guest %'"
```

**Where it is written.**

- [`packages/jobs/src/index.ts`](../packages/jobs/src/index.ts): `start` writes a job down,
  `doNextStep` does one item of it, `find` says how far it is.
- [`apps/api/src/plugins/jobs.ts`](../apps/api/src/plugins/jobs.ts): `addJobs` keeps doing the
  next step while the API answers.
- [`apps/api/src/work.ts`](../apps/api/src/work.ts): what to do for each kind of job.

## Stop 10. Change it without breaking anyone

Every address so far started with `/v1`. That is its **version**. One day other people's apps
will read our answers, and we cannot repair an app that we did not write.

**Guess first.** Someone's app says hello with the `name` of a workspace. We rename `name` to
`title`, and tell nobody. What does the app do?

**Run it.** `jq` plays the part of their app. The first line is our answer today, the second is
the one with the new name.

```bash
echo '{"name":"Acme"}' | jq -r '"Hello \(.name)!"'
echo '{"title":"Acme"}' | jq -r '"Hello \(.name)!"'
```

<details>
<summary>What you should see</summary>

```
Hello Acme!
Hello null!
```

No error, which is what makes it dangerous. With versions, the new name goes into
`/v2/workspaces`, and their app keeps asking `/v1/workspaces`, where nothing changed.

</details>

An old version cannot stay for ever. We promised to say so six months before it goes.

**Guess first.** How does an app find out that `/v1` is ending, when nobody there reads our emails?

**Do it.**

1. Open [`apps/api/src/app.ts`](../apps/api/src/app.ts).
2. Find the line that starts with `addVersion`. Put
   `, { announced: "2027-03-01", ends: "2027-09-01" }` behind the `]`, so that it says:

   ```ts
   addVersion(app, "v1", [workspaceRoutes, jobRoutes], {
     announced: "2027-03-01",
     ends: "2027-09-01",
   });
   ```

3. Save, wait two seconds, and ask:

```bash
curl -si "http://localhost:4000/v1/workspaces?limit=1" | grep -iE "^(HTTP|deprecation|sunset)"
```

<details>
<summary>What you should see</summary>

```
HTTP/1.1 200 OK
deprecation: @1803859200
sunset: Wed, 01 Sep 2027 00:00:00 GMT
```

Every answer says it. `Deprecation` is the day we said so, counted in seconds since 1970, and
`Sunset` is the day it stops. The names are a standard, so tools can warn a programmer by
themselves. Open http://localhost:4000/docs: the addresses with `/v1` are crossed out.

</details>

**Guess first.** Now change `2027-09-01` to `2027-06-01`, which is only three months. Save, and
look at the first window.

<details>
<summary>What you should see</summary>

```
The API did not start. v1 cannot end on 2027-06-01. We promised 6 months of notice, counted from 2027-03-01.

Failed running 'src/server.ts'. Waiting for file changes before restarting...
```

The promise is not only written down, it is checked. The lines above these say where in the
code it stopped. The second window cannot tell you any of this: the API is not running, so
`curl` gets no answer at all.

</details>

**Put it back.** Take the part between `]` and `)` out again and save. The API starts, and
`git status` should say that nothing changed.

**Where it is written.**

- [`apps/api/src/plugins/versions.ts`](../apps/api/src/plugins/versions.ts): `addVersion` puts
  `/v1` in front, and says when a version ends.
- [Decision 11](decisions/0011-a-version-in-every-address.md): what may change inside a version.

## Stop 11. One request that keeps everyone waiting

Node runs our code on **one thread**: one worker, for everyone who asks. While it waits for the
database, it helps someone else.

**Guess first.** Ana's request needs 3 seconds of pure computing. Half a second later, Ben asks
for one workspace. How long does Ben wait?

**Do it.**

1. Open [`apps/api/src/app.ts`](../apps/api/src/app.ts).
2. Paste this under the line that starts with `addVersion`, and save:

   ```ts
   app.get("/ana", { schema: { hide: true } }, () => {
     const end = Date.now() + 3000;
     while (Date.now() < end);
     return "Ana is done\n";
   });
   ```

3. Wait two seconds, and let both of them ask:

```bash
(curl -s http://localhost:4000/ana & sleep 0.5; curl -s -o /dev/null -w "Ben waited %{time_total} seconds\n" "http://localhost:4000/v1/workspaces?limit=1"; wait)
```

<details>
<summary>What you should see</summary>

```
Ana is done
Ben waited 2.521124 seconds
```

Ben's own request takes a few milliseconds. The rest is Ana's. The first window has a line with
`"blockedFor":3003` and `One piece of work kept everyone waiting.` Without that line, nobody
would tell us, because nothing failed.

</details>

**Guess first.** Now Ana's 3 seconds are waiting, not computing. Change the first three lines of
what you pasted, save, and run the same command again:

```ts
app.get("/ana", { schema: { hide: true } }, async () => {
  await new Promise((done) => setTimeout(done, 3000));
  return "Ana is done\n";
});
```

<details>
<summary>What you should see</summary>

```
Ben waited 0.027432 seconds
Ana is done
```

Ben is served first, although Ana came first. She still waits 3 seconds, and there is no new
warning.

</details>

**Put it back.** Take out what you pasted and save. `git status` should say that nothing changed.

**Where it is written.**

- [`apps/api/src/plugins/blocked.ts`](../apps/api/src/plugins/blocked.ts): the alarm that notices
  when it rings late.
- [Lab 2](labs.md#2-one-request-that-keeps-everyone-waiting): two ways to compute without making
  Ben wait.

## Stop 12. A video that is bigger than it looks

Later, we take a video from our storage and send it to Instagram. It passes through our memory,
which everyone shares. When memory runs out, the API stops for all of them.

**Guess first.** The video is 300 MB, and our code reads all of it before it sends it. How much
memory does that need for one person? And if we pass it on in small pieces, for ten people at once?

**Run it.** It takes about 20 seconds, and needs 1.5 GB of free memory for a moment. Storage and
Instagram are pretend ones on your computer.

```bash
pnpm lab:streams
```

<details>
<summary>What you should see</summary>

```
A video of 300 MB, from storage to Instagram:

  the whole video first          1314 MB of memory
  a stream, sent by fetch         404 MB of memory
  a stream, and nobody waits      380 MB of memory
  a stream, with pipeline         118 MB of memory
  the same, ten people at once    150 MB of memory
```

Your numbers will be different, and the two in the middle can swap places. The first one can be
much smaller when your computer is short of memory. Ten people with `pipeline` still need
far less than one person without it. The second line is a trap: it is a stream, and `fetch` keeps
a copy of all of it.

</details>

**Where it is written.**

- [`packages/labs/src/streams.ts`](../packages/labs/src/streams.ts): the four ways, next to each
  other.
- [Lab 3](labs.md#3-a-video-that-is-bigger-than-it-looks): why each one costs what it costs.

## Stop 13. Stop something halfway

People change their mind while we are working. If we do not stop, we keep using internet,
computer time and money for something nobody wants.

**Guess first.** Our server is sending Priya's 300 MB video to YouTube. At 100 MB, Priya closes
the tab. Does our server stop, or does it carry on?

**Run it.** It takes about 5 seconds. YouTube and Priya are pretend ones on your computer.

```bash
pnpm lab:cancel
```

<details>
<summary>What you should see</summary>

```
A video of 300 MB. The customer leaves at 100 MB:

  nobody listens            YouTube got 300 MB
  the work gets a signal    YouTube got 102 MB
```

It carries on. Node does tell us that Priya left, but our code has to listen. An **abort signal**
is how: a "stop now" message that we give to the work when it starts.

</details>

**Guess first.** You import 1,000 workspaces, and cancel after one second. What happens to the
ones that are made already?

**Run it.** The last line asks again two seconds later, to see whether it really stopped.

```bash
JOB=$(curl -s -X POST http://localhost:4000/v1/workspaces/imports -H "content-type: application/json" -H "idempotency-key: $(uuidgen)" -d "$(jq -nc '{names: [range(1000) | "Oops \(.)"]}')" | jq -r .id)
sleep 1; curl -s -X POST http://localhost:4000/v1/jobs/$JOB/cancel; echo
sleep 2; curl -s http://localhost:4000/v1/jobs/$JOB; echo
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select count(*) from workspaces where name like 'Oops %'"
```

<details>
<summary>What you should see</summary>

```
{"id":"01a2b2c0-62a6-711f-96c9-4075ea8af784","status":"cancelled","done":398,"total":1000}
{"id":"01a2b2c0-62a6-711f-96c9-4075ea8af784","status":"cancelled","done":398,"total":1000}
 count
-------
   398
(1 row)
```

Your number will be different, and it is the same three times. What was made stays, and nothing
comes after it. An item that is busy when you cancel is finished first, so there is never half a
workspace.

Closing the page does not stop an import. You may just want to come back later and find it done.

</details>

**Clean up.** This removes the workspaces of this stop, and no others.

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "delete from workspaces where name like 'Oops %'"
```

**Where it is written.**

- [`packages/labs/src/cancel.ts`](../packages/labs/src/cancel.ts): the two ways to send a video.
- [`packages/jobs/src/index.ts`](../packages/jobs/src/index.ts): `cancel` stops a job between two
  items.
- [Lab 4](labs.md#4-the-customer-leaves-and-the-work-goes-on): who should be able to stop what.

## Stop 14. A crash that customers do not notice

Later, FFmpeg converts videos that customers send. One day a video is broken, and FFmpeg crashes.
That must not be the end of the API.

A **process** is a running program, with an id and memory of its own. Heavy work can run in two
ways next to our API:

- A **worker thread** is a second thread with JavaScript, inside the same process.
- A **child process** is a second program that ours starts.

**Guess first.** The heavy work takes too much memory, and the system ends its process. What does
the next customer see, in each case?

**Run it.** It takes about 2 seconds. It is a tiny API of its own, so yours keeps running.

```bash
pnpm lab:crash
```

<details>
<summary>What you should see</summary>

```
Heavy work next to an API, in two ways:

  worker thread
    process ids:         API 81190, helper 81190
    ready after:         56 ms
    100 MB handed over:  0 ms
    before the crash:    the API says "Hello!"
    after the crash:     no answer, the API is gone

  child process
    process ids:         API 81191, helper 81192
    ready after:         86 ms
    100 MB handed over:  78 ms
    before the crash:    the API says "Hello!"
    after the crash:     the API says "Hello!"
```

Your numbers will be different. Look at the process ids: the thread has the same one as the API,
so when that process ends, both are gone. It is quicker for the same reason, because it can take
over our memory without a copy.

</details>

**Where it is written.**

- [`packages/labs/src/crash.ts`](../packages/labs/src/crash.ts): the same code, run in both ways.
- [Lab 5](labs.md#5-a-worker-thread-or-a-child-process): a drawing of both, and which one to use
  when.

## Stop 15. The memory that never comes back

We publish 1,000 videos, and make a small preview picture for each one. To know how many are done,
we put each picture in a list at the top of the file. It works, and every test passes.

**Guess first.** JavaScript gives memory back by itself. How many of the 1,000 pictures are still
in memory at the end?

**Run it.** It takes about 2 seconds.

```bash
pnpm lab:leak
```

<details>
<summary>What you should see</summary>

```
1000 videos, and a picture of 0.2 MB for each:

  keeps every picture
    after  250 videos:  250 pictures still here,  50 MB
    after  500 videos:  500 pictures still here, 100 MB
    after  750 videos:  750 pictures still here, 150 MB
    after 1000 videos: 1000 pictures still here, 200 MB

  keeps only a number
    after  250 videos:    0 pictures still here,   0 MB
    after  500 videos:    0 pictures still here,   0 MB
    after  750 videos:    0 pictures still here,   0 MB
    after 1000 videos:    0 pictures still here,   0 MB

  Both know the answer: 1000 and 1000.

  Saved what is in memory: packages/labs/leak.heapsnapshot
```

All of them. The list can still be used, so everything in it stays. That is a **memory leak**.

</details>

**Find the line.** Open any page in Chrome and press Cmd+Option+I. In the **Memory** tab, load the
file from the last line. Type `Picture` in the filter, click one, and look at **Retainers** at the
bottom. It names the list that holds it.

**Clean up.**

```bash
rm packages/labs/leak.heapsnapshot
```

**Where it is written.**

- [`packages/labs/src/leak.ts`](../packages/labs/src/leak.ts): the list, and the number.
- [Lab 6](labs.md#6-a-thousand-pictures-that-never-leave): how we checked that our own API does not
  leak.

## Stop 16. More lines to the database

1,000 people open their results page at the same moment. Our API has 10 open lines to the
database, and the people take turns. We could open 50.

**Guess first.** Does everybody have the page much sooner with 50 than with 10?

**Run it.** It takes about 10 seconds, and it uses the database that is already running. It only
computes, and saves nothing.

```bash
pnpm lab:pool
```

<details>
<summary>What you should see</summary>

```
1000 people open their results page. This computer has 10 processor cores:

   1 connections   everybody has it after 3.6 s   one question takes   4 ms
   2 connections   everybody has it after 2.0 s   one question takes   4 ms
   5 connections   everybody has it after 0.8 s   one question takes   4 ms
  10 connections   everybody has it after 0.6 s   one question takes   6 ms
  20 connections   everybody has it after 0.5 s   one question takes  10 ms
  50 connections   everybody has it after 0.5 s   one question takes  22 ms
```

Your seconds will be different. Up to about the number of cores, each line helps a lot. After that,
the questions only take turns: the last column grows, and the time for everybody does not go down
much.

</details>

An open line is a **connection**, and the ones we share are a **pool**.

**Where it is written.**

- [`packages/db/src/client.ts`](../packages/db/src/client.ts): the pool of the API, with `max: 10`.
- [`packages/labs/src/pool.ts`](../packages/labs/src/pool.ts): the thousand people.
- [Decision 12](decisions/0012-ten-connections.md): why ten, and where the limit of 100 comes from.

## Stop 17. Someone else's posts

1,000 people open their posts at the same moment. For each one, we send two questions: "I am in
workspace 42", and then "show my posts". PgBouncer has a few connections for all of them, and lends
one for each question.

**Guess first.** Does person 42 get the posts of workspace 42?

**Run it.** It takes about 2 seconds. It makes a database of its own and removes it at the end, so
yours is not touched.

```bash
pnpm lab:bouncer
```

<details>
<summary>What you should see</summary>

```
1000 people say who they are, and ask for "my posts":

  straight to Postgres            1000 their own     0 someone else's     0 nothing
  through PgBouncer                 66 their own   927 someone else's     7 nothing
  the same, in one transaction    1000 their own     0 someone else's     0 nothing

1000 people lock something, and unlock it again:

  straight to Postgres               0 still locked after everybody left
  through PgBouncer                864 still locked after everybody left
  the same, in one transaction       0 still locked after everybody left
```

Your numbers in the two lines "through PgBouncer" will be different each time. The other lines stay
the same.

Postgres remembers "workspace 42" on the connection, and not for the person. The second question
went over another connection, which remembered someone else. Between `begin` and `commit`, PgBouncer
leaves us the same one.

</details>

Lending a connection for so short a time is called **transaction mode**.

**Where it is written.**

- [`infra/compose.yaml`](../infra/compose.yaml): the line `POOL_MODE: transaction`.
- [`packages/labs/src/bouncer.ts`](../packages/labs/src/bouncer.ts): `separately` and
  `inOneTransaction`, next to each other.
- [Decision 13](decisions/0013-pgbouncer-lends-for-one-transaction.md): why we use it anyway.

## Stop 18. Views that we invented

Instagram is not connected yet, so there are no real posts and no views. A small program invents
them: one creator, 90 posts in 90 days, and the views of every post counted once a day.

**Guess first.** Run it twice. Is the same post the best one both times?

**Run it.** It takes about a second. It only shows the numbers, and saves nothing.

```bash
pnpm db:pretend
```

<details>
<summary>What you should see</summary>

```
90 posts, 4095 counts. The best five:

  post 17    14123 views
  post 12    10864 views
  post 44     9101 views
  post 75     6929 views
  post 41     6880 views
```

The same both times, on every computer. The first post was counted 90 times and the last one once,
and all of them together make 4,095.

That matters for our tests. Each test starts with a new, empty database, so it puts in some posts
first. Then it can say "the page must show post 17". We tried a small one 1,000 times, with 3 posts:

| The test says "post 2 is the best" | It passed       |
| ---------------------------------- | --------------- |
| The same views each time           | 1,000 times     |
| New views each time                | about 340 times |

Our code was right every time. With new views, the test still said "wrong" two times out of three.

</details>

A test that fails now and then, although the code is right, is called a **flaky test**. The program
that fills an empty database is called a **seed**.

**Where it is written.**

- [`packages/db/src/pretend.ts`](../packages/db/src/pretend.ts): the posts, and the numbers that are
  the same every time.
- [`packages/db/src/seed.ts`](../packages/db/src/seed.ts): the program that saves pretend data. It
  refuses every database that is not on your own computer. You see the saved posts at stop 22, and
  their views at stop 23.

## Stop 19. Who may do what

Three pretend people use Resoloop: Ana, Ben and Carla. Ben is an editor at Demo Studio, and he also
has a workspace of his own.

**Guess first.** The table that connects people and workspaces is called `memberships`. How many
rows does it have for Ben?

**Run it.** The first line adds the two new tables, and the second adds the people. Running them
again changes nothing.

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select people.name as person, workspaces.name as workspace, role from memberships join people on people.id = person_id join workspaces on workspaces.id = workspace_id order by 1, 2"
```

<details>
<summary>What you should see</summary>

```
 person |  workspace  |  role
--------+-------------+--------
 Ana    | Demo Studio | owner
 Ben    | Ben's own   | owner
 Ben    | Demo Studio | editor
 Carla  | Demo Studio | viewer
(4 rows)
```

Two rows for Ben, one for each workspace, and each with its own role. In the table of people he is
there only once.

</details>

**Now try to delete Ana,** the only owner of Demo Studio:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "delete from people where name = 'Ana'"
```

<details>
<summary>What you should see</summary>

```
ERROR:  update or delete on table "people" violates foreign key constraint "memberships_person_id_people_id_fk" on table "memberships"
DETAIL:  Key (id)=(01900000-0000-7000-8000-000000000011) is still referenced from table "memberships".
```

Postgres refuses. Ana is still in a workspace, and without her nobody could pay its bill. Nothing
was deleted.

</details>

A row that says "this person, in that workspace" is called a **membership**. A column that has to
point to a row in another table is a **foreign key**.

**Where it is written.**

- [`packages/db/src/schema/memberships.ts`](../packages/db/src/schema/memberships.ts): the table,
  with the four roles.
- [`packages/test-kit/src/memberships.test.ts`](../packages/test-kit/src/memberships.test.ts): what
  the database refuses.
- [Decision 14](decisions/0014-a-role-belongs-to-a-membership.md): why the role is not with the
  person.

## Stop 20. An account with a new name

Demo Studio connected three pretend accounts: Instagram, YouTube and X. Today its Instagram is called
`demo.studio`. Tomorrow it gets a new name.

**Guess first.** Does our database keep the same row, or does it need a new one?

**Run it.** First add the new table and the accounts. Running these again changes nothing.

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

Look at the accounts:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select platform, platform_user_id, handle, status from social_accounts order by platform"
```

Now give the Instagram account another name:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "update social_accounts set handle = 'demo.app' where platform_user_id = 'pretend-instagram' returning id, platform_user_id, handle"
```

<details>
<summary>What you should see</summary>

```
 platform  | platform_user_id  |   handle    |     status
-----------+-------------------+-------------+-----------------
 instagram | pretend-instagram | demo.studio | healthy
 x         | pretend-x         | demo.studio | needs_reconnect
 youtube   | pretend-youtube   | demo.studio | healthy
(3 rows)
```

```
                  id                  | platform_user_id  |  handle
--------------------------------------+-------------------+----------
 01900000-0000-7000-8000-000000000021 | pretend-instagram | demo.app
(1 row)
```

The same row, with the same `id`. Posts and their numbers will point to that `id`, so they stay with
the account, whatever it is called. We found it by `platform_user_id`, which the platform never
changes.

</details>

**One trap.** Real numbers from Instagram are long. Ask JavaScript to show one:

```bash
node -e "console.log(17841405822304915)"
```

<details>
<summary>What you should see</summary>

```
17841405822304916
```

The last digit changed, without an error. JavaScript holds whole numbers exactly only up to 9007199254740991. With that number, we would ask Instagram about somebody else. So we save it as text.

</details>

The name with the `@` is called a **handle**.

**Where it is written.**

- [`packages/db/src/schema/social-accounts.ts`](../packages/db/src/schema/social-accounts.ts): the
  table.
- [`packages/test-kit/src/social-accounts.test.ts`](../packages/test-kit/src/social-accounts.test.ts):
  the new name, and what the database refuses.
- [Decision 15](decisions/0015-an-account-is-known-by-its-number.md): why not by its name.

## Stop 21. A video that stopped halfway

Demo Studio uploaded three pretend files: a video, a picture, and a second video that broke on the way.
The files themselves do not exist. We only look at their rows.

**Guess first.** What does our database know about the video that broke?

**Run it.** First add the new table and the files. Running these again changes nothing.

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select right(storage_key, 4) as file, kind, status, size_bytes, width, height, duration_ms from media_assets order by id"
```

<details>
<summary>What you should see</summary>

```
 file | kind  |  status   | size_bytes | width | height | duration_ms
------+-------+-----------+------------+-------+--------+-------------
 0031 | video | ready     |   12000000 |  1080 |   1920 |       45000
 0032 | image | ready     |     400000 |  1080 |   1350 |
 0033 | video | uploading |            |       |        |
(3 rows)
```

It knows that there is a video, and where it should be. Everything else is empty, because nobody could
look inside a file that is not complete. The picture has no length, and that is right.

</details>

**Now try to cheat,** and say that the broken video is ready:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "update media_assets set status = 'ready' where status = 'uploading'"
```

<details>
<summary>What you should see</summary>

```
ERROR:  new row for relation "media_assets" violates check constraint "media_assets_ready_is_complete"
```

Postgres refuses. So when our code reads a row that says "ready", it can trust that the size, the shape
and the length are there.

</details>

The place of a file in the storage is called its **storage key**. A rule like the one that refused is a
**check constraint**.

**Where it is written.**

- [`packages/db/src/schema/media-assets.ts`](../packages/db/src/schema/media-assets.ts): the table, and
  what "ready" promises.
- [`packages/test-kit/src/media-assets.test.ts`](../packages/test-kit/src/media-assets.test.ts): what
  the database refuses.
- [Decision 16](decisions/0016-a-file-has-a-row-before-it-arrives.md): why the row comes first, with
  the upload we broke.

## Stop 22. Two posted, one failed

Demo Studio had one idea: "We launched our app today". It went to three accounts, each with its own text.
Instagram and YouTube worked. X did not, because that account has to connect again.

**Guess first.** Somebody sends it to X again, and now it works. How many rows in the database change?

**Run it.** First add the two new tables and the pretend posts. Running these again changes nothing.

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

Look at the three:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select platform, v.status, caption from post_variants v join social_accounts a on a.id = social_account_id join posts p on p.id = post_id where idea = 'We launched our app today' order by platform"
```

Now act as if X worked the second time, and count how many are posted. `rollback` at the end takes it
back, so you can run this as often as you like:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "begin; update post_variants set status = 'posted', platform_post_id = 'pretend-again', posted_at = now() where status = 'failed'; select idea, count(*) filter (where status = 'posted') || ' of ' || count(*) as posted from posts p join post_variants on post_id = p.id where idea = 'We launched our app today' group by p.id; rollback"
```

<details>
<summary>What you should see</summary>

```
 platform  | status |                        caption
-----------+--------+-------------------------------------------------------
 instagram | posted | Our app is live! Here is a 45-second look at it.
 x         | failed | Our app is live.
 youtube   | posted | The full story: why we built it, and what comes next.
(3 rows)
```

```
BEGIN
UPDATE 1
           idea            | posted
---------------------------+--------
 We launched our app today | 3 of 3
(1 row)

ROLLBACK
```

`UPDATE 1`: one row. Instagram and YouTube were not touched. Nobody changed the post either, and still the
answer went from "2 of 3" to "3 of 3", because it is counted from the three rows each time.

</details>

**Now try to cheat,** and move the one for X to the workspace "Ben's own":

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "update post_variants set workspace_id = '01900000-0000-7000-8000-000000000002' where status = 'failed'"
```

<details>
<summary>What you should see</summary>

```
ERROR:  insert or update on table "post_variants" violates foreign key constraint "post_variants_post_of_this_workspace"
DETAIL:  Key (workspace_id, post_id)=(01900000-0000-7000-8000-000000000002, 01900000-0000-7000-8000-000000009000) is not present in table "posts".
```

Postgres refuses, because the post belongs to Demo Studio. In the same way, a post can never go out on
the account of another customer.

</details>

One version of an idea, for one account, is a **variant**. Its text is the **caption**. A foreign key that
compares two columns together, here the workspace and the id, is a **composite foreign key**.

**Where it is written.**

- [`packages/db/src/schema/posts.ts`](../packages/db/src/schema/posts.ts): the idea, and why it has no
  state.
- [`packages/db/src/schema/post-variants.ts`](../packages/db/src/schema/post-variants.ts): what goes out,
  and what the database compares.
- [`packages/test-kit/src/posts.test.ts`](../packages/test-kit/src/posts.test.ts): trying X again, and
  what the database refuses.
- [Decision 17](decisions/0017-a-post-has-no-state-of-its-own.md): what happened when we saved the state
  with the post.

## Stop 23. Which post was better?

Demo Studio posted once a day for 90 days, and we counted the views of each post once a day. Post 1 is 90
days old and has 4,859 views. Post 90 is from the last day and has 2,260.

**Guess first.** Which of the two worked better?

**Run it.** First add the new table and the counts. Running these again changes nothing.

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select platform_post_id as post, count(*) as days, max(value) as views_now, min(value) as after_first_day from metric_snapshots join post_variants v on v.id = post_variant_id where platform_post_id in ('pretend-1', 'pretend-90') group by platform_post_id order by platform_post_id"
```

<details>
<summary>What you should see</summary>

```
    post    | days | views_now | after_first_day
------------+------+-----------+-----------------
 pretend-1  |   90 |      4859 |            1944
 pretend-90 |    1 |      2260 |            2260
(2 rows)
```

Post 90. After its first day it had 2,260 views, and post 1 had only 1,944 at that age. We can say so
because the count from 89 days ago is still there.

</details>

**Now try to cheat,** and give every post a million views:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "update metric_snapshots set value = 1000000"
```

<details>
<summary>What you should see</summary>

```
ERROR:  A count is never changed. Add a new row instead.
CONTEXT:  PL/pgSQL function refuse_to_change_a_count() line 3 at RAISE
```

This sentence is our own. We gave Postgres a small function that says no, and it runs before every change
to this table. Adding and deleting rows still works.

</details>

One number at one moment is a **snapshot**. A table where rows are added and never changed is **append
only**. A function that Postgres runs by itself, before or after something happens, is a **trigger**.

**Where it is written.**

- [`packages/db/src/schema/metric-snapshots.ts`](../packages/db/src/schema/metric-snapshots.ts): the
  table.
- [`packages/db/migrations/0008_create_metric_snapshots.sql`](../packages/db/migrations/0008_create_metric_snapshots.sql):
  the trigger, at the end.
- [`packages/test-kit/src/metric-snapshots.test.ts`](../packages/test-kit/src/metric-snapshots.test.ts):
  what the database refuses.
- [Decision 18](decisions/0018-a-count-is-never-changed.md): why we keep every count, and what it costs.

## Stop 24. What is this suggestion based on?

The app told Demo Studio three things to do. One of them: "Post about your launch again. Your launch posts do
better than your normal ones." These are pretend suggestions, because nothing makes real ones yet.

**Guess first.** We try to save a suggestion that is based on no post at all: "Post more. Trust me." What does
the database do?

**Run it.** First add the new tables and the suggestions. Running these again changes nothing.

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

Look at the three, and at what came of them:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select s.idea as we_suggested, s.status as answer, reject_reason as why_not, p.idea as became from suggestions s left join posts p on p.suggestion_id = s.id order by s.id"
```

<details>
<summary>What you should see</summary>

```
           we_suggested            |  answer  |      why_not       |           became
-----------------------------------+----------+--------------------+----------------------------
 Post about your launch again      | accepted |                    | Our launch, one week later
 Make a longer video about post 17 | rejected | No time this week. |
 Make a second part of post 12     | open     |                    |
(3 rows)
```

A yes, a no with its reason, and one that waits. Ana used other words for the first one. Hers are in her
post, and ours are still in the suggestion.

</details>

Now ask which posts the first one is based on:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select platform_post_id as post, min(value) as views_after_first_day from suggestions s join suggestion_evidence e on e.suggestion_id = s.id join metric_snapshots m on m.post_variant_id = e.post_variant_id join post_variants v on v.id = e.post_variant_id where s.idea = 'Post about your launch again' group by platform_post_id order by platform_post_id"
```

<details>
<summary>What you should see</summary>

```
    post    | views_after_first_day
------------+-----------------------
 pretend-1  |                  1944
 pretend-90 |                  2260
(2 rows)
```

Two posts, with 1,944 and 2,260 views after their first day. The middle one of all 90 posts had 262. So the
sentence is not just a claim: anybody can check it. (We act as if these two were about the launch.)

</details>

**Now your guess.** Save one that is based on nothing:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "insert into suggestions (workspace_id, social_account_id, idea, reason, confidence) select workspace_id, id, 'Post more', 'Trust me', 'high' from social_accounts where platform_user_id = 'pretend-instagram'"
```

<details>
<summary>What you should see</summary>

```
ERROR:  A suggestion needs at least one post as evidence.
CONTEXT:  PL/pgSQL function refuse_a_suggestion_without_evidence() line 4 at RAISE
```

It is not saved. Later an AI model writes these sentences, and it can name a post that does not exist. Then
Postgres refuses it as well.

</details>

The posts behind a suggestion are its **evidence**. A rule that Postgres checks only when the transaction ends
is **deferred**. It has to wait here, because the suggestion is saved first and its evidence second.

**Where it is written.**

- [`packages/db/src/schema/suggestions.ts`](../packages/db/src/schema/suggestions.ts): the suggestion and the
  answer.
- [`packages/db/src/schema/suggestion-evidence.ts`](../packages/db/src/schema/suggestion-evidence.ts): which
  posts it is based on.
- [`packages/db/migrations/0009_create_suggestions.sql`](../packages/db/migrations/0009_create_suggestions.sql):
  the rule about evidence, at the end.
- [`packages/test-kit/src/suggestions.test.ts`](../packages/test-kit/src/suggestions.test.ts): what the
  database refuses.
- [Decision 19](decisions/0019-no-evidence-no-suggestion.md): why, and what this does not catch.

## Stop 25. What if we missed a day?

A platform says "3,809 views", and never "699 new ones". So we save the total, and take the total before away
from it.

**Guess first.** On the second day our program was off, so nobody looked at post 1. It got 1,166 views that
day. Are they gone from our numbers?

**Run it.** First with all four looks. Your dates can be others, and the numbers are the same:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select to_char(measured_at, 'DD Mon') as we_looked, total, total - lag(total) over (order by measured_at) as new from (select measured_at, value as total, row_number() over (order by measured_at) as look from metric_snapshots join post_variants v on v.id = post_variant_id where platform_post_id = 'pretend-1' and metric = 'views') counts where look in (1, 2, 3, 4)"
```

<details>
<summary>What you should see</summary>

```
 we_looked | total | new
-----------+-------+------
 29 Sep    |  1944 |
 30 Sep    |  3110 | 1166
 01 Oct    |  3809 |  699
 02 Oct    |  4229 |  420
(4 rows)
```

The first line has no "new", because there is nothing before it.

</details>

Now act as if the second look never happened:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select to_char(measured_at, 'DD Mon') as we_looked, total, total - lag(total) over (order by measured_at) as new from (select measured_at, value as total, row_number() over (order by measured_at) as look from metric_snapshots join post_variants v on v.id = post_variant_id where platform_post_id = 'pretend-1' and metric = 'views') counts where look in (1, 3, 4)"
```

<details>
<summary>What you should see</summary>

```
 we_looked | total | new
-----------+-------+------
 29 Sep    |  1944 |
 01 Oct    |  3809 | 1865
 02 Oct    |  4229 |  420
(3 rows)
```

Not gone. 1,865 is 1,166 and 699 together. We only do not know anymore how many came on which of the two
days.

</details>

This only reads, so nothing in your database changed. The app does the same in TypeScript. No screen shows
it yet, but its tests do:

```bash
pnpm --filter @resoloop/analytics test
```

<details>
<summary>What you should see</summary>

Near the end, the line with `Tests` says that all of them passed. One of them is called "a missed look makes one longer step, and loses
nothing".

</details>

A number that says how many there are so far, and not how many are new, is a **cumulative counter**. In SQL,
`lag` gives the value from the row before.

**Where it is written.**

- [`packages/analytics/src/domain/growth.ts`](../packages/analytics/src/domain/growth.ts): what is new between
  two looks, and why it can be below zero.
- [`packages/analytics/src/adapters/metric-snapshot-table.ts`](../packages/analytics/src/adapters/metric-snapshot-table.ts):
  reading the totals of one post.
- [`packages/analytics/src/index.test.ts`](../packages/analytics/src/index.test.ts): a missed look, and a
  stranger who knows the id of the post.
- [Decision 20](decisions/0020-new-views-are-worked-out.md): what we would lose with only the new views.

## Stop 26. Instagram gave no number. Is that 0?

Sometimes we ask Instagram for the views, and the answer has no number in it. We save that look with an empty
value, and never with a 0.

**Guess first.** Post 1 had 4,229 views on one day. On the next day there was no number, and somebody saved 0.
On the day after, the total is 4,632. How many new views does the app show for that last day?

**Run it.** First let your own database take an empty count too. Your counts stay as they are:

```bash
pnpm db:migrate
```

Now both ways, one below the other. This only reads. It acts as if the number of the middle day was missing:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "with looks as (select measured_at, value, row_number() over (order by measured_at) as look from metric_snapshots join post_variants v on v.id = post_variant_id where platform_post_id = 'pretend-1' and metric = 'views'), saved as (select '0' as we_saved, measured_at, case look when 5 then 0 else value end as total from looks where look in (4, 5, 6) union all select 'empty', measured_at, case look when 5 then null else value end from looks where look in (4, 5, 6)) select we_saved, to_char(measured_at, 'DD Mon') as we_looked, total, total - lag(total) over (partition by we_saved, total is null order by measured_at) as new from saved order by we_saved, measured_at"
```

<details>
<summary>What you should see</summary>

Your dates can be others, and the numbers are the same:

```
 we_saved | we_looked | total |  new
----------+-----------+-------+-------
 0        | 02 Oct    |  4229 |
 0        | 03 Oct    |     0 | -4229
 0        | 04 Oct    |  4632 |  4632
 empty    | 02 Oct    |  4229 |
 empty    | 03 Oct    |       |
 empty    | 04 Oct    |  4632 |   403
(6 rows)
```

With the 0, every view goes away on one day and comes back on the next. Without it, 403 views came in two
days, and that is true.

</details>

The app does the same in TypeScript, and its tests save a real empty count:

```bash
pnpm --filter @resoloop/analytics test
```

<details>
<summary>What you should see</summary>

Near the end, the line with `Tests` says that all of them passed. One of them is called "a look without a number does not make the views
go away and come back".

</details>

An empty value in a database is called **null**. It does not mean 0. It means "we do not know".

**Where it is written.**

- [`packages/db/migrations/0010_let_a_count_be_empty.sql`](../packages/db/migrations/0010_let_a_count_be_empty.sql):
  one line that lets the value be empty.
- [`packages/db/src/schema/metric-snapshots.ts`](../packages/db/src/schema/metric-snapshots.ts): what 0 says,
  and what empty says.
- [`packages/analytics/src/domain/growth.ts`](../packages/analytics/src/domain/growth.ts): it skips the empty
  ones, because JavaScript would count them as 0.
- [Decision 21](decisions/0021-empty-is-not-zero.md): why we save an empty row, and not simply no row.

## Stop 27. YouTube corrects a day

YouTube needs two or three days to count a day, and it can correct it later. On 4 October it said "1 October had
650 views". On 6 October it said 699.

**Guess first.** We saved the 650 already. Do we change it to 699, or add a second row?

**Run it.** First add the new table, and a pretend video with a corrected day. Running these again changes
nothing.

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

Look at everything YouTube said about this video:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "select to_char(platform_day, 'DD Mon') as day, value as views, to_char(measured_at, 'DD Mon') as we_asked, case when measured_at = max(measured_at) over (partition by platform_day) then 'counts' else 'old' end as answer from metric_day_reports r join post_variants v on v.id = r.post_variant_id where platform_post_id = 'pretend-video' order by measured_at"
```

<details>
<summary>What you should see</summary>

Your dates can be others, and the numbers are the same:

```
  day   | views | we_asked | answer
--------+-------+----------+--------
 30 Sep |  1166 | 03 Oct   | counts
 01 Oct |   650 | 04 Oct   | old
 02 Oct |   420 | 05 Oct   | counts
 01 Oct |   699 | 06 Oct   | counts
(4 rows)
```

Two rows about 1 October. The 699 counts, and the 650 still says what we knew on 4 October. Together they
would be 1,349, and that is wrong: they are about the same people.

</details>

Now try to change the 650:

```bash
docker compose -f infra/compose.yaml exec postgres psql -U resoloop -d resoloop -c "update metric_day_reports set value = 699 where value = 650"
```

<details>
<summary>What you should see</summary>

```
ERROR:  A count is never changed. Add a new row instead.
CONTEXT:  PL/pgSQL function refuse_to_change_a_count() line 3 at RAISE
```

</details>

Numbers that come in after we already used the old ones are called **late data**. Getting a day again, to
replace what we heard before, is a **backfill**.

**Where it is written.**

- [`packages/db/src/schema/metric-day-reports.ts`](../packages/db/src/schema/metric-day-reports.ts): the table,
  and why it is not the one with the totals.
- [`packages/analytics/src/domain/days.ts`](../packages/analytics/src/domain/days.ts): the newest answer
  counts, and what "newest" means.
- [`packages/analytics/src/domain/days.test.ts`](../packages/analytics/src/domain/days.test.ts): an old answer
  that comes in last does not win.
- [Decision 22](decisions/0022-a-corrected-day-gets-a-second-row.md): what we would lose by changing the
  number.

## When you are done

Press Ctrl+C in the first window. The database keeps running until you type `make stop`.

Then open [What I learned](LEARNING.md) and answer the questions for these stops in your own
words, with the code closed.

## What the tour cannot show yet

- **A page of the website that calls the API.** The client is ready and tested, and no page
  uses it yet.
- **Login.** Anyone who can reach the API can make and list workspaces, and nobody asks for their
  role. That is in [the list of shortcuts](debt.md).

If you see something different from what a stop says, stop there. Either this page is out of
date or something is broken, and both are worth knowing.
