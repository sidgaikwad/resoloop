import Fastify, { type FastifyInstance } from "fastify";
import { expect, test } from "vitest";
import { z } from "zod";
import { makeProblem, problemAnswer, sendProblem } from "../problems.ts";
import { buildTestApp } from "../test-app.ts";
import { addDocs } from "./docs.ts";
import { addVersion } from "./versions.ts";

// The same address in two versions. The new one calls the field "title".
async function oldRoutes(app: FastifyInstance) {
  const answer = z.object({ name: z.string() });
  app.get("/thing", { schema: { response: { 200: answer } } }, () => ({
    name: "Acme",
  }));
  app.get(
    "/nothing",
    { schema: { response: { 404: problemAnswer } } },
    (_, r) => sendProblem(r, makeProblem("not-found")),
  );
}
async function newRoutes(app: FastifyInstance) {
  const answer = z.object({ title: z.string() });
  app.get("/thing", { schema: { response: { 200: answer } } }, () => ({
    title: "Acme",
  }));
}

const ENDING = { announced: "2027-03-01", ends: "2027-09-01" };

async function apiWithTwoVersions() {
  const app = Fastify();
  await addDocs(app);
  addVersion(app, "v1", [oldRoutes], ENDING);
  addVersion(app, "v2", [newRoutes]);
  return app;
}

test("keeps the old answer next to the new one", async () => {
  const app = await apiWithTwoVersions();

  const old = await app.inject("/v1/thing");
  const now = await app.inject("/v2/thing");

  expect(old.json()).toEqual({ name: "Acme" });
  expect(now.json()).toEqual({ title: "Acme" });
});

test.each(["/v1/thing", "/v1/nothing"])(
  "says on every answer that the version ends: %s",
  async (address) => {
    const app = await apiWithTwoVersions();

    const { headers } = await app.inject(address);

    expect(headers.sunset).toBe("Wed, 01 Sep 2027 00:00:00 GMT");
    // Seconds since 1970, so we turn it back into a day to be able to read it.
    const seconds = Number(String(headers.deprecation).replace("@", ""));
    expect(new Date(seconds * 1000).toISOString()).toMatch(/^2027-03-01T00:00/);
  },
);

test("says nothing of the kind for a version that stays", async () => {
  const app = await apiWithTwoVersions();

  const { headers } = await app.inject("/v2/thing");

  expect(headers).not.toHaveProperty("sunset");
  expect(headers).not.toHaveProperty("deprecation");
});

test("crosses out only the version that ends, on the page at /docs", async () => {
  const app = await apiWithTwoVersions();
  await app.ready();

  expect(app.swagger()).toMatchObject({
    paths: { "/v1/thing": { get: { deprecated: true } } },
  });
  expect(app.swagger()).not.toHaveProperty([
    "paths",
    "/v2/thing",
    "get",
    "deprecated",
  ]);
});

test.each([
  ["one day too early", "2027-08-31"],
  ["before it was announced", "2026-01-01"],
  ["not a date", "soon"],
])("refuses an end that breaks our promise: %s", (_why, ends) => {
  const app = Fastify();

  expect(() => addVersion(app, "v1", [], { ...ENDING, ends })).toThrow(
    `v1 cannot end on ${ends}. We promised 6 months of notice, counted from 2027-03-01.`,
  );
});

// Without a version we could never change a route. It is easy to forget on a new one.
test("every route of ours has a version, except the two for servers", async () => {
  const app = await buildTestApp();
  await app.ready();

  const addresses = Object.keys(app.swagger().paths ?? {});

  expect(addresses.filter((address) => !/^\/v\d+\//.test(address))).toEqual([
    "/health",
    "/ready",
  ]);
});
