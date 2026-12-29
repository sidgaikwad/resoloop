# Workspaces

A workspace holds everything of one team. You can make one, and list all of them.

## Sub-features

- `make`: send a name, get back the workspace with its id
- `make-twice`: a double click or a retry makes one workspace, not two
- `refuse`: a wrong request gets a clear reason
- `list`: the newest first, one page at a time

## How to get to it (user POV)

- `POST /v1/workspaces` and `GET /v1/workspaces` on the API.
- The same two on the `/docs` page, with "Test Request".
- The website has no screen for it yet.

## Driving it with verify.mjs

Preconditions: only those in [the index](README.md).

Run `verify.mjs drive workspaces`. It does this:

- **Make one.** Sends a name and an `Idempotency-Key`. Answers 201 with that name.
- **Click twice.** Sends the same again. Answers the same id, with `idempotent-replayed: true`, and
  the database has one row.
- **Use the key for another name.** Answers 422.
- **Forget something.** An empty name answers 400 and names the field. No key answers 400.
- **List them.** Follows `nextCursor` until it is `null`. Ours is first, and each is there once, as
  many as in the database.
- **Make up a bookmark.** `?cursor=banana` answers 400.

Proof: `workspaces.txt` in the evidence folder.

## Gotchas

- Nobody signs in yet, so the list shows the workspaces of everyone.
- After `import-job` the list is long, and this drive asks for two at a time. It takes longer then.
- To try it by hand, use a new key every time. An old key gives you the old answer.
