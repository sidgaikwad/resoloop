# What is new since the last tour

One thing: the database knows people now, and what each one may do in which workspace. It takes about
5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                             | Answer                                                            |
| ------------------------------------ | ----------------------------------------------------------------- |
| What is new?                         | Two tables, `people` and `memberships`                            |
| What is a membership?                | One row that says: this person, in this workspace, with this role |
| Why is the role not with the person? | Ben is an editor in one workspace, and the owner of another       |
| Which roles are there?               | Owner, editor, approver and viewer                                |
| Does anything check them?            | Not yet. First we need login, so we know who is asking            |

**Added:** [decision 14](decisions/0014-a-role-belongs-to-a-membership.md), three pretend people, two
factories for tests, and six tests of what the database refuses.

**Changed:** run `pnpm db:migrate` once, because there are two new tables. Your data stays as it is.

**Not changed:** the API and its addresses.

## See it

Do [stop 19 of the tour](tour.md#stop-19-who-may-do-what).
