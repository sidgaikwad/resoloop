import { expect, test } from "vitest";
import { buildTestApp } from "../test-app.ts";

test("tells everyone not to keep an answer", async () => {
  const app = await buildTestApp();

  const response = await app.inject("/health");

  expect(response.headers["cache-control"]).toBe("no-store");
});

test("lets a route decide otherwise", async () => {
  const app = await buildTestApp();
  app.get("/logo", { schema: { hide: true } }, (_request, reply) =>
    reply.header("cache-control", "max-age=3600").send("a picture"),
  );

  const response = await app.inject("/logo");

  expect(response.headers["cache-control"]).toBe("max-age=3600");
});

test("never lets anyone keep a failure", async () => {
  const app = await buildTestApp();
  app.get("/logo", { schema: { hide: true } }, (_request, reply) => {
    reply.header("cache-control", "max-age=3600");
    throw new Error("the picture is gone");
  });

  const broken = await app.inject("/logo");
  const missing = await app.inject("/nope");

  expect(broken.statusCode).toBe(500);
  expect(broken.headers["cache-control"]).toBe("no-store");
  expect(missing.headers["cache-control"]).toBe("no-store");
});
