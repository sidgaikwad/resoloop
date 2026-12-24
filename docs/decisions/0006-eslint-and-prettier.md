# 6. ESLint for mistakes, Prettier for layout

Decided on 24 December 2026.

**What:** ESLint finds mistakes, and Prettier lays out the code.

**Why:** ESLint can use our types to find a forgotten `await`, which is how a post would
silently never go out. It also checks which folder may import which, and Next.js brings its own
rules for it.

**What we said no to:** Biome and Oxlint. They are faster, but our checks take seconds, and we
would have to replace the rules Next.js gives us.

**What it costs:** two tools instead of one, and TypeScript 6 stays installed for ESLint.

**Look again when:** checking the code rules takes more than a minute.
