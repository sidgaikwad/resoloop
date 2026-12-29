# 18. A count is never changed

Decided on 27 December 2026.

**What:** each time we ask a platform for a number, `metric_snapshots` gets a new row. "Views, on Tuesday
at 18:00: 400." The row from Monday, with 100, stays as it was. Postgres refuses to change a row.

**Why:** the platform tells us only the total so far. Take two of the pretend posts:

| Post    | How old | Views now | Views after its first day |
| ------- | ------- | --------- | ------------------------- |
| Post 1  | 90 days | 4,859     | 1,944                     |
| Post 90 | 1 day   | 2,260     | 2,260                     |

By the total, post 1 looks twice as good. But it had 90 days for that. After one day, post 90 was ahead,
so its message works better. With only the last number, we would tell Ana to make more posts like post 1.
And not every platform tells us later what the number was last Monday.

**Two times in each row:**

- `measured_at`: when we asked.
- `platform_day`: which day the number is about, as the platform counts days. YouTube's day
  [starts and ends at midnight in California](https://developers.google.com/youtube/analytics/dimensions).
  By then it is already afternoon in India.

A platform may correct a day later on. Then there is a second row with the same `platform_day` and a newer
`measured_at`, and the newest one counts. What a platform says about one single day has a table of its own
since [decision 22](0022-a-corrected-day-gets-a-second-row.md).

**The same count twice is refused.** The variant, the name of the number and the moment are the key
together. So a job that runs twice for the same moment does not add its counts twice.

**Deleting is allowed.** When a customer leaves, their numbers have to go too.

**What is not in it:** the account. The variant knows it already, and a copy could be wrong. The
workspace is in it, but Postgres compares that one with the variant.

**What it costs:** we tried it with one million counts on a throwaway Postgres.

| Question                                       | Answer    |
| ---------------------------------------------- | --------- |
| How much space does one count take?            | 156 bytes |
| How long does "one post, day by day" take?     | 0.7 ms    |
| How long do the newest views of 50 posts take? | 0.5 ms    |

One idea a day on three platforms, with three numbers each, counted once a day for 90 days, is about
300,000 rows a year. That is 46 MB for each customer.

**Look again when:** the counts fill half of the database. Then we count old posts less often, or keep only
one count a week for them. Why we do not cut the table into months:
[decision 23](0023-one-table-for-all-months.md).
