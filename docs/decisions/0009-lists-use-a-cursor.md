# 9. A long list comes one page at a time, with a cursor

Decided on 26 December 2026.

**What:** every list in the API sends one page, and with it a cursor: a bookmark that says
where the page stopped. To get the next page, the caller sends the cursor back. No list has
page numbers.

```
GET /workspaces?limit=3                 ->  { "items": [G, F, E], "nextCursor": "MDFh..." }
GET /workspaces?limit=3&cursor=MDFh...  ->  { "items": [D, C, B], "nextCursor": "MDFi..." }
GET /workspaces?limit=3&cursor=MDFi...  ->  { "items": [A],       "nextCursor": null }
```

**Why:**

- A page number means "skip 40 rows from the top, then give me 20". When a row is added or
  deleted in between, every row behind it moves, so the caller sees one row twice or never
  sees it. In Resoloop new posts and new numbers arrive all day.
- To skip rows, Postgres has to read them. The deeper the page, the slower it gets.
- A cursor means "go on behind this row". The database jumps straight to it, however deep it
  is, and nothing that changes above it can move it.

**What we tried:** both ways on the real table, in a throwaway database. Workspaces A to F,
the newest first, three on a page.

| Between page 1 and page 2 | Page 1  | Page 2 with page numbers | Page 2 with a cursor |
| ------------------------- | ------- | ------------------------ | -------------------- |
| Someone made G            | `F E D` | `D C B`, so D came twice | `C B A`              |
| Someone deleted G         | `G F E` | `C B A`, so D never came | `D C B`              |

Then 500,000 workspaces, 20 on a page, timed inside Postgres:

| Page   | Page numbers                | A cursor              |
| ------ | --------------------------- | --------------------- |
| 1      | 0.01 ms, read 20 rows       | 0.01 ms, read 20 rows |
| 1,000  | 2.46 ms, read 20,000 rows   | 0.01 ms, read 20 rows |
| 25,000 | 63.23 ms, read 500,000 rows | 0.01 ms, read 20 rows |

**How it works here:**

- A list is sorted by id, the newest first. Our ids start with the time they were made, and an
  id never repeats and never changes, so every row keeps its place. The table already has an
  index on the id, which is why the jump is fast and no table had to change.
- `limit` says how many: 20 if you say nothing, 100 at most.
- We ask the database for one row more than a page. If it comes, there is a next page.
- The cursor is the id of the last row, wrapped so that it reads as a ticket and not as an id.
  It is not a secret. It is wrapped so that we can put something else inside one day, and no
  caller breaks.
- A cursor we did not make gets a `400` that names the `cursor` field.

The shapes are in `packages/validators/src/page.ts`, and every list uses them.

**What we said no to:**

- **Page numbers.** See above.
- **A total, such as "page 3 of 25,000".** Counting reads the whole table: 18 ms for 500,000
  rows, and more as it grows. It is also wrong a moment later.
- **The bare id as the cursor.** It works, and well-known APIs do it. But then callers start
  to build cursors themselves, and we could never change what is inside.

**What it costs:**

- Nobody can jump to page 7. You can only ask for the next page. That fits "load more" and
  endless scrolling, which is how a feed works.
- No screen can say how many there are in all.
- A list can only be sorted by something that never changes and never repeats. Sorting posts
  by a score that moves needs more thought, because a row can change places while you read.

**Look again when:** a screen really needs a total or a jump, or a list has to be sorted by
something other than "newest first".
