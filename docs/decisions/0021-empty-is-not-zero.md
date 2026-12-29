# 21. Empty is not zero

Decided on 29 December 2026.

**What:** when a platform answers without a number, `metric_snapshots` gets a row with an empty value
(`null`). It never gets a 0. Whoever works out what is new skips the empty ones.

**Why:** 0 and "no number" say two different things. 0 means "nobody saw it", and a new post can really have
0 views. No number means "we do not know". Instagram
[gives an empty answer instead of a 0](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights)
when a number does not exist, or is not there right now. This is post 1, and we act as if that happened on
3 October:

| We looked on | We save 0 | New    | We save it empty | New |
| ------------ | --------- | ------ | ---------------- | --- |
| 2 October    | 4,229     | 420    | 4,229            | 420 |
| 3 October    | 0         | -4,229 | empty            |     |
| 4 October    | 4,632     | 4,632  | 4,632            | 403 |

With the 0, all views go away and come back as new ones. We would tell Ana that 4 October was a great day.
Really 403 views came, in two days.

We tried it with all 90 pretend posts. 97 answers had no number, and on 95 other days we did not ask at all:

| What we save when there is no number                      | 0      | No row | An empty row |
| --------------------------------------------------------- | ------ | ------ | ------------ |
| Of the 20 best days, how many are not true?               | 17     | 0      | 0            |
| The best day says (3,390 is right)                        | 14,123 | 3,390  | 3,390        |
| Days we know: "we asked, and there was no number"         | 0      | 0      | 97           |
| Days that look the same: did we not ask, or was it empty? | 0      | 192    | 0            |

**Why not simply no row?** The new views would be right too. But then nobody can say if our program was off,
or if the platform had nothing to say. The first one is ours to repair.

**JavaScript counts `null` as 0.** `4632 - null` is 4,632, so the mistake can come back when we read the
number. TypeScript refuses that line, and three tests fail. In SQL, `4632 - null` is empty, and `avg` and
`sum` skip the empty ones.

**An empty row stays empty.** When we ask again an hour later and get a number, that is a new row, as with
[every other count](0018-a-count-is-never-changed.md).

**No answer at all is something else.** When Instagram is down, we got no answer, so there is nothing to save
here. The job tries again.

**What this does not catch:** Postgres cannot know if somebody meant "nobody saw it" when they wrote 0. The
code that asks the platforms has to get that right, and it does not exist yet. What YouTube and X send when a
number is missing, we look up when we write it.

**Look again when:** one platform leaves out so many numbers that the empty rows take real space.
