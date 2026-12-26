# 11. Every address starts with a version, and an old one gets six months

Decided on 26 December 2026. The owner chose the six months.

**What:** what an app asks for starts with a version, such as `/v1/workspaces`. Inside a version
we only add. A change that could break someone's app goes into a new version next to the old
one. When a version has to go, we say so at least six months before.

**Why:** other people's apps will read our answers, and we cannot repair them. We tried what
happens to an app that says hello with the `name` of a workspace:

| What we do                                       | What the app says  |
| ------------------------------------------------ | ------------------ |
| Nothing yet                                      | `Hello Acme!`      |
| Rename `name` to `title`, without a version      | `Hello undefined!` |
| Rename it in `/v2`, while the app asks for `/v1` | `Hello Acme!`      |

The second line is the dangerous one. Nothing fails and no error is logged. The app is just
wrong, and its users see it first.

**What may change inside a version:**

| Fine                                    | Needs a new version                                     |
| --------------------------------------- | ------------------------------------------------------- |
| A new address                           | Taking an address away                                  |
| A new field in an answer                | Renaming a field, taking one away, or changing its kind |
| A new field you may send                | A new field you must send                               |
| A looser rule, such as a longer name    | A stricter rule, such as a shorter name                 |
| Other words in the `title` of a problem | Another `type` for the same problem                     |

A new value in a list we already had is in between, such as a job that can now be `cancelled`. An
app that only knows the old values may not know what to do. We added that one while nobody
outside used `/v1`. Next time, treat it as a change that needs a new version.

**How it works here:**

- `addVersion` in `apps/api/src/plugins/versions.ts` puts a group of routes under `/v1`.
- When a version ends, we give it two days: when we said so, and when it stops. From then on
  every answer carries them, in two headers with standard names, `Deprecation` (RFC 9745) and
  `Sunset` (RFC 8594). The page at `/docs` crosses its addresses out.
- The promise is in the code too. If the two days are less than six months apart, the API does
  not start.
- A test fails when a new route has no version.
- `/health` and `/ready` have none. Servers and monitors ask them, not apps.

**What we said no to:**

- **The version in a header.** It keeps addresses clean, but nobody sees it. An address you can
  open in a browser and paste into a message is easier for everyone.
- **A date as the version**, such as `2026-12-26`. Stripe does this well, with a lot of code that
  turns new answers into old ones. That is too much for us now.
- **No version until we need one.** Adding it later would itself break every address.
- **Twelve months.** Safer for big customers, but we would look after two versions for a year.
  Six can become twelve later. Twelve cannot become six.

**What it costs:**

- While two versions live, we fix a mistake in both.
- The old one keeps answering until we take it out of the code. The days are a promise about the
  earliest moment, not a switch.

**Look again when:** a customer needs more than six months, or we need `/v2` for the first time.
