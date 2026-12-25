import { doOnce } from "@resoloop/idempotency";
import { onceHeadersSchema } from "@resoloop/validators/api";
import {
  newWorkspaceSchema,
  workspaceSchema,
} from "@resoloop/validators/workspace";
import { workspacesOn } from "@resoloop/workspaces";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { makeProblem, problemAnswer, sendProblem } from "../problems.ts";

// A route does the web part only: check what came in, ask the folder of that topic
// to do the work, and say how it went. It knows nothing about tables.
export async function workspaceRoutes(app: FastifyInstance) {
  // With this, TypeScript knows what is in request.body from the rule on "body".
  app.withTypeProvider<ZodTypeProvider>().post(
    "/workspaces",
    {
      schema: {
        summary: "Make a workspace",
        // Fastify checks these first. If one fails, the code below never runs.
        headers: onceHeadersSchema,
        body: newWorkspaceSchema,
        response: {
          201: workspaceSchema,
          400: problemAnswer,
          422: problemAnswer,
        },
      },
    },
    async (request, reply) => {
      const key = request.headers["idempotency-key"];
      const asked = { what: "make a workspace", body: request.body };

      // A click that arrives twice makes one workspace. See doOnce for how.
      const result = await doOnce(app.db, key, asked, (db) =>
        workspacesOn(db).create(request.body),
      );

      if (!result.ok) return sendProblem(reply, makeProblem("key-reused"));

      // Tell the caller when this is the answer from an earlier try.
      if (result.value.repeated) reply.header("idempotent-replayed", "true");
      // 201 means "made", where 200 only means "fine".
      return reply.code(201).send(result.value.answer);
    },
  );
}
