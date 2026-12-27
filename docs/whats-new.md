# What is new since the last tour

One thing: a workspace can have Instagram, YouTube and X accounts now, and we find them again when their
name changes. It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                             | Answer                                                           |
| ------------------------------------ | ---------------------------------------------------------------- |
| What is new?                         | One table, `social_accounts`                                     |
| How do we recognise an account?      | By the number the platform gives it. The name can change any day |
| Why is that number saved as text?    | JavaScript changes the last digit of some long numbers           |
| Can two workspaces connect the same? | Yes, each one gets a row of its own                              |
| Can I connect my real Instagram now? | Not yet. That is part 7 of the plan                              |

**Added:** [decision 15](decisions/0015-an-account-is-known-by-its-number.md), three pretend accounts, a
factory for tests, and seven tests.

**Changed:** run `pnpm db:migrate` once, because there is a new table. Your data stays as it is.

**Not changed:** the API and its addresses.

## See it

Do [stop 20 of the tour](tour.md#stop-20-an-account-with-a-new-name).
