# How it fits together

## From the outside

```mermaid
flowchart LR
  person(["A startup or a creator"]) -.->|"sees what works, approves posts"| resoloop["Resoloop"]
  resoloop -.->|"posts, numbers"| instagram["Instagram"]
  resoloop -.->|"posts, numbers"| youtube["YouTube"]
  resoloop -.->|"posts, numbers"| x["X"]
```

Every line is dotted, because none of this is built yet. The three on the right belong to other
companies. They can be slow, change their rules or refuse us, so Resoloop has to keep working
when they do.

## Inside Resoloop today

```mermaid
flowchart LR
  person(["You, in a browser"]) --> web["Website<br/>apps/web, Next.js"]
  person -->|"reads /docs"| api["API<br/>apps/api, Fastify"]
  web -.->|"the client, not used yet"| api
  api --> pgbouncer["PgBouncer<br/>shares connections"]
  pgbouncer --> postgres[("Postgres<br/>the data")]
  redis[("Redis<br/>jobs for later")]
  storage[("RustFS<br/>videos and images")]
```

A dotted line is ready but not used yet. Redis and file storage start with the others, and
nothing uses them yet.

## The parts

| Folder                       | What it does                                                                 | May use                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `apps/web`                   | The website people see                                                       | `core`, `validators`, `api-client`                                                             |
| `apps/api`                   | The server behind the website                                                | `core`, `validators`, `env`, `idempotency`, `jobs`, `workspaces`, and the connection from `db` |
| `packages/core`              | Small basics: results, errors, ids and the clock                             | nothing                                                                                        |
| `packages/validators`        | The shapes of data going in and out                                          | `core`                                                                                         |
| `packages/env`               | Reads the settings once, and stops the app if one is wrong                   | nothing                                                                                        |
| `packages/db`                | The tables, the changes to them, and the connection                          | `core`, `env`                                                                                  |
| `packages/test-kit`          | A real, empty database for each test file                                    | `core`, `env`, `db`                                                                            |
| `packages/idempotency`       | Remembers what was already done, so a repeat is not done twice               | `core`, and its own table in `db`                                                              |
| `packages/jobs`              | Writes long work down, and does it one step at a time                        | `core`, and its own table in `db`                                                              |
| `packages/workspaces`        | Everything about workspaces. The API reaches their table only through it     | `core`, and its own table in `db`                                                              |
| `packages/api-client`        | The website's way to call the API, made from the API's description of itself | nothing                                                                                        |
| `packages/labs`              | Small programs to see something for yourself. No part of the product         | nothing                                                                                        |
| `packages/eslint-config`     | The code rules, including this last column                                   |                                                                                                |
| `packages/typescript-config` | The TypeScript settings                                                      |                                                                                                |

## Inside the folder of a topic

`packages/workspaces` is the first topic. Every topic gets the same three layers.

| Layer         | What is in it                                                 | May use                                |
| ------------- | ------------------------------------------------------------- | -------------------------------------- |
| `domain`      | The rules of the topic. It knows no database and no web       | `core`, `validators`                   |
| `application` | What you can do with the topic, step by step                  | The domain                             |
| `adapters`    | The outside: the database now, Instagram, YouTube and X later | The domain, and the topic's own tables |

`index.ts` is the front door. It joins the three layers, and it is all that other folders see.
A code rule keeps the layers apart, the same way it keeps the folders apart.

## Seven ideas behind it

1. **The website never touches the database.** It asks the API, so the rules about who may see
   what live in one place. It asks over plain HTTP, the same way everything else will
   ([decision 8](decisions/0008-one-api-no-trpc.md)).
2. **A wrong setting stops the app at the start.** That is better than a surprise later, when
   someone is using it.
3. **Everything will belong to a workspace.** One workspace is one company or one creator.
   This is how customers' data stays apart.
4. **Each topic has its own folder.** The app reaches a topic's tables only through that
   folder, and only through its front door, the one file its `package.json` points at. So a
   topic can change on the inside without breaking the rest. Tests may still look into a
   table, to see what was really saved.
5. **Only what a shape names may pass.** Every route has a shape for what it takes and one for
   what it sends. Other fields are dropped, so a key in a table does not end up in an answer.
   The API does not start when a shape lets anything through.
6. **Nobody waits for long work.** It is written down first, answered at once with a job, and
   done afterwards, in small steps. When the API stops in the middle, the job goes on at the
   next start ([decision 10](decisions/0010-long-work-is-a-job.md)).
7. **What an address answers today, it answers tomorrow.** Every address starts with a version.
   A change that could break someone's app gets a new one, and an old one ends only after six
   months of notice ([decision 11](decisions/0011-a-version-in-every-address.md)).
