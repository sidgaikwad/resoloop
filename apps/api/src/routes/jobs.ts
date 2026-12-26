import type { JobId } from "@resoloop/core/ids";
import { jobsOn } from "@resoloop/jobs";
import { jobAddressSchema, jobSchema } from "@resoloop/validators/job";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { makeProblem, problemAnswer, sendProblem } from "../problems.ts";

// Work that is too long to wait for is answered with a job. This is where you ask
// how far it is, and where you stop it, whatever kind of work it was.
export async function jobRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/jobs/:id",
    {
      schema: {
        summary: "See how far a job is",
        description:
          "Ask again until status is finished, failed or cancelled. " +
          "Once a second is often enough.",
        params: jobAddressSchema,
        response: { 200: jobSchema, 400: problemAnswer, 404: problemAnswer },
      },
    },
    async (request, reply) => {
      const job = await jobsOn(app.db).find(request.params.id as JobId);
      return job ?? sendProblem(reply, noSuchJob());
    },
  );

  // Someone has to ask for this. Closing the page does not stop a job, because the
  // person may just want to come back later and find it done.
  app.withTypeProvider<ZodTypeProvider>().post(
    "/jobs/:id/cancel",
    {
      schema: {
        summary: "Stop a job",
        description:
          "What is done already stays. Look at status in the answer: it is cancelled, " +
          "or still finished or failed when the job was over before you asked.",
        params: jobAddressSchema,
        response: { 200: jobSchema, 400: problemAnswer, 404: problemAnswer },
      },
    },
    // This needs no Idempotency-Key. Stopping twice is the same as stopping once.
    async (request, reply) => {
      const job = await jobsOn(app.db).cancel(request.params.id as JobId);
      return job ?? sendProblem(reply, noSuchJob());
    },
  );
}

const noSuchJob = () =>
  makeProblem("not-found", { detail: "There is no job with this id." });
