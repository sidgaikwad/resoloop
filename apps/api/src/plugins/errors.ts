import type { Failure } from "@resoloop/validators/api";
import type { FastifyError, FastifyInstance } from "fastify";

// Every failure leaves the API in the same shape: { error: { code, message } }.
// When what you sent is wrong, it also has "fields".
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
    // What you sent broke a route's rule, so our own code never ran.
    if (error.validation) {
      reply.code(400).send({
        error: {
          code: "INVALID_INPUT",
          message: "Something you sent needs a change.",
          fields: error.validation.map(({ instancePath, message }) => ({
            // It arrives as "/name". When nothing was sent, there is no field to name.
            field: instancePath.slice(1) || "body",
            message: message ?? "This is not right.",
          })),
        },
      } satisfies Failure);
      return;
    }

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
