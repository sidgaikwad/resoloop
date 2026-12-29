# 23. One table for all months

Decided on 29 December 2026.

**What:** all counts stay together in `metric_snapshots`. We do not give each month a table of its own.

**What the other way is:** Postgres can cut one big table into parts, called partitions. October, November
and December are then three tables with one name, and Postgres puts each count in the right one by its date.
To get rid of October, we throw its whole table away.

**What we tried:** one million counts that we made up, from October to December, in our real table on a
throwaway Postgres. Then October had to go, which is 341,000 of them:

|                            | One table, delete the rows | A table for each month, drop October |
| -------------------------- | -------------------------- | ------------------------------------ |
| Size before                | 155 MB                     | 155 MB                               |
| Size after                 | 155 MB                     | 100 MB                               |
| Time                       | 0.2 seconds                | 0.01 seconds                         |
| Written to Postgres's log  | 51 MB                      | 0.25 MB                              |
| One post, all of its views | 0.08 ms                    | 0.12 to 0.19 ms                      |

**Why the size stays the same:** deleting a row only marks its place as free. Postgres cleans up by itself,
and new rows go into the free places. We added January after the delete, and the table was still 155 MB. So
the space is not lost, but only this table can use it.

**Why we stay with one table:**

1. **It is small.** One customer adds about [46 MB a year](0018-a-count-is-never-changed.md), so a hundred
   customers add 4.6 GB. Deleting is fast enough for that.
2. **Somebody has to make the next table in time.** We tried to save a count for January while there was no
   table for January, and Postgres refused it. Nothing of ours runs on a timer yet, so on 1 January we would
   stop saving counts.
3. **We do not delete by month yet.** A month holds the counts of all customers and all platforms. When one
   customer leaves, or when only the numbers from YouTube have to go, we still delete rows.

**What we give up:** changing later means making a new table and copying every count into it. The key of
`metric_snapshots` is ready for it, because the moment we asked is part of it, and Postgres wants that.

**Look again when:** the counts fill half of the database, or we want to throw away whole months for everybody.
