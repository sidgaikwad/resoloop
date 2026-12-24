# Resoloop

Resoloop shows tech startups which message their market responds to, and what to post next,
on Instagram, YouTube and X.

It is at an early stage. Today there is one web page, a small API and the first database table.
You cannot connect an account yet.

## Start it on your computer

You need [mise](https://mise.jdx.dev), which installs the right Node.js,
[pnpm](https://pnpm.io) 12 and [Docker](https://www.docker.com).

```bash
mise install
pnpm install
cp .env.example .env
pnpm infra:start
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- The website: http://localhost:3000
- The API, with a page that explains it: http://localhost:4000/docs

## Commands

| Command            | What it does                                                       |
| ------------------ | ------------------------------------------------------------------ |
| `pnpm dev`         | Runs the website and the API, and restarts them when you save      |
| `pnpm check`       | Runs every check: layout, code rules, types, tests and build       |
| `pnpm format`      | Lays out all the code the same way                                 |
| `pnpm infra:start` | Starts the database, Redis and file storage                        |
| `pnpm infra:stop`  | Stops them. Your data stays                                        |
| `pnpm db:generate` | Writes the SQL after you change a table. Add `--name what_it_does` |
| `pnpm db:migrate`  | Runs the SQL your database has not seen yet                        |
| `pnpm db:seed`     | Adds pretend data                                                  |

`pnpm check` needs the database running, because some tests use a real one.

## What is where

| Folder      | What is inside                                           |
| ----------- | -------------------------------------------------------- |
| `apps/`     | The programs that run: `web` and `api`                   |
| `packages/` | The parts they are built from                            |
| `infra/`    | The database and other programs we use but did not write |
| `docs/`     | How it fits together, and why we chose what we chose     |

Start with [how it fits together](docs/architecture.md). If you are an AI helper, read
[AGENTS.md](AGENTS.md) first.
