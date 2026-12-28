# What is new since the last tour

One thing: the app can work out how many views are new since the last look, also when a look was missed. It
takes about 3 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                     | Answer                                                         |
| -------------------------------------------- | -------------------------------------------------------------- |
| What is new?                                 | A folder, `packages/analytics`, for everything about numbers   |
| What does a platform tell us?                | Only the total so far: "3,809 views"                           |
| How do we know what is new?                  | This total minus the one before                                |
| Our program was off for a day. What is lost? | No views. Only how many came on which of the two days          |
| Can "new" be below zero?                     | Yes. A platform takes fake views away, or a like is taken back |
| Can a customer see the numbers of another?   | No, not even when they know the id of the post                 |

**Added:** [decision 20](decisions/0020-new-views-are-worked-out.md), and 10 tests.

**Not changed:** the tables, your data, the API and its addresses. There is nothing to migrate.

## See it

Do [stop 25 of the tour](tour.md#stop-25-what-if-we-missed-a-day).
