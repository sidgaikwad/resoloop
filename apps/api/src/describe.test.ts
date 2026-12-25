import saved from "@resoloop/api-client/openapi.json" with { type: "json" };
import { expect, test } from "vitest";
import { buildTestApp } from "./test-app.ts";

// The website's client is made from a saved description of the API.
// If a route changes and nobody saves the description again, the client would
// promise things the API no longer does. This test stops that.
test("the saved description still matches the routes", async () => {
  const app = await buildTestApp();
  await app.ready();

  // Through JSON and back, so both sides are plain data, as in the file.
  const now: unknown = JSON.parse(JSON.stringify(app.swagger()));

  // The routes come first, so a failure shows what they say now with a plus sign.
  expect(
    now,
    "A route changed, but the saved description did not. Run: pnpm api:client",
  ).toEqual(saved);
});
