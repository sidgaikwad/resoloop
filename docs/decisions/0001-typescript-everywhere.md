# 1. TypeScript everywhere

Decided on 24 December 2026.

**What:** the website, the API and every package are written in TypeScript. The API uses Fastify.

**Why:**

- The website and the API share the same rules and shapes, so one change cannot break the other
  without a warning.
- There is one language, one way to test and one set of tools to learn.
- The API mostly waits for the database and for Instagram, YouTube and X. A faster language
  would wait just as long.

**What we said no to:** Rust and Go, because speed is not our problem. Python with FastAPI,
because every shared rule would be written twice.

**What it costs:** heavy calculating is slower than in Rust. Most tools for training AI models
are in Python.

**Look again when:** we have measured something slow that is our own calculating, not waiting.
Then we move only that part.
