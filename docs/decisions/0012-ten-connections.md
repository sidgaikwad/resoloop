# 12. Ten connections to the database

Decided on 27 December 2026.

**What:** each program of ours opens at most 10 connections to the database, and shares them. A
request that finds none free waits in line, for at most 5 seconds.

**Why not one for everybody?** Two reasons.

- Postgres starts a separate program for every connection, a child process, as in
  [lab 5](../labs.md#5-a-worker-thread-or-a-child-process). A small one took 1.9 MB of memory of its
  own, and it grows with bigger questions.
- Those programs share the processor cores of one computer. With 2 cores, 2 of them work, and the
  others wait.

**What we tried:** 1,000 people open their results page at the same moment. Three rounds each, on a
throwaway Postgres, and this is the middle one.

| Connections | Small server, 2 cores | One question | This Mac, 10 cores | One question |
| ----------- | --------------------- | ------------ | ------------------ | ------------ |
| 1           | Not tried             |              | 3.5 s              | 3 ms         |
| 2           | 1.8 s                 | 3 ms         | Not tried          |              |
| 5           | 1.7 s                 | 8 ms         | 0.8 s              | 4 ms         |
| **10**      | **1.8 s**             | **17 ms**    | **0.6 s**          | **5 ms**     |
| 20          | 1.8 s                 | 36 ms        | 0.4 s              | 8 ms         |
| 90          | 1.8 s                 | 159 ms       | 0.4 s              | 35 ms        |

On the small server, 90 connections were not quicker than 2. All 90 questions were busy at once, and
each took 50 times as long. Ten is enough for a server like that. On 10 cores, 20 was a little
quicker, and 90 was the same as 20.

The Postgres community has a rule to start from: **cores times two, plus the number of disks**
([their page](https://wiki.postgresql.org/wiki/Number_Of_Database_Connections)). It is an old page,
so measure as well. For 2 cores it says about 5.

**Where the number 100 comes from:** `max_connections = 100` is in the settings file that Postgres
comes with, and we did not change it. Number 101 is refused with `sorry, too many clients already`.
We can raise it, but the table shows that it would not help.

**When more does help:** when a question waits instead of computing. A thousand questions that only
slept for 5 ms took 605 ms with 10 connections, and 73 ms with 90.

That is also the danger. We let 10 transactions wait for something slow, and asked one small
question:

| The ten hold their connection for | Number 11 gets           |
| --------------------------------- | ------------------------ |
| 1 second                          | Its answer, after 955 ms |
| 6 seconds                         | An error, after 5 s      |

So **never wait for another company inside a transaction**. Ask Instagram first, then open the
transaction and save the answer.

**How it works here:** the API has a pool of 10. It talks to PgBouncer, which stands in front of
Postgres and lends out its own connections, at most 20. So three copies of the API may have 30
connections, and Postgres still sees 20.

**What we said no to:**

- **A connection for each request.** Opening one takes about 5 ms, and a small question 0.2 ms.
- **100, to be safe.** One copy of the API would take every place, and a second could not start.
- **A setting for it today.** We have one program, on one computer. It is on
  [the list](../debt.md) for the first real server.

**Look again when:** the API runs on a real server, and we know how many cores its database has.
