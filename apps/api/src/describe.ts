import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildTestApp } from "./test-app.ts";

// Saves the API's description of itself as a file. Run it with: pnpm api:client
//
// The page at /docs is made from this same description. As a file, other code can
// read it without starting the API, and the website's client is made from it.

// Where the file lives: next to the client that is made from it.
// We find it by the folder's name, so this file holds no path that can go stale.
const file = fileURLToPath(
  import.meta.resolve("@resoloop/api-client/openapi.json"),
);

// Describing the routes asks the database nothing, so the app for tests will do.
const app = await buildTestApp();
await app.ready();

writeFileSync(file, JSON.stringify(app.swagger(), null, 2) + "\n");
console.log("Saved the description as openapi.json in packages/api-client.");

await app.close();
