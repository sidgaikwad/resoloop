import { expect, test } from "vitest";
import { buildApp } from "../app.ts";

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
