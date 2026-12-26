# Labs

Small things we broke on purpose, to see what happens. Each one ran in a throwaway copy.
Labs 3 to 8 are programs you can run yourself.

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

## 5. A worker thread or a child process

**The question:** lab 2 says that heavy work gets its own thread, or its own program. Which one?
A customer sends a broken video. Converting it takes more and more memory, until the system ends
the process. What do the other customers see?

**The words:**

- A **process** is a running program. The system gives it an id and memory of its own.
- A **thread** runs code inside a process. All threads of a process end when the process ends.
- JavaScript runs one line at a time **on each thread**. Node is a C++ program, and it can start
  more threads.
- A child process is **not a new server**. It is a second program on the same computer, as if the
  API typed `ffmpeg -i in.mp4 out.mp4` in another terminal tab.
- A worker thread is **not a copy of the API**. It is the same process, which now runs two pieces of
  our JavaScript at the same time.

```mermaid
flowchart LR
  subgraph one["new Worker(...): one process"]
    main1["Main thread<br/>answers requests"] <-->|"postMessage"| worker["Worker thread<br/>its own JavaScript"]
  end
  worker -.->|"the process is ended"| end1["Both threads are gone<br/>and the API with them"]
```

```mermaid
flowchart LR
  subgraph api["The API: process 1"]
    main2["Main thread<br/>answers requests"]
  end
  subgraph other["spawn(...): process 2"]
    child["Any program<br/>such as FFmpeg"]
  end
  main2 <-->|"input, output, exit code"| child
  child -.->|"the process is ended"| end2["Only process 2 is gone<br/>the API gets an exit event"]
```

See it yourself. It takes about 2 seconds:

```bash
pnpm lab:crash
```

|                                        | Worker thread               | Child process           |
| -------------------------------------- | --------------------------- | ----------------------- |
| Process id                             | The same as the API         | Its own                 |
| Ready to work after                    | about 55 ms                 | about 85 ms             |
| Hand over 100 MB                       | **0 ms**, nothing is copied | about 75 ms, all copied |
| The system ends it for too much memory | **The API is gone**         | The API still answers   |
| Can run a program such as FFmpeg       | No, only JavaScript         | Yes, any program        |

The times change with each run.

**Not every crash of a thread ends the API.** We tried four more:

| What goes wrong in the thread                    | The API                                  |
| ------------------------------------------------ | ---------------------------------------- |
| A mistake in our code, and we listen for `error` | Goes on                                  |
| The same mistake, and nobody listens             | **Ends**                                 |
| Our own objects pass the limit we gave it        | Goes on, and is told                     |
| 300 MB of video in a thread with a limit of 64   | Nothing stops it. The API grew by 311 MB |

The last one is the trap. The limit counts JavaScript objects, and not the bytes of a file.

**The rule:**

- **A worker thread** for computing in our own TypeScript, such as scoring thousands of posts.
  Handing over is quick, and we know the code. Always listen for `error`.
- **A child process** for a program that is not ours, and for files that customers send. FFmpeg is
  both.

The code is in [`crash.ts`](../packages/labs/src/crash.ts).

## 6. A thousand pictures that never leave

**The question:** we publish 1,000 videos, and make a small preview picture for each one. We put
each picture in a list, to know how many are done. How many are still in memory at the end?

```ts
const finished = [];

function handleVideo() {
  const picture = new Picture();
  finished.push(picture);
}
```

See it yourself. It takes about 2 seconds:

```bash
pnpm lab:leak
```

| After        | The list keeps every picture | We only count        |
| ------------ | ---------------------------- | -------------------- |
| 250 videos   | 250 pictures, 50 MB          | 0 pictures, 0 MB     |
| 1,000 videos | **1,000 pictures, 200 MB**   | **0 pictures, 0 MB** |

**What it means:** JavaScript gives memory back by itself, but only when nothing in the code can
use the value any more. `finished` is at the top of the file, so it lives as long as the program.
Everything in it can still be used, so it stays. This is a **memory leak**. There is no error, and
no test fails. The program grows until the system ends it, days later.

**How to find the line.** The lab saves everything that is in memory in a file, a **heap snapshot**.

1. Open any page in Chrome, and press Cmd+Option+I.
2. Open the **Memory** tab, and load `packages/labs/leak.heapsnapshot`.
3. Type `Picture` in the filter at the top. There are 1,000.
4. Click one. **Retainers**, at the bottom, says who holds it: an `Array`, and that one is
   `finished`.

**Does our own API leak?** We gave it 1,500 imports and 4,500 other requests, on a throwaway
database. We took a snapshot after every 500 imports, and counted what was in each. We looked for
kinds of things that grew every time, and by more than 20.

|                              | Things that grew each time       | Memory in total         |
| ---------------------------- | -------------------------------- | ----------------------- |
| Our API                      | **Nothing**                      | 53.7, 53.2, 52.7 MB     |
| A copy with a leak we put in | About 1,000 objects, every round | 54.1, 53.6, **53.2** MB |

Look at the second line. It leaks, and its total still went down, because Node was cleaning up
other things. A small leak hides in the total for a long time. The count shows it at once.

**The rule:** a list, `Map` or `Set` at the top of a file needs an answer to one question: when does
something leave it? Without an answer, keep a number, or write it in the database.

