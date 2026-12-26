# Notes: what we talked about

Short notes in simple words, to read again later. The questions are in
[What I learned](LEARNING.md). Try those first, with this page closed.

## 1. The allow-list: only what is on the list gets through

An allow-list is like a guest list at a door. It names the fields that may pass, and every
other field stays behind. There is one for what comes in, and one for what goes out.

**Example.** You send a name and `isAdmin: true`. Only the name is on the list, so `isAdmin`
is dropped. On the way out, the table has `id`, `name` and `created_at`, but the list names
only `id` and `name`, so those two are all you get.

**`z.object` and `z.looseObject`.** Both come from Zod, the library we write the lists with.
`z.object` drops every field that is not listed. `z.looseObject` lets them all through. We did
not make that rule, Zod did. When a loose list describes itself, it says "any other field:
anything".

**When the server starts.** Before the API takes any request, our own check reads the
description of every route. If it finds "anything", or a field going out that sounds like a
secret, it throws an error and the API does not start. So we see the mistake on our own
computer, and not after someone's Instagram key got out. The check is in
[`allow-lists.ts`](../apps/api/src/plugins/allow-lists.ts).

## 2. The idempotency key: the same click counts once

The key is a random id that the page sends along with a request. It tells the API "this is the
same request again" or "this is a new one". The API remembers each key with the answer it
gave. When the key comes again, it gives that answer again and does not do the work twice.

**Example.** You order two pizzas, and the internet drops. Did the order arrive? You do not
know, so you click again. The page sends the same key, and you get one order. Then you type
"two burgers". That is a new order, so the page makes a new key. If it sent the old key with
the burgers, the API would say no, with a `422`.

**Where we use it.** Where doing something twice is bad: paying, ordering, sending an email,
publishing a post. Opening a page or changing a name does not need one, because doing it twice
changes nothing.

**How long we keep a key.** About 24 hours is normal. That is longer than anyone keeps trying
again, and deleting old keys stops the table from growing for ever. We do not delete ours yet.
That is in [the list of shortcuts](debt.md).

**Write it once.** With a thousand forms, nobody should write this a thousand times. The
page's part goes into one shared function that every form uses. In React that is called a hook,
and we will write it with our first form. The API's part is shared already: it is `doOnce` in
[`packages/idempotency`](../packages/idempotency/src/index.ts).
