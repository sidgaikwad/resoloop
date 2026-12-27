# What is new since the last tour

One thing: the database can remember videos and pictures now, also those that broke on the way. It takes
about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                   | Answer                                                      |
| -------------------------- | ----------------------------------------------------------- |
| What is new?               | One table, `media_assets`                                   |
| Is the video itself in it? | No. The file is in the file storage, and the row says where |
| When do we write the row?  | Before the upload, so we also know about one that breaks    |
| What does "ready" mean?    | We looked inside, and everything about it is filled in      |
| Can I upload a video now?  | Not yet. That is part 8 of the plan                         |

**Added:** [decision 16](decisions/0016-a-file-has-a-row-before-it-arrives.md), three pretend files, a
factory for tests, and fourteen tests.

**Changed:** run `pnpm db:migrate` once, because there is a new table. Your data stays as it is.

**Not changed:** the API and its addresses.

## See it

Do [stop 21 of the tour](tour.md#stop-21-a-video-that-stopped-halfway).
