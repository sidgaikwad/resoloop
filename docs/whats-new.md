# What is new since the last tour

One thing: when a platform corrects a day, the app uses the new number and still knows the old one. It takes
about 4 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                   | Answer                                                       |
| ------------------------------------------ | ------------------------------------------------------------ |
| What is new?                               | A table, `metric_day_reports`: what a platform says of a day |
| YouTube said 650, and later 699. What now? | Two rows, and the newest one counts                          |
| Why keep the 650?                          | It is what we knew when we said something to Ana             |
| An old answer is saved after the new one?  | It does not win. We go by when we asked                      |
| Does the app wait before it judges a day?  | Not yet. That comes with the results screen, part 10.3       |
| Does the app ask YouTube for real numbers? | Not yet. That is part 10.1 of the plan                       |

**Added:** [decision 22](decisions/0022-a-corrected-day-gets-a-second-row.md), a pretend video on YouTube, a
factory for tests, and 16 tests.

**Changed:** run `pnpm db:migrate` and `pnpm db:seed` once. Your data stays as it is.

**Not changed:** the API and its addresses.

## See it

Do [stop 27 of the tour](tour.md#stop-27-youtube-corrects-a-day).
