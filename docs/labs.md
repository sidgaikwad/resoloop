# Labs

Small things we broke on purpose, to see what happens. Each one ran in a throwaway copy.
Labs 3 and 4 are programs you can run yourself.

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

## 3. A video that is bigger than it looks

**The question:** we take a 300 MB video from storage and send it to Instagram. Storage is fast,
Instagram is slow. How much memory do we need, for one person and for ten?

See it yourself. It takes about 20 seconds, and needs 1.5 GB of free memory for a moment:

```bash
pnpm lab:streams
```

| How we move it                                    | One person | Ten people             |
| ------------------------------------------------- | ---------- | ---------------------- |
| The whole video first, then send it               | 1,314 MB   | about 13 GB, not tried |
| A **stream**: small pieces, sent by `fetch`       | 404 MB     |                        |
| A stream, and nobody waits when Instagram is full | 380 MB     |                        |
| A stream with `pipeline`, which waits             | 118 MB     | **150 MB**             |

The numbers change each time, and the two in the middle can swap places. `pipeline` always needs
the least. We measured the same with a real file in our own storage, RustFS.

When your computer is short of memory, the first number looks much smaller, and the run takes
longer. The system then moves a part of the video to the disk, and we only count what is in
memory. We saw 484 MB instead of 1,314 that way.

**What it means:**

- **The whole video costs more than its size.** It is copied on its way through, so 300 MB
  became more than four times that.
- **A stream alone is not enough.** Storage gives faster than Instagram takes. What is in between
  has to wait somewhere, and that is our memory. **Backpressure** is Instagram's side saying "I am
  full", and us listening. `pipeline` listens.
- **`fetch` is a trap.** It takes a stream and still keeps a copy of all it sent, in case the other
  side answers "send it to this address instead". Nothing warns you.

**The rule:** a file moves through us with `pipeline`, and never as a whole. `fetch` is fine for
receiving a big file, and for sending small ones. The code is in
[`streams.ts`](../packages/labs/src/streams.ts).

## 4. The customer leaves, and the work goes on

**The question:** Priya's 300 MB video is in our storage, and our server is sending it to YouTube.
At 100 MB, Priya sees a mistake in the title and closes the tab. How much does YouTube still get?

See it yourself. It takes about 5 seconds:

```bash
pnpm lab:cancel
```

| How we send it                      | YouTube got |
| ----------------------------------- | ----------- |
| Nobody listens                      | 300 MB      |
| The work gets a signal, and listens | **102 MB**  |

**What it means:** Node tells our server that Priya left, and then does nothing about it. The code
that sends the video never asks, so it carries on to the end.

An **abort signal** connects the two. The `AbortController` is a button, and its `signal` is the
wire from the button to the work. We give the wire to `pipeline`. When someone presses the
button, `pipeline` stops reading and hangs up. The 2 MB extra were already on their way.

**Who presses the button?** That is a choice for each kind of work:

- **Closing the tab** is right for something only that person is waiting for, such as a preview.
- **A real Cancel** is right for an import or a post. People close a tab and expect to find it
  done later, so leaving must not stop it.

**The rule:** work that takes long gets a signal when it starts. We decide each time who may press
the button. The code is in [`cancel.ts`](../packages/labs/src/cancel.ts).
