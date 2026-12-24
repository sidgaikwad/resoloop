# Before a change is finished

Read your own change once from top to bottom, then ask these questions.

## Could it hurt someone?

1. Can one workspace see or change something that belongs to another?
2. If it runs twice, after a double click or a retry, does something bad happen twice?
3. Does it print, save or send back a password, a key or a token?
4. Does it accept only the fields we expect, and give back only the fields we meant to?

## Will it keep working?

5. What does the person see when the database or Instagram is slow, or down?
6. Is there a test that fails without this change?
7. If a table changed, did someone read the SQL? Can it lose data?

## Will we understand it later?

8. Can you explain every line without looking it up?
9. Did you take a shortcut? Write it in [the list of shortcuts](debt.md).
10. Does each commit do one thing, and does `pnpm check` pass?
