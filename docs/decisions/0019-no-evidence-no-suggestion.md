# 19. No evidence, no suggestion

Decided on 28 December 2026.

**What:** `suggestions` has one row for each thing we told somebody to do, and why. `suggestion_evidence`
has one row for each post it is based on. Postgres refuses a suggestion without at least one.

**Why:** on Monday the app tells Ana: "Post about your launch again. Your launch posts do better than your
normal ones." The rows behind it say which posts, and their counts are saved already:

| Post                     | Views after its first day |
| ------------------------ | ------------------------- |
| Post 1                   | 1,944                     |
| Post 90                  | 2,260                     |
| The middle one of all 90 | 262                       |

So Ana can check it, and so can we. An AI model will write these sentences later, and it can name a post
that does not exist. We tried it with 1,000 suggestions, and 50 of them named such a post:

| What we save            | Wrong ones saved | Wrong ones refused |
| ----------------------- | ---------------- | ------------------ |
| Only the sentence       | 50               | 0                  |
| Also a link to the post | 0                | 50                 |

**What this does not catch:** a real post that does not fit the sentence. Postgres knows that post 17
exists, and not whether it was about the launch. Our own code has to pick the posts, and the AI model only
writes the words.

**The rule waits until the transaction ends.** The evidence points to the suggestion, so the suggestion has
to be saved first. For a moment it has no evidence, and that is fine. At the end Postgres looks, and undoes
both when there is none.

**The numbers are not copied.** A count is [never changed](0018-a-count-is-never-changed.md) and knows its
time. So we can look up what a post had on the day of the suggestion.

**The answer is saved, although a post has [no state](0017-a-post-has-no-state-of-its-own.md).** "Partly
posted" follows from other rows. A yes or a no follows from nothing: a person said it.

| Status     | What it means                             |
| ---------- | ----------------------------------------- |
| `open`     | Nobody answered yet                       |
| `accepted` | They want to make it                      |
| `rejected` | They do not, and `reject_reason` says why |

**There is no "changed".** When Ana says yes and uses other words, those are in her post. Our words stay in
the suggestion, so we can compare the two.

**A post knows its suggestion.** `posts` has a `suggestion_id`. It is empty when the idea was her own. From
there we find the variants and their views. So in four weeks we can ask whether our suggestions did better
than her own ideas.

**How sure we are** is one of three words: low, medium or high. A number such as 87% looks exact, and nobody
could say where it comes from.

**Look again when:**

- We suggest something because of posts from other people. Those are not in `post_variants`.
- We delete numbers from YouTube after 30 days, as its rules ask. Then an old suggestion still says which
  posts, but not how many views they had.
