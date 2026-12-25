import type { WorkspaceId } from "@resoloop/core/ids";
import { doOnce } from "@resoloop/idempotency";
import { onceHeadersSchema } from "@resoloop/validators/api";
import { pageOf, pageQuerySchema } from "@resoloop/validators/page";
import {
  newWorkspaceSchema,
  workspaceSchema,
} from "@resoloop/validators/workspace";
import { workspacesOn } from "@resoloop/workspaces";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { makeCursor, readCursor } from "../cursor.ts";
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

  // A list is never sent whole, because nobody knows how long it will get.
  // You get one page, and a cursor: a bookmark that brings you the next page.
  app.withTypeProvider<ZodTypeProvider>().get(
    "/workspaces",
    {
      schema: {
        summary: "List workspaces, the newest first",
        description:
          "Gives one page. To get the next one, send nextCursor back as cursor. " +
          "When nextCursor is null, you have seen them all.",
        querystring: pageQuerySchema,
        response: { 200: pageOf(workspaceSchema), 400: problemAnswer },
      },
    },
    async (request, reply) => {
      const { limit, cursor } = request.query;

      // Unwrap the bookmark. One that we did not make gets a clear "no".
      // So does an empty one: a caller whose loop forgot to stop after the last
      // page hears about it, where it would otherwise start again from the top.
      let after: WorkspaceId | null = null;
      if (cursor !== undefined) {
        const bookmark = readCursor<"workspace">(cursor);
        if (!bookmark.ok) {
          const message = "Send the nextCursor of the page before, unchanged.";
          const fields = [{ field: "cursor", message }];
          return sendProblem(reply, makeProblem("invalid-input", { fields }));
        }
        after = bookmark.value;
      }

      const page = await workspacesOn(app.db).list({ limit, after });

      return {
        items: page.items,
        // Wrap the next bookmark the same way. null means "that was the last page".
        nextCursor: page.next && makeCursor(page.next),
      };
    },
  );
}
