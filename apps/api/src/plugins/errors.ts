import type { Failure } from "@resoloop/validators/api";
import type { FastifyError, FastifyInstance } from "fastify";

// Every failure leaves the API in the same shape: { error: { code, message } }.
export function addErrorFormat(app: FastifyInstance) {
  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      error: {
        code: "NOT_FOUND",
        message: `Nothing here: ${request.method} ${request.url}`,
      },
    } satisfies Failure);
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const status = error.statusCode ?? 500;

    if (status >= 500) {
      // The details go to our log. The caller never sees them.
      request.log.error(error);
      reply.code(status).send({
        error: {
          code: "INTERNAL",
          message: "Something went wrong on our side.",
        },
      } satisfies Failure);
      return;
    }

    reply.code(status).send({
      error: { code: error.code ?? "BAD_REQUEST", message: error.message },
    } satisfies Failure);
  });
}
