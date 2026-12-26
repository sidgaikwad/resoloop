# What is new since the last tour

Two things: a program that shows how to move a big video without filling our memory, and a
repaired connection to the database. It takes about 5 minutes to see the first one.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                           | Before                                                   | Now                                                     |
| -------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------- |
| How will we send a 300 MB video to Instagram?      | We had not tried                                         | In small pieces, with `pipeline`. Lab 3 has the numbers |
| The laptop slept while a transaction was starting  | One connection was forgotten, and the API could not stop | The connection is thrown away, and a new one is opened  |
| A connection breaks in the middle of a transaction | The whole API could crash                                | Only that request fails                                 |
| The API cannot start                               | The reason was in the middle of a long error             | The reason comes last                                   |

**Added:** the folder `packages/labs`, for small programs you run to see something. They are no
part of the product.

**Changed:** `client.ts` in `packages/db`, and `server.ts` in the API.

**Not changed:** the addresses, what the routes do, and the tables. No page or route sends a video
yet.

## See it

Do [stop 12 of the tour](tour.md#stop-12-a-video-that-is-bigger-than-it-looks).
