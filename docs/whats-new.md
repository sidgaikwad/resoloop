# What is new since the last tour

One thing: we know how many lines our API should keep open to the database, and why it is ten.
It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                       | Answer                                                            |
| ------------------------------ | ----------------------------------------------------------------- |
| What is a pool?                | A few open lines to the database, which all requests share        |
| How many do we have?           | 10. With 50, 1,000 people were ready at almost the same moment    |
| Why not one for each person?   | They would only take turns on the cores of one computer           |
| Where does 100 come from?      | It is the number Postgres comes with. We can raise it             |
| What if somebody holds a line? | When all ten are held, the next one gets an error after 5 seconds |

**Added:** lab 7, a test that the API never opens more than ten, and
[decision 12](decisions/0012-ten-connections.md).

**Not changed:** the API, the addresses and the tables. The number was already ten. Now we know why.

## See it

Do [stop 16 of the tour](tour.md#stop-16-more-lines-to-the-database).
