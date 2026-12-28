# 20. New views are worked out, and never saved

Decided on 28 December 2026.

**What:** we save only the total that the platform tells us. What is new since the last look is worked out
when somebody asks: this total minus the one before. `packages/analytics` does that.

**Why:** some looks will be missed. Our program is off, or Instagram does not answer. This is post 1, and
nobody looked on 30 September:

| We looked on | Total, as we save it | Worked out: new | If we had saved only the new ones |
| ------------ | -------------------- | --------------- | --------------------------------- |
| 29 September | 1,944                |                 | 1,944                             |
| 30 September | missed               |                 | missed                            |
| 1 October    | 3,809                | 1,865           | 699                               |

The next total brings back what we missed, because the 1,166 views of that day are in it. With only the
new ones saved, they are gone.

We tried it with all 90 pretend posts. 196 of the 4,095 looks were missing:

| What we save       | Views we know about | Views that are lost |
| ------------------ | ------------------- | ------------------- |
| The totals         | 129,795             | 0                   |
| Only the new views | 123,373             | 6,422               |

In this test nobody missed the last look at a post. If we miss that one, both ways are behind until the
next look.

**What a total cannot tell:** how many views came on which day. We know that 1,865 came in two days. So
each step says from when to when, and we do not split it in half: that would be a guess that looks like a
number.

**A step can be below zero.** Somebody takes a like back, or the platform takes fake views away. If we
wrote 0 there, the steps would not add up to the total anymore.

**The first look gives no step.** Nothing is before it. When a customer connects an account, their old
posts may have 50,000 views already, and those did not come today.

**It is not saved anywhere.** A saved copy could disagree with the totals, the same way
[a saved state did](0017-a-post-has-no-state-of-its-own.md).

**Look again when:** a chart has to go through so many counts that people wait for it. Then we also keep
one row for each day, made from the totals.
