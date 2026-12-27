# 16. A file has a row before it arrives

Decided on 27 December 2026.

**What:** a video or a picture is kept in the file storage. Postgres has one small row for it, in
`media_assets`, with its place and what we know about it. We write that row **before** the upload
starts.

**Why:** a big upload is sent in pieces, and it can break halfway. We tried it on a throwaway RustFS,
with an upload of five pieces that stopped after the fourth:

| We ask the storage            | It says       |
| ----------------------------- | ------------- |
| How much space is used?       | 24 MB         |
| Which files are there?        | None          |
| Give me the file              | 404 not found |
| Which uploads never finished? | One           |

So there were 24 MB that we would pay for, and the normal list did not show them. With a row that says
"uploading" since yesterday, we know which file it is, whose it is, and that we can delete it.

**The four states:**

| Status       | What it means                                |
| ------------ | -------------------------------------------- |
| `uploading`  | Not all of it has arrived                    |
| `processing` | It has arrived, and we look what is inside   |
| `ready`      | We know everything about it, and may post it |
| `failed`     | It broke on the way, or it is no real video  |

**"Ready" is a promise.** Postgres refuses it when the size, the shape, the codec, the fingerprint or,
for a video, the length is missing. So the code that posts does not have to check that again.

**We never believe the browser.** The name, the type and the size it tells us can be wrong. What is in
the row comes from looking inside the file ourselves, at 8.2.

**What we said no to:**

- **The file inside Postgres.** Every backup and every copy of the database would carry all the videos.
- **The name of the file as its place.** Two people may both upload `video.mp4`. We make up the place
  ourselves, and it starts with the id of the workspace.

**To look at when we build uploads (8.1):** when we deleted the pieces, RustFS said yes at once, but moved
them to a bin of its own. After 40 seconds, the space was still not free.
