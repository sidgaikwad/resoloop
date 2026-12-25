import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// Opening a connection is slow, so we keep a few open and share them. That is a pool.
// Call this once, when an app starts, and close it when the app stops.
export function connectToDatabase(url: string, { longestQuery = 5000 } = {}) {
  const pool = new Pool({
    connectionString: url,
    max: 10,
    // Give up after 5 seconds, so nobody waits forever.
    // The first is for getting a connection, the second for getting an answer.
    // A database that disappears does not say goodbye, so without the second we would never know.
    connectionTimeoutMillis: 5000,
    query_timeout: longestQuery,
  });

  // A connection nobody was using broke, for example because the database restarted.
  // The pool opens a new one when it needs it. Without this line, the whole app would stop.
  pool.on("error", (error) => {
    console.error("Lost a database connection:", error.message);
  });

  return { db: drizzle({ client: pool }), close: () => pool.end() };
}

// Anything you can ask questions through: the pool above, or one transaction on it.
// So code that is handed a Database works the same inside a transaction.
export type Database = Omit<
  ReturnType<typeof connectToDatabase>["db"],
  "$client"
>;
