import {
  newWorkspaceSchema,
  workspaceSchema,
} from "@resoloop/validators/workspace";
import { workspacesOn } from "@resoloop/workspaces";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { problemAnswer } from "../problems.ts";

// A route does the web part only: check what came in, ask the folder of that topic
// to do the work, and say how it went. It knows nothing about tables.
export async function workspaceRoutes(app: FastifyInstance) {
  const workspaces = workspacesOn(app.db);

  // With this, TypeScript knows what is in request.body from the rule on "body".
  app.withTypeProvider<ZodTypeProvider>().post(
    "/workspaces",
    {
      schema: {
        summary: "Make a workspace",
        // Fastify checks this first. If it fails, the code below never runs.
        body: newWorkspaceSchema,
        response: { 201: workspaceSchema, 400: problemAnswer },
      },
    },
    async (request, reply) => {
      const workspace = await workspaces.create(request.body);

      // 201 means "made", where 200 only means "fine".
      return reply.code(201).send(workspace);
    },
  );
}
