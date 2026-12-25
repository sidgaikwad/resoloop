import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// One row for each request that made something, so that a repeat is recognised.
// The caller makes up the key, a random id, and sends it along with the request.
export const idempotencyKeys = pgTable("idempotency_keys", {
  key: uuid("key").primaryKey(),

  // A fingerprint of what was asked. If the same key comes back with a different
  // request, the fingerprints differ, and we refuse instead of giving a wrong answer.
  fingerprint: text("fingerprint").notNull(),

  // What we answered the first time, so we can answer the same again.
  // It is empty only while the work is still going on.
  answer: jsonb("answer"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
