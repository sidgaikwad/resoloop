# 7. Scalar for the API's documentation

Decided on 24 December 2026.

**What:** the API describes itself at `/docs`, on a page made by Scalar.

**Why:** the page is made from the same Zod shapes the API uses to check its data, so it cannot
be out of date. You can also try each route from the page.

**What it costs:** every route must say which shapes it takes and gives back.

**Not decided yet:** a documentation website for customers. Fumadocs looks best, because it is
free and uses Next.js. We do not need one until there are customers.

**Look again when:** we put the API on a real server. The page must be hidden or behind a login.
