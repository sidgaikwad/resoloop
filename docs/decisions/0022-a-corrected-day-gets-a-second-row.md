# 22. A corrected day gets a second row

Decided on 29 December 2026.

**What:** a new table, `metric_day_reports`, holds what a platform says about one day: "1 October had 650
views", and when we heard it. When the platform corrects the day, we add a second row. The newest answer
counts, and `packages/analytics` picks it. Postgres refuses to change the first one.

**Why numbers come late:** the platforms need time to count.

- Instagram's numbers
  [can be up to 48 hours behind](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights).
- YouTube Analytics
  [needs 48 to 72 hours](https://developers.google.com/youtube/analytics/data_model), and leaves out the newest
  days until then.
- YouTube's bulk reports
  [can send a day again](https://developers.google.com/youtube/reporting/v1/reports), to replace what it said
  before.

We read this in their documents. We have not seen it with a real account yet.

**Why not change the number?** YouTube's own page suggests that, and it can work. We tried it with the 4,095
days of the pretend posts. We made 47 of them 7% too low on purpose, and corrected them two days later. For 4
of those, we acted as if a job got stuck and saved its old answer last. So this shows what goes wrong when a
day is corrected, and not how often YouTube does that. We do not know that yet:

| How we save a correction          | Wrong days | All views together | Corrected days where we can say what we knew before |
| --------------------------------- | ---------- | ------------------ | --------------------------------------------------- |
| Change the number                 | 4          | 27 too few         | 0 of 47                                             |
| Change it, but only when newer    | 0          | right              | 0 of 47                                             |
| Add a row, and add up all of them | 47         | 8,620 too many     | 47 of 47                                            |
| Add a row, and the newest counts  | 0          | right              | 47 of 47                                            |

The second way gives the right numbers too. But it forgets, and we need the old answer for two things:

1. **To explain what we said.** On 4 October we told Ana that 1 October was a weak day. With only the 699
   left, nobody can see why.
2. **To learn how long to wait.** If YouTube often changes a day after three days, we should not judge a video
   before that. We can only find out when both answers are there.

**The danger is the third way.** 650 and 699 are about the same people. So nobody reads this table directly:
`analytics.days(...)` gives one number for each day.

**Newest means asked last, and not saved last.** That is why the stuck job does no harm.

**Why a table of its own?** `metric_snapshots` holds totals so far, such as 3,809. 699 in one day is another
kind of number, and taking one from the other gives nonsense. And one answer from YouTube tells us about many
days at the same moment, while `metric_snapshots` allows one number for each moment.

**A day the platform leaves out gets no row.** Then we can see which day is missing.
[An empty row](0021-empty-is-not-zero.md) is not needed here.

**Look again when:** we ask for the same days again and again. Then a row that says the same as the one before
is not worth saving.
