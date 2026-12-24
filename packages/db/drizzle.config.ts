import { defineConfig } from "drizzle-kit";

// Compares the tables in src/schema with the last migration,
// and writes the difference as a new SQL file in migrations.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/*.ts",
  out: "./migrations",
});
