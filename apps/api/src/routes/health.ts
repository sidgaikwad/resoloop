import type { Health } from "@resoloop/validators/api";
import type { FastifyInstance } from "fastify";

// "Am I alive?" Servers and monitors ask this address over and over.
export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async (): Promise<Health> => ({ status: "ok" }));
}
