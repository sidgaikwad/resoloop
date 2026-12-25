import { setTimeout } from "node:timers/promises";
import type { FastifyInstance } from "fastify";
import { makeProblem, sendProblem } from "../problems.ts";

// Stopping well means three things:
//   1. Everyone who already asked gets a whole answer.
//   2. Then we hang up. Browsers keep their connection open to ask the next question
//      faster, and without this we would wait up to 72 seconds for them to leave.
//   3. We never wait longer than 8 seconds. Docker ends a program that needs more than 10,
//      and then nothing gets closed properly.
export function addCleanStop(
  app: FastifyInstance,
  { longestWait = 8000 } = {},
) {
  const unfinished = new Set<Promise<void>>();
  let stopping = false;

  // Remember every answer until the last byte has left, or the visitor has.
  app.addHook("onRequest", async (_request, reply) => {
    const { promise, resolve } = Promise.withResolvers<void>();
    unfinished.add(promise);
    reply.raw.once("close", () => {
      unfinished.delete(promise);
      resolve();
    });

    // A browser that is still connected can ask for more while we are leaving.
    if (stopping) return sendProblem(reply, makeProblem("stopping"));
  });

  // Runs first when the API stops. From here on, new visitors are refused.
  app.addHook("preClose", async () => {
    stopping = true;
    await Promise.race([
      Promise.all(unfinished),
      setTimeout(longestWait, undefined, { ref: false }),
    ]);
    app.server.closeAllConnections();
  });
}
