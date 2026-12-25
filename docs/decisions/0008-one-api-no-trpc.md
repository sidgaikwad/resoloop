# 8. One API for everyone, and no tRPC

Decided on 25 December 2026.

**What:** the website talks to the API the same way everything else will: plain HTTP routes,
described in one file in a standard format called OpenAPI. The website will not write its calls
by hand. It will use a client that is made from that file.

**Why:**

- There is one API to build, test, protect and explain. With tRPC next to it, every new thing
  is built twice, or the two slowly stop matching.
- Things outside our website will need the API too: a phone app, other tools, AI helpers that
  make drafts. They cannot easily use tRPC. All of them can read an OpenAPI file.
- What we built so far lives in HTTP itself: the `Idempotency-Key` header, the status numbers,
  problem details, the caching headers. tRPC hides these, or has its own shapes for them.
- A client made from the OpenAPI file catches the same mistakes tRPC catches. We tried it.
- tRPC needs the website to import a type from the API's own code. Our rule says the website
  may only use `core` and `validators`.

**What we tried:** the same "make a workspace" call, written three ways, with the same mistakes
in each. A mistake is caught when the type check refuses it, before anything runs.

| Mistake                          | By hand, as today | tRPC            | Client from the OpenAPI file |
| -------------------------------- | ----------------- | --------------- | ---------------------------- |
| A wrong path                     | Not caught        | Caught          | Caught                       |
| A wrong field in what we send    | Cannot send yet   | Caught          | Caught                       |
| Reading a field the answer lacks | Sometimes         | Caught          | Caught                       |
| Forgetting the `Idempotency-Key` | Cannot send yet   | No place for it | Caught                       |

"Sometimes" means this: today you pick the shape of the answer by hand. Pick the right one and
the mistake is caught. Pick the shape of another route and the type check still passes.

Then we looked at what travels:

- tRPC answered a new workspace with 200 and its own wrapping, `{"result":{"data":...}}`. An
  empty name gave an error in tRPC's own shape, not our problem details. Its routes would
  not appear at `/docs` either, because tRPC writes no OpenAPI file.
- The client from the OpenAPI file called the real API. One workspace was saved, a repeat with
  the same key gave the same id, and an empty name came back as problem details with the field
  named, all with types.

This was a throwaway test with tRPC 11.37, openapi-typescript 7.13 and openapi-fetch 0.17. None
of it is in the repository.

**What we said no to:**

- tRPC for the website and OpenAPI for everyone else. It is common advice, and it means two
  APIs for a team of one.
- Only tRPC. Nothing but our own website could use the API.
- Writing calls by hand, as `askApi` does today. A wrong path only shows when the page runs.
- A library that makes both from one description, such as oRPC. It is one more tool to learn,
  and our routes already make the OpenAPI file.

**What it costs:**

- One more step. When a route changes, the client must be made again, and a check must fail
  when somebody forgets.
- Types are a little less exact than with tRPC. An id arrives as plain text, so labels like
  `WorkspaceId` are lost on the way.
- A call takes more words than with tRPC.

**Look again when:** making the client again slows us down every day, or the website needs
many small calls that nothing else will ever use.
