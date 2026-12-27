# What is new since the last tour

One thing: the database can remember posts now. One idea goes to several accounts, and each one has its own
text and its own state. It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                           | Answer                                                            |
| ---------------------------------- | ----------------------------------------------------------------- |
| What is new?                       | Two tables, `posts` and `post_variants`                           |
| Why two?                           | One row for the idea, and one for each account it goes to         |
| X failed. What do we send again?   | Only X. The others have their own row, and that one says "posted" |
| Where is "partly posted" saved?    | Nowhere. We work it out from the variants                         |
| Can it go to the wrong customer?   | No. Postgres refuses an account of another workspace              |
| Can I post something to Instagram? | Not yet. That is part 9 of the plan                               |

**Added:** [decision 17](decisions/0017-a-post-has-no-state-of-its-own.md), 91 pretend posts, two factories
for tests, and thirteen tests.

**Changed:** run `pnpm db:migrate` once, because there are two new tables. Your data stays as it is.

**Not changed:** the API and its addresses.

## See it

Do [stop 22 of the tour](tour.md#stop-22-two-posted-one-failed).
