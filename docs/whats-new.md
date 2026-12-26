# What is new since the last tour

One thing: we know where heavy work will run, so that a crash does not take the API down. It
takes about 3 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                               | Answer                                                         |
| -------------------------------------- | -------------------------------------------------------------- |
| Where will FFmpeg convert a video?     | In a **child process**, a program of its own                   |
| What if it crashes on a broken video?  | Only that program ends. Customers still get their answers      |
| And heavy computing in our own code?   | In a **worker thread**, inside our program. It is much quicker |
| Can a worker thread take the API down? | Yes. Lab 5 shows when                                          |

**Added:** lab 5.

**Not changed:** the API, the addresses and the tables. Nothing runs in a thread or a child process
yet. The first will be FFmpeg, when videos arrive.

## See it

Do [stop 14 of the tour](tour.md#stop-14-a-crash-that-customers-do-not-notice).