**Careful:** a snapshot holds everything the program knows, with passwords and keys. Never send one
to anybody. Git ignores them here.

The code is in [`leak.ts`](../packages/labs/src/leak.ts).

## 7. A thousand questions for one database

**The question:** 1,000 people open their results page at the same moment, so 1,000 questions wait
for the database. Do they get it sooner with 50 connections than with 10?

A **connection** is an open line from our API to Postgres. We keep a few open and share them, and
that is a **pool**. This line decides how many:

```ts
const pool = new Pool({ connectionString: url, max: 10 });
```

See it yourself. The database has to run, and it takes about 10 seconds:

```bash
pnpm lab:pool
```

| Connections | Everybody has the page after | One question takes |
| ----------- | ---------------------------- | ------------------ |
| 1           | 3.6 s                        | 4 ms               |
| 2           | 2.0 s                        | 4 ms               |
| 5           | 0.8 s                        | 4 ms               |
| **10**      | **0.6 s**                    | **6 ms**           |
| 20          | 0.5 s                        | 10 ms              |
| 50          | 0.5 s                        | 22 ms              |

**What it means:** this computer has 10 processor cores, so it works on about 10 questions at a
time. With 50 connections, 50 questions start at once and take turns on those 10 cores. Each one
takes longer, and everybody is ready at the same moment as before.

```mermaid
flowchart LR
  people["1,000 questions"] --> line["Waiting in line,<br/>inside our API"]
  line --> pool["10 connections"]
  pool --> cores["Postgres,<br/>10 processor cores"]
```

The other 990 have to wait somewhere. In our API, waiting costs almost nothing. In Postgres, every
one of them needs a program of its own, with its own memory.

On a small server with 2 cores it was even clearer: 2 connections and 90 both took 1.8 seconds.

**Why the lab stops at 50.** Its first version went up to 80, and stopped with
`sorry, too many clients already`. Postgres allows 100 for everybody together. PgBouncer had 20 of
them open, two other programs had one each, and 20 + 2 + 80 is more than 100.

**The rule:** the pool follows the cores of the database, and not the number of people. And never
hold a connection while you wait for something slow, such as Instagram. When all ten are held,
number 11 waits, and gets an error after 5 seconds.

The code is in [`pool.ts`](../packages/labs/src/pool.ts), and why we chose ten is in
[decision 12](decisions/0012-ten-connections.md).

## 8. Someone else's posts

**The question:** 1,000 people open their posts at the same moment, each in a workspace of their
own. For each one, our API sends two questions. Does person 42 get the posts of workspace 42?

```sql
SET app.workspace = '42';  -- 1. "I am in workspace 42"
SELECT ...                 -- 2. "show my posts"
```

See it yourself. The database has to run, and it takes about 2 seconds. It makes a database of its
own and removes it at the end:

```bash
pnpm lab:bouncer
```

| 1,000 people                 | Their own | Someone else's | Nothing |
| ---------------------------- | --------- | -------------- | ------- |
| Straight to Postgres         | 1,000     | 0              | 0       |
| **Through PgBouncer**        | **66**    | **927**        | **7**   |
| The same, in one transaction | 1,000     | 0              | 0       |

There was no error. 927 people simply saw a stranger's posts.

**What it means:** Postgres remembers "workspace 42" on the connection, and not for the person.
PgBouncer takes the connection back after question 1. For question 2 it lends one that is free, and
that one remembers whoever used it last.

```mermaid
sequenceDiagram
  participant P as Person 42
  participant B as PgBouncer
  participant C7 as Connection 7
  participant C12 as Connection 12
  Note over C12: remembers 17, from before
  P->>B: SET app.workspace = '42'
  B->>C7: lends connection 7
  Note over C7: remembers 42
  P->>B: show my posts
  B->>C12: lends connection 12
  C12-->>P: the posts of workspace 17
```

The 7 people with nothing got a new connection, where nobody had said anything yet.

**The repair** is to put both questions between `begin` and `commit`. That is a **transaction**, and
PgBouncer leaves us the same connection until it ends:

```sql
BEGIN;
SET LOCAL app.workspace = '42';
SELECT ...
COMMIT;
```

`LOCAL` matters too. It means "forget this at the end". Without it, the 42 would stay on the
connection for the next person.

**Locks have the same problem.** A lock says "I am working on this, nobody else may". Only the
connection that took it can give it back:

| 1,000 people lock something, and unlock it | Still locked after everybody left |
| ------------------------------------------ | --------------------------------- |
| Straight to Postgres                       | 0                                 |
| **Through PgBouncer**                      | **864**                           |
| The same, in one transaction               | 0                                 |

For those 864, the unlock went to another connection, which did not have the lock. In a
transaction we use `pg_try_advisory_xact_lock`. It has no unlock, because `commit` gives it back.

**The rule:** what belongs together goes into one transaction. Our own pool also mixes connections,
so this holds without PgBouncer too.

Lending for one transaction is called **transaction mode**. PgBouncer has
[a list of what does not work with it](https://www.pgbouncer.org/features.html), such as `LISTEN`.
Why we use it anyway is in [decision 13](decisions/0013-pgbouncer-lends-for-one-transaction.md), and
the code is in [`bouncer.ts`](../packages/labs/src/bouncer.ts).
