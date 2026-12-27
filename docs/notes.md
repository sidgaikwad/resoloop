# Notes: what we talked about

Short notes in simple words, to read again later. The questions are in
[What I learned](LEARNING.md). Try those first, with this page closed.

## 1. The allow-list: only what is on the list gets through

An allow-list is like a guest list at a door. It names the fields that may pass, and every
other field stays behind. There is one for what comes in, and one for what goes out.

**Example.** You send a name and `isAdmin: true`. Only the name is on the list, so `isAdmin`
is dropped. On the way out, the table has `id`, `name` and `created_at`, but the list names
only `id` and `name`, so those two are all you get.

**`z.object` and `z.looseObject`.** Both come from Zod, the library we write the lists with.
`z.object` drops every field that is not listed. `z.looseObject` lets them all through. We did
not make that rule, Zod did. When a loose list describes itself, it says "any other field:
anything".

**When the server starts.** Before the API takes any request, our own check reads the
description of every route. If it finds "anything", or a field going out that sounds like a
secret, it throws an error and the API does not start. So we see the mistake on our own
computer, and not after someone's Instagram key got out. The check is in
[`allow-lists.ts`](../apps/api/src/plugins/allow-lists.ts).

**The order when the server starts.** In [`app.ts`](../apps/api/src/app.ts) it goes like this:

1. `addDocs` starts to listen. Fastify announces each route once, at the moment it is added.
2. `addAllowLists` says "check everything when all is loaded". It does not check yet.
3. The routes are added, and the docs write each one down.
4. Now the check runs, on the list that the docs made.

So the docs must come before the routes. We tried it the other way round with one open route: the
docs had written down 0 routes, the check found nothing wrong, and the server started.

**Other frameworks can be the opposite.** The order at the start belongs to each framework:

| Framework        | How the docs learn the routes                    | Order at the start    |
| ---------------- | ------------------------------------------------ | --------------------- |
| Fastify (ours)   | They listen while routes are added               | Docs, then routes     |
| NestJS           | They read the finished app once                  | Routes, then docs     |
| FastAPI (Python) | They read the app's own list when somebody looks | Does not matter       |
| Express          | They cannot, a route there has no shape          | You write it yourself |

**The order for each request is the same everywhere:** check what comes in, do the work, filter what
goes out. So in a new framework, ask two questions. Where do I list what may come in? Where do I list
what may go out? Express has no answer to either, so there you do both yourself.

## 2. The idempotency key: the same click counts once

The key is a random id that the page sends along with a request. It tells the API "this is the
same request again" or "this is a new one". The API remembers each key with the answer it
gave. When the key comes again, it gives that answer again and does not do the work twice.

**Example.** You order two pizzas, and the internet drops. Did the order arrive? You do not
know, so you click again. The page sends the same key, and you get one order. Then you type
"two burgers". That is a new order, so the page makes a new key. If it sent the old key with
the burgers, the API would say no, with a `422`.

**Where we use it.** Where doing something twice is bad: paying, ordering, sending an email,
publishing a post. Opening a page or changing a name does not need one, because doing it twice
changes nothing.

**How long we keep a key.** About 24 hours is normal. That is longer than anyone keeps trying
again, and deleting old keys stops the table from growing for ever. We do not delete ours yet.
That is in [the list of shortcuts](debt.md).

**Write it once.** With a thousand forms, nobody should write this a thousand times. The
page's part goes into one shared function that every form uses. In React that is called a hook,
and we will write it with our first form. The API's part is shared already: it is `doOnce` in
[`packages/idempotency`](../packages/idempotency/src/index.ts).

## 3. The connection pool: a few open lines that everybody shares

A connection is an open line from our API to Postgres. A pool is a few of those lines, kept open
and shared by all requests. Who finds no free one waits in line.

**Count them like money in a bank.** Postgres comes with 100 connections, for everybody together.
PgBouncer has 20 of them, and two other open sessions have one each. So 78 are left. Our lab takes
50, and 28 stay free. When the lab took 80, it was 102 in all, and Postgres said
`sorry, too many clients already`.

**Example.** 1,000 people open their results page at the same moment. Each one asks one question.

```
people ÷ connections × time for one question = when everybody has the page
```

| Connections | Questions for each one | Time for one question | By the formula | Measured |
| ----------- | ---------------------- | --------------------- | -------------- | -------- |
| 1           | 1,000                  | 4 ms                  | 4.0 s          | 3.6 s    |
| 10          | 100                    | 5 ms                  | 0.5 s          | 0.5 s    |
| 20          | 50                     | 9 ms                  | 0.45 s         | 0.5 s    |
| 50          | 20                     | 21 ms                 | 0.42 s         | 0.4 s    |

The first line is a bit off because the real time is about 3.6 ms, and the lab rounds it to 4.

**Do not multiply by the 50.** The 50 connections work at the same time, so they share the 1,000
questions. Each one gets 20, and 20 × 21 ms is 420 ms.

**Why one question gets slower.** This computer has 10 processor cores, and a core works on one
question at a time. With 50 connections, each core has 5 questions that take turns. 5 × 4 ms is
20 ms, and we measured 21. So each connection has fewer questions, but each question takes longer.
After about 10 connections, the two cancel out.

**What we use.** 10 for each copy of our API, in [`client.ts`](../packages/db/src/client.ts). Try it
with `pnpm lab:pool`. Why ten is in [decision 12](decisions/0012-ten-connections.md).

## 4. The transaction: everybody gets their own posts

A transaction is a few questions that belong together, from `begin` to `commit`. Until `commit`,
PgBouncer leaves us the same connection, and nobody else can use it.

**In one sentence.** 1,000 people share a few connections. Each one says their workspace and asks
for their posts inside one transaction. It takes almost the same time, and everybody gets only
their own posts.

**Example.** You are in workspace 7. There are two connections, A and B, and B still remembers
workspace 17.

| Step                  | Without a transaction            | In a transaction                       |
| --------------------- | -------------------------------- | -------------------------------------- |
| "I am in workspace 7" | A remembers 7, and is taken back | A remembers 7, and stays with you      |
| "Show my posts"       | B answers, with the posts of 17  | A answers, with the posts of 7         |
| At the end            | A still remembers 7              | A forgets it, and goes to the next one |

**What it costs.** 1,000 people, through PgBouncer, with a question that takes a few milliseconds:

| Connections | In a transaction? | Ready after | Got their own posts |
| ----------- | ----------------- | ----------- | ------------------- |
| 10          | No                | 0.63 s      | About 80            |
| 10          | Yes               | 0.68 s      | 1,000               |
| 50          | No                | 0.57 s      | About 7             |
| 50          | Yes               | 0.62 s      | 1,000               |

`begin` and `commit` are two extra short messages. With tiny questions you notice them more: 0.18 s
instead of 0.09 s.

**Two kinds of switching.** With 50 connections and 10 processor cores, the computer pauses one
connection and works on another, thousands of times in a second. That mixes nobody up, because each
connection is a program with its own memory. It goes on where it stopped, and still remembers 7.
PgBouncer is different: it changes which connection you talk to. The transaction protects us from
that.

**When a connection breaks halfway,** we get an error, and Postgres undoes what was not finished.
We saved a row, stopped the connection before `commit`, and found 0 rows.

Try it with `pnpm lab:bouncer`. The rule for our code is in
[decision 13](decisions/0013-pgbouncer-lends-for-one-transaction.md).
