import Fastify from "fastify";
import { addAllowLists } from "./plugins/allow-lists.ts";
import { addBlockedWarning } from "./plugins/blocked.ts";
import { addCacheRule } from "./plugins/cache.ts";
import { addDatabase } from "./plugins/database.ts";
import { addDocs } from "./plugins/docs.ts";
import { addErrorFormat, earlyErrors } from "./plugins/errors.ts";
import { addJobs } from "./plugins/jobs.ts";
import { addCleanStop } from "./plugins/stop.ts";
import { addVersion } from "./plugins/versions.ts";
import { healthRoutes } from "./routes/health.ts";
import { jobRoutes } from "./routes/jobs.ts";
import { readyRoutes } from "./routes/ready.ts";
import { workspaceRoutes } from "./routes/workspaces.ts";

type Options = { databaseUrl: string; logger?: boolean };

// Puts the API together, but does not start it.
// Tests use this directly, so they never need a real port.
export async function buildApp({ databaseUrl, logger = true }: Options) {
  const app = Fastify({ logger, ...earlyErrors });

  addCleanStop(app);
  addBlockedWarning(app);
  addErrorFormat(app);
  addCacheRule(app);
  addDatabase(app, databaseUrl);
  addJobs(app);
  await addDocs(app);
  addAllowLists(app);

  // Servers and monitors ask these two, and they know nothing about versions.
  app.register(healthRoutes);
  app.register(readyRoutes);
  // Everything that an app asks for has a version in front.
  addVersion(app, "v1", [workspaceRoutes, jobRoutes]);

  return app;
}
