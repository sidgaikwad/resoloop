# Resoloop

Resoloop shows tech startups which message their market responds to, and what to post next,
on Instagram, YouTube and X.

It is at an early stage. Today there is one web page, a small API and the first database table.
You cannot connect an account yet.

## Start it on your computer

You need [mise](https://mise.jdx.dev), which installs the right Node.js,
[pnpm](https://pnpm.io) 12 and [Docker](https://www.docker.com). Open Docker, then type:

```bash
make
```

This installs what the project needs, creates your settings file `.env`, starts the database,
fills it with pretend data, and runs the website and the API. The first time is slower,
because it has to download everything.

- The website: http://localhost:3000
- The API, with a page that explains it: http://localhost:4000/docs

Press Ctrl+C to stop the website and the API. Type `make stop` to stop the database too.
The steps are in the [Makefile](Makefile), if you want to see them or run them one by one.

## Commands

| Command            | What it does                                                         |
| ------------------ | -------------------------------------------------------------------- |
| `make`             | Sets up what is missing, then runs everything                        |
| `make setup`       | The same, without running the website and the API                    |
| `make stop`        | Stops the database, Redis and file storage. Your data stays          |
| `pnpm dev`         | Runs the website and the API, and restarts them when you save        |
| `pnpm check`       | Runs every check: layout, unused code, rules, types, tests, build    |
| `pnpm format`      | Lays out all the code the same way                                   |
| `pnpm db:generate` | Writes the SQL after you change a table. Add `--name what_it_does`   |
| `pnpm db:migrate`  | Runs the SQL your database has not seen yet                          |
| `pnpm db:pretend`  | Shows the pretend posts and views. It saves nothing                  |
| `pnpm db:seed`     | Adds pretend data                                                    |
| `pnpm api:client`  | Makes the website's client again after you change a route in the API |

`pnpm check` needs the database running, because some tests use a real one. `make setup` starts it.

## What is where

| Folder      | What is inside                                           |
| ----------- | -------------------------------------------------------- |
| `apps/`     | The programs that run: `web` and `api`                   |
| `packages/` | The parts they are built from                            |
| `infra/`    | The database and other programs we use but did not write |
| `docs/`     | How it fits together, and why we chose what we chose     |

Start with [how it fits together](docs/architecture.md). To see it work with your own eyes,
take [the tour](docs/tour.md): twenty-seven stops, each with something to guess and a command to run.
If you took it before, [what is new](docs/whats-new.md) shows only what was added since.
If you are an AI helper, read [AGENTS.md](AGENTS.md) first.
