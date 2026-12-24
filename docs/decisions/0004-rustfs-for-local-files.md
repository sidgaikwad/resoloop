# 4. RustFS for files on our own computers

Decided on 24 December 2026.

**What:** while we work, videos and images are kept by RustFS. It copies the way Amazon S3
works, so the same code will work with a real storage company.

**Why:** we tried what the app needs: signed upload links, uploading a big file in parts,
playing part of a video, and letting only our website upload. All of it worked.

**What we said no to:** MinIO, the usual choice, because its open-source project was archived
in 2026.

**What it costs:** RustFS 1.0 is only a few months old. Also, the AWS library must be told
`requestChecksumCalculation: "WHEN_REQUIRED"`, or signed links for uploading in parts fail.

**Look again when:** we choose the real storage company. This choice is only for our computers.
