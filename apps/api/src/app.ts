import Fastify from "fastify";
import { addDocs } from "./plugins/docs.ts";
import { addErrorFormat } from "./plugins/errors.ts";
import { addCleanStop } from "./plugins/stop.ts";
import { healthRoutes } from "./routes/health.ts";

// Puts the API together, but does not start it.
// Tests use this directly, so they never need a real port.
export async function buildApp({ logger = true } = {}) {
  const app = Fastify({ logger });

  addCleanStop(app);
  addErrorFormat(app);
  await addDocs(app);
  app.register(healthRoutes);

  return app;
}
