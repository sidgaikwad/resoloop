import { workspaces } from "@resoloop/db/schema/workspaces";
import { failureSchema } from "@resoloop/validators/api";
import {
  newWorkspaceSchema,
  workspaceSchema,
} from "@resoloop/validators/workspace";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

export async function workspaceRoutes(app: FastifyInstance) {
  // With this, TypeScript knows what is in request.body from the rule on "body".
  app.withTypeProvider<ZodTypeProvider>().post(
    "/workspaces",
    {
      schema: {
        summary: "Make a workspace",
        // Fastify checks this first. If it fails, the code below never runs.
        body: newWorkspaceSchema,
        response: { 201: workspaceSchema, 400: failureSchema },
      },
    },
    async (request, reply) => {
      const [workspace] = await app.db
        .insert(workspaces)
        .values({ name: request.body.name })
        .returning({ id: workspaces.id, name: workspaces.name });

      // Saving one row always gives one row back, but TypeScript cannot know that.
      if (!workspace) throw new Error("The new workspace did not come back.");

      // 201 means "made", where 200 only means "fine".
      return reply.code(201).send(workspace);
    },
  );
}
