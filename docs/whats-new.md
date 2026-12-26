# What is new since the last tour

One thing: the API now tells us when one request keeps everyone else waiting. It takes about 5
minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

Node runs our code on one thread. Waiting for the database is free, because the thread helps
someone else meanwhile. Computing is not: everyone stands still until it is done.

| Question                                  | Before                           | Now                                             |
| ----------------------------------------- | -------------------------------- | ----------------------------------------------- |
| One request computes for 3 seconds        | Everyone waits, and nobody knows | Everyone still waits, and the log says how long |
| One request waits 3 seconds for something | Nobody else notices              | The same                                        |

The warning does not repair anything. It tells us where to look. [Lab 2](labs.md) has the two
repairs, both measured.

**Added:** `blocked.ts` in the API, its tests, and lab 2.

**Changed:** one line in `app.ts`.

**Not changed:** the addresses, what the routes do, and the tables.

## See it

Do [stop 11 of the tour](tour.md#stop-11-one-request-that-keeps-everyone-waiting). You add a
request that computes for 3 seconds, and measure how long someone else waits.
