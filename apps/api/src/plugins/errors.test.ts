import { type AddressInfo, connect } from "node:net";
import { problemSchema } from "@resoloop/validators/problem";
import { afterAll, expect, test } from "vitest";
import { buildTestApp } from "../test-app.ts";

const app = await buildTestApp();
await app.listen({ port: 0 });
const { port } = app.server.address() as AddressInfo;
afterAll(() => app.close());

// Sends exactly this text, because fetch refuses to send something this broken.
async function sendRaw(text: string) {
  const visitor = connect(port, "localhost");
  visitor.write(text);
  let answer = "";
  for await (const part of visitor) answer += String(part);

  const [head = "", body = ""] = answer.split("\r\n\r\n");
  return { head, problem: problemSchema.parse(JSON.parse(body)) };
}

const post = (type: string, body: string, length = body.length) =>
  `POST /v1/workspaces HTTP/1.1\r\nHost: a\r\nConnection: close\r\nContent-Type: ${type}\r\nContent-Length: ${length}\r\n\r\n${body}`;
const get = (path: string, more = "") =>
  `GET ${path} HTTP/1.1\r\nHost: a\r\nConnection: close\r\n${more}\r\n`;

test.each([
  ["an unknown address", get("/nope"), 404, "/problems/not-found"],
  ["a broken address", get("/%zz"), 400, "/problems/broken-request"],
  [
    "broken JSON",
    post("application/json", "{name:"),
    400,
    "/problems/broken-request",
  ],
  [
    // Only says it will be big. That is enough: the API refuses before the rest comes.
    "something too big",
    post("application/json", "", 2_000_000),
    413,
    "/problems/too-big",
  ],
  [
    "something that is not JSON",
    post("application/xml", "<a/>"),
    415,
    "/problems/wrong-format",
  ],
  [
    "headers that are too big",
    get("/health", `X-Big: ${"x".repeat(20_000)}\r\n`),
    431,
    "about:blank",
  ],
  [
    "something that is not a request",
    "hello there\r\n\r\n",
    400,
    "/problems/broken-request",
  ],
])("answers %s in our one shape", async (_, text, status, type) => {
  const { head, problem } = await sendRaw(text);

  expect(head).toContain(`HTTP/1.1 ${status} `);
  expect(head.toLowerCase()).toContain(
    "content-type: application/problem+json",
  );
  expect(head.toLowerCase()).toContain("cache-control: no-store");
  expect(problem).toMatchObject({ status, type });
});
