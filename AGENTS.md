# Rules for AI helpers

The owner is building Resoloop to learn how backends and servers work, and to turn it into a
company. Help with both: working code, and an explanation of why it is written that way.

## Who writes the code

For now, the owner has asked AI helpers to write all of it.

Later, the owner plans to write the core parts by hand. AI helpers may then explain them, ask
questions, review them and add tests, but not write them. The core parts are:

- connecting to Instagram, YouTube and X, and renewing their keys
- publishing and scheduling posts
- collecting numbers and scoring posts
- choosing what to suggest next
- the video timeline, playback and export

If you are not sure which of the two applies today, ask.

## How to work

1. Say what a new folder is for before you add it.
2. Write one file at a time and explain it in plain words.
3. Give each file and each change its own commit. Say what it does in the message.
4. Run `pnpm check` and go through [the checklist](docs/review-checklist.md) before you say
   something is done.
5. Do not push, open a pull request or publish anything unless the owner asks.

## Rules the code follows

- The code is TypeScript. See [why](docs/decisions/0001-typescript-everywhere.md).
- A folder may import only the folders listed for it in `packages/eslint-config/index.js`.
- Import another folder by its name, such as `@resoloop/core/ids`, never by its path.
- Only `packages/env` reads `process.env`. The website is the one exception.
- Code that needs the time asks a `Clock` from `@resoloop/core/clock`, so tests can control it.
- When something can fail in a way we expect, return a `Result` instead of throwing.
- Every API route says which shapes it takes and gives back, so it appears at `/docs`.
- Never edit a migration that is already on `main`. Add a new one.
- Never commit `.env`, a password or a key, and never print one in an error.
- Comments say why, in words a beginner understands.
