import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";

// A browser, or a server between us and the browser, may keep a copy of an answer
// and show it again later without asking us. That copy is called a cache.
// It is fast, but it can show old numbers, or one person's data to the next person.
//
// If we say nothing, each of them guesses. So every answer starts with a clear
// "do not keep this", which is spelled no-store. A route that knows better changes it.
export function addCacheRule(app: FastifyInstance) {
  app.addHook("onRequest", async (_request, reply) => {
    reply.header("cache-control", "no-store");
  });
}

// For a group of routes whose answers rarely change, such as the docs page.
// The browser may keep a copy, but before every use it must ask us: "is mine still right?"
// If it is, we answer 304, which means "no change", and send nothing more.
//
// The words are confusing. "no-cache" does not mean "do not keep". It means
// "keep it, but ask first". "private" means only the person's own browser may keep it,
// not a server in between.
export function letBrowsersKeep(routes: FastifyInstance) {
  routes.addHook("onSend", async (request, reply, payload) => {
    // Only for a read that worked. By now Fastify has turned the answer into text.
    if (request.method !== "GET" || reply.statusCode !== 200) return payload;
    if (typeof payload !== "string") return payload;

    // A fingerprint of the answer. The same answer always has the same one,
    // and the smallest change gives a different one. Its header is called ETag.
    const hash = createHash("sha256").update(payload).digest("base64url");
    const fingerprint = `"${hash}"`;
    reply.header("cache-control", "private, no-cache");
    reply.header("etag", fingerprint);

    // The browser sends the fingerprint of its copy. Something in between may have
    // put W/ in front of it, so we look inside instead of comparing the whole text.
    if (request.headers["if-none-match"]?.includes(fingerprint)) {
      reply.code(304);
      return null;
    }
    return payload;
  });
}
