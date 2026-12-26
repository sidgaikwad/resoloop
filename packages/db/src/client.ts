import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// Opening a connection is slow, so we keep a few open and share them. That is a pool.
// Call this once, when an app starts, and close it when the app stops.
export function connectToDatabase(url: string, { longestQuery = 5000 } = {}) {
  const pool = new Pool({
    connectionString: url,
    // Who finds none free waits in line for one. More than ten would not make it quicker: the
    // database works on a few questions at a time, whatever we open. See it: pnpm lab:pool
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

  // The pool only listens to connections that nobody is using. When a lent one breaks
  // between two questions, Node would stop the whole app, because nobody heard it. Here
  // we hear it and do nothing: the next question on that connection fails, and says why.
  pool.on("connect", (connection) => {
    connection.on("error", () => {});
  });

  const db = drizzle({ client: pool });

  // Never wait for another company inside a transaction, such as Instagram. It holds its
  // connection all that time, and when ten of them wait, nobody else can ask anything.
  //
  // Never use SET, and never take a lock, outside a transaction. The next question may go over
  // another connection, which still remembers someone else. See it: pnpm lab:bouncer
  //
  // A transaction borrows one connection, from "begin" to "commit". Drizzle 0.45 forgets to
  // give it back when the answer to "begin" comes too late, for example because the laptop
  // was asleep. Then we have one less, and close() waits for it forever.
  //
  // So we lend and take back ourselves. After an error we cannot know what the connection
  // is still busy with, so we throw it away, and the pool opens a new one. Postgres undoes
  // what was not finished. Drizzle 1.0 does this by itself, and then this can go.
  db.transaction = async (work, config) => {
    const connection = await pool.connect();
    let failed = true;
    try {
      const answer = await drizzle({ client: connection }).transaction(
        work,
        config,
      );
      failed = false;
      return answer;
    } finally {
      connection.release(failed);
    }
  };

  return { db, close: () => pool.end() };
}

// Anything you can ask questions through: the pool above, or one transaction on it.
// So code that is handed a Database works the same inside a transaction.
export type Database = Omit<
  ReturnType<typeof connectToDatabase>["db"],
  "$client"
>;
