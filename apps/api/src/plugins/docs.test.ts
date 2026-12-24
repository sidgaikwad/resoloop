import { healthSchema } from "@resoloop/validators/api";
import Fastify from "fastify";
import { expect, test } from "vitest";
import { buildApp } from "../app.ts";
import { addDocs } from "./docs.ts";

test("describes the health route, with the shape of its answer", async () => {
  const app = await buildApp({ logger: false });

  const response = await app.inject("/docs/openapi.json");

  expect(response.json()).toMatchObject({
    paths: {
      "/health": {
        get: {
          summary: "Is the API alive?",
          responses: {
            200: {
              content: {
                "application/json": {
                  schema: { properties: { status: { enum: ["ok"] } } },
                },
              },
            },
          },
        },
      },
    },
  });
});

test("shows the documentation as a page", async () => {
  const app = await buildApp({ logger: false });

  const response = await app.inject("/docs/");

  expect(response.statusCode).toBe(200);
  expect(response.headers["content-type"]).toContain("text/html");
});

test("shows a route that is added straight on the app", async () => {
  const app = Fastify();
  await addDocs(app);
  app.get("/late", { schema: { response: { 200: healthSchema } } }, () => ({
    status: "ok",
  }));

  const response = await app.inject("/docs/openapi.json");

  expect(response.json()).toHaveProperty(["paths", "/late"]);
});

test("refuses a route that does not say what it sends back", async () => {
  const app = await buildApp({ logger: false });

  expect(() => app.get("/forgotten", () => ({}))).toThrow("GET /forgotten");
});
