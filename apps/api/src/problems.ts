import { STATUS_CODES } from "node:http";
import { type Problem, problemSchema } from "@resoloop/validators/problem";
import type { FastifyReply } from "fastify";

// Everything that can go wrong, in one list.
// You may change the words. Never change a name, because other code looks for it.
const PROBLEMS = {
  "broken-request": { status: 400, title: "We could not read what you sent." },
  "invalid-input": { status: 400, title: "Something you sent needs a change." },
  "not-found": { status: 404, title: "There is nothing at this address." },
  "too-big": { status: 413, title: "What you sent is too big." },
  "wrong-format": { status: 415, title: "Please send JSON." },
  "key-reused": {
    status: 422,
    title: "This Idempotency-Key was already used for a different request.",
  },
  internal: { status: 500, title: "Something went wrong on our side." },
  "not-ready": { status: 503, title: "The database does not answer." },
  stopping: { status: 503, title: "We are restarting. Please try again." },
};

type More = Pick<Problem, "detail" | "fields">;

export function makeProblem(name: keyof typeof PROBLEMS, more?: More): Problem {
  return { type: `/problems/${name}`, ...PROBLEMS[name], ...more };
}

// For a problem that Fastify or Node found, where all we have is a number.
export function problemFromStatus(status: number): Problem {
  switch (status) {
    case 400:
      return makeProblem("broken-request");
    case 413:
      return makeProblem("too-big");
    case 415:
      return makeProblem("wrong-format");
    default:
      // The standard's own name for "the number says it all".
      return {
        type: "about:blank",
        title: STATUS_CODES[status] ?? "Something went wrong.",
        status,
      };
  }
}

export const PROBLEM_FORMAT = "application/problem+json";

export function sendProblem(reply: FastifyReply, problem: Problem) {
  return (
    reply
      .code(problem.status)
      .type(PROBLEM_FORMAT)
      // A "no" must never be kept, even on a route whose real answer may be.
      // Otherwise people still see the failure long after we fixed it.
      .header("cache-control", "no-store")
      .send(problem)
  );
}

// For the "response" list of a route, so /docs shows what a "no" looks like.
export const problemAnswer = {
  description: "What went wrong",
  content: { [PROBLEM_FORMAT]: { schema: problemSchema } },
};
