# 15. An account is known by its number, not its name

Decided on 27 December 2026.

**What:** `social_accounts` has one row for each Instagram, YouTube or X account that a workspace
connected. We find a row again by what the platform itself calls the account, `platform_user_id`. The
name with the `@` is saved too, but only to show it.

**Why:** a name can change any day. Acme connects `@acme`, and we count its views for 90 days. Then it
is called `@acme.app`. If we looked for the name, we would find nothing and make a second account, and
the first 90 days would be missing on its results page.

It could be worse. Somebody else can take the free name `@acme`. Then their numbers would be added to
Acme's.

**Saved as text, not as a number:** JavaScript cannot hold every number this long. It turns
17841405822304915 into 17841405822304916, without an error. And YouTube uses letters too.

**The same account in two workspaces is allowed,** and each one gets a row of its own. An agency and
its client may both connect it. If we refused the second one, we would tell a stranger that somebody
else already uses Resoloop for that account. And somebody who left Acme, and connected it in a
workspace of their own, could lock Acme out.

**Three states:**

| Status               | What it means                          |
| -------------------- | -------------------------------------- |
| `healthy`            | We can ask for numbers and post        |
| `needs_reconnect`    | Our key is too old, or was refused     |
| `permission_removed` | The owner took it back on the platform |

"Expires soon" is not one of them. It follows from the date on the key, so we work it out when we need
it, and it can never be out of date.

**A workspace with an account cannot be deleted.** We have to disconnect it at the platform first.
Otherwise Instagram would go on trusting a key that nobody looks after.

**What is not in this table:** the key that lets us post. It gets a table of its own, `credential`.

**Look again when:** many accounts are really connected in two workspaces. Then we ask the platform for
the same numbers twice, and it allows only so many questions an hour.
