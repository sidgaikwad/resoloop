# What is new since the last tour

One thing: work can be stopped halfway. It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                          | Before                      | Now                                                       |
| ------------------------------------------------- | --------------------------- | --------------------------------------------------------- |
| You import 1,000 clients and see a mistake at 50  | The other 950 were made too | `POST /v1/jobs/{id}/cancel` stops it. What was made stays |
| You cancel when the job is already finished       | You could not cancel        | Nothing changes, and the answer still says `finished`     |
| You close the page during an import               | It goes on                  | It still goes on. Only a real cancel stops it             |
| A customer leaves while we send a video elsewhere | We had not tried            | Lab 4 shows it: without a signal, all 300 MB still go out |

**Added:** one address, one status for a job (`cancelled`), and lab 4.

**Changed:** the `jobs` table accepts the new status. If you use `make`, it does that for you. If
not, run `pnpm db:migrate` once.

**Not changed:** the other addresses. No page has a Cancel button yet, and no route sends a video
yet. When one does, it gets the signal from lab 4.

## See it

Do [stop 13 of the tour](tour.md#stop-13-stop-something-halfway).
