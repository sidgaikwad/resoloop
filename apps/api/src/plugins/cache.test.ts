import { expect, test } from "vitest";
import { buildTestApp } from "../test-app.ts";
import { letBrowsersKeep } from "./cache.ts";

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

// An app with one page that browsers may keep, and a way to change that page.
async function buildAppWithKeptPage() {
  const app = await buildTestApp();
  let page = "version 1";
  await app.register(async (routes) => {
    letBrowsersKeep(routes);
    routes.get("/page", { schema: { hide: true } }, () => page);
    routes.post("/page", { schema: { hide: true } }, () => page);
  });

  const read = (fingerprint?: string) =>
    app.inject({
      url: "/page",
      headers: fingerprint ? { "if-none-match": fingerprint } : {},
    });
  const change = (to: string) => (page = to);
  return { app, read, change };
}

test("lets a browser keep a page, if it asks before each use", async () => {
  const { read } = await buildAppWithKeptPage();

  const response = await read();

  expect(response.body).toBe("version 1");
  expect(response.headers["cache-control"]).toBe("private, no-cache");
  expect(response.headers.etag).toMatch(/^"[\w-]{43}"$/);
});

test("sends nothing when the browser's copy is still right", async () => {
  const { read } = await buildAppWithKeptPage();
  const fingerprint = (await read()).headers.etag as string;

  const again = await read(fingerprint);
  // Something in between, such as a server that makes answers smaller, adds W/.
  const marked = await read(`W/${fingerprint}`);

  expect(again.statusCode).toBe(304);
  expect(again.body).toBe("");
  expect(again.headers.etag).toBe(fingerprint);
  expect(marked.statusCode).toBe(304);
});

test("sends the new page after it changed", async () => {
  const { read, change } = await buildAppWithKeptPage();
  const fingerprint = (await read()).headers.etag as string;
  change("version 2");

  const response = await read(fingerprint);

  expect(response.statusCode).toBe(200);
  expect(response.body).toBe("version 2");
  expect(response.headers.etag).not.toBe(fingerprint);
});

test("keeps only reads, even in a group that may be kept", async () => {
  const { app } = await buildAppWithKeptPage();

  const response = await app.inject({ method: "POST", url: "/page" });

  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.headers.etag).toBeUndefined();
});
