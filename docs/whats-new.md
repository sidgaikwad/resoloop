# What is new since the last tour

One thing: we know what can go wrong when PgBouncer lends out connections, and the rule that prevents
it. It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                         | Answer                                                                    |
| -------------------------------- | ------------------------------------------------------------------------- |
| What goes wrong?                 | 927 of 1,000 people got a stranger's posts, and nothing gave an error     |
| Why?                             | Postgres remembers who you are on the connection, and we got another one  |
| What is the rule?                | What belongs together goes between `begin` and `commit`                   |
| Is our API wrong today?          | No. It never says anything on a connection that the next question needs   |
| Why not switch PgBouncer's mode? | Then 10 of 300 people got an error, because nobody gave a connection back |

**Added:** lab 8, [decision 13](decisions/0013-pgbouncer-lends-for-one-transaction.md), and one line on
[the list of shortcuts](debt.md): nothing stops us yet from breaking the rule.

**Not changed:** the API, the addresses and the tables. Two comments in the code warn about it now.

## See it

Do [stop 17 of the tour](tour.md#stop-17-someone-elses-posts).
