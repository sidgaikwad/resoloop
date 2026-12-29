# What Resoloop can do today

One page for each thing a person can use. Read the page before you drive the feature.

- [The two pages](pages.md): the home page, and the page that explains the API
- [Workspaces](workspaces.md): make one, and list them
- [Import as a job](import-job.md): make many at once, follow it, stop it

Posts, accounts, numbers and suggestions have tables, but no route and no screen. So a person
cannot use them yet, and they are not here.

## Before every drive

- `start` printed its three lines, and `doctor` has only `PASS`.
- The database holds the pretend data: the workspaces `Demo Studio` and `Ben's own`.

`verify.mjs` below is short for `mise exec -- node .claude/skills/verify-resoloop/verify.mjs`.

## Rules for driving

- Each drive makes its own names with a random part, so you can run it again without a restart.
- Things are made only in our own API, never in the owner's on port 4000.
- A way in that you did not try is not proven. Say so.

## The shape of a page here

What it is, then four headings in this order: `Sub-features`, `How to get to it (user POV)`,
`Driving it with verify.mjs` and `Gotchas`.
