import { setTimeout } from "node:timers/promises";
import { type Ready, readySchema } from "@resoloop/validators/api";
import type { FastifyInstance } from "fastify";
import { makeProblem, problemAnswer, sendProblem } from "../problems.ts";

// "Can I do real work?" The database must answer too, and /health does not ask it.
//
// A real server uses both. When /health fails, it restarts us.
// When only /ready fails, it sends us no visitors until it works again,
// because starting us again would not bring the database back.
export async function readyRoutes(app: FastifyInstance) {
  app.get(
    "/ready",
    {
      schema: {
        summary: "Can the API do real work?",
        response: { 200: readySchema, 503: problemAnswer },
      },
    },
    async (request, reply) => {
      try {
        // The smallest question there is. We only want to know if anyone answers.
        await Promise.race([app.db.execute("select 1"), giveUp(2000)]);
        return { status: "ready" } satisfies Ready;
      } catch (error) {
        request.log.warn(error, "The database does not answer");
        return sendProblem(reply, makeProblem("not-ready"));
      }
    },
  );
}

// Whoever asks this address does not wait long, so we answer "no" before they leave.
async function giveUp(after: number) {
  await setTimeout(after, undefined, { ref: false });
  throw new Error(`No answer after ${after} milliseconds`);
}
