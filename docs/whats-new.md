# What is new since the last tour

One thing: the database can remember views, likes and comments now, and it keeps every count. It takes about
5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                            | Answer                                               |
| --------------------------------------------------- | ---------------------------------------------------- |
| What is new?                                        | One table, `metric_snapshots`                        |
| Yesterday 100 views, today 400. Which one is saved? | Both, each in a row of its own                       |
| Can a count be changed later?                       | No. Postgres refuses it                              |
| What does that give us?                             | We can compare two posts at the same age             |
| Are these real numbers?                             | Not yet. We ask the platforms in part 10 of the plan |

**Added:** [decision 18](decisions/0018-a-count-is-never-changed.md), 4,095 pretend counts, a factory for
tests, and ten tests.

**Changed:** run `pnpm db:migrate` and `pnpm db:seed` once. Your data stays as it is.

**Not changed:** the API and its addresses.

## See it

Do [stop 23 of the tour](tour.md#stop-23-which-post-was-better).
