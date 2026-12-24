import { type Health, healthSchema } from "@resoloop/validators/api";
import type { FastifyInstance } from "fastify";

// "Am I alive?" Servers and monitors ask this address over and over.
export async function healthRoutes(app: FastifyInstance) {
  app.get(
    "/health",
    {
      schema: {
        summary: "Is the API alive?",
        response: { 200: healthSchema },
      },
    },
    async (): Promise<Health> => ({ status: "ok" }),
  );
}
