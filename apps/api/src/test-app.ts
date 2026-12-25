import { buildApp } from "./app.ts";

// The API for tests that never ask the database anything.
// Nothing answers at this address. That is fine, because the API
// only opens a connection when a route needs one.
export function buildTestApp(
  databaseUrl = "postgres://nobody:nothing@127.0.0.1:1/nowhere",
) {
  return buildApp({ databaseUrl, logger: false });
}
