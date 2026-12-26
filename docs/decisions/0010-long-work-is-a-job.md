# 10. Long work is answered with a job

Decided on 26 December 2026.

**What:** when something takes too long to wait for, the API writes it down as a job, answers
at once with the job's id, and does the work afterwards. The caller asks how far it is.

```
POST /workspaces/imports   ->  202  { "id": "01a2...", "status": "waiting",  "done": 0,    "total": 1000 }
GET  /jobs/01a2...         ->  200  { "id": "01a2...", "status": "working",  "done": 386,  "total": 1000 }
GET  /jobs/01a2...         ->  200  { "id": "01a2...", "status": "finished", "done": 1000, "total": 1000 }
```

**Why:**

- Nobody can tell a slow request from a broken one. The caller sees nothing until the end.
- Every program between a browser and us gives up after a while, often 30 or 60 seconds.
- The caller who gives up tries again, while the first try is still running.

**What we tried:** 1,000 workspaces on a real, throwaway database.

|                                          | Work first, then answer | A job                    |
| ---------------------------------------- | ----------------------- | ------------------------ |
| The answer comes after                   | 1,930 ms                | 20 ms                    |
| The caller sees                          | Nothing until the end   | "386 of 1,000"           |
| Gives up or clicks twice, and asks again | 2,000 workspaces        | 1,000, with the same key |
| The API is killed at 401                 | Not tried               | Goes on, 1,000 in all    |

All the work took 2,670 ms as a job, so it is a little slower: every item is saved together
with the note that it is done. While it ran, other requests took 1 to 2 ms, the same as before.
The slowest took 10 ms, where it was 4.

**How it works here:**

- A job is a row in Postgres: a list of items, and how many are done. One step does one item.
- The item and the new count are saved in one transaction. If the API dies, the step that was
  not saved did not happen, and the next start goes on behind the last one that did.
- A step holds its row while it works, and a second copy of the API skips a row that is held.
- The API looks for work when a route writes a job down, when it starts, and every 5 seconds.
- An item that fails stops its job. What was done before it stays.
- `POST /jobs/01a2.../cancel` stops a job between two items, and what was done stays too. Closing
  the page does not stop it, because people come back later to find it done. (Added later the
  same day.)
- An import is checked before it starts, so one wrong name refuses the whole list.

The first job is an import of workspaces, because workspaces are all we have. Importing old
posts, uploading videos and making them will use the same answer.

**What we said no to:**

- **Only remembering the job in the API's memory.** It is less code, but every restart would
  lose the work, and nobody would know.
- **Redis and BullMQ now.** That is the plan for posting and for videos, with more tries, speed
  limits and separate queues. An import needs none of that yet. The caller will not notice the
  change, because the addresses stay the same.
- **Pushing the progress to the browser.** That is nicer than asking again and again, and it
  comes with the first page that shows progress. Asking keeps working next to it.

**What it costs:**

- The caller needs a second request, and code that asks again.
- Jobs are done one at a time, inside the API. A long one makes the next one wait.
- A step has to be short and touch only our own database. A post on Instagram cannot be undone
  by a transaction, so publishing needs more than this.

**Look again when:** a step takes longer than a second, or reaches outside our own database.
The first video and the first post will do both.
