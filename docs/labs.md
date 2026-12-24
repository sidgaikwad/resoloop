# Labs

Small things we broke on purpose, to see what happens. Each one ran in a throwaway copy.

## 1. Using a package we never asked for

**The question:** Fastify brings a package called `pino` with it. Can our API import `pino`
without listing it?

We added one line to a file in `apps/api`, `import { pino } from "pino"`, and ran it three times:

| How the packages were installed               | What happened                                     |
| --------------------------------------------- | ------------------------------------------------- |
| pnpm, as we use it                            | It stopped: `Cannot find package 'pino'`          |
| All in one flat folder, the way npm does it   | It worked, although `pino` was in no list of ours |
| pnpm again, with `pino` in our `package.json` | It worked                                         |

**What it means:** the second one is a trap. It works by luck. If Fastify stops using `pino`
one day, our API breaks, and nothing we changed explains why. pnpm stops us on the first day.

**The rule:** if we import a package, it goes in the `package.json` of that folder.
