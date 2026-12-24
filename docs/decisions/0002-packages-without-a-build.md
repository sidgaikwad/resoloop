# 2. Packages without a build step

Decided on 24 December 2026.

**What:** packages share their TypeScript files directly. Node.js 24 runs them as they are.

**Why:** you change a file and see the result at once. There are no built copies to keep up to
date, and errors point at the line you wrote.

**What we said no to:** building every package with a tool such as `tsdown`. Projects that
publish their packages need that. We do not publish ours.

**What it costs:** we may only use the parts of TypeScript that Node.js can remove, so no
`enum`. Imports must end in `.ts`. Node.js also refuses to run `.ts` files from inside
`node_modules`, so how we copy the API to a server needs care.

**Look again when:** we put the API on a real server.
