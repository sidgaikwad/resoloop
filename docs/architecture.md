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

## The tables, and how they connect

<!-- tables:start -->

```mermaid
erDiagram
  workspaces ||--o{ media_assets : "uploaded"
  workspaces ||--o{ memberships : "has"
  people ||--o{ memberships : "is in"
  post_variants ||--o{ metric_day_reports : "is reported in"
  post_variants ||--o{ metric_snapshots : "is counted in"
  posts ||--o{ post_variants : "goes out as"
  social_accounts ||--o{ post_variants : "shows"
  media_assets |o--o{ post_variants : "is used in"
  workspaces ||--o{ posts : "wrote"
  suggestions |o--o{ posts : "became"
  workspaces ||--o{ social_accounts : "connected"
  suggestions ||--o{ suggestion_evidence : "is based on"
  post_variants ||--o{ suggestion_evidence : "is the proof in"
  social_accounts ||--o{ suggestions : "gets"
  idempotency_keys {
    uuid key PK
    text fingerprint
    jsonb answer
    timestamptz created_at
  }
  jobs {
    uuid id PK
    text kind
    jsonb items
    integer total
    integer done
    text status
    timestamptz created_at
  }
  media_assets {
    uuid id PK
    uuid workspace_id FK
    text kind
    text storage_key
    text status
    bigint size_bytes
    integer width
    integer height
    text codec
    text content_hash
    integer duration_ms
    timestamptz created_at
  }
  memberships {
    uuid workspace_id PK, FK
    uuid person_id PK, FK
    text role
    timestamptz created_at
  }
  metric_day_reports {
    uuid workspace_id FK
    uuid post_variant_id PK, FK
    text metric PK
    date platform_day PK
    bigint value
    timestamptz measured_at PK
  }
  metric_snapshots {
    uuid workspace_id FK
    uuid post_variant_id PK, FK
    text metric PK
    bigint value
    timestamptz measured_at PK
    date platform_day
  }
  people {
    uuid id PK
    text name
    timestamptz created_at
  }
  post_variants {
    uuid id PK
    uuid workspace_id FK
    uuid post_id FK
    uuid social_account_id FK
    uuid media_asset_id FK
    text title
    text caption
    text status
    text platform_post_id
    timestamptz posted_at
    timestamptz created_at
  }
  posts {
    uuid id PK
    uuid workspace_id FK
    text idea
    uuid suggestion_id FK
    timestamptz created_at
  }
  social_accounts {
    uuid id PK
    uuid workspace_id FK
    text platform
    text platform_user_id
    text handle
    text status
    text[] scopes
    timestamptz created_at
  }
  suggestion_evidence {
    uuid workspace_id FK
    uuid suggestion_id PK, FK
    uuid post_variant_id PK, FK
  }
  suggestions {
    uuid id PK
    uuid workspace_id FK
    uuid social_account_id FK
    text idea
    text reason
    text confidence
    text status
    text reject_reason
    timestamptz answered_at
    timestamptz created_at
  }
  workspaces {
    uuid id PK
    text name
    timestamptz created_at
  }
```

<!-- tables:end -->

How to read it:

- **PK** is the key of the table. No two rows have the same one.
- **FK** points to a row in another table. Postgres refuses a row that points to nothing.
- **A line** goes from one row to many. One post goes out as many variants, and each variant belongs to one
  post.
- **A circle at the first table** means that it may be empty: a post can exist without a suggestion.

`jobs` and `idempotency_keys` stand alone, because they only remember work.

## The parts

| Folder                       | What it does                                                                           | May use                                                                                        |
| ---------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `apps/web`                   | The website people see                                                                 | `core`, `validators`, `api-client`                                                             |
| `apps/api`                   | The server behind the website                                                          | `core`, `validators`, `env`, `idempotency`, `jobs`, `workspaces`, and the connection from `db` |
| `packages/core`              | Small basics: results, errors, ids and the clock                                       | nothing                                                                                        |
| `packages/validators`        | The shapes of data going in and out                                                    | `core`                                                                                         |
| `packages/env`               | Reads the settings once, and stops the app if one is wrong                             | nothing                                                                                        |
| `packages/db`                | The tables, the changes to them, and the connection                                    | `core`, `env`                                                                                  |
| `packages/test-kit`          | A real, empty database for each test file                                              | `core`, `env`, `db`                                                                            |
| `packages/idempotency`       | Remembers what was already done, so a repeat is not done twice                         | `core`, and its own table in `db`                                                              |
| `packages/jobs`              | Writes long work down, and does it one step at a time                                  | `core`, and its own table in `db`                                                              |
| `packages/workspaces`        | Everything about workspaces. The API reaches their table only through it               | `core`, and its own table in `db`                                                              |
| `packages/analytics`         | Everything about numbers, such as what is new since the last look. Nothing uses it yet | `core`, and the two tables with numbers in `db`                                                |
| `packages/api-client`        | The website's way to call the API, made from the API's description of itself           | nothing                                                                                        |
| `packages/labs`              | Small programs to see something for yourself. No part of the product                   | nothing                                                                                        |
| `packages/eslint-config`     | The code rules, including this last column                                             |                                                                                                |
| `packages/typescript-config` | The TypeScript settings                                                                |                                                                                                |

## Inside the folder of a topic

`packages/workspaces` was the first topic, and `packages/analytics` is the second. Every topic gets the same
three layers.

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
