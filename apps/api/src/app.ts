import Fastify from "fastify";
import { addDocs } from "./plugins/docs.ts";
import { addErrorFormat } from "./plugins/errors.ts";
import { healthRoutes } from "./routes/health.ts";

// Puts the API together, but does not start it.
// Tests use this directly, so they never need a real port.
export function buildApp({ logger = true } = {}) {
  const app = Fastify({ logger });

  addErrorFormat(app);
  addDocs(app);
  app.register(healthRoutes);

  return app;
}
