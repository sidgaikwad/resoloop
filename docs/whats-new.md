# What is new since the last tour

One thing: we know how to find memory that never comes back, and we checked that our API has none.
It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                 | Answer                                                      |
| ------------------------ | ----------------------------------------------------------- |
| What is a memory leak?   | Something we do not need any more, and our code still holds |
| How do we find the line? | Save what is in memory, and ask who holds it. Lab 6         |
| Does our API leak?       | No. After 1,500 imports, nothing had grown                  |
| Would we have noticed?   | Yes. We put a leak in a copy, and the same check found it   |

**Added:** lab 6, and a rule in `.gitignore`. A file with everything that is in memory also holds
passwords, so it must never be committed.

**Not changed:** the API, the addresses and the tables.

## See it

Do [stop 15 of the tour](tour.md#stop-15-the-memory-that-never-comes-back).
