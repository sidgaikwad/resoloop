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

## 2. One request that keeps everyone waiting

**The question:** Node runs our code on one thread. Ana asks for something that takes 3 seconds.
Half a second later, Ben asks for the list of workspaces. How long does Ben wait?

We gave a copy of the API four versions of Ana's request, and measured Ben each time. When
nobody else is there, his list takes 1 millisecond.

| What Ana's 3 seconds are                      | How long Ben waits     |
| --------------------------------------------- | ---------------------- |
| Waiting for the database                      | 20 milliseconds        |
| Computing, in one go                          | **2,504 milliseconds** |
| Computing, with a short break every 10 ms     | 19 milliseconds        |
| Computing on a second thread, a worker thread | 4 milliseconds         |

Ana waits 3 seconds every time. Only Ben's wait changes.

**What it means:** think of one waiter for all the tables. When Ana's food is cooking, the
kitchen works and the waiter is free, so Ben is served. Computing has no kitchen. The waiter
does it alone, and every other table waits, even for a glass of water.

**What computes for long?** Anything that works through a lot of data in one go. Reading JSON is
one: 1 MB took 2 milliseconds, and 107 MB took 304. Fastify refuses a request over 1 MB unless we
say otherwise, so nobody can send us the big one.

**The rule:** waiting is free, computing is not. Work that computes for more than a few
milliseconds gets breaks, or its own thread, or its own program. When we forget,
[`blocked.ts`](../apps/api/src/plugins/blocked.ts) writes a warning in the log.
