# What is new since the last tour

One thing: the database can remember what the app suggested, which posts that was based on, and what you said
to it. It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                           | Answer                                                |
| -------------------------------------------------- | ----------------------------------------------------- |
| What is new?                                       | Two tables, `suggestions` and `suggestion_evidence`   |
| "Your launch posts do better." Who says so?        | The rows next to it: post 1 and post 90               |
| Can a suggestion be based on nothing?              | No. Postgres refuses it                               |
| Ana says no. What do we keep?                      | The no, and her reason: "No time this week."          |
| Ana says yes. How do we know later if it was good? | Her post knows the suggestion, and we count its views |
| Are these real suggestions?                        | Not yet. The app makes them in part 13 of the plan    |

**Added:** [decision 19](decisions/0019-no-evidence-no-suggestion.md), three pretend suggestions, a factory for
tests, and 18 tests.

**Changed:** `posts` has one more column, `suggestion_id`. Run `pnpm db:migrate` and `pnpm db:seed` once. Your
data stays as it is.

**Not changed:** the API and its addresses.

## See it

Do [stop 24 of the tour](tour.md#stop-24-what-is-this-suggestion-based-on).
