# Import as a job

Send up to 1,000 names at once. The API answers right away with a job, a kind of ticket. You ask
the job how far it is, and you can stop it.

## Sub-features

- `import`: answers before the work is done, and says where to look
- `follow`: `3 of 3`, until it is finished
- `import-twice`: a double click gives the same job
- `cancel`: stops the rest. What is made already stays

## How to get to it (user POV)

- `POST /v1/workspaces/imports`, then `GET /v1/jobs/<id>` and `POST /v1/jobs/<id>/cancel`.
- The same three on the `/docs` page, with "Test Request".
- The website has no screen for it yet.

## Driving it with verify.mjs

Preconditions: only those in [the index](README.md).

Run `verify.mjs drive import-job`. It does this:

- **Import 3 names.** Answers 202, and `location` is the address of the job.
- **Follow it.** Asks until it is over. It ends as `finished`, 3 of 3.
- **Click twice.** Gives the same job, and the database has 3 rows, not 6.
- **Stop a big one.** Imports 1,000 names, waits until some are made, then cancels. It answers
  `cancelled`, with fewer than 1,000 done.
- **See that it stays stopped.** Six seconds later, the database has exactly as many as it said.
- **Ask for a job that does not exist.** Answers 404.

Proof: `import-job.txt` in the evidence folder.

## Gotchas

- The API looks for work every 5 seconds. A shorter wait after `cancel` proves nothing.
- If a computer ever makes all 1,000 before we can stop it, "Stop works" fails. That is not a bug
  in the app. Say so in your report.
- This does not stop the API in the middle of a job, so it does not prove that a job goes on after a
  restart.
