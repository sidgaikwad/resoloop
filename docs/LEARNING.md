# What I learned

Close the code, then answer in your own words. If you cannot, open it again: it is not finished.
To see each of these work first, take [the tour](tour.md).
Four ideas are written down in simple words in [the notes](notes.md).
Only the owner writes the answers here.

## Settings: `packages/env`

Why does the app stop when a setting is wrong, instead of carrying on?

_Not answered yet._

## Results: `packages/core/src/result.ts`

Why do we return "it failed, because" instead of throwing an error?

_Not answered yet._

## The database: `packages/db`

What is a migration, and why do we never edit an old one?

_Not answered yet._

## Connections: `packages/db/src/client.ts`

What is a pool, and what would go wrong without one?

_Not answered yet._

## The page that explains the API: `apps/api/src/plugins/docs.ts`

Nobody writes the page at `/docs` by hand. Where does it come from?

_Not answered yet._

## The check at the door: `packages/validators`

Why is what you send checked before any of our own code runs?

_Not answered yet._

## A double click: `packages/idempotency`

How does the API know that a second request is the same click as the first?

_Not answered yet._

## The folder of a topic: `packages/workspaces`

Why may the API not read or write the `workspaces` table itself?

_Not answered yet._

## Lists: `packages/validators/src/page.ts`

Why does a list hand out a cursor, and not page numbers?

_Not answered yet._

## Copies: `apps/api/src/plugins/cache.ts`

What does `no-store` tell a browser, and why does every answer start with it?

_Not answered yet._

## The client: `packages/api-client`

What stops someone from changing a route and forgetting the website?

_Not answered yet._

## What may pass: `apps/api/src/plugins/allow-lists.ts`

Why do we list what may go out, and not what must stay in?

_Not answered yet._

## Long work: `packages/jobs`

The API dies in the middle of a job. Why is no item lost, and none done twice?

_Not answered yet._

## Versions: `apps/api/src/plugins/versions.ts`

Why is a renamed field worse than an error, and what does `/v1` do about it?

_Not answered yet._

## One thread: `apps/api/src/plugins/blocked.ts`

Ana's request takes 3 seconds. When does Ben notice, and when does he not?

_Not answered yet._

## Big files: `packages/labs/src/streams.ts`

Both use small pieces. Why does one need 380 MB of memory, and the other 118?

_Not answered yet._

## Stopping: `packages/labs/src/cancel.ts`

Someone closes the tab. When should our work stop, and when should it go on?

_Not answered yet._

## Heavy work: `packages/labs/src/crash.ts`

Why does FFmpeg get a program of its own, and not a thread inside the API?

_Not answered yet._

## Memory: `packages/labs/src/leak.ts`

JavaScript cleans up by itself. Why were all 1,000 pictures still there?

_Not answered yet._

## Connections: `packages/db/src/client.ts`

Why do 50 connections not give 1,000 people their page much sooner than 10?

_Not answered yet._

## PgBouncer: `packages/labs/src/bouncer.ts`

Person 42 said who they are. Why did they get someone else's posts, and what does `begin` change?

_Not answered yet._

## Pretend data: `packages/db/src/pretend.ts`

A test says "post 17 is the best". Why would it fail with `Math.random()`, although our code is right?

_Not answered yet._

## Who may do what: `packages/db/src/schema/memberships.ts`

Ben is in two workspaces. Why is his role not a column in the table of people?

_Not answered yet._

## Connected accounts: `packages/db/src/schema/social-accounts.ts`

Acme changes its Instagram name. Why do we still find its 90 days of numbers?

_Not answered yet._

## Videos and pictures: `packages/db/src/schema/media-assets.ts`

An upload breaks at 80%. Why is it good that its row was written before it started?

_Not answered yet._

## Posts: `packages/db/src/schema/posts.ts`

Two of three variants are posted. Why is "partly posted" not a column in `posts`?

_Not answered yet._

## Counts: `packages/db/src/schema/metric-snapshots.ts`

Post 1 has more views than post 90. How do we know that post 90 worked better?

_Not answered yet._

## Suggestions: `packages/db/src/schema/suggestion-evidence.ts`

The app says "your launch posts do better". Why do we save which posts, and not only the sentence?

_Not answered yet._

## New views: `packages/analytics/src/domain/growth.ts`

Nobody looked at a post for one day. Why do we still know all of its views, and what do we not know anymore?

_Not answered yet._

## No number: `packages/db/src/schema/metric-snapshots.ts`

Instagram answers without a number. Why do we save an empty row, and not a 0? And why not simply no row?

_Not answered yet._

## A corrected day: `packages/analytics/src/domain/days.ts`

YouTube said 650, and two days later 699. Why do we keep the 650? And what goes wrong when somebody adds up all
the rows?

_Not answered yet._
