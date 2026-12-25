import { STATUS_CODES } from "node:http";
import type {
  FastifyError,
  FastifyInstance,
  FastifyServerOptions,
} from "fastify";
import {
  makeProblem,
  PROBLEM_FORMAT,
  problemFromStatus,
  sendProblem,
} from "../problems.ts";

// Every failure leaves the API in the same shape. See problems.ts for the list.
export function addErrorFormat(app: FastifyInstance) {
  app.setNotFoundHandler((request, reply) =>
    sendProblem(
      reply,
      makeProblem("not-found", {
        detail: `Nothing here: ${request.method} ${request.url}`,
      }),
    ),
  );

  app.setErrorHandler((error: FastifyError, request, reply) => {
    // What you sent broke a route's rule, so our own code never ran.
    if (error.validation) {
      const fields = error.validation.map(({ instancePath, message }) => ({
        // It arrives as "/name". When nothing was sent, there is no field to name.
        field: instancePath.slice(1) || "body",
        message: message ?? "This is not right.",
      }));
      return sendProblem(reply, makeProblem("invalid-input", { fields }));
    }

    const status = error.statusCode ?? 500;
    if (status < 500) return sendProblem(reply, problemFromStatus(status));

    // The details go to our log. The caller never sees them.
    request.log.error(error);
    return sendProblem(reply, makeProblem("internal"));
  });
}

// Some requests are so broken that they never reach our app, so the code above never
// sees them. Fastify then answers by itself, in its own shapes. These replace those.
export const earlyErrors = {
  // The address makes no sense, such as "/%zz".
  frameworkErrors: (error, _request, reply) => {
    sendProblem(reply, problemFromStatus(error.statusCode ?? 400));
  },

  // It is not even a real web request, so there is no "reply" to use.
  // All we have is the bare connection, and we write the answer by hand.
  clientErrorHandler: (error, socket) => {
    // They already left.
    if (!socket.writable) return;

    const problem = problemFromStatus(EARLY_STATUS[error.code] ?? 400);
    const body = JSON.stringify(problem);
    socket.write(
      [
        `HTTP/1.1 ${problem.status} ${STATUS_CODES[problem.status]}`,
        `Content-Type: ${PROBLEM_FORMAT}`,
        `Content-Length: ${Buffer.byteLength(body)}`,
        "Cache-Control: no-store",
        "Connection: close",
        "",
        body,
      ].join("\r\n"),
    );
    socket.destroySoon();
  },

  // While we stop, stop.ts answers new requests, in our shape.
  return503OnClosing: false,
} satisfies FastifyServerOptions;

// Node's names for what can go wrong this early.
const EARLY_STATUS: Record<string, number> = {
  ERR_HTTP_REQUEST_TIMEOUT: 408,
  HPE_HEADER_OVERFLOW: 431,
};
