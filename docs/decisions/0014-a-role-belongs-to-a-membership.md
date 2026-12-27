# 14. A role belongs to a membership

Decided on 27 December 2026.

**What:** three tables. `people` says who somebody is, `workspaces` says which startup or creator it
is, and `memberships` has one row for each person in each workspace, with their role there.

```mermaid
erDiagram
  people ||--o{ memberships : "is in"
  workspaces ||--o{ memberships : "has"
  people {
    uuid id
    text name
  }
  memberships {
    uuid person_id
    uuid workspace_id
    text role
  }
  workspaces {
    uuid id
    text name
  }
```

**Why:** Ben is an editor at Acme, and the owner of a workspace of his own. A `role` next to his name
has place for only one of the two. If it said "owner", he could also delete Acme's posts.

**The bill goes to the workspace,** not to a person. Acme has three people and gets one bill. When Ana
leaves, the posts, the numbers and the bill stay with Acme.

**Four roles, for now:**

| Role     | May                            |
| -------- | ------------------------------ |
| owner    | Everything, also the bill      |
| editor   | Write posts                    |
| approver | Say yes before a post goes out |
| viewer   | Only look                      |

Nothing checks them yet. That needs login first, so we know who is asking.

**What the database itself refuses:**

- The same person twice in one workspace. Otherwise somebody could be an editor and a viewer at once.
- A role that is not one of the four.
- Deleting a person who is still in a workspace. They could be its only owner.

When a workspace is deleted, its memberships go too, and the people stay.

**What we said no to:**

- **A new account for each workspace.** Then Ben has to log out of Acme to see his own posts.
- **An email in `people`, today.** Nothing reads it before login exists, and we do not keep personal
  data that nobody uses.

**Look again when:** four roles are not enough, for example when an editor may post to Instagram, but
not to YouTube.
