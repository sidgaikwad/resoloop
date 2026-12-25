import { createHash } from "node:crypto";
import { fail, ok, type Result } from "@resoloop/core/result";
import type { Database } from "@resoloop/db/client";
import { idempotencyKeys } from "@resoloop/db/schema/idempotency-keys";
import { eq } from "drizzle-orm";

// "Idempotent" means: doing it twice has the same result as doing it once.
//
// A request can arrive twice. Someone clicks twice, or the answer gets lost on the way
// and their program tries again. So the caller makes up a random key for each thing it
// wants done, and sends the same key when it tries again. We remember each key with
// the answer we gave, and give that answer again instead of doing the work twice.
//
//   const result = await doOnce(db, key, whatWasAsked, (db) => makeTheThing(db));
//
// "work" gets its own db to use. Use that one and not the one outside, because it is
// a transaction: the work and our note about it are saved together, or not at all.
// If the app dies in the middle, nothing is saved, and the next try starts clean.
//
// This is enough while all the work happens in our own database. Publishing a post
// reaches out to another company, which a transaction cannot undo. That needs more.
export async function doOnce<Answer>(
  db: Database,
  key: string,
  asked: unknown,
  work: (db: Database) => Promise<Answer>,
): Promise<Result<{ answer: Answer; repeated: boolean }, "DIFFERENT_REQUEST">> {
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(asked))
    .digest("base64url");

  return db.transaction(async (tx) => {
    // Write the key down first. If another request is writing the same key at this
    // moment, the database makes us wait on this line until that one has finished.
    const [first] = await tx
      .insert(idempotencyKeys)
      .values({ key, fingerprint })
      .onConflictDoNothing()
      .returning({ key: idempotencyKeys.key });

    if (!first) {
      // Someone was here before us. Give their answer, if they asked for the same.
      const [seen] = await tx
        .select()
        .from(idempotencyKeys)
        .where(eq(idempotencyKeys.key, key));

      if (!seen) throw new Error("A key was there, and then it was gone.");
      if (seen.fingerprint !== fingerprint) return fail("DIFFERENT_REQUEST");
      return ok({ answer: seen.answer as Answer, repeated: true });
    }

    const answer = await work(tx);
    await tx
      .update(idempotencyKeys)
      .set({ answer })
      .where(eq(idempotencyKeys.key, key));

    return ok({ answer, repeated: false });
  });
}
