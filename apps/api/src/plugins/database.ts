import { connectToDatabase, type Database } from "@resoloop/db/client";
import type { FastifyInstance } from "fastify";

// Fastify does not know we add "db" to the app, so we tell TypeScript here.
declare module "fastify" {
  interface FastifyInstance {
    db: Database;
  }
}

// Gives the whole API one shared line to the database: app.db.
// Call it before you add any route, because a route only gets what is already there.
export function addDatabase(app: FastifyInstance, url: string) {
  const { db, close } = connectToDatabase(url);

  app.decorate("db", db);

  // Runs when the API stops, after the last request has its answer.
  app.addHook("onClose", close);
}
