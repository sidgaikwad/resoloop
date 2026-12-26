import type { JobId } from "@resoloop/core/ids";
import { jobsOn } from "@resoloop/jobs";
import { jobAddressSchema, jobSchema } from "@resoloop/validators/job";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { makeProblem, problemAnswer, sendProblem } from "../problems.ts";

// Work that is too long to wait for is answered with a job. This is where you ask
// how far it is, whatever kind of work it was.
export async function jobRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/jobs/:id",
    {
      schema: {
        summary: "See how far a job is",
        description:
          "Ask again until status is finished or failed. Once a second is often enough.",
        params: jobAddressSchema,
        response: { 200: jobSchema, 400: problemAnswer, 404: problemAnswer },
      },
    },
    async (request, reply) => {
      const job = await jobsOn(app.db).find(request.params.id as JobId);

      if (!job) {
        const detail = "There is no job with this id.";
        return sendProblem(reply, makeProblem("not-found", { detail }));
      }
      return job;
    },
  );
}
