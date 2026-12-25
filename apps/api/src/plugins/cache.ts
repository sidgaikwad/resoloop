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
