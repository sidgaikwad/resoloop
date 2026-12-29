# What is new since the last tour

One thing: when a platform gives no number, the app saves "we do not know", and not 0. It takes about 3
minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                     | Answer                                                        |
| -------------------------------------------- | ------------------------------------------------------------- |
| What is new?                                 | A count in `metric_snapshots` may be empty                    |
| When is it empty?                            | Instagram answered, but without a number                      |
| What would a 0 do?                           | All views go away that day, and come back as new ones         |
| Can a post still have 0 views?               | Yes. A real 0 stays a 0                                       |
| Why not leave the row out?                   | Then we cannot say if we did not ask, or if there was nothing |
| Does the app ask Instagram for real numbers? | Not yet. That is part 10 of the plan                          |

**Added:** [decision 21](decisions/0021-empty-is-not-zero.md), and 6 tests.

**Changed:** the value in `metric_snapshots` may be empty. Run `pnpm db:migrate` once. Your data stays as it
is.

**Not changed:** the API and its addresses.

## See it

Do [stop 26 of the tour](tour.md#stop-26-instagram-gave-no-number-is-that-0).
