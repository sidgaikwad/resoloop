import Fastify from "fastify";
import { addAllowLists } from "./plugins/allow-lists.ts";
import { addCacheRule } from "./plugins/cache.ts";
import { addDatabase } from "./plugins/database.ts";
import { addDocs } from "./plugins/docs.ts";
import { addErrorFormat, earlyErrors } from "./plugins/errors.ts";
import { addCleanStop } from "./plugins/stop.ts";
import { healthRoutes } from "./routes/health.ts";
import { readyRoutes } from "./routes/ready.ts";
import { workspaceRoutes } from "./routes/workspaces.ts";

type Options = { databaseUrl: string; logger?: boolean };

// Puts the API together, but does not start it.
// Tests use this directly, so they never need a real port.
export async function buildApp({ databaseUrl, logger = true }: Options) {
  const app = Fastify({ logger, ...earlyErrors });

  addCleanStop(app);
  addErrorFormat(app);
  addCacheRule(app);
  addDatabase(app, databaseUrl);
  await addDocs(app);
  addAllowLists(app);
  app.register(healthRoutes);
  app.register(readyRoutes);
  app.register(workspaceRoutes);

  return app;
}
