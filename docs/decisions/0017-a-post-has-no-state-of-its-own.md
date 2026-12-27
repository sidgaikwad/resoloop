# 17. A post has no state of its own

Decided on 27 December 2026.

**What:** `posts` has one row for each idea. `post_variants` has one row for each account the idea goes
to, with its own text and its own state. "Partly posted" is not saved anywhere. We work it out from the
variants when somebody asks.

**Why each variant has its own state:** Ana sends "We launched our app today" to Instagram, YouTube and
X, and X fails. She tries again, and we send only X. With one state for all three, we would not know
that Instagram and YouTube worked, and could post there twice.

**Why the post has none:** a saved word is a copy, and a copy can be wrong. We tried it with 1,000
posts, where the three variants finished in the same moment. Each one wrote down its own state, looked at
all three, and saved the word for the post. Two were posted and one failed, so the word had to be "partly
posted":

| How                                    | Right | Wrong |
| -------------------------------------- | ----- | ----- |
| Saved with the post                    | 0     | 1,000 |
| Saved, but each variant waits its turn | 1,000 | 0     |
| Worked out from the variants           | 1,000 | 0     |

The wrong ones all said "posting", and nothing would ever have changed that. Until a transaction is
finished, nobody else can see what it wrote. So each of the three saw itself as done, and the other two
as still busy.

Three uploads seldom finish in the same moment. But then it happens to one customer, and we cannot
repeat it.

**Waiting their turn works too.** Each variant locks the row of the post first. We said no, because every
piece of code that ever changes a variant would have to remember the lock.

**What it costs:** with 10,000 posts and 30,000 variants, on the computer of the owner:

| Question                              | Saved  | Worked out |
| ------------------------------------- | ------ | ---------- |
| The newest 50 posts, with their state | 0.2 ms | 0.4 ms     |
| Only the posts that are partly posted | 0.2 ms | 4.5 ms     |

**The four states of a variant:**

| Status    | What it means                                        |
| --------- | ---------------------------------------------------- |
| `draft`   | Somebody still writes it                             |
| `posting` | We are sending it                                    |
| `posted`  | People can see it, and we know its id and the moment |
| `failed`  | It did not work, and we may try again                |

**Never on the account of somebody else.** A variant also has the id of its workspace. Postgres compares
it with the workspace of the post, of the account and of the video, and refuses the row when one of them
is another. So a mistake in our code cannot post for the wrong customer.

**Look again when:** a workspace has so many posts that "only the partly posted ones" takes longer than
100 ms.
