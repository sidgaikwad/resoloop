# Branches, commits and releases

## Branches

- `main` always works. Every check passes on it.
- One branch is for one piece of work, and lives for a few days, not weeks. The longer it lives,
  the harder it is to join with `main`.
- The name says what it is for, such as `add-google-login`.

## Commits

- One commit does one thing.
- The message starts with a verb and says what the change does.
  Good: `Refuse a route that does not say what it sends back`. Not good: `fix docs`.

Those messages become the release notes, so write them for someone who was not there.

## Releases

There are none yet. The first one comes when someone other than us can use Resoloop.

1. Give the commit on `main` a version, such as `git tag v0.2.0`.
2. List what changed since the version before it:

   ```bash
   git log --reverse --format="- %s" v0.1.0..v0.2.0
   ```

3. Keep the lines a customer would notice, and put them in the release on GitHub.
